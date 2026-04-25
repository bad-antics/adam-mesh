/**
 * Content-addressed identifier (CID) generator.
 *
 * Real CIDv1 needs multihash + multibase + dag-pb/raw codec wiring. For the
 * MVP we generate a deterministic, multibase-compatible-looking identifier
 * from a SHA-256 of the canonical event payload. This is forward-compatible:
 * we can swap the implementation for `multiformats` later without changing
 * any caller — the field stays `cid:<string>`.
 */
const enc = new TextEncoder();

export async function cidFor(payload: string): Promise<string> {
  const buf = enc.encode(payload);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  const bytes = new Uint8Array(hash);
  // base32 (lower) without padding, prefixed `bafy` to evoke CIDv1-dag-pb.
  const ALPH = "abcdefghijklmnopqrstuvwxyz234567";
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPH[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPH[(value << (5 - bits)) & 31];
  return `cid:bafy${out.slice(0, 52)}`;
}
