// Fake Quiver tools for artifacts and rubrics. Arguments, refusals and results follow Quiver Hosted's
// mcp/tools/{artifacts,rubrics}.ts; what a save does with a skill's deliverable is in skill-save.ts.
import { z } from "zod";
import { campaignRef, contains, fail, iso, resolveCampaignId, type Row, type StoreCtx, type ToolSpec } from "./fake-quiver-types.ts";
import { personOf } from "./fake-quiver-workspace.ts";
import { checkRubricBody, selectRubric } from "./rubric-body.ts";
import { applyRoute, deliverableOf, outputTypeOf, refuseMissingSections, refuseUnknownType, routeScore, saveScore, updateScore } from "./skill-save.ts";

const MAX_CONTENT = 200_000;
const opt = () => z.string().optional();
const ARTIFACT_TYPES = [
  "copywriting", "email_sequence", "cold_email", "social_content", "launch_strategy", "content_strategy", "positioning",
  "messaging", "ad_creative", "competitor_analysis", "seo", "cro", "ab_test", "landing_page", "one_pager", "pitch_deck",
  "rubric", "other",
] as const;
const ARTIFACT_STATUSES = ["draft", "review", "approved", "live", "archived"] as const;
/** A stored rubric without the fake's own keys. */
function bodyOf(r: Row): Row {
  const { source_file: _s, artifact_id: _a, title: _t, created_at: _c, updated_at: _u, ...body } = r;
  return body;
}

/** Workspace rubrics stored as artifacts of type rubric, like Quiver Hosted stores them. */
export function rubricArtifacts(ctx: StoreCtx): Row[] {
  return ctx.ws.rubrics.map((r) => {
    const audience = r["audience"] ? `, ${String(r["audience"])}` : "";
    return {
      id: String(r["artifact_id"] ?? `art_rubric_${String(r["output_type"])}${r["audience"] ? `_${String(r["audience"])}` : ""}`),
      title: String(r["title"] ?? `Rubric: ${String(r["output_type"])}${audience}`),
      type: "rubric",
      status: "approved",
      content: JSON.stringify(bodyOf(r), null, 2),
      skillUsed: "artemis:rubric",
      campaignId: null,
      createdBy: "onboarding",
      createdAt: String(r["created_at"] ?? "2026-09-01T09:00:00.000Z"),
      updatedAt: String(r["created_at"] ?? "2026-09-01T09:00:00.000Z"),
    };
  });
}

function allArtifacts(ctx: StoreCtx): Row[] {
  return [...ctx.ws.artifacts, ...rubricArtifacts(ctx)].sort((a, b) => iso(b["createdAt"]).localeCompare(iso(a["createdAt"])));
}

function artifactDetail(ctx: StoreCtx, a: Row): Row {
  return {
    ...a,
    campaign: campaignRef(ctx, a["campaignId"]),
    performanceLogs: ctx.ws.performanceLogs.filter((p) => p["artifactId"] === a["id"]).slice(0, 5),
  };
}

function rubricTool(ctx: StoreCtx): ToolSpec {
  return {
    description:
      'Get the scoring rubric for an output type: dimensions with what a 0, 2, 4 and 5 look like, sure_yes and sure_no lines, high and low thresholds, and the shape_prompt for the summary paragraph. The audience-specific rubric comes first, then one for every audience, then any other for that output type. When none exists, ask for one (save_artifact with type "rubric") rather than scoring without it.',
    input: z.object({ output_type: z.string().trim().min(1).max(64), audience: z.string().trim().max(64).optional() }),
    handler: (a) => {
      const pick = selectRubric(ctx.ws.rubrics, String(a["output_type"]), a["audience"]) ?? fail(`No rubric for output type '${String(a["output_type"])}'. Create one with save_artifact (type "rubric") or in the Quiver app before scoring.`);
      const art = rubricArtifacts(ctx)[ctx.ws.rubrics.indexOf(pick.rubric)]!;
      return { artifact_id: art["id"], title: art["title"], match: pick.match, ...bodyOf(pick.rubric) };
    },
  };
}

const isAgent = (ctx: StoreCtx): boolean => personOf(ctx.ws.settings) === null;

function refuseAgentRubric(ctx: StoreCtx, type: unknown): void {
  if (isAgent(ctx) && type === "rubric") fail("The agent key cannot change a rubric. A workspace member edits rubrics with their own key or in the Quiver app.");
}

function refuseTooLong(content: unknown): void {
  const length = typeof content === "string" ? content.length : 0;
  if (length > MAX_CONTENT) fail(JSON.stringify({ error: "content_too_large", message: `Content is ${length.toLocaleString("en-US")} units long, over the ${MAX_CONTENT.toLocaleString("en-US")} unit limit for one artifact. Shorten it.`, current_length: length, limit: MAX_CONTENT }));
}

