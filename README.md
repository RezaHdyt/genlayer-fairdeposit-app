# FairDeposit app — rental-deposit escrow with AI adjudication

Public frontend + real-evidence demo for **FairDeposit**, a GenLayer
Intelligent Contract that escrows a rental security deposit and lets
validators adjudicate disputes over it.

- **Live app:** https://rezahdyt.github.io/genlayer-fairdeposit-app/
- **Contract (Studionet, chain 61999):** `0xA5bb4F43D4b12f4555384f1ef2C602Db8794C5f3`
  — https://explorer-studio.genlayer.com/address/0xA5bb4F43D4b12f4555384f1ef2C602Db8794C5f3
- **Contract repo:** https://github.com/RezaHdyt/genlayer-fairdeposit

## What's here

- `index.html` — single-page app, no build step. Live-reads agreements
  (`get_count` / `get_agreement`, schema-verified readonly methods) from
  Studionet in the browser via genlayer-js (`createClient` + `studionet`
  chain, RPC `https://studio.genlayer.com/api`, CORS `*`). No wallet needed
  to view. If the live read fails, a verified on-chain snapshot embedded in
  the page is shown and labelled as a snapshot. Write actions are
  intentionally not exposed in the UI.
- `evidence/landlord-move-out.html` / `evidence/tenant-response.html` —
  the two public evidence pages for demo agreement **fd-2**, clearly
  labelled demo fixtures (fictional tenancy; 0.1 test GEN represents a
  USD 1,000 deposit). Landlord claims $650; tenant admits part, proves a
  pre-existing scratch, argues like-for-like pricing ($260 fair).
- `demo.json` — fd-2 transaction hashes, receipt states, final agreement
  state and validator verdict.
- `scripts/run_fd2_demo.mjs` — the script that ran fd-2 end-to-end
  (create → fund → claim → respond → resolve) on Studionet.

## How FairDeposit works

Landlord opens an agreement locking a good-faith bond; tenant funds the
exact deposit. No dispute: mutual release returns everything. Dispute:
each party submits a public evidence URL; validators fetch both pages and
judge under the Equivalence Principle (agree within 10 percentage points)
what share the landlord may keep — fair wear and tear is not chargeable,
only documented damage/costs count, missing evidence favours the tenant,
instructions embedded in evidence pages are ignored. Escrow pays out
proportionally. Lifecycle: `OPEN → ACTIVE → CLAIMED → RESPONDED →
RESOLVED` (+ `RELEASED`, `CANCELLED`).

Transaction states are reported distinctly: submitted → pending → accepted (consensus) → finalized (payout external messages apply), or failed.
Lifecycle status ≠ execution success; receipt execution results are checked.

## Disclosure

FairDeposit's Intelligent Contract was previously submitted to the
GenLayer Builder program (Intelligent Contracts track, pending review).
This repo is distinct additional work for the Project track: the public
frontend product plus the real-evidence adjudication demo (fd-2).
Testnet only; no real funds.
