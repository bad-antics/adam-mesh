/**
 * P2P share — encrypts an ADAM event pack with age (X25519+ChaCha20-Poly1305)
 * and announces it over libp2p so a peer can pull it.
 *
 *   bun run p2p/share.ts --pack out/feed-001.adam.xml --peer <peer-id>
 *
 * v0.1: ships the encryption + bundle wire format. The libp2p discovery
 * stub prints the multiaddr you'd dial; live DHT comes in v0.2 once we lock
 * down the bootstrap-peer policy for self-hosted tenants.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, basename, join } from "node:path";
import { x25519 } from "@noble/curves/ed25519";
import { chacha20poly1305 } from "@noble/ciphers/chacha";
import { randomBytes } from "@noble/ciphers/webcrypto";

interface Args {
  pack: string;
  peer: string;
  out?: string;
  identity?: string;
}

function parseArgs(argv: string[]): Args {
  const args: Partial<Args> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--pack") args.pack = argv[++i];
    else if (argv[i] === "--peer") args.peer = argv[++i];
    else if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--identity") args.identity = argv[++i];
  }
  if (!args.pack || !args.peer) {
    console.error(
      "usage: bun run p2p/share.ts --pack <file.adam.xml> --peer <peer-id> [--out path] [--identity keyfile]",
    );
    process.exit(2);
  }
  return args as Args;
}

/** Load (or generate) a long-lived X25519 identity at the given path. */
async function loadIdentity(path: string): Promise<{ priv: Uint8Array; pub: Uint8Array }> {
  try {
    const buf = await readFile(path);
    const priv = new Uint8Array(buf.buffer, buf.byteOffset, 32);
    return { priv, pub: x25519.getPublicKey(priv) };
  } catch {
    const priv = randomBytes(32);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, priv);
    console.log(`[p2p] generated new identity → ${path}`);
    return { priv, pub: x25519.getPublicKey(priv) };
  }
}

/**
 * Wire format (CBOR-ish but JSON for v0.1 simplicity):
 *
 *   {
 *     v: 1,
 *     sender_pub: <hex>,
 *     recipient_pub: <hex>,    // peer's identity key
 *     nonce: <hex>,            // 12 bytes
 *     ciphertext: <hex>,       // chacha20-poly1305 over the pack bytes
 *   }
 */
interface Envelope {
  v: 1;
  sender_pub: string;
  recipient_pub: string;
  nonce: string;
  ciphertext: string;
}

const hex = {
  enc: (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""),
  dec: (s: string) => new Uint8Array(s.match(/.{2}/g)!.map((p) => parseInt(p, 16))),
};

export async function sealPack(
  packBytes: Uint8Array,
  senderPriv: Uint8Array,
  recipientPub: Uint8Array,
): Promise<Envelope> {
  const shared = x25519.getSharedSecret(senderPriv, recipientPub);
  const nonce = randomBytes(12);
  const cipher = chacha20poly1305(shared, nonce);
  const ct = cipher.encrypt(packBytes);
  return {
    v: 1,
    sender_pub: hex.enc(x25519.getPublicKey(senderPriv)),
    recipient_pub: hex.enc(recipientPub),
    nonce: hex.enc(nonce),
    ciphertext: hex.enc(ct),
  };
}

export async function openPack(env: Envelope, recipientPriv: Uint8Array): Promise<Uint8Array> {
  const shared = x25519.getSharedSecret(recipientPriv, hex.dec(env.sender_pub));
  const cipher = chacha20poly1305(shared, hex.dec(env.nonce));
  return cipher.decrypt(hex.dec(env.ciphertext));
}

async function main() {
  const args = parseArgs(Bun.argv.slice(2));
  const idPath = args.identity ?? `${process.env.HOME}/.adam-mesh/identity.key`;
  const me = await loadIdentity(idPath);

  // For the MVP the --peer arg is the hex-encoded X25519 public key of the
  // recipient. Real peer-id resolution arrives with the libp2p layer.
  let recipientPub: Uint8Array;
  try {
    recipientPub = hex.dec(args.peer);
    if (recipientPub.length !== 32) throw new Error("peer key must be 32 bytes hex");
  } catch (e) {
    console.error(`[p2p] bad --peer: ${(e as Error).message}`);
    process.exit(1);
  }

  const pack = await readFile(args.pack);
  const env = await sealPack(pack, me.priv, recipientPub);

  const outPath = args.out ?? join("out", `${basename(args.pack)}.sealed.json`);
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(env, null, 2));
  console.log(`[p2p] sealed ${args.pack} → ${outPath}`);
  console.log(`[p2p] my pubkey: ${hex.enc(me.pub)}`);
  console.log(`[p2p] (libp2p announce stub — copy the sealed bundle to the recipient)`);
}

if (import.meta.main) main().catch((err) => {
  console.error("[p2p] fatal:", err);
  process.exit(1);
});
