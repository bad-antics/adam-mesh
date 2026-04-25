# ADAM Mesh

> **A**ggregated **D**ata & **A**sset **M**ediator
>
> Geo-aware intelligence calendar with an ML enrichment core and a P2P
> distribution backbone. Crawls feeds, normalises them through the **ADAM
> Protocol** (XML → semantic HTML), and shares the resulting evidence packs
> peer-to-peer with end-to-end encryption.

```
 ┌─────────────┐   ┌─────────────┐   ┌──────────────┐   ┌──────────────┐
 │  Crawlers   │──▶│  ADAM-XML   │──▶│  Transform   │──▶│   Web / App  │
 │  (Bun)      │   │  canonical  │   │  (XSLT)      │   │  (Tauri/Bun) │
 └─────────────┘   └──────┬──────┘   └──────────────┘   └──────┬───────┘
                          │                                    │
                   ┌──────▼──────┐                       ┌─────▼──────┐
                   │ ML enrich   │                       │  libp2p    │
                   │ (Java/ONNX) │                       │  + age enc │
                   └─────────────┘                       └────────────┘
```

## What it is

A **B2B platform** that gives an organisation one calendar / one map / one
search bar across every feed they care about — RSS, Atom, sitemaps, iCal,
JSON-LD, OPDS — with an ML layer that classifies, summarises, and flags
anomalies, and a peer-to-peer distribution layer so customers share evidence
without ever uploading to a third-party cloud.

Built for verticals where **data residency, offline operation, and source
protection** are hard requirements:

- Threat-intel ISACs (TLP\:AMBER cannot leave member org)
- OSINT / journalism bureaux (source protection)
- Field engineering (offline-first sync over LAN)
- Logistics ops (private route intel between fleet nodes)

## Why "best way possible" choices

| Concern | Choice | Reason |
|---|---|---|
| Browser surface | TypeScript + WebAssembly | Universal, no plugin |
| Native shell | Tauri (Rust + WebView) | 6 MB binaries, signed updates |
| Server / crawler | Bun | Single-binary, fast TS runtime, native fetch |
| ML core | **Java 21 + DJL/ONNX** | Lucene, Tika, Tribuo, JVM warm-loop performance |
| Map | **MapLibre GL** + custom WebGL2 shader | No Google TOS lock-in for resale |
| Calendar / store | SQLite + spatialite | Zero-config, embeddable, geo-indexed |
| Transport | libp2p (WebRTC + WebTransport) | Works in browser AND native |
| Encryption | age (X25519) at-rest, Noise in transit | Modern, audited, simple |
| Content addressing | CIDv1 (IPFS-style) | Free dedup + integrity |

## Repository layout

```
adam-mesh/
├── schema/         ADAM Protocol XSD + examples
├── transform/      XSLT 3.0 transforms (ADAM-XML → HTML5)
├── crawler/        Bun TypeScript crawler + format adapters
├── web/            Browser UI (calendar + map + feed)
├── ml-service/     Java 21 ML enrichment service (gRPC)
├── p2p/            libp2p + age encryption module
└── .github/        CI
```

## Quickstart

```bash
# 1. Install
make install                 # bun install + gradle wrapper

# 2. Crawl a sample feed → ADAM-XML
make crawl URL=https://feeds.bbci.co.uk/news/rss.xml

# 3. Transform to HTML and view
make transform IN=out/feed-001.adam.xml
open out/feed-001.html

# 4. Boot the web UI (loads ./out/*.adam.xml)
make web                     # http://localhost:5173

# 5. (optional) Boot the ML service
make ml                      # gRPC on :50051

# 6. (optional) Share an event pack peer-to-peer
make share PACK=out/feed-001.adam.xml PEER=<peer-id>
```

## ADAM Protocol (the XML→HTML core)

Every crawled item is normalised into `adam.xsd`:

```xml
<adam xmlns="https://adam-mesh.dev/proto/v1">
  <event id="cid:bafy...">
    <when start="2026-04-25T14:00Z" end="2026-04-25T16:00Z"/>
    <where lat="40.7128" lon="-74.0060" geohash="dr5regw"/>
    <topic>threat-intel</topic>
    <topic>ransomware</topic>
    <title>Conti variant observed in NA-East</title>
    <body type="text/markdown">...</body>
    <source uri="https://example.com/post/123" license="CC-BY-4.0"/>
    <enrichment from="ml:classify@v0.3" confidence="0.91"/>
  </event>
</adam>
```

The `transform/adam-to-html.xsl` pass converts that to semantic HTML5 with
microdata, suitable for direct embedding in the web UI **or** as a static
share-pack served from any CDN.

## Licensing

- **Open core (this repo):** Apache-2.0 — schema, transforms, crawler,
  reference Java ML service, libp2p module
- **Commercial add-ons (separate):** federation server, multi-tenant control
  plane, signed update channel, SOC-2 evidence pack — sold per-seat

## Status

Pre-alpha. Schema is stable. Crawler ships RSS/Atom/iCal adapters today.
ML service is a working stub (echo classifier). P2P layer is libp2p reference
node; encryption layer is age round-trip only — no key management UX yet.

## Author

[bad-antics](https://github.com/bad-antics) · part of the
[Lateralus](https://lateralus.dev) ecosystem.
