const UTF8 = new TextDecoder("utf-8", { fatal: false });
const LATIN1 = new TextDecoder("latin1");

export function utf8(bytes: Uint8Array): string {
  return UTF8.decode(bytes);
}

export function latin1(bytes: Uint8Array): string {
  return LATIN1.decode(bytes);
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function startsWithAscii(
  bytes: Uint8Array,
  text: string,
  offset = 0,
): boolean {
  if (offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

/** Index of the first zero byte at or after `from`, or -1. */
export function indexOfZero(bytes: Uint8Array, from = 0): number {
  for (let i = from; i < bytes.length; i++) {
    if (bytes[i] === 0) return i;
  }
  return -1;
}

/** Inflate zlib/deflate bytes with the browser DecompressionStream. */
export async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Remove NUL characters anywhere in a string. */
export function stripNul(text: string): string {
  return text.split("\0").join("");
}

/** Collapse whitespace and cap a value so it stays readable in the UI. */
export function tidy(text: string, max = 240): string {
  const clean = stripNul(text).replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}
