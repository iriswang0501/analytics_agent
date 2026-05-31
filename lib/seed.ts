import { getDb } from "./db";

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const rng = makeRng(20260530);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rng() * xs.length)];
const rint = (lo: number, hi: number) => Math.floor(rng() * (hi - lo + 1)) + lo;
const rfloat = (lo: number, hi: number) => rng() * (hi - lo) + lo;
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

const PLATFORMS = ["instagram", "tiktok", "youtube"] as const;
const NICHES = ["fitness", "beauty", "tech", "gaming", "lifestyle", "food", "finance", "fashion"] as const;
const COUNTRIES = ["US", "UK", "CA", "AU", "DE", "BR", "MX", "FR"];
const INDUSTRIES = ["beauty", "DTC apparel", "fintech", "gaming", "SaaS", "CPG food", "wellness", "consumer tech"];
const TIERS = ["SMB", "mid", "enterprise"] as const;
const OBJECTIVES = ["awareness", "traffic", "conversion"];
const CONTENT_TYPES_BY_PLATFORM: Record<string, string[]> = {
  instagram: ["reel", "story", "post"],
  tiktok: ["short_video"],
  youtube: ["short", "long_video"],
};

type SeededCreator = {
  creator_id: string;
  handle: string;
  platform: string;
  follower_count: number;
  niche: string;
  country: string;
  joined_at: string;
};

type SeededAdvertiser = {
  advertiser_id: string;
  name: string;
  industry: string;
  tier: string;
};

type SeededCampaign = {
  campaign_id: string;
  advertiser_id: string;
  name: string;
  objective: string;
  start_date: string;
  end_date: string;
  budget_usd: number;
};

function seedSchema(db: ReturnType<typeof getDb>) {
  db.exec(`
    DROP TABLE IF EXISTS placements;
    DROP TABLE IF EXISTS campaigns;
    DROP TABLE IF EXISTS advertisers;
    DROP TABLE IF EXISTS creators;

    CREATE TABLE creators (
      creator_id TEXT PRIMARY KEY,
      handle TEXT NOT NULL,
      platform TEXT NOT NULL CHECK(platform IN ('instagram','tiktok','youtube')),
      follower_count INTEGER NOT NULL,
      niche TEXT NOT NULL,
      country TEXT NOT NULL,
      joined_at TEXT NOT NULL
    );

    CREATE TABLE advertisers (
      advertiser_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      industry TEXT NOT NULL,
      tier TEXT NOT NULL CHECK(tier IN ('SMB','mid','enterprise'))
    );

    CREATE TABLE campaigns (
      campaign_id TEXT PRIMARY KEY,
      advertiser_id TEXT NOT NULL REFERENCES advertisers(advertiser_id),
      name TEXT NOT NULL,
      objective TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      budget_usd REAL NOT NULL
    );

    CREATE TABLE placements (
      placement_id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(campaign_id),
      creator_id TEXT NOT NULL REFERENCES creators(creator_id),
      content_type TEXT NOT NULL,
      posted_at TEXT NOT NULL,
      impressions INTEGER NOT NULL,
      clicks INTEGER NOT NULL,
      conversions INTEGER NOT NULL,
      advertiser_cost_usd REAL NOT NULL,
      creator_payout_usd REAL NOT NULL
    );

    CREATE INDEX idx_placements_creator ON placements(creator_id);
    CREATE INDEX idx_placements_campaign ON placements(campaign_id);
    CREATE INDEX idx_placements_posted_at ON placements(posted_at);
  `);
}

function seedCreators(db: ReturnType<typeof getDb>, n = 40): SeededCreator[] {
  const handles = [
    "fitwithjess", "lunarbeauty", "techbro_dan", "raidwithmaya", "kitchen_kai",
    "moneyminded", "drip.archive", "playgroundpete", "softgirl.era", "buildwithben",
    "morningmiles", "skinscience", "gpu_diaries", "cozycorner", "vibes_only",
    "macrochef", "stockstoryteller", "thriftqueen", "pixelpete", "bossbabe.bri",
    "yoga.with.rae", "lipliner.lab", "ai.dailies", "speedrunsai", "minimal.mira",
    "cocktail.theory", "creditcardking", "outfit.lab", "framerate", "studywithem",
    "fastforwardfit", "dewdrop.beauty", "byte.builder", "soulslike.solo", "slow.living.kr",
    "weeknight.dinners", "etfedwin", "thriftfit.diaries", "code.with.cleo", "deskdiary",
  ];
  const out: SeededCreator[] = [];
  const insert = db.prepare(`INSERT INTO creators VALUES (?,?,?,?,?,?,?)`);
  for (let i = 0; i < n; i++) {
    const platform = pick([...PLATFORMS]);
    const niche = pick([...NICHES]);
    // Follower distribution: long-tail (most micro, few big)
    const follower_count = Math.round(Math.pow(10, rfloat(3.7, 6.5))); // 5k - 3M
    const country = pick(COUNTRIES);
    const joinedDays = rint(60, 1200);
    const joined_at = isoDate(new Date(Date.now() - joinedDays * 86400000));
    const c: SeededCreator = {
      creator_id: `cr_${i.toString().padStart(3, "0")}`,
      handle: handles[i],
      platform,
      follower_count,
      niche,
      country,
      joined_at,
    };
    insert.run(c.creator_id, c.handle, c.platform, c.follower_count, c.niche, c.country, c.joined_at);
    out.push(c);
  }
  return out;
}

