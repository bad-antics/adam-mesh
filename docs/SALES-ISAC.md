# Sales sheet — ADAM Mesh for ISACs

> **The intelligence-sharing platform that never asks a member to upload TLP\:AMBER to your cloud.**

## The problem

ISAC members generate high-value intel daily. Sharing it through portals, email lists, or Slack means **either** (a) it lands in a vendor's cloud, breaking TLP, **or** (b) it stays siloed and rots. Existing MISP deployments solve part of the problem but require central infrastructure your members must trust.

## The product

**ADAM Mesh** is a per-member appliance (or VM, or container) that:

1. **Crawls** every feed your member subscribes to — RSS, Atom, sitemaps, iCal, MISP feeds, OPDS catalogues — and normalises them into one canonical schema (the ADAM Protocol).
2. **Enriches** each item with a local ML pass (classification, summarisation, anomaly flagging) running entirely inside the member's environment.
3. **Distributes** evidence packs **peer-to-peer**, end-to-end encrypted with X25519 + ChaCha20-Poly1305. Each pack is content-addressed; members deduplicate automatically.
4. **Visualises** everything on one dashboard: calendar (when), map (where), and feed (what), with the same artistic dark-mode look across browser, native app, and air-gapped HTML export.

## Why the ISAC director cares

| Pain | Fix |
|---|---|
| "TLP\:AMBER cannot leave member-org boundaries." | Every byte stays inside member tenant. P2P transport never touches a third-party server. |
| "Members can't agree on a central platform." | No central platform required. Discovery is opt-in; air-gap mode works without internet. |
| "Onboarding a new member takes weeks." | One installer (`make install`), one identity key, one peer-add command. |
| "We're sued every time a member's data leaks." | Source code under Apache-2.0; commercial support contract carries the warranty. |

## Why the analyst cares

- One inbox across all subscribed feeds
- Geo-pin every report on a map
- ML auto-tags ransomware vs phishing vs vuln vs route-disruption
- Right-click → "share with peer" → encrypted bundle, done
- Works offline; sync when back on the network

## Pricing

| Tier | Price | Includes |
|---|---|---|
| Open core | $0 | Apache-2.0 — crawler, schema, transforms, reference ML, P2P |
| Standard | **$24,000 / year** per ISAC | Federation server, member directory, signed update channel, 4-hour-response support |
| Enterprise | **$80,000 / year** per ISAC | Above + SOC-2 evidence pack, SAML/OIDC sign-on, custom adapters, on-call |

(Member appliances themselves are free under open core. The ISAC pays for the federation tier.)

## Pilot offer

**6 months free**, full enterprise tier, in exchange for:

- A logo and a one-page case study after month 4
- A bi-weekly 30-minute design call
- Commitment to onboard at least 10 members in the pilot window

## Who built this

Part of the **Lateralus** ecosystem — same team behind NullSec Linux, Marshall Browser, BlackFlag, and the Julia security suite. 81 merged PRs upstream into `Awesome-Hacking`, `awesome-pentest`, `awesome-flipperzero`, and others. [github.com/bad-antics](https://github.com/bad-antics)

## Next step

```
git clone https://github.com/bad-antics/adam-mesh
cd adam-mesh && make install && make crawl URL=https://your-isac.example/feed.rss
```

Or email **pilot@adam-mesh.dev** for a managed-trial appliance.
