import JSZip from "jszip";
import { tidy } from "./bytes";
import {
  type FindingCategory,
  MetadataError,
  type RawFinding,
  type RawScan,
  type RedactionPolicy,
} from "./types";

const CORE = "docProps/core.xml";
const APP = "docProps/app.xml";
const CUSTOM = "docProps/custom.xml";

const CORE_TAGS: Record<string, FindingCategory> = {
  "dc:creator": "Author",
  "cp:lastModifiedBy": "Author",
  "dcterms:created": "Timestamp",
  "dcterms:modified": "Timestamp",
  "cp:lastPrinted": "Timestamp",
  "cp:revision": "Document",
  "dc:title": "Document",
  "dc:subject": "Document",
  "dc:description": "Document",
  "cp:keywords": "Document",
  "cp:category": "Document",
};

const APP_TAGS: Record<string, FindingCategory> = {
  Company: "Author",
  Manager: "Author",
  Application: "Software",
  AppVersion: "Software",
  Template: "Document",
  TotalTime: "Document",
  HyperlinkBase: "Document",
};

/** Windows drive paths, UNC paths, file:// URLs and Unix home directories. */
export const LOCAL_PATH =
  /(?:(?<![A-Za-z0-9])[A-Za-z]:[\\/][^\s"<>|]*|\\\\[\w.$-]+\\[^\s"<>|]*|file:\/\/\/?[^\s"<>]*|\/(?:Users|home)\/[^\s"<>/]+[^\s"<>]*)/;

const EMPTY_CORE =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"></cp:coreProperties>';
const EMPTY_APP =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"></Properties>';
const EMPTY_CUSTOM =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"></Properties>';

const AUTHOR_ATTR = /\b(w:author|w15:author|w:initials)="[^"]*"/g;

async function open(bytes: Uint8Array): Promise<JSZip> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new MetadataError(
      "This file is not a valid DOCX: it could not be opened as a zip package.",
    );
  }
  if (!zip.file("[Content_Types].xml") || !zip.file("word/document.xml")) {
    throw new MetadataError(
      "This file is not a valid DOCX: the Word document parts are missing.",
    );
  }
  return zip;
}

function decode(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function readTags(
  xml: string,
  tags: Record<string, FindingCategory>,
  prefix: string,
): RawFinding[] {
  const out: RawFinding[] = [];
  for (const [name, category] of Object.entries(tags)) {
    const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(
      xml,
    );
    const value = m ? tidy(decode(m[1].replace(/<[^>]+>/g, " "))) : "";
    if (value) {
      out.push({
        tag: `${prefix}:${name.replace(/^[a-z]+:/, "")}`,
        value,
        category,
        source: "properties",
      });
    }
  }
  return out;
}

function relsTargets(xml: string): { target: string; external: boolean }[] {
  const out: { target: string; external: boolean }[] = [];
  for (const m of xml.matchAll(/<Relationship\b[^>]*>/g)) {
    const target = /\bTarget="([^"]*)"/.exec(m[0]);
    if (!target) continue;
    out.push({
      target: decode(target[1]),
      external: /TargetMode="External"/.test(m[0]),
    });
  }
  return out;
}

function listParts(zip: JSZip, filter: (name: string) => boolean): string[] {
  return Object.keys(zip.files).filter((n) => !zip.files[n].dir && filter(n));
}

export async function scanDocx(bytes: Uint8Array): Promise<RawScan> {
  const zip = await open(bytes);
  const findings: RawFinding[] = [];
  const containers: RawScan["containers"] = [];
  const read = async (name: string) => zip.file(name)?.async("string");

  const core = await read(CORE);
  if (core !== undefined) {
    containers.push({ source: "properties", label: "DOCX core properties" });
    findings.push(...readTags(core, CORE_TAGS, "DOCX"));
  }
  const app = await read(APP);
  if (app !== undefined) {
    containers.push({ source: "properties", label: "DOCX app properties" });
    findings.push(...readTags(app, APP_TAGS, "DOCX-app"));
  }
  const custom = await read(CUSTOM);
  if (custom !== undefined) {
    containers.push({ source: "properties", label: "DOCX custom properties" });
    for (const m of custom.matchAll(
      /<property\b[^>]*\bname="([^"]*)"[^>]*>([\s\S]*?)<\/property>/g,
    )) {
      const value = tidy(decode(m[2].replace(/<[^>]+>/g, " ")));
      if (value) {
        findings.push({
          tag: `DOCX-custom:${decode(m[1])}`,
          value,
          category: "Document",
          source: "properties",
        });
      }
    }
  }

  const rels = listParts(zip, (n) => n.endsWith(".rels"));
  const seenPaths = new Set<string>();
  for (const name of rels) {
    const xml = (await read(name)) ?? "";
    for (const { target } of relsTargets(xml)) {
      if (LOCAL_PATH.test(target) && !seenPaths.has(target)) {
        seenPaths.add(target);
        findings.push({
          tag: "DOCX-rels:Target",
          value: tidy(target),
          category: "Path",
          source: "personal",
        });
      }
    }
  }
  if (seenPaths.size > 0) {
    containers.push({ source: "personal", label: "DOCX relationship targets" });
  }

  const authors = new Set<string>();
  for (const name of listParts(zip, (n) => /^word\/[^/]+\.xml$/.test(n))) {
    const xml = (await read(name)) ?? "";
    for (const m of xml.matchAll(/\b(?:w|w15):author="([^"]*)"/g)) {
      if (m[1]) authors.add(decode(m[1]));
    }
  }
  for (const author of authors) {
    findings.push({
      tag: "DOCX:revisionAuthor",
      value: tidy(author),
      category: "Author",
      source: "personal",
    });
  }
  if (authors.size > 0) {
    containers.push({ source: "personal", label: "Tracked-change authors" });
  }
  return { findings, containers };
}

function basename(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

export async function stripDocx(
  bytes: Uint8Array,
  policy: RedactionPolicy,
): Promise<Uint8Array> {
  const zip = await open(bytes);
  if (policy.properties) {
    if (zip.file(CORE)) zip.file(CORE, EMPTY_CORE);
    if (zip.file(APP)) zip.file(APP, EMPTY_APP);
    if (zip.file(CUSTOM)) zip.file(CUSTOM, EMPTY_CUSTOM);
  }
  if (policy.personal) {
    for (const name of listParts(zip, (n) => n.endsWith(".rels"))) {
      const xml = (await zip.file(name)?.async("string")) ?? "";
      const next = xml.replace(/\bTarget="([^"]*)"/g, (whole, raw: string) => {
        const target = decode(raw);
        if (!LOCAL_PATH.test(target)) return whole;
        return `Target="${basename(target).replace(/[&<>"]/g, "")}"`;
      });
      if (next !== xml) zip.file(name, next);
    }
    for (const name of listParts(zip, (n) => /^word\/[^/]+\.xml$/.test(n))) {
      const xml = (await zip.file(name)?.async("string")) ?? "";
      const next = xml.replace(AUTHOR_ATTR, (_w, attr: string) =>
        attr === "w:initials" ? 'w:initials=""' : `${attr}="Author"`,
      );
      if (next !== xml) zip.file(name, next);
    }
  }
  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}
