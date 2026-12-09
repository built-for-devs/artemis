// The fake Quiver's Scorecard tools: save_gtm_snapshot, get_gtm_snapshot and list_gtm_snapshots,
// after Quiver Hosted's mcp/tools/gtm-snapshots.ts, lib/gtm/snapshot.ts and lib/db/gtm-snapshots.ts.
// The rules a skill can break are checked the same way: every metric of a section that is on, found
// or missing, the currency and definitions money needs, totals only, the period's length, one
// snapshot per period and UTC day, and an agent key never replacing a person's.
//
// The tools exist only in a workspace that has a `gtmSnapshots` list. The base fixture has none, so
// no other skill's evals see them; an overlay sets the list (with `captured_at: "now"` for a row saved
// today, UTC, or "on-save" for one a person saves just before this run's first save: the reads don't
// show it until then), and a gateway eval of a skill that
// names save_gtm_snapshot in `artemis-quiver-tools` starts with an empty one.
import { z } from "zod";
import { fail, type Row, type StoreCtx, type ToolSpec } from "./fake-quiver-types.ts";
import { personOf } from "./fake-quiver-workspace.ts";

const PERIODS = ["weekly", "monthly", "quarterly"] as const;
const MAX_PERIOD_DAYS = { weekly: 7, monthly: 31, quarterly: 92 } as const;
const MAX_NUMBER = 1e12;
const MAX_BODY_BYTES = 32_768;
const DAY_MS = 86_400_000;
const AGENT = "agent:";
const EMAIL = /[a-z0-9._%+-]@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i;
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\ufeff]/g;
const ENCODED_AT = /%(25)*40/g;
const hasEmail = (v: string): boolean => EMAIL.test(v.normalize("NFKC").replace(INVISIBLE, "").replace(ENCODED_AT, "@"));
const CONTROL = /[\u0000-\u001f\u007f]/;

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max, `Use at most ${max} characters.`)
    .refine((v) => !CONTROL.test(v), "Use one line of plain text, with no line breaks or control characters.")
    .refine((v) => !hasEmail(v), "Remove the email address. A snapshot holds totals only, never people.");

