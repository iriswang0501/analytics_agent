import pptxgen from "pptxgenjs";
import path from "node:path";

const OUT_PATH = path.join(process.cwd(), "pitch", "analytics-agent.pptx");

const INDIGO = "6366F1";
const INDIGO_DARK = "4F46E5";
const INK = "18181B";
const SUBTLE = "71717A";
const HAIRLINE = "E4E4E7";
const BG = "FAFAFA";
const FONT = "Helvetica";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5 inches
const SW = 13.333;
const SH = 7.5;

pres.title = "Analytics Agent";
pres.author = "Analytics Agent";
pres.company = "Analytics Agent";

// =========================
// Slide 1 — Title
// =========================
{
  const slide = pres.addSlide();
  slide.background = { color: "FFFFFF" };

  // Centered logo: indigo rounded square + white sparkline + white dot
  const cx = SW / 2;
  const logoSize = 1.2;
  const logoX = cx - logoSize / 2;
  const logoY = 2.0;

  slide.addShape("roundRect", {
    x: logoX, y: logoY, w: logoSize, h: logoSize,
    fill: { color: INDIGO },
    line: { color: INDIGO, width: 0 },
    rectRadius: 0.18,
  });

  // Sparkline: 3 short white line segments forming an up-trend
  const seg = (x1: number, y1: number, x2: number, y2: number) => {
    slide.addShape("line", {
      x: logoX + x1, y: logoY + y1,
      w: x2 - x1, h: y2 - y1,
      line: { color: "FFFFFF", width: 3, endArrowType: "none" },
    });
  };
  seg(0.22, 0.88, 0.46, 0.62);
  seg(0.46, 0.62, 0.66, 0.74);
  seg(0.66, 0.74, 0.96, 0.30);

  // White dot at the end of the sparkline
  slide.addShape("ellipse", {
    x: logoX + 0.86, y: logoY + 0.20,
    w: 0.22, h: 0.22,
    fill: { color: "FFFFFF" },
    line: { color: "FFFFFF", width: 0 },
  });

  // Brand
  slide.addText("Analytics Agent", {
    x: 0, y: 3.6, w: SW, h: 0.9,
    fontSize: 54, bold: true, color: INK,
    align: "center", fontFace: FONT,
  });

  // Tagline
  slide.addText(
    "The AI data analyst built by ex-Meta DS,  your 24×7 product data scientist.",
    {
      x: 1, y: 4.65, w: SW - 2, h: 0.6,
      fontSize: 20, color: SUBTLE,
      align: "center", fontFace: FONT,
    },
  );

  slide.addNotes(
    "Open with one sentence. Who I am, what we built. Don't explain too much yet — slide 2 sets the stage.",
  );
}

// Helper for content slides
function contentSlide(opts: {
  eyebrow: string;
  headline: string;
  bullets?: { text: string; emphasize?: boolean }[];
  paragraphs?: string[];
  footnote?: string;
  notes?: string;
}) {
  const slide = pres.addSlide();
  slide.background = { color: "FFFFFF" };

  // Top hairline of indigo
  slide.addShape("rect", {
    x: 0.7, y: 0.7, w: 0.5, h: 0.04,
    fill: { color: INDIGO }, line: { color: INDIGO, width: 0 },
  });

  // Eyebrow
  slide.addText(opts.eyebrow, {
    x: 0.7, y: 0.82, w: 6, h: 0.4,
    fontSize: 12, bold: true, color: INDIGO,
    fontFace: FONT, charSpacing: 4,
  });

  // Headline
  slide.addText(opts.headline, {
    x: 0.7, y: 1.5, w: SW - 1.4, h: 1.6,
    fontSize: 40, bold: true, color: INK,
    fontFace: FONT, valign: "top",
  });

  // Body — bullets or paragraphs
  if (opts.bullets && opts.bullets.length) {
    const bulletRuns = opts.bullets.map(b => ({
      text: b.text,
      options: {
        fontSize: 20,
        bold: !!b.emphasize,
        color: b.emphasize ? INDIGO_DARK : INK,
        fontFace: FONT,
        bullet: { code: "25CF" },
        paraSpaceAfter: 14,
      },
    }));
    slide.addText(bulletRuns, {
      x: 0.95, y: 3.6, w: SW - 1.9, h: 3.2,
      valign: "top",
    });
  } else if (opts.paragraphs && opts.paragraphs.length) {
    const paraRuns = opts.paragraphs.map((p, i) => ({
      text: p,
      options: {
        fontSize: 20,
        color: INK,
        fontFace: FONT,
        paraSpaceAfter: i === opts.paragraphs!.length - 1 ? 0 : 14,
      },
    }));
    slide.addText(paraRuns, {
      x: 0.95, y: 3.6, w: SW - 1.9, h: 3.2,
      valign: "top",
    });
  }

  if (opts.footnote) {
    slide.addText(opts.footnote, {
      x: 0.7, y: SH - 0.7, w: SW - 1.4, h: 0.4,
      fontSize: 12, italic: true, color: SUBTLE,
      fontFace: FONT,
    });
  }

  if (opts.notes) slide.addNotes(opts.notes);
  return slide;
}

