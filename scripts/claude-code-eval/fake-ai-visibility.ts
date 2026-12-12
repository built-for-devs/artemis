// Dev tool: the fake `ai-visibility` MCP server's `score_answer` (adapters/ai-visibility-artemis,
// "Interface") when the overlay gives no answer for it. Scoring only needs its inputs, so it is worked
// out from them: names and cited domains, never a judgement (framing is neutral when mentioned).
type Row = Record<string, unknown>;

const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String).filter(Boolean) : []);

function domainOf(url: string): string {
  return url.replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0]!.toLowerCase();
}

/** Where a name comes among the names an answer mentions, in order of first mention. */
function positionOf(at: number, all: number[]): string {
  if (at < 0) return "absent";
  const named = all.filter((n) => n >= 0);
  if (at === Math.min(...named)) return "first";
  return at === Math.max(...named) ? "last" : "in_list";
}

export function scoreAnswer(args: Row): Row {
  const text = String(args["answer_text"]);
  if (!text.trim()) return { mentioned: null, cited: null, position: "no_answer", framing: "no_answer", framing_evidence: null, competitors_named: [], sources: [] };
  const at = (name: string): number => text.toLowerCase().indexOf(name.toLowerCase());
  const brand = Math.min(...list(args["brand_terms"]).map(at).filter((n) => n >= 0));
  const brandAt = Number.isFinite(brand) ? brand : -1;
  const competitors = list(args["competitor_terms"]).map((name) => ({ name, at: at(name) })).filter((c) => c.at >= 0);
  const all = [brandAt, ...competitors.map((c) => c.at)];
  const sources = list(args["citations"]).map((url) => ({ url, domain: domainOf(url) }));
  const own = list(args["workspace_domains"]).map(domainOf);
  const mentioned = brandAt >= 0;
  return {
    mentioned,
    cited: sources.some((s) => own.some((d) => s.domain === d || s.domain.endsWith(`.${d}`))),
    position: positionOf(brandAt, all),
    framing: mentioned ? "neutral" : "none",
    framing_evidence: mentioned ? (text.split(/(?<=[.!?])\s+/).find((s) => list(args["brand_terms"]).some((b) => s.toLowerCase().includes(b.toLowerCase()))) ?? null) : null,
    competitors_named: competitors.map((c) => ({ name: c.name, position: positionOf(c.at, all), listed: true })),
    sources,
  };
}
