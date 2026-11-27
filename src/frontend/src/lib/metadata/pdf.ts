import {
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  type PDFObject,
  PDFRef,
  PDFStream,
  PDFString,
} from "pdf-lib";
import { tidy, utf8 } from "./bytes";
import {
  type FindingCategory,
  MetadataError,
  type RawFinding,
  type RawScan,
  type RedactionPolicy,
} from "./types";
import { parseXmp } from "./xmp";

const METADATA = PDFName.of("Metadata");

const INFO_CATEGORY: Record<string, FindingCategory> = {
  Author: "Author",
  Creator: "Software",
  Producer: "Software",
  CreationDate: "Timestamp",
  ModDate: "Timestamp",
  Title: "Document",
  Subject: "Document",
  Keywords: "Document",
};

async function load(bytes: Uint8Array): Promise<PDFDocument> {
  if (
    bytes.length < 8 ||
    !(
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    )
  ) {
    throw new MetadataError(
      "This file is not a valid PDF: the %PDF header is missing.",
    );
  }
  try {
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch (err) {
    const name = err instanceof Error ? err.constructor.name : "";
    if (name === "EncryptedPDFError") {
      throw new MetadataError(
        "This PDF is encrypted. Remove the password protection first, then scrub it.",
      );
    }
    throw new MetadataError(
      "This PDF is malformed or damaged and could not be parsed.",
    );
  }
}

function pdfDate(text: string): string {
  const m = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(text);
  if (!m) return text;
  const [, y, mo = "01", d = "01", h = "00", mi = "00", s = "00"] = m;
  return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
}

function objectText(value: PDFObject | undefined): string {
  if (value instanceof PDFString || value instanceof PDFHexString) {
    return value.decodeText();
  }
  if (value instanceof PDFName) return value.decodeText();
  if (value instanceof PDFNumber) return String(value.asNumber());
  return value ? value.toString() : "";
}

function infoDict(doc: PDFDocument): PDFDict | undefined {
  const info = doc.context.trailerInfo.Info;
  if (!info) return undefined;
  return doc.context.lookupMaybe(info, PDFDict);
}

/** Every dictionary in the file that points at an XMP metadata stream. */
function metadataHolders(doc: PDFDocument): PDFDict[] {
  const holders: PDFDict[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const dict = obj instanceof PDFStream ? obj.dict : obj;
    if (dict instanceof PDFDict && dict.has(METADATA)) holders.push(dict);
  }
  return holders;
}

export async function scanPdf(bytes: Uint8Array): Promise<RawScan> {
  const doc = await load(bytes);
  const findings: RawFinding[] = [];
  const containers: RawScan["containers"] = [];
  const info = infoDict(doc);
  if (info) {
    containers.push({ source: "properties", label: "PDF Info dictionary" });
    for (const [key, value] of info.entries()) {
      const name = key.decodeText();
      const text = tidy(objectText(value));
      if (!text) continue;
      findings.push({
        tag: `PDF:${name}`,
        value: INFO_CATEGORY[name] === "Timestamp" ? pdfDate(text) : text,
        category: INFO_CATEGORY[name] ?? "Document",
        source: "properties",
      });
    }
  }
  const holders = metadataHolders(doc);
  if (holders.length > 0) {
    containers.push({ source: "xmp", label: "PDF XMP packet" });
    for (const holder of holders) {
      const stream = doc.context.lookupMaybe(holder.get(METADATA), PDFStream);
      if (!stream) continue;
      const packet = utf8(stream.getContents());
      findings.push(...parseXmp(packet, "xmp", "PDF-XMP"));
    }
  }
  return { findings, containers };
}

export async function stripPdf(
  bytes: Uint8Array,
  policy: RedactionPolicy,
): Promise<Uint8Array> {
  const doc = await load(bytes);
  if (policy.properties) {
    const infoRef = doc.context.trailerInfo.Info;
    if (infoRef instanceof PDFRef) doc.context.delete(infoRef);
    doc.context.trailerInfo.Info = undefined;
  }
  if (policy.xmp) {
    for (const holder of metadataHolders(doc)) {
      const ref = holder.get(METADATA);
      holder.delete(METADATA);
      if (ref instanceof PDFRef) doc.context.delete(ref);
    }
  }
  return doc.save({ useObjectStreams: false, updateFieldAppearances: false });
}
