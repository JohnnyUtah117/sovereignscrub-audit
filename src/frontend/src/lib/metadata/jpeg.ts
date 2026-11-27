import { concat, latin1, startsWithAscii, tidy, utf8 } from "./bytes";
import { parseExif } from "./exif";
import {
  MetadataError,
  type PolicyKey,
  type RawFinding,
  type RawScan,
  type RedactionPolicy,
} from "./types";
import { parseXmp } from "./xmp";

interface Segment {
  start: number;
  end: number;
  marker: number;
  source: PolicyKey | null;
  label: string;
}

const XMP_NS = "http://ns.adobe.com/xap/1.0/\0";
const XMP_EXT_NS = "http://ns.adobe.com/xmp/extension/\0";

function classify(
  bytes: Uint8Array,
  marker: number,
  payload: number,
): { source: PolicyKey; label: string } | null {
  if (marker === 0xe1) {
    if (startsWithAscii(bytes, "Exif\0\0", payload)) {
      return { source: "exif", label: "EXIF" };
    }
    if (
      startsWithAscii(bytes, XMP_NS, payload) ||
      startsWithAscii(bytes, XMP_EXT_NS, payload)
    ) {
      return { source: "xmp", label: "XMP" };
    }
  }
  if (marker === 0xed && startsWithAscii(bytes, "Photoshop 3.0\0", payload)) {
    return { source: "iptc", label: "IPTC" };
  }
  if (marker === 0xfe) return { source: "text", label: "JPEG comment" };
  return null;
}

/** Walk the header segments of a JPEG up to the start of scan data. */
function walk(bytes: Uint8Array): { segments: Segment[]; tail: number } {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new MetadataError(
      "This file is not a valid JPEG: the start-of-image marker is missing.",
    );
  }
  const segments: Segment[] = [];
  let pos = 2;
  while (pos < bytes.length) {
    if (bytes[pos] !== 0xff) {
      throw new MetadataError(
        "This JPEG is malformed: a segment marker was expected but not found.",
      );
    }
    while (bytes[pos] === 0xff && pos < bytes.length) pos++;
    const marker = bytes[pos];
    pos++;
    if (marker === 0xd9) return { segments, tail: pos - 2 };
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      segments.push({
        start: pos - 2,
        end: pos,
        marker,
        source: null,
        label: "",
      });
      continue;
    }
    if (pos + 2 > bytes.length) {
      throw new MetadataError(
        "This JPEG is truncated inside a segment header.",
      );
    }
    const length = (bytes[pos] << 8) | bytes[pos + 1];
    const end = pos + length;
    if (length < 2 || end > bytes.length) {
      throw new MetadataError(
        "This JPEG is truncated or has an invalid segment length.",
      );
    }
    const found = classify(bytes, marker, pos + 2);
    segments.push({
      start: pos - 2,
      end,
      marker,
      source: found?.source ?? null,
      label: found?.label ?? "",
    });
    pos = end;
    if (marker === 0xda) return { segments, tail: pos };
  }
  return { segments, tail: pos };
}

function iptcFindings(data: Uint8Array): RawFinding[] {
  const out: RawFinding[] = [];
  const names: Record<number, [string, RawFinding["category"]]> = {
    5: ["ObjectName", "Document"],
    25: ["Keywords", "Document"],
    55: ["DateCreated", "Timestamp"],
    62: ["DigitizationDate", "Timestamp"],
    80: ["By-line", "Author"],
    85: ["By-lineTitle", "Author"],
    90: ["City", "Location"],
    92: ["Sub-location", "Location"],
    95: ["Province-State", "Location"],
    101: ["Country", "Location"],
    110: ["Credit", "Author"],
    115: ["Source", "Author"],
    116: ["CopyrightNotice", "Author"],
    120: ["Caption-Abstract", "Document"],
    122: ["Writer-Editor", "Author"],
  };
  let pos = 0;
  while (pos + 12 <= data.length && startsWithAscii(data, "8BIM", pos)) {
    const id = (data[pos + 4] << 8) | data[pos + 5];
    const nameLen = data[pos + 6];
    let p = pos + 7 + nameLen;
    if ((1 + nameLen) % 2 === 1) p++;
    const size =
      (data[p] << 24) | (data[p + 1] << 16) | (data[p + 2] << 8) | data[p + 3];
    p += 4;
    if (size < 0 || p + size > data.length) break;
    if (id === 0x0404) {
      let q = p;
      while (q + 5 <= p + size && data[q] === 0x1c) {
        const record = data[q + 1];
        const dataset = data[q + 2];
        const len = (data[q + 3] << 8) | data[q + 4];
        const def = record === 2 ? names[dataset] : undefined;
        if (def && q + 5 + len <= p + size) {
          out.push({
            tag: `IPTC:${def[0]}`,
            value: tidy(utf8(data.subarray(q + 5, q + 5 + len))),
            category: def[1],
            source: "iptc",
          });
        }
        q += 5 + len;
      }
    }
    pos = p + size + (size % 2);
  }
  return out;
}

export function scanJpeg(bytes: Uint8Array): RawScan {
  const { segments } = walk(bytes);
  const findings: RawFinding[] = [];
  const containers: RawScan["containers"] = [];
  const seen = new Set<string>();
  for (const seg of segments) {
    if (!seg.source) continue;
    const key = `${seg.source}:${seg.label}`;
    if (!seen.has(key)) {
      seen.add(key);
      containers.push({ source: seg.source, label: seg.label });
    }
    const body = bytes.subarray(seg.start + 4, seg.end);
    if (seg.source === "exif") findings.push(...parseExif(body.subarray(6)));
    else if (seg.source === "xmp") {
      findings.push(...parseXmp(utf8(body.subarray(XMP_NS.length))));
    } else if (seg.source === "iptc") {
      findings.push(...iptcFindings(body.subarray(14)));
    } else {
      const value = tidy(latin1(body));
      findings.push({
        tag: "JPEG:Comment",
        value: value || "(empty comment)",
        category: "Document",
        source: "text",
      });
    }
  }
  return { findings, containers };
}

export function stripJpeg(
  bytes: Uint8Array,
  policy: RedactionPolicy,
): Uint8Array {
  const { segments, tail } = walk(bytes);
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  for (const seg of segments) {
    if (seg.source && policy[seg.source]) continue;
    parts.push(bytes.subarray(seg.start, seg.end));
  }
  parts.push(bytes.subarray(tail));
  return concat(parts);
}