function seedAdvertisers(db: ReturnType<typeof getDb>, n = 18): SeededAdvertiser[] {
  const names = [
    "Glowform", "Northbound Apparel", "Plaidwise", "Astro Wallet", "Honeystack",
    "Verdant Greens", "MoonShelf", "Loopwell", "Drift Studios", "Tinderbox Snacks",
    "Pulsefit", "Halt Coffee", "Kindling Books", "Wattage Wear", "Nimbus Notes",
    "Quiver Apps", "Salt + Stone Cosmetics", "Brisk Banking",
  ];
  const out: SeededAdvertiser[] = [];
  const insert = db.prepare(`INSERT INTO advertisers VALUES (?,?,?,?)`);
  for (let i = 0; i < n; i++) {
    const a: SeededAdvertiser = {
      advertiser_id: `adv_${i.toString().padStart(3, "0")}`,
      name: names[i],
      industry: pick(INDUSTRIES),
      tier: pick([...TIERS]),
    };
    insert.run(a.advertiser_id, a.name, a.industry, a.tier);
    out.push(a);
  }
  return out;
}

function seedCampaigns(db: ReturnType<typeof getDb>, advertisers: SeededAdvertiser[]): SeededCampaign[] {
  const out: SeededCampaign[] = [];
  const insert = db.prepare(`INSERT INTO campaigns VALUES (?,?,?,?,?,?,?)`);
  const now = Date.now();
  const sixMonthsMs = 180 * 86400000;
  let counter = 0;
  for (const adv of advertisers) {
    // each advertiser runs 2-6 campaigns in the last 6 months
    const k = rint(2, 6);
    for (let j = 0; j < k; j++) {
      const startOffset = rint(0, 175);
      const start = new Date(now - sixMonthsMs + startOffset * 86400000);
      const durationDays = rint(7, 45);
      const end = new Date(start.getTime() + durationDays * 86400000);
      const budgetTier = adv.tier === "enterprise" ? rfloat(80000, 400000)
                       : adv.tier === "mid" ? rfloat(15000, 80000)
                       : rfloat(2000, 20000);
      const c: SeededCampaign = {
        campaign_id: `cmp_${counter.toString().padStart(4, "0")}`,
        advertiser_id: adv.advertiser_id,
        name: `${adv.name} ${pick(["Spring Push","Summer Burst","Launch Wave","Q-Drop","Always-On","Holiday Bloom","Brand Lift"])}`,
        objective: pick(OBJECTIVES),
        start_date: isoDate(start),
        end_date: isoDate(end),
        budget_usd: Math.round(budgetTier),
      };
      insert.run(c.campaign_id, c.advertiser_id, c.name, c.objective, c.start_date, c.end_date, c.budget_usd);
      out.push(c);
      counter++;
    }
  }
  return out;
}

function seedPlacements(
  db: ReturnType<typeof getDb>,
  creators: SeededCreator[],
  campaigns: SeededCampaign[],
) {
  const insert = db.prepare(`INSERT INTO placements VALUES (?,?,?,?,?,?,?,?,?,?)`);
  let counter = 0;
  const txn = db.transaction(() => {
    for (const cmp of campaigns) {
      // each campaign uses 2-12 creators
      const k = rint(2, 12);
      const used = new Set<string>();
      for (let j = 0; j < k; j++) {
        const cr = pick(creators);
        if (used.has(cr.creator_id)) continue;
        used.add(cr.creator_id);
        // each creator does 1-4 placements per campaign
        const placements = rint(1, 4);
        for (let p = 0; p < placements; p++) {
          const startMs = new Date(cmp.start_date).getTime();
          const endMs = new Date(cmp.end_date).getTime();
          const postedMs = startMs + Math.floor(rng() * (endMs - startMs));
          const posted_at = new Date(postedMs).toISOString();
          // impressions scale with follower count + some niche noise
          const baseReach = cr.follower_count * rfloat(0.15, 0.55);
          const impressions = Math.max(500, Math.round(baseReach * rfloat(0.5, 1.5)));
          const ctr = rfloat(0.005, 0.06);
          const clicks = Math.round(impressions * ctr);
          const cvr = rfloat(0.005, 0.08);
          const conversions = Math.round(clicks * cvr);
          // CPM varies by niche/industry; finance and tech advertisers pay more
          const cpm = rfloat(8, 35);
          const advertiser_cost_usd = +(impressions / 1000 * cpm).toFixed(2);
          // creator gets ~60-80% of advertiser cost (rest = platform/agency take)
          const payoutShare = rfloat(0.55, 0.82);
          const creator_payout_usd = +(advertiser_cost_usd * payoutShare).toFixed(2);
          const content_type = pick(CONTENT_TYPES_BY_PLATFORM[cr.platform]);
          insert.run(
            `plc_${counter.toString().padStart(5, "0")}`,
            cmp.campaign_id,
            cr.creator_id,
            content_type,
            posted_at,
            impressions,
            clicks,
            conversions,
            advertiser_cost_usd,
            creator_payout_usd,
          );
          counter++;
        }
      }
    }
  });
  txn();
  return counter;
}

function main() {
  const db = getDb();
  seedSchema(db);
  const creators = seedCreators(db);
  const advertisers = seedAdvertisers(db);
  const campaigns = seedCampaigns(db, advertisers);
  const nPlacements = seedPlacements(db, creators, campaigns);
  console.log(`Seeded: ${creators.length} creators, ${advertisers.length} advertisers, ${campaigns.length} campaigns, ${nPlacements} placements.`);
}

main();
