import { tidy } from "./bytes";
import type { FindingCategory, RawFinding } from "./types";

interface TagDef {
  name: string;
  category: FindingCategory;
}

const IFD0: Record<number, TagDef> = {
  270: { name: "ImageDescription", category: "Document" },
  271: { name: "Make", category: "Device" },
  272: { name: "Model", category: "Device" },
  305: { name: "Software", category: "Software" },
  306: { name: "DateTime", category: "Timestamp" },
  315: { name: "Artist", category: "Author" },
  33432: { name: "Copyright", category: "Author" },
  40091: { name: "XPTitle", category: "Document" },
  40092: { name: "XPComment", category: "Document" },
  40093: { name: "XPAuthor", category: "Author" },
  50735: { name: "CameraSerialNumber", category: "Device" },
};

const EXIF_IFD: Record<number, TagDef> = {
  36867: { name: "DateTimeOriginal", category: "Timestamp" },
  36868: { name: "DateTimeDigitized", category: "Timestamp" },
  37510: { name: "UserComment", category: "Document" },
  42016: { name: "ImageUniqueID", category: "Device" },
  42032: { name: "CameraOwnerName", category: "Author" },
  42033: { name: "BodySerialNumber", category: "Device" },
  42035: { name: "LensMake", category: "Device" },
  42036: { name: "LensModel", category: "Device" },
  42037: { name: "LensSerialNumber", category: "Device" },
};

const GPS_IFD: Record<number, string> = {
  1: "GPSLatitudeRef",
  2: "GPSLatitude",
  3: "GPSLongitudeRef",
  4: "GPSLongitude",
  5: "GPSAltitudeRef",
  6: "GPSAltitude",
  7: "GPSTimeStamp",
  29: "GPSDateStamp",
};

const TYPE_SIZE: Record<number, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 4,
  5: 8,
  6: 1,
  7: 1,
  8: 2,
  9: 4,
  10: 8,
  11: 4,
  12: 8,
};

type Raw = string | number[];

class TiffReader {
  readonly view: DataView;
  readonly le: boolean;

  constructor(private readonly data: Uint8Array) {
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    this.le = data[0] === 0x49;
  }

  u16(o: number): number {
    return this.view.getUint16(o, this.le);
  }
  u32(o: number): number {
    return this.view.getUint32(o, this.le);
  }

  /** Read one IFD entry value as text or numbers. */
  value(entry: number): Raw {
    const type = this.u16(entry + 2);
    const count = this.u32(entry + 4);
    const size = (TYPE_SIZE[type] ?? 1) * count;
    if (size > this.data.length) return "";
    const at = size <= 4 ? entry + 8 : this.u32(entry + 8);
    if (at + size > this.data.length) return "";
    if (type === 2 || type === 7) {
      const slice = this.data.subarray(at, at + size);
      return new TextDecoder("utf-8").decode(slice).split("\0").join("");
    }
    const out: number[] = [];
    for (let i = 0; i < Math.min(count, 64); i++) {
      if (type === 3) out.push(this.u16(at + i * 2));
      else if (type === 4) out.push(this.u32(at + i * 4));
      else if (type === 9) out.push(this.view.getInt32(at + i * 4, this.le));
      else if (type === 5 || type === 10) {
        const den = this.u32(at + i * 8 + 4);
        const num =
          type === 5
            ? this.u32(at + i * 8)
            : this.view.getInt32(at + i * 8, this.le);
        out.push(den === 0 ? 0 : num / den);
      } else out.push(this.data[at + i]);
    }
    if (type === 1 && this.u16(entry) >= 0x9c00) {
      return new TextDecoder("utf-16le")
        .decode(this.data.subarray(at, at + size))
        .split("\0")
        .join("");
    }
    return out;
  }

  entries(ifd: number): number[] {
    if (ifd + 2 > this.data.length) return [];
    const n = Math.min(this.u16(ifd), 512);
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      const entry = ifd + 2 + i * 12;
      if (entry + 12 > this.data.length) break;
      out.push(entry);
    }
    return out;
  }
}

function asText(raw: Raw): string {
  return typeof raw === "string" ? raw : raw.join(", ");
}

function dms(raw: Raw): number | null {
  if (typeof raw === "string" || raw.length < 3) return null;
  return raw[0] + raw[1] / 60 + raw[2] / 3600;
}

function readGps(r: TiffReader, ifd: number, out: RawFinding[]) {
  const values = new Map<number, Raw>();
  for (const entry of r.entries(ifd)) values.set(r.u16(entry), r.value(entry));
  const coord = (tag: number, refTag: number, label: string) => {
    const deg = dms(values.get(tag) ?? "");
    if (deg === null) return;
    const ref = asText(values.get(refTag) ?? "").trim();
    out.push({
      tag: `EXIF:${label}`,
      value: `${deg.toFixed(6)}° ${ref}`.trim(),
      category: "Location",
      source: "exif",
    });
  };
  coord(2, 1, "GPSLatitude");
  coord(4, 3, "GPSLongitude");
  for (const [tag, name] of Object.entries(GPS_IFD)) {
    const id = Number(tag);
    if ([1, 2, 3, 4].includes(id)) continue;
    const raw = values.get(id);
    if (raw === undefined || asText(raw) === "") continue;
    out.push({
      tag: `EXIF:${name}`,
      value: tidy(asText(raw)),
      category: "Location",
      source: "exif",
    });
  }
}

/** Parse a TIFF block (the payload of a JPEG Exif segment or PNG eXIf chunk). */
export function parseExif(tiff: Uint8Array): RawFinding[] {
  const out: RawFinding[] = [];
  if (tiff.length < 8) return out;
  const isLe = tiff[0] === 0x49 && tiff[1] === 0x49;
  const isBe = tiff[0] === 0x4d && tiff[1] === 0x4d;
  if (!isLe && !isBe) return out;
  try {
    const r = new TiffReader(tiff);
    const walk = (ifd: number, defs: Record<number, TagDef>, depth: number) => {
      for (const entry of r.entries(ifd)) {
        const tag = r.u16(entry);
        if (tag === 0x8769 && depth < 2) {
          walk(r.u32(entry + 8), EXIF_IFD, depth + 1);
        } else if (tag === 0x8825 && depth < 2) {
          readGps(r, r.u32(entry + 8), out);
        } else if (tag === 0x927c) {
          out.push({
            tag: "EXIF:MakerNote",
            value: "Vendor-specific binary block",
            category: "Device",
            source: "exif",
          });
        } else if (defs[tag]) {
          const text = tidy(asText(r.value(entry)));
          if (text) {
            out.push({
              tag: `EXIF:${defs[tag].name}`,
              value: text,
              category: defs[tag].category,
              source: "exif",
            });
          }
        }
      }
    };
    walk(r.u32(4), IFD0, 0);
  } catch {
    // A truncated EXIF block still yields everything parsed before the fault.
  }
  return out;
}
