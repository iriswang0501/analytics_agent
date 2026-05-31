# Creator marketing metrics (canonical)

These definitions override the agent's defaults.

## Revenue

- "Revenue" = `placements.advertiser_cost_usd`. This is what the advertiser actually paid.
- **Never use** `campaigns.budget_usd` for revenue — that field is *planned* spend, not actual.
- "Creator payout" or "creator earnings" = `placements.creator_payout_usd`.

## Creator tiers (by follower_count)

| Tier  | follower_count range |
|-------|---------------------|
| Mega  | >= 1,000,000        |
| Mid   | 100,000 – 999,999   |
| Micro | < 100,000           |

## ROAS

- ROAS = `SUM(conversions) / SUM(advertiser_cost_usd)` aggregated to the appropriate grain (creator, campaign, advertiser).
- Always compute as a ratio of sums, not the average of per-row ratios (Simpson's paradox risk).

## CPM

- CPM = `SUM(advertiser_cost_usd) / SUM(impressions) * 1000`.
- Same rule: ratio of sums, not avg of per-row CPMs.

## Engagement rate

- Engagement rate = `SUM(clicks) / SUM(impressions)`.

## Time defaults (SQLite)

- "This quarter": `posted_at >= date('now', 'start of month', '-' || ((CAST(strftime('%m','now') AS INT) - 1) % 3) || ' months')`
- "Last 30 days": `posted_at >= date('now', '-30 days')`
- "Last month" means the previous calendar month (not trailing 30 days).
