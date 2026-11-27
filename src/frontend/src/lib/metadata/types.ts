import type { Severity } from "@/lib/types";

export type FileKind = "jpeg" | "png" | "pdf" | "docx";

/** What kind of information a finding leaks. */
export type FindingCategory =
  | "Location"
  | "Device"
  | "Author"
  | "Timestamp"
  | "Software"
  | "Path"
  | "Document"
  | "Embedded";

/** Container families a redaction policy can switch on or off. */
export type PolicyKey =
  | "exif"
  | "xmp"
  | "iptc"
  | "text"
  | "properties"
  | "personal";

export type RedactionPolicy = Record<PolicyKey, boolean>;

export const POLICY_KEYS: readonly PolicyKey[] = [
  "exif",
  "xmp",
  "iptc",
  "text",
  "properties",
  "personal",
];

export const POLICY_LABELS: Record<PolicyKey, { label: string; hint: string }> =
  {
    exif: { label: "EXIF", hint: "Camera, GPS and timestamps in JPEG and PNG" },
    xmp: { label: "XMP", hint: "XMP packets in images and PDFs" },
    iptc: { label: "IPTC", hint: "Photo-agency captions and bylines" },
    text: {
      label: "Text and comments",
      hint: "JPEG comments, PNG text and time chunks",
    },
    properties: {
      label: "Document properties",
      hint: "PDF Info dictionary, DOCX core, app and custom properties",
    },
    personal: {
      label: "Personal data and paths",
      hint: "Local paths in relationships, tracked-change authors",
    },
  };

export const DEFAULT_POLICY: RedactionPolicy = {
  exif: true,
  xmp: true,
  iptc: true,
  text: true,
  properties: true,
  personal: true,
};

export interface Finding {
  /** Stable id within a report. */
  id: string;
  /** Namespaced tag name such as `EXIF:Make` or `PDF:Author`. */
  tag: string;
  value: string;
  category: FindingCategory;
  severity: Severity;
  source: PolicyKey;
}

/** A metadata container present in the file, even when nothing could be parsed from it. */
export interface Container {
  source: PolicyKey;
  label: string;
}

export interface ScanReport {
  kind: FileKind;
  /** Human readable file category committed with the certificate. */
  fileCategory: string;
  findings: Finding[];
  containers: Container[];
  severity: Severity;
}

export interface ScrubOutput {
  bytes: Uint8Array;
  /** Unique tag names that were removed. */
  strippedTags: string[];
  strippedFieldCount: number;
}

/** Raw finding before id and severity are assigned. */
export type RawFinding = Omit<Finding, "id" | "severity">;

/** Scan result before severity grading. */
export interface RawScan {
  findings: RawFinding[];
  containers: Container[];
}

/** A user-facing parsing or validation failure. */
export class MetadataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetadataError";
  }
}

export const FILE_CATEGORY: Record<FileKind, string> = {
  jpeg: "JPEG image",
  png: "PNG image",
  pdf: "PDF document",
  docx: "Word document (DOCX)",
};
