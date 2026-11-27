const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

function toBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
}

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", toBuffer(bytes));
  return new Uint8Array(digest);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  return toHex(await sha256(bytes));
}

/** RFC 4648 base32, lowercase, no padding. */
export function base32Lower(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

/**
 * IPFS CIDv1: version 0x01, raw codec 0x55, sha2-256 multihash (0x12 0x20),
 * multibase base32 lowercase (prefix "b").
 */
export function cidV1Raw(digest: Uint8Array): string {
  const prefix = new Uint8Array([0x01, 0x55, 0x12, 0x20]);
  const full = new Uint8Array(prefix.length + digest.length);
  full.set(prefix, 0);
  full.set(digest, prefix.length);
  return `b${base32Lower(full)}`;
}

export interface FileHashes {
  hex: string;
  cid: string;
}

export async function hashFile(bytes: Uint8Array): Promise<FileHashes> {
  const digest = await sha256(bytes);
  return { hex: toHex(digest), cid: cidV1Raw(digest) };
}
