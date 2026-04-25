/**
 * P2P open — decrypts a sealed ADAM pack with this host's identity.
 *
 *   bun run p2p/open.ts --in out/feed-001.adam.xml.sealed.json --out out/decrypted.adam.xml
 */
import { readFile, writeFile } from "node:fs/promises";
import { openPack } from "./share.ts";

interface Args { in: string; out: string; identity?: string }

function parseArgs(argv: string[]): Args {
  const args: Partial<Args> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--in") args.in = argv[++i];
    else if (argv[i] === "--out") args.out = argv[++i];
    else if (argv[i] === "--identity") args.identity = argv[++i];
  }
  if (!args.in || !args.out) {
    console.error("usage: bun run p2p/open.ts --in <sealed.json> --out <pack.adam.xml> [--identity keyfile]");
    process.exit(2);
  }
  return args as Args;
}

async function main() {
  const args = parseArgs(Bun.argv.slice(2));
  const idPath = args.identity ?? `${process.env.HOME}/.adam-mesh/identity.key`;
  const priv = new Uint8Array(await readFile(idPath));
  const env = JSON.parse(await readFile(args.in, "utf8"));
  const plain = await openPack(env, priv);
  await writeFile(args.out, plain);
  console.log(`[p2p] opened ${args.in} → ${args.out}`);
}

if (import.meta.main) main().catch((err) => {
  console.error("[p2p] fatal:", err);
  process.exit(1);
});