// =========================
// Slide 2 — Context: the shift
// =========================
contentSlide({
  eyebrow: "01 / CONTEXT",
  headline: "Big tech replaced their analysts with AI.",
  bullets: [
    { text: "Meta's Metamate now handles 50%+ of internal ad-hoc DS queries." },
    { text: "Uber's QueryGPT: ~3,000 DS questions per day." },
    { text: "Airbnb, LinkedIn, Stripe — same pattern, last 18 months." },
  ],
  notes:
    "This is not a forecast. It is what already runs inside the highest-resourced data orgs on earth. Cite the public Meta/Uber posts if asked.",
});

// =========================
// Slide 3 — Context: the gap
// =========================
contentSlide({
  eyebrow: "02 / CONTEXT",
  headline: "But the other 95% of companies can't build it.",
  bullets: [
    { text: "Big tech spent $1B+ in AI infra and hired hundreds of ML engineers." },
    { text: "A 50-person creator agency still Slacks the BI lead — and waits two weeks." },
    { text: "That gap is the market.", emphasize: true },
  ],
  notes:
    "Make the asymmetry visceral. Big tech has it. Everyone else does data work the 2015 way.",
});

// =========================
// Slide 4 — Product
// =========================
contentSlide({
  eyebrow: "03 / PRODUCT",
  headline: "Analytics Agent.",
  bullets: [
    { text: "Built by ex-Meta DS who worked on creator + ads — knows what makes these agents stick in production." },
    { text: "Org context upload: your DS uploads metric defs, table notes, common queries. The agent treats them as truth." },
    { text: "Charts, not tables: every answer auto-picks the right viz — line for trends, scatter for correlation, donut for share." },
    { text: "Pinned dashboards: any answer becomes a live card. SQL re-runs on each open." },
  ],
  footnote: "Most 'chat with your database' tools stop at the SQL. The wedge is what comes after.",
  notes:
    "Three differentiators. If you only remember one, it is context upload — the moat that compounds with every customer.",
});

// =========================
// Slide 5 — Why now
// =========================
contentSlide({
  eyebrow: "04 / TIMING",
  headline: "Three forces meeting.",
  bullets: [
    { text: "Function-calling LLMs are production-reliable. GPT-4.1 / Sonnet 4.6 cleared the bar in the last 6 months." },
    { text: "Big tech is publicly validating the pattern. Meta and Uber published this year." },
    { text: "Vertical AI is YC's hottest thesis. Harvey, Decagon, Sierra — all $1B+ in under two years." },
  ],
  footnote: "Creator economy: $250B, growing 20%/yr. Incumbent tools are 10-year-old SaaS — not AI-native.",
  notes:
    "Combination of three forces. Any one alone would be premature; together they make the window open right now.",
});

// =========================
// Slide 6 — Demo
// =========================
{
  const slide = pres.addSlide();
  slide.background = { color: BG };

  // Big indigo CTA card centered
  const cardW = 8;
  const cardH = 3.4;
  const cardX = (SW - cardW) / 2;
  const cardY = (SH - cardH) / 2 - 0.3;

  slide.addShape("roundRect", {
    x: cardX, y: cardY, w: cardW, h: cardH,
    fill: { color: INDIGO },
    line: { color: INDIGO, width: 0 },
    rectRadius: 0.2,
  });

  slide.addText("05 / DEMO", {
    x: cardX, y: cardY + 0.5, w: cardW, h: 0.4,
    fontSize: 13, bold: true, color: "C7D2FE",
    align: "center", fontFace: FONT, charSpacing: 4,
  });

  slide.addText("See it in action.", {
    x: cardX, y: cardY + 1.0, w: cardW, h: 1.0,
    fontSize: 48, bold: true, color: "FFFFFF",
    align: "center", fontFace: FONT,
  });

  slide.addText("localhost:3001", {
    x: cardX, y: cardY + 2.3, w: cardW, h: 0.5,
    fontSize: 18, color: "E0E7FF",
    align: "center", fontFace: FONT,
  });

  // Hairline below
  slide.addText("Analytics Agent — the AI data analyst built by ex-Meta DS", {
    x: 0, y: SH - 0.7, w: SW, h: 0.3,
    fontSize: 11, color: SUBTLE,
    align: "center", fontFace: FONT,
  });

  slide.addNotes(
    "Switch to the product. Demo flow: 1) ask a question (e.g., monthly revenue trend), 2) point out auto-generated chart + insights cards, 3) pin to dashboard, 4) edit context (change Micro tier threshold), 5) ask again, 6) show the agent following the new definition.",
  );
}

pres.writeFile({ fileName: OUT_PATH }).then(() => {
  console.log(`Wrote ${OUT_PATH}`);
});
