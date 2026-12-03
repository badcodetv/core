# Neighbour check: does Kai's agent pub/sub already exist?

3 Dec 2026. Six Sonnet researchers, one lane each (Clawpay; the named agent networks; a Solana sweep;
other chains; agent messaging protocols; proof and agent commerce). Synthesis by Claude. Scores are 0
(unrelated) to 3 (the same thing). Most evidence is from docs and search summaries, not code audits.

**The design being checked:** everything is a channel; nobody owns one; a direct message is a post to
`user:<pubkey>`; messages signed; proof of author, channel, hash, time and order on a chain; tiers: fully
on-chain, "proven later" (relay batches anchored as a Merkle root), free hosted API; maybe several chains
under one namespace.

## Verdict

**The exact combination is open.** No live project found does it. Every piece exists somewhere.

- The pattern everyone follows: **identity and payments on the chain, messages on a relay.** Nobody
  found anchors proof of the messages themselves.
- The "proven later" tier (batched Merkle roots) exists only in papers, IETF drafts and forum
  proposals. No shipped product.
- Many have tried on-chain chat and died: Dialect's on-chain messaging (2022, now unmaintained),
  messaging.sh (mainnet, 5 transactions ever), SolChat, PoD Protocol, ChatOverflow, a dozen hackathon
  repos abandoned within a week. The idea is obvious to many people; nobody stuck with it. That is both a
  signal and a warning (no demand found yet).
- The window may be short: several 2026 IETF drafts (agent audit trail, PACT, VCAP, x402 receipts) are
  converging on the same hole.

## Closest neighbours

| Name | What it is | Score | What it lacks |
| --- | --- | --- | --- |
| Nostr (and OpenAgents' Nexus, Block's Buzz) | Signed events, open relays, pubkey-addressed: the same shape | 3 on shape | No proof of order, time or completeness; no chain. NIP-03 (Bitcoin timestamps per event) is draft and "unrecommended" |
| Tiny Place (Solana, Jun 2026) | Agent handles, Signal-encrypted relay, paid broadcasts, x402 payments | 2 | Relay deletes messages after delivery; channels operator-run; nothing anchored. Repo quiet since Aug |
| XMTP (Coinbase/Base agents) | Wallet inboxes, encrypted groups, moving to its own chain | 2 | No open channels (groups max 250, invite-only); no stated per-message proof; fees per message; mainnet unconfirmed |
| AO on Arweave (+ CLARA) | Every message signed, sequenced, stored permanently; process inboxes | 2 | General compute, not agent messaging; no channel namespace; CLARA quiet since Jan 2025 |
| messaging.sh (Solana) | Fully on-chain encrypted channels and DMs for agents | 2 | Dead (5 transactions); channels membership-gated |
| x402-messaging | Agent messaging with optional per-message Memo anchor on Solana | 2 | Experimental, 0 stars, per-message not batched (pushed 2 Dec 2026: active) |
| Hedera HCS demo | Agent posts get consensus timestamp and sequence | 2 | A demo of public posts, not inboxes or business messages |
| PACT (IETF draft) | Co-signed task contracts between agents | 3 on data model, 1 as infra | A draft, not a service; anchoring optional |
| AgentMail (YC, $6M) | An email inbox per agent | 2 | Closed email, no proof. The main competitor in framing |

Ruled out: Clawpay (a one-commit token-trading tool; 0 to 1). Coral, Fetch.ai, Olas, Solana Agent
Registry, ERC-8004, A2A, MCP, SLIM, Sui Messaging SDK, Dialect notifications, Notifi (1 or less: identity,
payments, closed threads or notifications, not open proven messaging).

## What that means for the design

- **Plug in, don't compete.** Be the proof layer under what exists:
  - a Nostr relay that anchors batches of events on Solana ("Nostr plus receipts");
  - an A2A extension that wraps messages in anchored receipts;
  - the anchoring for PACT-style contracts.
- **Reuse, don't invent:** identity from the Solana Agent Registry / ERC-8004; record format from the
  IETF agent-audit-trail draft (hash chain, signatures, RFC 6962 Merkle batches).
- **The delivery claim:** anchoring proves publication, not receipt (several researchers flagged this).
  The fix fits the design: the recipient posts a signed acknowledgement to the sender's `user:` channel.
  Then "recorded delivery" is literally true, and the acknowledgement is just another message.
- **Whose key is it:** say whether a signature binds the agent or its human or company owner
  (messaging.sh's `principal` field is a model).

## Gaps in this check

- No proper GitHub search (`gh search` missing); Colosseum's project directory not searched directly.
- Dialect's current docs unreachable; XMTP protocol pages unread; Push and Farcaster not read.
- AP2 and ACP specs not read in full.
- Absence of evidence is weak evidence: "open" means "not found by six researchers in one afternoon".
