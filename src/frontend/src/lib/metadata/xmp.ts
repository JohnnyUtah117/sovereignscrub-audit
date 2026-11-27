import { tidy } from "./bytes";
import type { FindingCategory, PolicyKey, RawFinding } from "./types";

interface XmpDef {
  category: FindingCategory;
}

/** Namespaced XMP properties that commonly leak personal or device data. */
const XMP_TAGS: Record<string, XmpDef> = {
  "dc:creator": { category: "Author" },
  "dc:contributor": { category: "Author" },
  "dc:rights": { category: "Author" },
  "dc:title": { category: "Document" },
  "dc:description": { category: "Document" },
  "dc:subject": { category: "Document" },
  "xmp:CreatorTool": { category: "Software" },
  "xmp:CreateDate": { category: "Timestamp" },
  "xmp:ModifyDate": { category: "Timestamp" },
  "xmp:MetadataDate": { category: "Timestamp" },
  "xmpMM:DocumentID": { category: "Document" },
  "xmpMM:InstanceID": { category: "Document" },
  "xmpMM:OriginalDocumentID": { category: "Document" },
  "pdf:Producer": { category: "Software" },
  "pdf:Author": { category: "Author" },
  "photoshop:Credit": { category: "Author" },
  "photoshop:AuthorsPosition": { category: "Author" },
  "photoshop:City": { category: "Location" },
  "photoshop:State": { category: "Location" },
  "photoshop:Country": { category: "Location" },
  "photoshop:DateCreated": { category: "Timestamp" },
  "tiff:Make": { category: "Device" },
  "tiff:Model": { category: "Device" },
  "tiff:Software": { category: "Software" },
  "exif:GPSLatitude": { category: "Location" },
  "exif:GPSLongitude": { category: "Location" },
  "exif:GPSAltitude": { category: "Location" },
  "exif:DateTimeOriginal": { category: "Timestamp" },
  "aux:SerialNumber": { category: "Device" },
  "aux:LensSerialNumber": { category: "Device" },
  "aux:Lens": { category: "Device" },
  "aux:OwnerName": { category: "Author" },
  "xmpRights:Owner": { category: "Author" },
  "Iptc4xmpCore:Location": { category: "Location" },
};

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Extract known properties from an XMP packet using attribute and element forms. */
export function parseXmp(
  xml: string,
  source: PolicyKey = "xmp",
  prefix = "XMP",
): RawFinding[] {
  const out: RawFinding[] = [];
  const seen = new Set<string>();
  const push = (name: string, raw: string, def: XmpDef) => {
    const value = tidy(decodeEntities(raw.replace(/<[^>]+>/g, " ")));
    const tag = `${prefix}:${name}`;
    if (!value || seen.has(`${tag}=${value}`)) return;
    seen.add(`${tag}=${value}`);
    out.push({ tag, value, category: def.category, source });
  };
  for (const [name, def] of Object.entries(XMP_TAGS)) {
    const esc = escapeRe(name);
    const element = new RegExp(
      `<${esc}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc}>`,
      "g",
    );
    for (const m of xml.matchAll(element)) push(name, m[1], def);
    const attr = new RegExp(`\\s${esc}="([^"]*)"`, "g");
    for (const m of xml.matchAll(attr)) push(name, m[1], def);
  }
  return out;
}
