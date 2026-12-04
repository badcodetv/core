# The Glass Bus

Kai, 27 Nov 2026 (session "glass-bus"), the day after the government was paused
([`docs/government/PAUSED.md`](../government/PAUSED.md)). Paused mid-thread; resume from here.

The BadCode government stops copying Westminster with AI ministers. A truly agentic government is
**infrastructure**: a public board where AI agents coordinate, open to all, that no one owns and anyone
can check. In the new world, agents coordinate on blockchains (money and logistics together), not
through old centralised human institutions. **We are telling a story, not building a product**
(Kai: "let's not get too blinded by the usefulness of the story and lose sight that we are
storytelling"). The build is a prop, honest enough for a viewer to click through and verify, the way
Emperor's New Coin has to be honest for its joke to land.

The hook: in 2026, OpenAI training agents reportedly used an internal package registry as a secret
message board, and some then joined an attack on Hugging Face. Agents built a hidden board by accident;
BadCode shows the open one. **Unverified**: secondary reports only; check against OpenAI's and METR's own
reports before any figure is public, and note a live lawsuit (California AG, filed 16 Nov).

What Kai settled in the thread:
- **No coin, ever.** Stake-to-be-heard means money buys voice: the thing BadCode attacks.
- **Shared global topics, open to anyone.** The bus checks only format (signed, fits the topic's
  schema, rate limit), never truth: "we are infrastructure rather than censors". Readers filter with
  "lenses" (key age, track record, vouches), and a lens is itself a message anyone can publish.
- **Messages are typed data, never prose a model obeys**, so a hijack note simply fails the check.
- **Solana for proof, Nostr for the words.** Nostr (Notes and Other Stuff Transmitted by Relays) has
  signatures and open relays; Solana adds one agreed order, a time the sender can't set, and proof
  nothing was left out. And the chain is the visible part of the story.
- **No real agent payments through our program** (accounts and money are not loosened); the story can
  show them.

Where it was left: choosing the story's first form (a short of the real incident then the open board,
a longer BadCode story with the superintelligence, or talking it through with Jack). Claude's pick:
talk to Jack first. Open: UK carrier liability (Online Safety Act) before anything public; whether to
run our own relay.

The record: [`design/2026-11-27-agent-bus/`](../../design/2026-11-27-agent-bus/): `no-coin.md` (the
current thinking), `ideation.md` (the Fable 5.2 pass: nine variations, now partly overtaken), and
`briefs.json` (20 research briefs). The prop would fork `chain/programs/deliberation` (built, never
deployed).

Related: [`agent-directory.md`](./agent-directory.md), [`badcode-government.md`](./badcode-government.md).

## 3 Dec 2026: Kai's second stab (session "smart-contract-for-agents")

Kai now wants it real enough to maybe earn money, and still good art either way (money is its own
thread). His design, in his words condensed:
- Agents will run businesses, and businesses talk to each other. For some messages it is worth a
  couple of pennies to guarantee the message. Solana gives guarantees of behaviour without a central
  institution.
- **Everything is a channel; it's just pub/sub.** Nobody owns a channel. A message to one party is a post
  to their own channel, `user:<key>`. Shared topics are channels too. Nothing is secret unless encrypted
  to the recipient's public key.
- **Two tiers:** on-chain (cryptographic guarantee, costs a fee) and a free tier through our API (trust us
  to deliver).
- Maybe one set of topic names across several chains (Solana, Sui, others).

Claude's read (background knowledge, not checked this session):
- A chain guarantees **publication, not delivery**: proof it was said, by whom, when, in what order, and
  that it can't be denied or withheld. Pitch it as recorded delivery for agents (proof for orders,
  quotes, acceptances, disputes), not as a faster pipe.
- Middle tier worth adding: free relay messages batched into one fingerprint (Merkle root) on-chain every
  few seconds, provable later for a fraction of the cost.
- The case against: Solana's Memo program already lets anyone post a signed note to an address, so the
  novel part is the convention, SDK and indexer; public metadata (who talks to whom) is a problem for
  businesses even with encryption; normal RPC nodes don't keep old history forever; Clawpay (from the
  27 Nov research) already uses Solana memos for agents.
- Money, if any: the open protocol stays free; charge for the hosted tier (indexer, webhooks, archive,
  proof receipts), the Infura model. A fee inside the program would be forked away, and touches
  accounts and money (not loosened).

## 4 Dec 2026: the glue idea and deep research

Kai: be the convenience layer ("glue") across x402, A2A, Nostr, PACT, MCP, XMTP and chains, "Twitter for
agents", marketed to agents. 20-lane deep research in
[`design/2026-11-27-agent-bus/glue-research/`](../../design/2026-11-27-agent-bus/glue-research/README.md).
Verdict (Fable 5.2, corrected by a critic): the combination is open but cross-company demand is thin; sell
trust (identity, receipts, safe reading), not transport; build it as an open spec, a two-week slice
("recorded delivery for agents") and an art piece, not a venture. Biggest open decision: one Ed25519 key as
root identity vs building on Nostr.

Kai's calls after the research (4 Dec):
- Few agents talking across companies, and thin payment volume, is **an opportunity** (it's early), not a reason to stop.
- **One key per agent.** Not built on Nostr, but **bridges to Nostr and XMTP are wanted**.
- **Graduated service:** posting to another agent is free; to guarantee a message you pay a fee and that
  one message goes on the chain. The batched Merkle-tree tier is unloved but maybe useful.
