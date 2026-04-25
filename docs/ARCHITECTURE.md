# Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                            Tenant boundary                            │
│                                                                       │
│  ┌──────────┐    ┌───────────┐     ┌──────────────┐    ┌──────────┐  │
│  │ Crawler  │───▶│ ADAM-XML  │────▶│  ML service  │───▶│  Store   │  │
│  │  (Bun)   │    │  store    │     │  (Java/Vertx)│    │ (sqlite) │  │
│  └────┬─────┘    └─────┬─────┘     └──────────────┘    └────┬─────┘  │
│       │                │                                     │        │
│       │                ▼                                     │        │
│       │        ┌───────────────┐                             │        │
│       │        │ XSL transform │                             │        │
│       │        │ (HTML render) │                             │        │
│       │        └───────┬───────┘                             │        │
│       │                ▼                                     │        │
│       │        ┌───────────────┐         ┌──────────────┐    │        │
│       └───────▶│   Web UI      │◀────────│   P2P share  │◀───┘        │
│                │ (calendar +   │         │ (libp2p+age) │             │
│                │  map + feed)  │         └──────┬───────┘             │
│                └───────────────┘                │                     │
│                                                 │                     │
└─────────────────────────────────────────────────┼─────────────────────┘
                                                  │ (encrypted)
                                                  ▼
                                          Other tenant peers
```

## Component contracts

### 1. Crawler (Bun)

- **Input:** feed URL
- **Output:** `out/feed-NNN.adam.xml`
- **Adapter contract:** [crawler/adapters/adapter.ts](../crawler/adapters/adapter.ts)
- **Add a new format:** drop a file in [crawler/adapters/](../crawler/adapters/) implementing `Adapter`, register it in [crawler/index.ts](../crawler/index.ts).

### 2. ADAM Protocol (XML)

- **Schema:** [schema/adam.xsd](../schema/adam.xsd) — semver stable
- **Examples:** [schema/examples/](../schema/examples/)
- **Versioning:** breaking changes bump `version="X.Y"` on the root element

### 3. Transform (XSLT 3.0)

- **Canonical:** [transform/adam-to-html.xsl](../transform/adam-to-html.xsl)
- **Runtime alternative:** pure-TS [crawler/transform.ts](../crawler/transform.ts) (zero-WASM)
- **Output:** semantic HTML5 with schema.org microdata

### 4. ML service (Java 21 + Vertx)

- **HTTP:** `POST /classify` → `{ label, confidence, summary }`
- **Replace classifier:** edit `Classifier.classify()` body — wire format is the contract.
- **Protocol upgrade path:** v0.2 swaps HTTP/JSON for gRPC; clients call through `crawler/enrich.ts` so the swap is local.

### 5. P2P (libp2p + age)

- **Identity:** long-lived X25519 keypair at `~/.adam-mesh/identity.key`
- **Wire format:** see `Envelope` in [p2p/share.ts](../p2p/share.ts) — version-tagged
- **v0.1:** sealed-bundle round-trip + identity gen
- **v0.2:** libp2p discovery, content addressing, DHT

## Trust boundaries

| Boundary | Threat | Mitigation |
|---|---|---|
| Crawler ↔ external feed | malicious payload | XML parser without entity expansion; size/timeout limits |
| Crawler ↔ ML service | poisoned input | service runs in tenant; classify is read-only |
| Web UI ↔ user | XSS via feed body | all body content rendered via `esc()`; never `innerHTML` raw |
| P2P ↔ remote peer | impersonation | sender pubkey embedded; recipient verifies |
| P2P ↔ remote peer | replay | (v0.2) per-bundle nonce + timestamp window |

## Scaling notes (commercial)

- **Per-tenant single-binary:** one Bun + one JVM + one libp2p node — runs on a single VM.
- **Federated tier:** introduce content-addressed mirror peers per region; ADAM-XML files fan out via libp2p gossipsub.
- **Air-gap mode:** export sealed bundles to USB; same wire format works offline.