const amount = z.number("Send a number, not text or null. If no tool has it, send { status: missing, reason } instead.").min(0, "Send 0 or more.").max(MAX_NUMBER);
const count = amount.int("Send a whole number.");
const percentage = z.number().min(0).max(100, "Send a percentage from 0 to 100: 42% is 42, not 0.42.");
const currency = z.string().regex(/^[A-Z]{3}$/, 'Send the three-letter currency code, e.g. "USD".');
const source = text(80);
const definition = text(500);
const reason = text(300);
const webPage = text(500).refine((v) => /^https:\/\/[^\s/@]+(\/|$|\?|#)/.test(v), "Use a full https:// address with no login in it, or leave url out.");

function metric(value: z.ZodType<number>, unit: z.ZodType<string>) {
  return z.discriminatedUnion("status", [
    z.strictObject({ status: z.literal("found"), value, prior: value.optional(), target: value.optional(), unit: unit.optional(), source, definition: definition.optional() }),
    z.strictObject({ status: z.literal("missing"), reason, target: value.optional(), definition: definition.optional() }),
  ]);
}

const targetHasCurrency = (m: { status: string; target?: number | undefined; currency?: string | undefined }): boolean => m.status !== "missing" || m.target === undefined || Boolean(m.currency);
const NEEDS_CURRENCY = { path: ["currency"], message: "A target needs a currency." };

const developers = metric(count, z.literal("developers"));
const percent = metric(percentage, z.literal("percent"));
const items = metric(count, z.literal("items"));

/** An amount of money that needs a definition when found. */
const money = z
  .discriminatedUnion("status", [
    z.strictObject({ status: z.literal("found"), value: amount, prior: amount.optional(), target: amount.optional(), currency, source, definition }),
    z.strictObject({ status: z.literal("missing"), reason, target: amount.optional(), currency: currency.optional(), definition: definition.optional() }),
  ])
  .refine(targetHasCurrency, NEEDS_CURRENCY);

const revenueInfluenced = z
  .discriminatedUnion("status", [
    z.strictObject({
      status: z.literal("found"), value: amount, prior: amount.optional(), target: amount.optional(), currency, attributionRule: definition, dealCount: count,
      byTouchpoint: z.array(z.strictObject({ touchpoint: text(80), value: amount })).max(20).optional(), source, definition: definition.optional(),
    }),
    z.strictObject({ status: z.literal("missing"), reason, target: amount.optional(), currency: currency.optional(), attributionRule: definition.optional(), definition: definition.optional() }),
  ])
  .refine(targetHasCurrency, NEEDS_CURRENCY)
  .superRefine((m, ctx) => {
    if (m.status === "missing") return;
    const parts = m.byTouchpoint ?? [];
    const names = parts.map((p) => p.touchpoint.toLowerCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["byTouchpoint"], message: "List each touchpoint once. Add its values together." });
    const total = parts.reduce((sum, p) => sum + p.value, 0);
    if (total > m.value + 0.005) ctx.addIssue({ code: "custom", path: ["byTouchpoint"], message: `The touchpoints add up to ${total}, more than the value ${m.value}. Count each deal's revenue once.` });
  });

const signups = z
  .discriminatedUnion("status", [
    z.strictObject({
      status: z.literal("found"), value: count, prior: count.optional(), target: count.optional(), unit: z.literal("signups").optional(),
      byChannel: z.array(z.strictObject({ channel: text(80), value: count })).max(20).optional(), source, definition: definition.optional(),
    }),
    z.strictObject({ status: z.literal("missing"), reason, target: count.optional(), definition: definition.optional() }),
  ])
  .superRefine((m, ctx) => {
    if (m.status === "missing") return;
    const parts = m.byChannel ?? [];
    const names = parts.map((p) => p.channel.toLowerCase());
    if (new Set(names).size !== names.length) ctx.addIssue({ code: "custom", path: ["byChannel"], message: "List each channel once. Add its signups together." });
    const total = parts.reduce((sum, p) => sum + p.value, 0);
    if (total > m.value) ctx.addIssue({ code: "custom", path: ["byChannel"], message: `The channels add up to ${total}, more than the value ${m.value}. Count each signup once.` });
  });

const SECTIONS = {
  journey: z.strictObject({
    discovery: developers, firstImpression: developers, onboardingSetup: developers, firstValue: developers, adoption: developers, expansion: developers, advocacy: developers,
    timeToFirstValue: metric(amount, z.literal("minutes")),
  }),
  product: z.strictObject({ activeDevelopers: developers, newDevelopers: developers, usagePerDeveloper: metric(amount, text(80)), developersInProduction: developers, retention: percent }),
  marketing: z.strictObject({ websiteVisitors: metric(count, z.literal("visitors")), signups, searchClicks: metric(count, z.literal("clicks")), aiVisibility: percent, contentFirstValue: developers }),
  devrel: z.strictObject({
    revenueInfluenced, activeMembers: metric(count, z.literal("members")), answeredWithin24h: percent, answeredByCommunity: percent, feedbackSubmitted: items, feedbackShipped: items,
    shippedFeedbackItems: z.array(z.strictObject({ title: text(200), url: webPage.optional() })).max(10).optional(),
    topContent: z.array(z.strictObject({ title: text(200), url: webPage.optional(), value: amount, unit: text(80) })).max(10).optional(),
  }),
  sales: z.strictObject({ accountsWithSignals: metric(count, z.literal("accounts")), pipeline: money, winRate: percent, timeToClose: metric(amount, z.literal("days")) }),
  revenue: z.strictObject({ totalRevenue: money, newRevenue: money.optional(), expansionRevenue: money.optional(), churnedRevenue: money.optional(), acquisitionCost: money.optional() }),
} as const;
const SECTION_NAMES = Object.keys(SECTIONS) as (keyof typeof SECTIONS)[];

const sections = z
  .strictObject({ journey: SECTIONS.journey.optional(), product: SECTIONS.product.optional(), marketing: SECTIONS.marketing.optional(), devrel: SECTIONS.devrel.optional(), sales: SECTIONS.sales.optional(), revenue: SECTIONS.revenue.optional() })
  .refine((s) => Object.values(s).some((v) => v !== undefined), `Send at least one section: ${SECTION_NAMES.join(", ")}.`)
  .refine((s) => Buffer.byteLength(JSON.stringify({ sections: s })) <= MAX_BODY_BYTES, `The snapshot may be at most ${MAX_BODY_BYTES} bytes. Shorten the definitions, reasons and lists.`);

const period = z.enum(PERIODS, `Use one of: ${PERIODS.join(", ")}.`);
const day = z.iso.date('Send a real date as YYYY-MM-DD, e.g. "2026-11-30".');
const saveFields = {
  period,
  period_start: day.describe("First day of the period, YYYY-MM-DD"),
  period_end: day.describe("Last day of the period, included, YYYY-MM-DD"),
  captured_at: z.iso.datetime({ offset: true, error: 'Send a date and time with its time zone, e.g. "2026-11-30T09:00:00Z", or leave captured_at out for now.' }).optional().describe("When the numbers were read; default now"),
  run_id: z.string().min(1).max(100).optional(),
};

/** What the tool lists: `sections` is left open, as on Quiver Hosted, and checked in the handler. */
const saveInput = z.strictObject({ ...saveFields, sections: z.record(z.string(), z.unknown()) });
export const gtmSnapshotSchema = z.strictObject({ ...saveFields, sections }).superRefine((v, ctx) => {
  const days = (Date.parse(v.period_end) - Date.parse(v.period_start)) / DAY_MS + 1;
  const most = MAX_PERIOD_DAYS[v.period];
  if (days < 1) ctx.addIssue({ code: "custom", path: ["period_end"], message: "Send a date on or after period_start." });
  else if (days > most) ctx.addIssue({ code: "custom", path: ["period_end"], message: `A ${v.period} period is at most ${most} days, first and last included. This one is ${days}.` });
});

const SAVE_DESCRIPTION = `Save the go-to-market numbers for one week, month or quarter. First call get_gtm_snapshot for the same period and carry its definitions and targets forward.
One snapshot per period and UTC day of captured_at. Saving the same dates again that day replaces all of it. Other dates that day are refused, so give each past period its own captured_at day. An agent key cannot replace one a person saved.
sections holds any of these; leave one out to turn it off. One that is on needs every metric not marked optional:
- journey: discovery, firstImpression, onboardingSetup, firstValue, adoption, expansion, advocacy (developers at each stage), timeToFirstValue (minutes)
- product: activeDevelopers, newDevelopers, usagePerDeveloper, developersInProduction, retention (%)
- marketing: websiteVisitors, signups, searchClicks, aiVisibility (% of tracked AI answers naming the product, not the score), contentFirstValue (developers at first value after using content)
- devrel: revenueInfluenced, activeMembers, answeredWithin24h (%), answeredByCommunity (%), feedbackSubmitted, feedbackShipped. Optional lists, at most 10: shippedFeedbackItems [{ title, url? }], topContent [{ title, url?, value, unit }]
- sales: accountsWithSignals (showing buying signals), pipeline, winRate (%), timeToClose (days)
- revenue: totalRevenue (the whole company's, not only what DevRel influenced). Optional: newRevenue, expansionRevenue, churnedRevenue, acquisitionCost (per new customer)
Each metric is { status: "found", value, prior?, target?, source, definition? } or { status: "missing", reason, target?, definition? }. source is the tool's name. Never send 0 for a number you could not read: send "missing". Numbers are 0 or more, churn too; counts are whole. % is 0 to 100: 42% is 42. usagePerDeveloper also takes unit, e.g. "API calls per week".
A found signups can have byChannel [{ channel, value }], at most 20, adding up to no more than value.
A found revenueInfluenced also needs currency ("USD"), attributionRule (when a deal counts, in words) and dealCount, and can have byTouchpoint [{ touchpoint, value }], at most 20, adding up to no more than value. A missing one can keep currency and attributionRule, and needs currency if it has a target.
A found pipeline or revenue metric also needs currency and definition (what it counts, in words). A missing one can keep currency, and needs it if it has a target.
Totals only: no emails, people or raw events. Links are https. Pass run_id when a run is open.`;

const PERCENTAGES = { product: ["retention"], marketing: ["aiVisibility"], devrel: ["answeredWithin24h", "answeredByCommunity"], sales: ["winRate"] } as const;

/** Quiver saves a percentage between 0 and 1 and warns that it looks like a fraction. */
function percentWarnings(saved: Row): string[] {
  return Object.entries(PERCENTAGES).flatMap(([section, names]) =>
    names.flatMap((name) =>
      (["value", "prior", "target"] as const).flatMap((field) => {
        const n = ((saved[section] as Row | undefined)?.[name] as Row | undefined)?.[field];
        if (typeof n !== "number" || n <= 0 || n >= 1) return [];
        const meant = Number((n * 100).toFixed(4));
        return [`${section}.${name}.${field} was saved as ${n}%. Percentages are 0 to 100: if you meant ${meant}%, save again with ${meant}.`];
      }),
    ),
  );
}

const summary = (s: Row): Row => {
  const { sections: _sections, ...rest } = s;
  return rest;
};
const utcDay = (v: unknown): string => new Date(String(v)).toISOString().slice(0, 10);

/** What Quiver says when the day already has a snapshot this save may not replace. */
function refusal(there: Row, v: Row, sameDates: boolean): string {
  const what = `The ${String(there["period"])} snapshot for ${String(there["period_start"])} to ${String(there["period_end"])} (id ${String(there["id"])}), captured on ${utcDay(there["captured_at"])} UTC,`;
  return sameDates
    ? `${what} was not saved by an agent key, so an agent key cannot replace it. Nothing was saved. Ask a workspace member to save it with their own key.`
    : `${what} is in the way: there is one per period and UTC day, and a save never replaces other dates. Nothing was saved. To save ${String(v["period_start"])} to ${String(v["period_end"])}, send a captured_at on another UTC day.`;
}

export function snapshotTools(ctx: StoreCtx): Record<string, ToolSpec> {
  if (!ctx.ws.gtmSnapshots) return {};
  const rows = (): Row[] => ctx.ws.gtmSnapshots ?? [];
  const capture = (mark: string): void => {
    ctx.ws.gtmSnapshots = rows().map((s) => (s["captured_at"] === mark ? { ...s, captured_at: ctx.now().toISOString() } : s));
  };
  capture("now");
  const newestFirst = (p: unknown): Row[] => rows().filter((s) => s["captured_at"] !== "on-save" && (!p || s["period"] === p)).sort((a, b) => Date.parse(String(b["captured_at"])) - Date.parse(String(a["captured_at"])));
  return {
    save_gtm_snapshot: {
      description: SAVE_DESCRIPTION,
      input: saveInput,
      handler: (a) => {
        const parsed = gtmSnapshotSchema.safeParse(a);
        if (!parsed.success) fail(parsed.error.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; "));
        const v = parsed.data;
        const capturedAt = v.captured_at ?? ctx.now().toISOString();
        if (Date.parse(capturedAt) > ctx.now().getTime() + DAY_MS) fail("captured_at: captured_at is more than a day in the future. Send when the numbers were read.");
        if (Date.parse(v.period_start) > Date.parse(capturedAt) + DAY_MS) fail("period_start: The period had not started at captured_at. Send the period the numbers are for.");
        if (v.run_id && !ctx.ws.runs.some((r) => r["id"] === v.run_id && r["status"] === "running")) fail(`No open run '${v.run_id}'. Leave run_id out.`);
        const savedBy = personOf(ctx.ws.settings) ?? `${AGENT}tok_1`;
        capture("on-save");
        const there = rows().find((s) => s["period"] === v.period && utcDay(s["captured_at"]) === utcDay(capturedAt));
        if (there) {
          const sameDates = there["period_start"] === v.period_start && there["period_end"] === v.period_end;
          if (!sameDates || (savedBy.startsWith(AGENT) && !String(there["saved_by"]).startsWith(AGENT))) fail(refusal(there, v, sameDates));
        }
        ctx.write("save_gtm_snapshot", a);
        const saved: Row = { id: there?.["id"] ?? ctx.id("gtm"), period: v.period, period_start: v.period_start, period_end: v.period_end, captured_at: capturedAt, saved_by: savedBy, run_id: v.run_id ?? null, schema_version: 1, sections: v.sections };
        ctx.ws.gtmSnapshots = [...rows().filter((s) => s !== there), saved];
        const warnings = percentWarnings(v.sections);
        return { ...summary(saved), replaced: Boolean(there), sections_on: SECTION_NAMES.filter((n) => v.sections[n] !== undefined), ...(warnings.length ? { warnings } : {}) };
      },
    },
    get_gtm_snapshot: {
      description: "Read one GTM snapshot with all its sections: the one with this id, or the latest captured (of a period, when given). Returns { snapshot: null } when none has been saved yet.",
      input: z.object({ id: z.string().min(1).max(100).optional(), period: period.optional() }),
      handler: (a) => {
        if (a["id"] !== undefined && a["period"]) fail("Send id or period, not both.");
        if (a["id"] === undefined) return { snapshot: newestFirst(a["period"])[0] ?? null };
        return { snapshot: newestFirst(undefined).find((s) => s["id"] === a["id"]) ?? fail(`No GTM snapshot '${String(a["id"])}' in this workspace. Find ids with list_gtm_snapshots, or leave id out for the latest.`) };
      },
    },
    list_gtm_snapshots: {
      description: "List GTM snapshots, newest first: id, period, its dates, when it was captured, who saved it and the run. No numbers; read those with get_gtm_snapshot.",
      input: z.object({ period: period.optional(), limit: z.number().int().min(1).max(100).optional() }),
      handler: (a) => ({ snapshots: newestFirst(a["period"]).slice(0, Number(a["limit"] ?? 12)).map(summary) }),
    },
  };
}