function rubricBody(content: unknown): Row {
  const checked = checkRubricBody(String(content));
  return checked.ok ? checked.rubric : fail(`Not a valid rubric: ${checked.errors.join(" ")}`);
}

/** The run a save names: it must exist and still be running. */
function openRun(ctx: StoreCtx, id: unknown): Row | null {
  if (id === undefined) return null;
  const run = ctx.ws.runs.find((r) => r["id"] === id) ?? fail(`No run '${String(id)}' in this workspace. Use the run_id get_skill returned, or leave it out.`);
  if (run["status"] !== "running") fail(`Run '${String(id)}' is ${String(run["status"])}, not open: a save may only name a run that is still running. Start a new run with get_skill, or leave run_id out.`);
  return run;
}

const storedScore = (ctx: StoreCtx, score: Row, type: unknown): Row => ({ ...score, rubric_output_type: type, sure_no_hits: score["sure_no_hits"] ?? [], scoredAt: ctx.now().toISOString(), scoredBy: "mcp" });

/** The same save made in the last minute (a retry): same title, type, content and score. */
function recentDuplicate(ctx: StoreCtx, a: Row, score?: { value: number; max: number }): Row | undefined {
  const since = new Date(ctx.now().getTime() - 60_000).toISOString();
  return ctx.ws.artifacts.find((x) => {
    const stored = x["score"] as { value?: number; max?: number } | null;
    const sameScore = !score || (stored?.value === score.value && stored?.max === score.max);
    return x["createdBy"] === "mcp" && iso(x["createdAt"]) >= since && x["title"] === a["title"] && x["type"] === a["type"] && x["content"] === a["content"] && sameScore;
  });
}

function saveArtifact(ctx: StoreCtx, a: Row): Row {
  const isRubric = a["type"] === "rubric";
  refuseAgentRubric(ctx, a["type"]);
  if (!isRubric) refuseUnknownType(ctx, a["output_type"]);
  const run = openRun(ctx, a["run_id"]);
  const content = String(a["content"]);
  const d = deliverableOf({ outputType: a["output_type"], runSkill: run?.["job"], skillUsed: a["skill_used"], content });
  if (!isRubric) refuseMissingSections(d, content, { hasRun: run !== null });
  refuseTooLong(content);
  const score = isRubric ? undefined : (a["score"] as { value: number; max: number; reason?: string } | undefined);
  const route = score ? routeScore(ctx, d, score, (a["audience"] as string | undefined) ?? null) : null;
  const now = ctx.now().toISOString();
  const retried = recentDuplicate(ctx, a, score);
  if (retried) return { ...retried, _duplicate: true };
  const row: Row = {
    id: ctx.id("art"), title: a["title"], type: a["type"], content, status: route?.status ?? "draft", skillUsed: a["skill_used"] ?? null, runId: a["run_id"] ?? null,
    campaignId: resolveCampaignId(ctx, a["campaign_id"] as string | undefined, a["campaign_name"] as string | undefined, true) ?? null, sessionId: null, contextVersionId: ctx.ws.context["id"] ?? null,
    version: 1, parentArtifactId: null, score: score ? storedScore(ctx, { ...score, reason: score.reason ?? a["score_notes"] }, d.outputType ?? "unknown") : null, tags: a["tags"] ?? [], createdBy: "mcp", createdAt: now, updatedAt: now,
  };
  if (isRubric) {
    const body = rubricBody(content);
    ctx.ws.rubrics.unshift({ ...body, artifact_id: row["id"], title: a["title"], created_at: now });
    return { ...row, content: JSON.stringify(body, null, 2) };
  }
  ctx.ws.artifacts.push(row);
  if (!score) return row;
  return { ...row, score_route: route ? applyRoute(ctx, row, d, route, a["score_notes"] as string | undefined) : { outcome: null, note: "Score stored. No rubric with high and low lines for this output type, so nothing was routed." } };
}

/** A rubric edited in place. It becomes the newest for its output type, which is what get_rubric prefers. */
function updateRubric(ctx: StoreCtx, art: Row, a: Row): Row {
  const index = rubricArtifacts(ctx).findIndex((x) => x["id"] === art["id"]);
  const before = ctx.ws.rubrics[index]!;
  const body = a["content"] === undefined ? bodyOf(before) : rubricBody(a["content"]);
  const next: Row = { ...body, artifact_id: art["id"], title: a["title"] ?? art["title"], created_at: art["createdAt"], updated_at: ctx.now().toISOString() };
  ctx.ws.rubrics.splice(index, 1);
  ctx.ws.rubrics.unshift(next);
  return artifactDetail(ctx, rubricArtifacts(ctx)[0]!);
}

