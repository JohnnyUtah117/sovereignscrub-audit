import {
  concat,
  indexOfZero,
  inflate,
  latin1,
  startsWithAscii,
  tidy,
  utf8,
} from "./bytes";
import { parseExif } from "./exif";
import {
  MetadataError,
  type PolicyKey,
  type RawFinding,
  type RawScan,
  type RedactionPolicy,
} from "./types";
import { parseXmp } from "./xmp";

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

interface Chunk {
  start: number;
  end: number;
  type: string;
  data: Uint8Array;
}

function walk(bytes: Uint8Array): Chunk[] {
  if (bytes.length < 20 || SIGNATURE.some((b, i) => bytes[i] !== b)) {
    throw new MetadataError(
      "This file is not a valid PNG: the PNG signature is missing.",
    );
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Chunk[] = [];
  let pos = 8;
  while (pos + 12 <= bytes.length) {
    const length = view.getUint32(pos);
    const end = pos + 12 + length;
    if (end > bytes.length) {
      throw new MetadataError(
        "This PNG is truncated: a chunk runs past the end.",
      );
    }
    const type = latin1(bytes.subarray(pos + 4, pos + 8));
    chunks.push({
      start: pos,
      end,
      type,
      data: bytes.subarray(pos + 8, pos + 8 + length),
    });
    pos = end;
    if (type === "IEND") break;
  }
  if (!chunks.some((c) => c.type === "IHDR")) {
    throw new MetadataError(
      "This PNG is malformed: the IHDR chunk is missing.",
    );
  }
  return chunks;
}

function sourceOf(chunk: Chunk): PolicyKey | null {
  if (chunk.type === "eXIf") return "exif";
  if (chunk.type === "tIME" || chunk.type === "tEXt" || chunk.type === "zTXt") {
    return "text";
  }
  if (chunk.type === "iTXt") {
    return startsWithAscii(chunk.data, "XML:com.adobe.xmp") ? "xmp" : "text";
  }
  return null;
}

function textFinding(keyword: string, value: string): RawFinding {
  return {
    tag: `PNG:${keyword || "Text"}`,
    value: tidy(value) || "(empty)",
    category: /author|artist|copyright|creator/i.test(keyword)
      ? "Author"
      : /software|tool/i.test(keyword)
        ? "Software"
        : /time|date/i.test(keyword)
          ? "Timestamp"
          : "Document",
    source: "text",
  };
}

async function chunkFindings(chunk: Chunk): Promise<RawFinding[]> {
  const d = chunk.data;
  if (chunk.type === "eXIf") return parseExif(d);
  if (chunk.type === "tIME" && d.length >= 7) {
    const year = (d[0] << 8) | d[1];
    const pad = (n: number) => String(n).padStart(2, "0");
    return [
      {
        tag: "PNG:tIME",
        value: `${year}-${pad(d[2])}-${pad(d[3])} ${pad(d[4])}:${pad(d[5])}:${pad(d[6])}`,
        category: "Timestamp",
        source: "text",
      },
    ];
  }
  const nul = indexOfZero(d);
  if (nul < 0) return [];
  const keyword = latin1(d.subarray(0, nul));
  if (chunk.type === "tEXt") {
    return [textFinding(keyword, latin1(d.subarray(nul + 1)))];
  }
  if (chunk.type === "zTXt") {
    try {
      const text = utf8(await inflate(d.subarray(nul + 2)));
      return [textFinding(keyword, text)];
    } catch {
      return [textFinding(keyword, "(compressed text)")];
    }
  }
  if (chunk.type === "iTXt") {
    const compressed = d[nul + 1] === 1;
    const lang = indexOfZero(d, nul + 3);
    const translated = lang < 0 ? -1 : indexOfZero(d, lang + 1);
    if (translated < 0) return [];
    let body = d.subarray(translated + 1);
    if (compressed) {
      try {
        body = await inflate(body);
      } catch {
        return [textFinding(keyword, "(compressed text)")];
      }
    }
    const text = utf8(body);
    return keyword === "XML:com.adobe.xmp"
      ? parseXmp(text)
      : [textFinding(keyword, text)];
  }
  return [];
}

export async function scanPng(bytes: Uint8Array): Promise<RawScan> {
  const findings: RawFinding[] = [];
  const containers: RawScan["containers"] = [];
  const seen = new Set<string>();
  for (const chunk of walk(bytes)) {
    const source = sourceOf(chunk);
    if (!source) continue;
    const label = source === "xmp" ? "XMP" : `PNG ${chunk.type}`;
    if (!seen.has(label)) {
      seen.add(label);
      containers.push({ source, label });
    }
    findings.push(...(await chunkFindings(chunk)));
  }
  return { findings, containers };
}

export function stripPng(
  bytes: Uint8Array,
  policy: RedactionPolicy,
): Uint8Array {
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let last = 8;
  for (const chunk of walk(bytes)) {
    const source = sourceOf(chunk);
    if (!source || !policy[source]) {
      parts.push(bytes.subarray(chunk.start, chunk.end));
    }
    last = chunk.end;
  }
  parts.push(bytes.subarray(last));
  return concat(parts);
}
