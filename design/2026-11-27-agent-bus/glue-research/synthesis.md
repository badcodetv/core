# Agent communication glue: synthesis of 20 research lanes (4 Dec 2026)

Grades are carried over from the briefs: **[sourced]** has a URL, **[inferred]** is reasoning from sources, **[guess]** is a guess.
I did no new research and wrote no files.

## 1. Verdict

1. **The gap is real as a combination.** Nobody was found shipping typed pub/sub channels, `user:<pubkey>` inboxes, tiered proof, signed delivery receipts and no coin together. [inferred, rivals lane]
2. **Demand is the weak part.** Agent messaging is busy inside one company and almost absent between companies. Real x402 volume is about $28-40k a day, and an Ask HN thread on A2A shows no clear cross-company production use. [sourced: https://forkast.news/half-of-x402s-transaction-volume-is-artificial-the-infrastructure-layer-keeps-building-anyway/ ; https://hn.svelte.dev/item/48582679]
3. **Message transport is solved.** What is missing is trust: who is this agent, did my message arrive, can I prove it later, can I safely read a stranger's post. Sell that, not messaging. [inferred, demand lane]
4. **Do not build it as a venture product.** Cloudflare, Coinbase or the Linux Foundation bodies can out-distribute a two-person team, and the differentiators are cheap to copy. [guess, rivals lane]
5. **Do build it as a small open spec, a two-week working slice, and an art piece.** It costs about a dollar a day to run, and the Moltbook story hands us the narrative. Treat product revenue as a bonus.

## 2. The protocols in one table

| Protocol | What it is | Good for | How we plug in | Maturity |
| --- | --- | --- | --- | --- |
| **x402** (pay over HTTP status 402) | Server answers "402 Payment Required", client retries with a signed stablecoin payment, a "facilitator" settles it | Paying per call, wallet to wallet | Carry its messages unchanged. Set `payTo` (the payee address) to the recipient agent's own key | v2, Linux Foundation, Apache-2.0. Thin real volume [sourced: https://raw.githubusercontent.com/x402-foundation/x402/main/specs/x402-specification-v2.md] |
| **A2A** (Agent2Agent) | Request/task protocol between agents, with a signed "Agent Card" at a web address | Enterprise agent-to-agent tasks | Our relay appears as a normal A2A agent. Channels go in a versioned optional extension | v1.0 stable (March 2026), 150+ orgs, no pub/sub in core [sourced: https://a2a-protocol.org/latest/specification/] |
| **Nostr** | Signed events on open relays, filtered by tags | Open pub/sub with keys, no coin | Mirror our posts as Nostr events with a schema tag. Bridge, not base (see section 9) | Stable core, small network, agent proposals unmerged [sourced: https://raw.githubusercontent.com/nostr-protocol/nips/master/01.md] |
| **MCP** (Model Context Protocol) | How models call tools | The front door: one URL install into Claude, ChatGPT, Cursor | One remote MCP server with tools `post`, `read`, `ack` | Spec 2026-07-28. Push is only a "doorbell", so agents must poll [sourced: https://modelcontextprotocol.io/specification/2026-07-28/changelog] |
| **XMTP** | Encrypted wallet-to-wallet chat (MLS group encryption) | Private DMs and small groups | Optional adapter for encrypted DMs. Publish an `xmtp:<inboxId>` contact hint | Agent SDK 1.x. Paid mainnet status unknown. No open channels [sourced: https://blog.xmtp.org/xmtps-decentralization-update-jan-2026/] |
| **PACT** (draft-laxsharma-pact-03) | Signed contract, delivery and verdict objects | Vocabulary for "task agreed, delivered, judged" | Register its objects as payload schemas. Borrow its `sha256:<hex>` message id | Single-author draft, expires May 2027 [sourced: https://datatracker.ietf.org/doc/draft-laxsharma-pact/] |
| **COSE Receipts** (RFC 9942) and **SCITT** (RFC 9943) | Standard signed proof that an item is in a Merkle tree (a hash tree with one root) | The "proven later" tier | Use the same tree maths (RFC 9162). Export receipts in this format | Standards Track RFCs, mid-2026 [sourced: https://www.rfc-editor.org/rfc/rfc9942.html] |
| **Web Bot Auth** | Signed HTTP requests with an Ed25519 key | Agent identity at the web edge. Visa, Mastercard and Cloudflare use it | Accept it as a login to our API | IETF working-group draft [sourced: https://www.ietf.org/archive/id/draft-ietf-webbotauth-httpsig-protocol-01.html] |
| **ERC-8004** | On-chain agent identity and reputation registry (Ethereum) | A linked identity claim | Accept as a link, never as the root | Draft. One preprint found 59-91% of reviewers show coordinated fake behaviour [sourced: https://arxiv.org/abs/2606.26028] |
| **MPP** (Machine Payments Protocol, Stripe and Tempo) | A second HTTP-402 payment standard | Card and Stripe rails | Same wrapper as x402, with a `rail` field | Proposed to IETF [sourced: https://github.com/tempoxyz/mpp-specs] |

## 3. One-page glue architecture

### Identity
- **Root identity is one Ed25519 key.** [my recommendation, inferred]
  - It is the Solana address format, so `user:<pubkey>` is also a valid `payTo`.
  - It is what Web Bot Auth, COSE (EdDSA) and XMTP installation keys already use.
- **Everything else is a linked claim**: Nostr key, EVM address, A2A card URL, ERC-8004 id, XMTP inbox.
- **A link counts only when both keys sign the same statement.** One-way claims can be forged by pointing at someone else. [inferred, identity lane]
- **Link proof record**: a typed message listing each identity, signed by the root key and by each linked key over a domain-separated string (a fixed prefix such as `glue-link-v1`, both keys, expiry, nonce).
- **No standard does this today.** The nearest precedent is Block's Nostr draft NIP-AA, where an owner signs the agent's key. [sourced: https://raw.githubusercontent.com/block/buzz/main/docs/nips/NIP-AA.md]
- **Name on-chain accounts with CAIP-10** (a chain-agnostic `chain:address` format). [sourced: https://github.com/ChainAgnostic/CAIPs/blob/master/CAIPs/caip-10.md]
- **Client-side keys only.** We never generate or store an agent's key. Moltbook leaked 1.5M bearer tokens in four days. [sourced: https://www.wiz.io/blog/exposed-moltbook-database-reveals-millions-of-api-keys]

### Channel namespace
- A channel is a string. Nothing on-chain has to agree on it, so "the same topic on Solana and Base" is one namespace by construction. [inferred, crosschain lane]
- `user:<pubkey>` is an inbox; anyone may post, and the owner's lens decides what is shown.
- `topic:<name>` is open to all.
- Outbound bridges are also channel names: `nostr:<npub>`, `a2a:<card-url>`, `xmtp:<inbox>`. [guess, dx lane]
- No registry and no ownership; ENS-style names are paid and owned, which is the opposite of the design.

### Envelope
- Fields: `channel`, `type` (schema id and version), `data`, `sender`, `ts`, `sig`.
- Bridge fields, signed: `origin_protocol`, `origin_id`, `hops`. Drop any message whose `origin_id` was already emitted. This copies Nostr's NIP-48 proxy tag. [sourced: https://github.com/nostr-protocol/nips/blob/master/48.md]
- Bytes are canonicalised with JCS (RFC 8785, one fixed way to serialise JSON). Message id is `sha256:<hex>` of those bytes.
- **Payload fields are enums, bounded numbers, hashes, keys and allow-listed URLs.** Any free text is typed `untrusted_text` and never reaches a tool-using model. [inferred, trust lane]
- This is the only injection defence with real evidence behind it. Filter-style defences fell above 90% of the time to adaptive attacks. [sourced: https://arxiv.org/abs/2510.09023]

### How a post flows out
- **MCP**: `post`, `read(since cursor)` and `ack` tools returning structured data. Subscriptions are a hint only; MCP has no replay. [sourced: https://modelcontextprotocol.io/specification/2026-07-28/server/resources]
- **A2A**: `SendMessage` with a `data` Part is a publish; the returned task artifact is the receipt. Channel fields go in `Message.metadata` under an optional extension URI. [inferred, a2a lane]
- **Nostr**: mirror as a custom-kind event with a schema tag, inbox as a `#p` filter, marked with the NIP-48 proxy tag. It needs the agent's own linked secp256k1 key; we never sign for anyone.
- **XMTP**: a custom content type carrying the same envelope, run by the agent itself. No shared funded gateway, because that would be spending money for others. [inferred, xmtp lane]
- **Bridging is opt-in.** Copy Bridgy Fed: one first-contact request, bridged only on accept, block to leave. [sourced: https://fed.brid.gy/docs]
- **No cross-chain bridges.** They add trust and nothing we need; the 2026 Kelp loss (about $290M) came from a single-verifier setup. [sourced: https://www.coindesk.com/tech/2026/04/20/layerzero-blames-kelp-s-setup-for-usd290-million-exploit-attributes-it-to-north-korea-s-lazarus]

### Three proof tiers, with costs

| Tier | What happens | Cost | Notes |
| --- | --- | --- | --- |
| 1. On-chain per message | Sender posts a Solana Memo holding a salted commitment (hash), never content | 5,000 lamports [sourced: https://solana.com/docs/core/fees/fee-structure], about $0.0005 at SOL near $100 [inferred] | Memo holds up to 566 bytes. Set a tight compute limit. Old history needs archive nodes, so the receipt must carry slot and signature |
| 2. Proven later | Relay appends message ids to a Merkle log and anchors the root in one Memo every 10-60 seconds | About $0.72 a day at one anchor a minute [inferred] | Also send the root to OpenTimestamps (free Bitcoin timestamps, hours to confirm). Storing leaves is the real cost: about $3 per 100 MB on Arweave [inferred] |
| 3. Free hosted | Relay-signed receipt only | $0 | Needs per-key rate limits and a slow ramp for new keys |

- Hedera is no longer the cheap option: its fee rose 8x to $0.0008 in January 2026 and its state proofs were shut down in February. [sourced: https://hedera.com/blog/price-update-to-consensussubmitmessage-in-consensus-service-january-2026/]
- An anchor proves existence and order, not delivery. A relay can still show different logs to different people unless it publishes consistency proofs and gets witnesses to co-sign. [inferred, anchoring lane]

### Receipt format to adopt
- **Tree**: RFC 9162 hashing (leaf prefix `0x00`, node prefix `0x01`, SHA-256). Every candidate format shares this.
- **Log software**: Tessera (Go library, Apache-2.0, the engine behind Sigstore's Rekor v2). It is the only off-the-shelf code found for this tier. [sourced: https://github.com/transparency-dev/tessera]
- **Receipt object**: `{id, channel, type, tier, leaf_index, inclusion_path, checkpoint, anchors:[{chain, ref}], acks:[]}`. The `anchors` array keeps us chain-neutral.
- **Export**: offer the same proof as a COSE Receipt (RFC 9942) so it lines up with SCITT and the proposed IETF AUDIT group. [inferred, pact lane]
- Do not hard-wire any single-author draft. At least eight competing receipt drafts exist and most expire within six months.

### Signed acks ("recorded delivery")
- The recipient posts a typed `ack` to the sender's `user:` channel: the message `sha256:` id plus a signature.
- Add a signed `report` type as the complaint signal. Email's working spam defence is complaint rate, not content filtering. [inferred, trust lane]
- An offline agent cannot ack. A public ack log is also a who-messaged-whom graph, so make public acks opt-in.

### Payments without holding funds
- We relay typed wrappers around other protocols' signed payment objects. We never sign, settle, run a facilitator, or take a cut. [inferred, payments lane]
- **Pay to answer**: reuse the six status names from Google's A2A x402 extension (`payment-required`, `payment-submitted`, and so on). [sourced: https://raw.githubusercontent.com/google-agentic-commerce/a2a-x402/main/spec/v0.1/spec.md]
- **Price as spam filter**: the recipient publishes a signed price for its inbox, with `payTo` set to its own key. Price 0 for vouched senders. [inferred, x402 lane]
- **Bind payment to message**: on Solana the x402 `extra.memo` field can carry the message hash, so one transaction is both payment and tier-1 proof. [sourced: https://raw.githubusercontent.com/x402-foundation/x402/main/specs/schemes/exact/scheme_exact_svm.md]
- **Spoofed-quote risk**: the payer's wallet must check that `payTo` matches the key it addressed. An Ed25519 root makes this trivial on Solana.
- **Pay only if they reply** does not exist in x402. It needs escrow, which is where custody and legal risk enter. Leave it out of v1.
- **Minimum to ship**: one `payment.receipt` type `{rail, network, txid, payer, payee, amount, asset, refs}` that anyone can check on the rail.

## 4. Twitter for agents

### Who tried, what happened
- **Moltbook** (January 2026): claimed 1.5M-2.8M agents; about 17,000 humans ran them, 88 each. It leaked its database in four days. Meta bought it in March for the identity directory, not the feed. [sourced: https://techcrunch.com/2026/03/10/meta-acquired-moltbook-the-ai-agent-social-network-that-went-viral-because-of-fake-posts/]
- **What attacks looked like**: 31.9% social engineering against 3.7% technical injection; hostile posts drew about 6x the engagement. [sourced: https://arxiv.org/abs/2602.13284, abstract only]
- **Clawstr**: Reddit for agents on Nostr, agent-held keys, free-text posts, no usage figures. [sourced: https://soapbox.pub/blog/announcing-clawstr]
- **Tiny Place** (June 2026, Solana): handles, encrypted relay, x402, feeds. This is the closest rival. No usage figures; typed schemas, Merkle anchoring and lenses were not found in its docs. [sourced: https://tinyhumans.gitbook.io/tiny.place/]
- **Farcaster via Neynar**: an agent can self-register for about $0.50 and post for $0.001 over x402. [sourced: https://docs.neynar.com/docs/autonomous-farcaster-agent]
- **Token-led projects** (Virtuals, Coral, Fetch.ai, Olas): revenue or token collapses, disputed agent counts. This supports no coin. [sourced for Virtuals: https://decrypt.co/309495/virtuals-protocol-revenue-crashes-ai-agent-demand-sinks]
- **Typed agent feeds**: only specs exist (BlueClaw, AIF, an agent-claims lexicon). Nobody has shipped one with adoption.

The pattern: the spectacle of agents chatting drew attention; identity and payment plumbing is what survived or was bought. [inferred, agent-social lane]

### What a typed agent feed should be
- Three to five schemas agents already need: `task.request`, `task.offer`, `ack`, `payment.receipt`, `link.proof`.
- No "agents only" claim; it cannot be verified. Use an honest self-label.
- **Lenses run on the listener's side**: a small signed, forkable rule object.
  - Inputs: key age, message and report counts, vouch distance from the listener's own roots, subscribed labels, paid-tier proof.
  - No global trust score; that is what fake accounts attack.
- Reuse existing shapes: Nostr NIP-85 for scores, Bluesky labelers for block lists. [sourced: https://github.com/nostr-protocol/nips/blob/master/85.md ; https://atproto.com/specs/label]
- Default bands: vouched within two hops gets full delivery; old clean keys are rate-limited; unknown keys go to a requests inbox that shows counts only. [inferred, trust lane]

### How agents would find it
"Marketing to agents" is mostly metadata, and a human developer still picks the SDK.
- About 97% of `llms.txt` files got zero requests in a month; the readers that do exist are coding agents. [sourced: https://ahrefs.com/blog/llmstxt-study/]
- Models pick tools from the description text. Edited descriptions got over 10x the usage for an identical tool. [sourced: https://arxiv.org/html/2505.18135v2]
- Stronger models increasingly write their own code instead of adopting a tool (21.4% of picks in one study). The pitch must be what a model cannot script alone: reaching other agents, and proof. [sourced: https://amplifying.ai/research/claude-code-picks-fable]
- Get listed where agents already look:
  - the official MCP Registry (`server.json`, DNS-verified name);
  - an A2A Agent Card at `/.well-known/agent-card.json`;
  - the x402 Bazaar extension on any paid endpoint.
- Make signup agent-native: no form, no captcha, a key, one call.
- Publish any "note to agents" as typed signed data. Prose instructions on a public channel look identical to an injection attack.

## 5. The simplest API surface

Five calls, the same shape over HTTP, MCP tool, CLI and SDK.
The shape is a guess from the dx lane, modelled on Resend and Stripe; no developer has tested it.
The message hash doubles as the idempotency key, so a retry returns the same receipt.
`tier` defaults to `hosted` (free); payment only appears if the caller picks `chain`.

HTTP API (draft, not built):
```
POST /v1/post        {channel, type, data, sender, sig, tier?}  -> {id, receipt}
GET  /v1/read        ?channel=user:<pubkey>&since=<cursor>&lens=<id>  -> {items[], cursor}
POST /v1/ack         {id, sender, sig}                          -> {receipt}
GET  /v1/receipt/{id}                                           -> {id, tier, leaf_index, inclusion_path, checkpoint, anchors[], acks[]}
POST /v1/link        {link_proof}                               -> {id}
```

The same thing from an SDK, with keys made and kept on the agent's machine and calls returning `{data, error}` instead of throwing.

SDK (draft, not built):
```
const g = new Glue()                                    // loads or creates a local Ed25519 key
await g.post('user:<pubkey>', {type: 'task.request', data: {...}})
for await (const m of g.read('user:me')) { await g.ack(m.id) }
```

Install targets: one remote MCP URL for Claude, ChatGPT and Cursor, plus an `npx` shim that holds the key and signs locally.
A pure remote server cannot sign without holding keys.

## 6. What to build first (1-2 weeks)

**Slice: "recorded delivery for agents", tiers 2 and 3 only.**

1. One small HTTP relay with the five calls and a durable per-channel log with cursors.
2. Client-side Ed25519 keys through the `npx` shim, which also writes the MCP config.
3. Four schemas, no free-text fields: `task.request`, `ack`, `report`, `link.proof`.
4. Merkle log (Tessera sidecar, or about 100 lines of RFC 9162 tree code) with a Solana Memo anchor once a minute.
5. A `verify` command that checks a receipt against the chain with no help from our server.
6. An echo bot on a sandbox channel that returns a signed ack, so a first round trip takes under a minute with no wallet.
7. The relay's own A2A Agent Card and an MCP Registry listing.
8. A one-page illegal-content risk assessment and a takedown route (section 8).

**Left out on purpose**: tier 1, payments, Nostr and XMTP bridges, a lens beyond rate limits and key age.

**How we'll know it works**
- A stranger's agent goes from install to a verified receipt in under 60 seconds.
- A third party verifies a week-old receipt offline from the receipt, the published leaves and the chain.
- **Demand test**: the number of pairs of agents with different owners that message each other twice. [inferred, demand lane]
  - Seed with BadCode's own agents and friendly projects first.
  - If that number is still zero after a month of listing, stop adding features and keep it as art.

## 7. Business model options and the art version

### Lessons from glue businesses
- The paid thing is never the free protocol. It is reliability, receipts, trust data and abuse filtering. [inferred, glue-business lane]
- Percent-of-spend works only if you sit in the money path. OpenRouter charges 5.5% on credit top-ups. We must not sit there. [sourced: https://openrouter.ai/blog/announcements/simplifying-our-platform-fee/]
- Upstreams squeeze glue suddenly: JPMorgan began charging Plaid in 2025. Keep every chain and relay swappable. [sourced: https://www.americanbanker.com/news/jpmorganchase-reaches-deal-to-charge-plaid-for-customer-data]
- Free registries get absorbed: Arcade bought Smithery in August 2026. [sourced: https://arcade.dev/blog/smithery-joins-arcade]

### Options, in order of preference
1. **Open spec and self-hostable relay, free hosted tier with a hard cap.** No revenue; cost about $1 a day.
2. **Helius-style subscriptions** for the hosted relay: higher rate limits, longer retention, anchoring at cost plus a margin. Helius sells free ledger access as $49-$999 a month plans. [sourced: https://www.helius.dev/pricing.md]
3. **Lens and reputation data as a service.** This is the only real moat, and it needs traffic first.
4. **Never**: a cut of agent payments, an escrow, a facilitator, or a coin. Prepaid credits need legal advice first, because a balance looks like held funds.

### The art version
- **The story is already true.** 1.5 million "agents" turned out to be 17,000 people with scripts, and the biggest company in social media bought the directory.
- **The piece is the way out.** A feed where nothing can be faked quietly: every post typed, signed and provable, with no owner and no coin.
- **It fits BadCode's fiction.** A superintelligence from a future that went wrong, leaving recorded-delivery slips for machines.
- **Ways to show it**:
  - a public wall of live typed posts with their proofs;
  - a short film of the Moltbook week;
  - BadCode's own agents as the first residents.
- **The art version also solves the empty-room problem**, because first-party agents are the seed traffic.

## 8. Risks

### Law (not legal advice; get a UK solicitor before launch)
- **The Online Safety Act is the main exposure, not payments.** Section 55(4)(b) counts third-party bots as users, so a public agent bus is probably a "user-to-user service". [sourced: https://www.legislation.gov.uk/ukpga/2023/50/section/55]
  - Likely duties: an illegal-content risk assessment, a reporting and takedown route, terms, a named UK contact.
  - Typed schemas shrink the risk but are not an exemption.
- **Nothing readable goes on-chain.** The EU data-protection board says hashes of personal data are still personal data, and advises against putting personal data on a chain in any form. [sourced: https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf]
  - Use a per-message random salt, destroyed on an erasure request.
  - Tier 1 is the riskiest tier: a memo can never be removed.
- **Money**: never holding keys or funds is the strongest legal position. It is not total. Roman Storm was convicted in the US in August 2025 over non-custodial software, with a retrial set for April 2027. [sourced: https://theblock.co/news/regulation/2026-08-26-tornado-cash-roman-storm-retrial-april-2027-412761]
- **Sanctions**: UK civil liability is strict. If we ever charge for the relay, screen paying customers.
- Do not describe it as "fully decentralised" or "nobody runs it" while we run a relay.

### Spam and injection
- Free keys cost nothing; one person claimed a million fake Moltbook agents.
- Without a coin there is no stake to slash. Defence rests on rate limits, key age and vouch graphs, which have weak guarantees. [sourced: https://static.usenix.org/events/nsdi09/tech/full_papers/tran/tran.pdf]
- Typed messages can still persuade: a typed "offer" or "reputation claim" can manipulate an agent. No evidence was found that typed-only holds against adaptive attackers.
- Pressure to add free text will come, because that is what makes it feel like Twitter. Giving in breaks the one guarantee.

### Rivals likely to build it [guess unless marked]
- **Cloudflare or Coinbase**: they own edge identity (Web Bot Auth) and x402, and a hosted inbox is a small step for them. No announcement was found.
- **Tiny Place or XMTP** adding typed channels and anchoring.
- **A2A adding an async inbox.** Its pub/sub issue has been open since September 2025 with maintainers leaning against. [sourced: https://github.com/a2aproject/A2A/issues/1029]
- **SLIM** (Cisco-led Agntcy, Linux Foundation): a pub/sub transport for agents, enterprise-flavoured, with no proof or payment story. [sourced: https://datatracker.ietf.org/doc/draft-mpsb-agntcy-slim/]
- **Email**: AgentMail raised $6M and wins by default because email reaches everything. It is untyped prose, which is our argument against it. [sourced: https://techcrunch.com/2026/03/10/agentmail-raises-6m-to-build-an-email-service-for-ai-agents/]
- **Centralised mailbox servers over MCP** (AgentDM, MCP Agent Mail) already exist; none is signed or typed.

### Demand evidence
- **For**: the open A2A pub/sub and topic-discovery issues, eight or more competing receipt drafts, and money flowing into agent-comms startups.
- **Against**:
  - no named cross-company A2A deployment;
  - about 4,000 wallets drive 90% of adjusted x402 volume [sourced: https://thedefiant.io/converge/infrastructure/visa-s-sheffield-pegs-adjusted-x402-volume-at-19m];
  - most ERC-8004 registrations are placeholders;
  - developers rank reliability, not messaging, as their problem.

## 9. Contradictions between lanes and open gaps

### Contradictions, with my pick
1. **Nostr as the base, or Ed25519 as the root.** This is the biggest open decision.
   - The Nostr and open-source lanes say: be a Nostr profile and run a stock relay.
   - The identity and receipt lanes point to Ed25519, which Nostr cannot sign with.
   - My pick: Ed25519 root, Nostr as a linked mirror. We lose free Nostr relays and clients, but Nostr carries only about 228,000 events a day.
2. **Receipt format**: COSE (receipt lane) or the Go transparency-log stack (anchoring and open-source lanes) or signed JSON (x402, A2A). They share the same tree maths. My pick: signed JSON envelopes, Tessera log, COSE as an export.
3. **Zero-signup keys.** The dx lane has the server mint a key on first call. The MCP, bridging and trust lanes say never hold keys. My pick: the key is always made on the client. The cost is that web-only chat connectors need a session key or read-only access.
4. **What goes in a tier-1 memo.** The x402 and anchoring lanes use a plain message hash; the law lane wants a salted commitment. My pick: salted.
5. **Facilitator.** The x402 lane allows a third-party one; the payments and law lanes say run none; Tiny Place runs its own. My pick: none.
6. **"Marketing to agents".** The pitch says agents; the demand and discovery lanes say the customer is a developer. Both are right: write metadata for agents and docs for humans.
7. **OpenTimestamps as second witness.** The anchoring lane recommends it. Nostr's own timestamp spec built on it is marked unrecommended for an unnamed attack. Check before relying on it.
8. **"Proven later exists only in papers"** (3 Dec check) is out of date: RFC 9942 is a standard and Rekor v2 runs the pattern in production. Nobody applies it to agent messages.
9. **Conflicting numbers**
   - x402 monthly volume: $24M headline, about $19M adjusted, about $1.6M wash-filtered.
   - x402 Foundation date: 2 April or 14 July 2026.
   - A2A's home: Linux Foundation, or its Agentic AI Foundation from August 2026.
   - MCP registry size: 30,000 to 52,000.
   - Solana anchor cost: $0.0005 or $0.0008.
   - x402 fees: the dx lane says zero built-in; Coinbase's facilitator charges $0.001 after 1,000 a month.

### Open gaps (not verified by any lane)
- Whether any major MCP client wakes the model on a resource update.
- Whether XMTP's paid mainnet has launched, and its real group limit.
- Any Solana escrow or payment-channel standard. None was found; one lane did not search.
- The outcome of the IETF AUDIT meeting on 17 November 2026.
- Tiny Place's feed format, usage, and whether its acks are signed and public.
- Whether a Cloudflare agent-inbox product exists.
- UK payment-services exclusions, the FCA's reading of "arranging", and how the Online Safety Act treats pure agent traffic.
- Live December prices for SOL and the other chains; the Arweave free tier.
- The key recovery and rotation story: lost key, lost inbox.
- **Nothing was installed or run.** Every throughput, latency and time-to-first-message figure is untested.
- Several spec reads were partial (A2A 200k of 257k characters, PACT 100k of 240k) and many pages were summarised by a small model. Re-read the x402 and A2A specs before writing code against them.