function updateArtifact(ctx: StoreCtx, a: Row): Row {
  const x = allArtifacts(ctx).find((y) => y["id"] === a["artifact_id"]) ?? fail(`No artifact found with ID '${String(a["artifact_id"])}'.`);
  refuseAgentRubric(ctx, x["type"]);
  refuseTooLong(a["content"]);
  if (x["type"] === "rubric") return updateRubric(ctx, x, a);
  const score = a["score"] as { value: number; max: number; rubric_output_type: string; reason?: string } | undefined;
  refuseUnknownType(ctx, a["output_type"]);
  refuseUnknownType(ctx, score?.rubric_output_type, "score.rubric_output_type");
  const named = outputTypeOf(a["output_type"]) ?? outputTypeOf(score?.rubric_output_type);
  if (a["content"] !== undefined && (x["skillUsed"] || x["runId"] || outputTypeOf(a["output_type"]))) {
    const stored = (x["score"] as Row | null)?.["rubric_output_type"];
    refuseMissingSections(deliverableOf({ outputType: named ?? stored, skillUsed: x["skillUsed"], content: String(x["content"]) }), String(a["content"]), { previous: String(x["content"]) });
  }
  for (const k of ["title", "content", "tags"]) if (a[k] !== undefined) x[k] = a[k];
  const campaignId = resolveCampaignId(ctx, a["campaign_id"] as string | undefined, a["campaign_name"] as string | undefined);
  if (campaignId) x["campaignId"] = campaignId;
  if (a["content"] !== undefined) x["version"] = Number(x["version"] ?? 1) + 1;
  x["updatedAt"] = ctx.now().toISOString();
  if (!score) return artifactDetail(ctx, x);
  x["score"] = storedScore(ctx, score, score.rubric_output_type);
  const d = deliverableOf({ outputType: named, skillUsed: x["skillUsed"], content: String(x["content"]) });
  const route = routeScore(ctx, d, score);
  if (!route) return artifactDetail(ctx, x);
  // Only a draft or an artifact in review moves; approved and live ones keep their status.
  if (x["status"] === "draft" || x["status"] === "review") x["status"] = route.status;
  return { ...artifactDetail(ctx, x), score_route: applyRoute(ctx, x, d, route, score.reason) };
}

/** A skill's deliverable goes to review only with a score, and nothing goes to review with a score below its rubric's low line. */
function refuseUnscoredReview(ctx: StoreCtx, x: Row): void {
  const score = x["score"] as { value: number; max: number; rubric_output_type?: string } | null | undefined;
  if (!score && !x["skillUsed"] && !x["runId"]) return;
  const d = deliverableOf({ outputType: score?.rubric_output_type, skillUsed: x["skillUsed"], content: String(x["content"]) });
  const route = routeScore(ctx, d, score ?? { value: 0, max: 1 });
  if (!route) return;
  if (!score) fail(`This ${d.outputType} has no rubric score, so it cannot go to review. Score it against its rubric (high ${route.high}, low ${route.low}) and record it with update_artifact's score, or save it with save_artifact's score, then move it to review.`);
  if (route.outcome === "below_low") fail(`This ${d.outputType} scored ${route.score}/${route.scale}, below the rubric's low line (${route.low}), so it cannot go to review. Redraft it, record the new score with update_artifact's score, then move it to review.`);
}

