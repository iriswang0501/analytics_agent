# Analytics Agent — Pitch deck source

Edit this file as the source of truth. Regenerate the `.pptx` with `npx tsx scripts/build-pitch.ts`.

---

## Slide 1 — Title

**Analytics Agent**
The AI data analyst built by ex-Meta DS, your 24×7 product data scientist.

Notes: Open. Two sentences max: who I am, what we built.

---

## Slide 2 — Context: the shift

**Eyebrow:** 01 / CONTEXT
**Headline:** Big tech replaced their analysts with AI.

- Meta's Metamate now handles 50%+ of internal ad-hoc DS queries
- Uber's QueryGPT: ~3,000 DS questions a day
- Airbnb, LinkedIn, Stripe — same pattern, last 18 months

Notes: This is not a forecast. This is what is already happening inside the highest-resourced data orgs on earth.

---

## Slide 3 — Context: the gap

**Eyebrow:** 02 / CONTEXT
**Headline:** But the other 95% of companies can't build it.

- Big tech: $1B+ in AI infra, hundreds of ML engineers
- A 50-person creator agency: Slacks the BI lead, waits two weeks
- **That gap is the market.**

Notes: Frame as asymmetry. Big tech has it; everyone else still does data work the 2015 way.

---

## Slide 4 — Product

**Eyebrow:** 03 / PRODUCT
**Headline:** Analytics Agent.

Built by ex-Meta DS who worked on creator + ads. Knows what makes these agents stick in the real world.

Three things that make it different from "chat with your database":

- **Org context upload** — your DS uploads metric definitions, table notes, common queries. The agent treats them as truth, not suggestions.
- **Charts, not just tables** — every answer auto-picks a chart that reveals the insight; not bar charts for everything.
- **Pinned dashboards** — any answer becomes a live dashboard card. SQL re-runs on each open.

Notes: This is where most "chat-with-data" tools stop at the SQL. Our wedge is what comes after — insights, viz, and persistence.

---

## Slide 5 — Why now

**Eyebrow:** 04 / TIMING
**Headline:** Three forces meeting.

1. **Function-calling LLMs are production-reliable.** GPT-4.1 / Sonnet 4.6 cleared the bar in the last 6 months.
2. **Big tech is publicly validating the pattern.** Meta and Uber published this year.
3. **Vertical AI is YC's hottest thesis.** Harvey, Decagon, Sierra — all $1B+ in under two years.

Creator economy: $250B, growing 20%/yr. The incumbent tools (CreatorIQ, Grin, Tagger) are 10-year-old SaaS, not AI-native.

Notes: The combination matters. Any one of these alone would be premature.

---

## Slide 6 — Demo

**Eyebrow:** 05 / DEMO
**Headline:** See it in action.

Live: localhost:3001 (or analytics-agent.com)

Notes: Switch to the product. Run the demo flow: ask a question, show insights + chart, pin to dashboard, edit context, ask again, see the agent use the new definition.
