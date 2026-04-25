/**
 * P2P round-trip test — seal + open with a freshly generated identity pair.
 */
import { describe, expect, test } from "bun:test";
import { x25519 } from "@noble/curves/ed25519";
import { randomBytes } from "@noble/ciphers/webcrypto";
import { sealPack, openPack } from "../p2p/share.ts";

describe("p2p", () => {
  test("seal/open round-trips a payload", async () => {
    const aliceP = randomBytes(32);
    const bobP   = randomBytes(32);
    const bobPub = x25519.getPublicKey(bobP);

    const payload = new TextEncoder().encode("<adam>top secret</adam>");
    const env = await sealPack(payload, aliceP, bobPub);

    const opened = await openPack(env, bobP);
    expect(new TextDecoder().decode(opened)).toBe("<adam>top secret</adam>");
  });

  test("wrong recipient cannot open", async () => {
    const aliceP = randomBytes(32);
    const bobP   = randomBytes(32);
    const malP   = randomBytes(32);
    const bobPub = x25519.getPublicKey(bobP);

    const env = await sealPack(new TextEncoder().encode("hi"), aliceP, bobPub);
    await expect(openPack(env, malP)).rejects.toThrow();
  });
});
