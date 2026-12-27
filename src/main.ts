import { flow, StepError, task, type TaskContext } from "@renderinc/sdk/workflows";

type Doc = { source: string; note: string };
type Analysis = { points: string[]; taskRunId: string | null };

const retry = { maxRetries: 2, waitDurationMs: 500, backoffScaling: 2 };

function searchDocs(topic: string): Doc[] {
  return [
    { source: "docs", note: `Core concepts for ${topic}` },
    { source: "benchmarks", note: `Latency and replay profile for ${topic}` },
  ];
}

function analyzeResults(topic: string, docs: Doc[]): string[] {
  // Deterministic failure hook so the retry + StepError fallback path is easy to demo.
  if (/flaky|fail/i.test(topic)) {
    throw new Error(`Simulated analysis failure for "${topic}"`);
  }
  return docs.map((d) => `[${d.source}] ${d.note} (${topic})`);
}

function synthesize(topic: string, points: string[], analysisRunId: string | null) {
  const hasModelKey = Boolean(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY);
  // Replace with an LLM API call once OPENAI_API_KEY or ANTHROPIC_API_KEY is configured.
  return {
    topic,
    mode: hasModelKey ? "model-ready" : "zero-key-demo",
    analysisRunId,
    summary: `Brief for "${topic}":\n${points.map((p) => `- ${p}`).join("\n")}`,
  };
}

// Isolated task on its own compute, invoked by the flow via ctx.invoke.
const analyzeSources = task(
  { name: "analyzeSources", retry },
  (ctx: TaskContext, topic: string, docs: Doc[]): Analysis => ({
    points: analyzeResults(topic, docs),
    taskRunId: ctx.metadata.taskRunId ?? null,
  }),
);

flow({ name: "researchAgent" }, async (ctx, topic: string) => {
  const docs = await ctx.step("searchDocs", searchDocs, [topic], { retry });
  await ctx.sleep("10s");

  let points: string[];
  let analysisRunId: string | null = null;
  try {
    const analysis = await ctx.invoke(analyzeSources, [topic, docs]);
    points = analysis.points;
    analysisRunId = analysis.taskRunId;
  } catch (error) {
    if (!(error instanceof StepError)) throw error;
    points = await ctx.step("fallbackAnalysis", () => [`Fallback notes for ${topic}`]);
  }

  return await ctx.step("synthesize", synthesize, [topic, points, analysisRunId]);
});