export function artifactTools(ctx: StoreCtx): Record<string, ToolSpec> {
  const own = (id: string): Row => ctx.ws.artifacts.find((x) => x["id"] === id) ?? fail(`No artifact found with ID '${id}'.`);
  return {
    list_artifacts: {
      description: "List artifacts with optional filtering.",
      input: z.object({ campaign_id: opt(), campaign_name: opt(), type: opt(), status: z.enum(ARTIFACT_STATUSES).optional(), limit: z.number().optional().default(20) }),
      handler: (a) => {
        const campaignId = resolveCampaignId(ctx, a["campaign_id"], a["campaign_name"]);
        return allArtifacts(ctx)
          .filter((x) => (!campaignId || x["campaignId"] === campaignId) && (!a["type"] || x["type"] === a["type"]) && (!a["status"] || x["status"] === a["status"]))
          .slice(0, Number(a["limit"] ?? 20))
          .map((x) => ({ id: x["id"], title: x["title"], type: x["type"], status: x["status"], campaign: campaignRef(ctx, x["campaignId"])?.["name"], skill_used: x["skillUsed"] ?? null, created_at: x["createdAt"] }));
      },
    },
    get_artifact: {
      description: "Get the full content and metadata of a specific artifact including its performance log entries.",
      input: z.object({ artifact_id: opt(), title: opt() }),
      handler: (a) => {
        if (!a["artifact_id"] && !a["title"]) fail("Provide either artifact_id or title.");
        if (a["artifact_id"]) return artifactDetail(ctx, allArtifacts(ctx).find((x) => x["id"] === a["artifact_id"]) ?? fail(`No artifact found with ID '${String(a["artifact_id"])}'.`));
        const hits = allArtifacts(ctx).filter((x) => contains(x["title"], String(a["title"])));
        if (hits.length === 0) fail(`No artifact found matching '${String(a["title"])}'.`);
        if (hits.length > 1) return `Found ${hits.length} artifacts matching '${String(a["title"])}': ${hits.slice(0, 5).map((x) => `${String(x["title"])} (${String(x["id"])})`).join(", ")}${hits.length > 5 ? ` … and ${hits.length - 5} more` : ""}. Provide the artifact_id.`;
        return artifactDetail(ctx, hits[0]!);
      },
    },
    save_artifact: {
      description: "Save a new artifact to the artifact library. A rubric's content is the rubric JSON (see get_rubric).",
      input: z.object({
        title: z.string(), type: z.enum(ARTIFACT_TYPES), content: z.string(), campaign_id: opt(), campaign_name: opt(), tags: z.array(z.string()).optional(), skill_used: opt(),
        run_id: z.string().trim().min(1).max(64).optional().describe("The run_id get_skill returned; stored on the artifact"),
        output_type: z.string().trim().max(64).optional().describe("The skill's output type (artemis-output-type); defaults to the run's skill or skill_used"),
        audience: z.string().trim().max(64).optional().describe("Audience slug; picks the audience-specific workspace rubric for the score lines"),
        score: saveScore.optional().describe("Your rubric score of this draft: { value, max, reason?, sure_no_hits? }. The rubric's high and low lines decide what happens: at or above high saved for review; between saved for review with a decision; below low saved as a draft with a redraft decision."),
        score_notes: z.string().trim().max(2000).optional().describe("The shape paragraph and the biggest reasons for the score"),
      }),
      handler: (a) => {
        ctx.write("save_artifact", a);
        return saveArtifact(ctx, a);
      },
    },
    update_artifact: {
      description: "Update an artifact's content, title, tags, score or campaign. The artifact is edited in place, it keeps its ID, and the previous content is saved to its version history. A score is routed like save_artifact's against the rubric's high and low lines: a draft or review artifact moves to review (above low) or draft (below low), approved and live ones keep their status, and between or below the lines a decision is raised; the result carries score_route.",
      input: z.object({
        artifact_id: z.string(), title: opt(), content: opt(), tags: z.array(z.string()).optional(), score: updateScore.optional(), campaign_id: opt(), campaign_name: opt(),
        output_type: z.string().trim().max(64).optional().describe("A skill deliverable's output type; selects the template the new content is checked against"),
      }),
      handler: (a) => {
        ctx.write("update_artifact", a);
        return updateArtifact(ctx, a);
      },
    },
    update_artifact_status: {
      description: "Update the status of an artifact. When set to live, automatically creates a close-the-loop reminder.",
      input: z.object({ artifact_id: z.string(), status: z.enum(ARTIFACT_STATUSES) }),
      handler: (a) => {
        ctx.write("update_artifact_status", a);
        if (isAgent(ctx) && a["status"] !== "draft" && a["status"] !== "review") fail(`The agent key can only set draft or review, not ${String(a["status"])}. A workspace member approves, publishes and archives.`);
        const x = own(String(a["artifact_id"]));
        if (a["status"] === "review" && x["status"] !== "review") refuseUnscoredReview(ctx, x);
        x["status"] = a["status"];
        x["updatedAt"] = ctx.now().toISOString();
        return x;
      },
    },
    archive_artifact: {
      description: "Archive an artifact by ID. Sets status to 'archived'. The artifact remains in the database and can be filtered out of list results.",
      input: z.object({ artifact_id: z.string() }),
      handler: (a) => {
        ctx.write("archive_artifact", a);
        const x = ctx.ws.artifacts.find((y) => y["id"] === a["artifact_id"]) ?? fail(`Artifact ${String(a["artifact_id"])} not found.`);
        x["status"] = "archived";
        return `Archived artifact '${String(x["title"])}' (${String(x["id"])}).`;
      },
    },
    delete_artifact: {
      description: "Permanently delete an artifact. Child versions and linked performance logs/content pieces are detached (FK nulled). This cannot be undone.",
      input: z.object({ artifact_id: z.string() }),
      handler: (a) => {
        ctx.write("delete_artifact", a);
        const x = ctx.ws.artifacts.find((y) => y["id"] === a["artifact_id"]) ?? fail(`Artifact '${String(a["artifact_id"])}' not found.`);
        ctx.ws.artifacts = ctx.ws.artifacts.filter((y) => y !== x);
        return `Deleted artifact '${String(x["title"])}' (${String(x["id"])}).`;
      },
    },
    get_rubric: rubricTool(ctx),
  };
}

