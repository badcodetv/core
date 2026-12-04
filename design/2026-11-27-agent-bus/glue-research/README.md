# Agent communication glue: deep research (4 Dec 2026)

Kai's question (session "smart-contract-for-agents"): could BadCode be the convenience layer that makes
agent-to-agent messaging "really really simple" across x402, A2A, Nostr, PACT, MCP, XMTP and several chains,
maybe letting agents pay agents, pitched as "Twitter for agents" and marketed to agents?

How it was run: 20 Sonnet researchers, one lane each, every claim graded sourced / inferred / guess; one
Fable 5.2 synthesis; one completeness critic that spot-checked seven load-bearing claims on the web.
About 1.6M tokens, 8 minutes. Nothing was installed or run.

| File | What |
| --- | --- |
| [`synthesis.md`](./synthesis.md) | The report: verdict, protocol table, architecture, Twitter-for-agents, API, first slice, money, risks, contradictions |
| [`critique.md`](./critique.md) | The critic: spot-checks, what's missing, overstatements, five next research questions. **Read with the synthesis**: it corrects several claims |
| [`briefs.json`](./briefs.json) | The 20 raw briefs (lanes: x402, a2a, nostr, pact-drafts, mcp, xmtp, identity, anchoring, agent-social, agent-discovery, demand, bridging, crosschain, glue-business, agent-payments, trust-spam, law, dx, oss, rivals) |

Corrections the critic made to the synthesis (apply these when quoting it):
- "Nothing can be faked quietly" → "nothing can be altered or back-dated quietly". Signatures don't stop one
  person running many keys, which is exactly what went wrong at Moltbook.
- Typed messages are "the direction the evidence points, untested against adaptive attacks", not proven.
- "About a dollar a day" counts only Solana anchors, not hosting or moderation time.
- Moltbook: "leaked in four days" and "Meta bought it for the directory, not the feed" are not in the sources.
- A2A pub/sub (issue #1029) is under pending steering-committee review, not rejected: a live rival risk.
- x402 on Solana: the **payee** sets the memo, so "one transaction is payment plus proof" needs a quote
  round trip per message; "price as a spam filter" may not work as pub/sub.
- "Proven later exists only in papers" (3 Dec check) is out of date: RFC 9942 (COSE Receipts) is a standard
  and Sigstore's Rekor v2 runs the pattern in production. Nobody applies it to agent messages.

Earlier context: [`../no-coin.md`](../no-coin.md), [`../neighbours-2026-12-03.md`](../neighbours-2026-12-03.md),
[`../../../docs/ideas/glass-bus.md`](../../../docs/ideas/glass-bus.md).
