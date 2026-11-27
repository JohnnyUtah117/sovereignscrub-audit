import type { Severity } from "@/lib/types";
import { SEVERITY_RANK } from "@/lib/types";
import { LOCAL_PATH, scanDocx, stripDocx } from "./docx";
import { hashFile } from "./hash";
import { scanJpeg, stripJpeg } from "./jpeg";
import { scanPdf, stripPdf } from "./pdf";
import { scanPng, stripPng } from "./png";
import {
  DEFAULT_POLICY,
  FILE_CATEGORY,
  type FileKind,
  type Finding,
  MetadataError,
  type RawScan,
  type RedactionPolicy,
  type ScanReport,
  type ScrubOutput,
} from "./types";

export * from "./types";
export { hashFile } from "./hash";

export const ACCEPTED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png", ".docx"];
export const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.join(",");
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
/** The backend accepts at most 50 stripped tags per certificate. */
export const MAX_COMMIT_TAGS = 50;

const KIND_BY_EXTENSION: Record<string, FileKind> = {
  pdf: "pdf",
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "png",
  docx: "docx",
};

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Throws a MetadataError with a clear message for unsupported or empty files. */
export function validateFile(file: File): FileKind {
  const kind = KIND_BY_EXTENSION[extensionOf(file.name)];
  if (!kind) {
    throw new MetadataError(
      `"${file.name}" is not supported. Use a .pdf, .jpg, .jpeg, .png or .docx file.`,
    );
  }
  if (file.size === 0) {
    throw new MetadataError(`"${file.name}" is empty and cannot be inspected.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new MetadataError(
      `"${file.name}" is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB, the limit for in-browser processing.`,
    );
  }
  return kind;
}

export async function readBytes(file: File): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new MetadataError(`"${file.name}" could not be read from disk.`);
  }
}

function grade(raw: RawScan): ScanReport["findings"] {
  const hasDevice = raw.findings.some(
    (f) => f.category === "Device" || f.category === "Software",
  );
  return raw.findings.map((f, index): Finding => {
    const category = LOCAL_PATH.test(f.value) ? "Path" : f.category;
    let severity: Severity = "low";
    if (
      /(^|:)GPS/.test(f.tag) ||
      /serial/i.test(f.tag) ||
      category === "Path"
    ) {
      severity = "critical";
    } else if (category === "Author") {
      severity = "high";
    } else if (category === "Timestamp" && hasDevice) {
      severity = "high";
    }
    return { ...f, category, severity, id: `f${index}` };
  });
}

export function overallSeverity(findings: Finding[]): Severity {
  return findings.reduce<Severity>(
    (worst, f) =>
      SEVERITY_RANK[f.severity] > SEVERITY_RANK[worst] ? f.severity : worst,
    "low",
  );
}

export async function scanBytes(
  kind: FileKind,
  bytes: Uint8Array,
): Promise<ScanReport> {
  const raw =
    kind === "jpeg"
      ? scanJpeg(bytes)
      : kind === "png"
        ? await scanPng(bytes)
        : kind === "pdf"
          ? await scanPdf(bytes)
          : await scanDocx(bytes);
  const findings = grade(raw);
  return {
    kind,
    fileCategory: FILE_CATEGORY[kind],
    findings,
    containers: raw.containers,
    severity: overallSeverity(findings),
  };
}

/** Strip metadata in the browser and report which tags were removed. */
export async function scrubBytes(
  kind: FileKind,
  bytes: Uint8Array,
  report: ScanReport,
  policy: RedactionPolicy = DEFAULT_POLICY,
): Promise<ScrubOutput> {
  const out =
    kind === "jpeg"
      ? stripJpeg(bytes, policy)
      : kind === "png"
        ? stripPng(bytes, policy)
        : kind === "pdf"
          ? await stripPdf(bytes, policy)
          : await stripDocx(bytes, policy);
  const removed = report.findings.filter((f) => policy[f.source]);
  const names = new Set(removed.map((f) => f.tag));
  const covered = new Set(removed.map((f) => f.source));
  let extra = 0;
  for (const c of report.containers) {
    if (policy[c.source] && !covered.has(c.source)) {
      names.add(c.label);
      extra++;
    }
  }
  return {
    bytes: out,
    strippedTags: Array.from(names).slice(0, MAX_COMMIT_TAGS),
    strippedFieldCount: removed.length + extra,
  };
}

export interface ScrubOutcome {
  fileName: string;
  cleanName: string;
  report: ScanReport;
  cleanBytes: Uint8Array;
  strippedTags: string[];
  strippedFieldCount: number;
  preScrubHash: string;
  postScrubHash: string;
  ipfsCid: string;
}

export function cleanFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot <= 0
    ? `${name}-clean`
    : `${name.slice(0, dot)}-clean${name.slice(dot)}`;
}

/** Full pipeline for one file: scan, scrub, hash before and after, compute the CID. */
export async function processFile(
  file: File,
  policy: RedactionPolicy,
  existing?: { kind: FileKind; bytes: Uint8Array; report: ScanReport },
): Promise<ScrubOutcome> {
  const kind = existing?.kind ?? validateFile(file);
  const bytes = existing?.bytes ?? (await readBytes(file));
  const report = existing?.report ?? (await scanBytes(kind, bytes));
  const scrubbed = await scrubBytes(kind, bytes, report, policy);
  const pre = await hashFile(bytes);
  const post = await hashFile(scrubbed.bytes);
  return {
    fileName: file.name,
    cleanName: cleanFileName(file.name),
    report,
    cleanBytes: scrubbed.bytes,
    strippedTags: scrubbed.strippedTags,
    strippedFieldCount: scrubbed.strippedFieldCount,
    preScrubHash: pre.hex,
    postScrubHash: post.hex,
    ipfsCid: post.cid,
  };
}

/** Trigger an immediate browser download of the cleaned bytes. */
export function downloadBytes(bytes: Uint8Array, name: string, mime: string) {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const MIME_BY_KIND: Record<FileKind, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
