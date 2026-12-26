import { GoogleGenAI } from "@google/genai/web";
import { z } from "zod";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  GEMINI_MODEL_BY_ID,
  getFallbackModelChain,
} from "../src/lib/gemini-models";
import {
  MISTAKE_CATEGORIES,
  type CodeLanguage,
  type DifficultyLevel,
  type MistakeCategory,
} from "../src/types/domain";

const MISTAKE_CATEGORY_BY_LOWER = new Map<string, MistakeCategory>(
  MISTAKE_CATEGORIES.map((c) => [c.toLowerCase(), c])
);

export function normalizeMistakeCategory(
  raw: string | undefined,
  scoreOutOf10: number,
  attempted: boolean
): MistakeCategory {
  if (!attempted) return "Unattempted / Skipped";
  if (scoreOutOf10 > 6) return "None";
  const trimmed = (raw || "").trim().toLowerCase();
  const exact = MISTAKE_CATEGORY_BY_LOWER.get(trimmed);
  if (exact && exact !== "None" && exact !== "Unattempted / Skipped") {
    return exact;
  }
  if (trimmed.includes("edge")) return "Missed Edge Cases";
  if (trimmed.includes("complex")) return "Suboptimal Complexity";
  if (trimmed.includes("cache") || trimmed.includes("memory"))
    return "Memory / Cache Inefficiency";
  if (
    trimmed.includes("concurr") ||
    trimmed.includes("lock") ||
    trimmed.includes("race") ||
    trimmed.includes("atomic")
  )
    return "Concurrency / Race Condition";
  if (trimmed.includes("math") || trimmed.includes("deriv"))
    return "Math / Derivation Error";
  if (trimmed.includes("numer") || trimmed.includes("float"))
    return "Numerical Instability";
  if (trimmed.includes("trade")) return "Weak Trade-offs";
  if (trimmed.includes("system") || trimmed.includes("bottleneck"))
    return "System Design Bottleneck";
  if (trimmed.includes("structure") && trimmed.includes("data"))
    return "Incorrect Data Structure / Algorithm";
  if (trimmed.includes("proof") || trimmed.includes("intuit"))
    return "Incomplete Proof / Intuition";
  if (trimmed.includes("api") || trimmed.includes("schema"))
    return "API / Schema Design Flaw";
  if (trimmed.includes("syntax") || trimmed.includes("bug"))
    return "Syntax / Implementation Bug";
  if (trimmed.includes("unclear") || trimmed.includes("clarity"))
    return "Unclear Structure";
  if (trimmed.includes("shallow")) return "Shallow Explanation";
  if (trimmed.includes("assum")) return "Assumptions Not Stated";
  if (trimmed.includes("latenc") || trimmed.includes("net"))
    return "Low-Latency / Networking Miss";
  if (trimmed.includes("overfit") || trimmed.includes("bias"))
    return "Overfitting / Stat Bias";
  if (trimmed.includes("codebase")) return "Codebase Context Miss";
  if (trimmed.includes("time")) return "Time Pressure";
  return "Conceptual Gap";
}

export class GeminiRateLimitError extends Error {
  readonly status = 429;
  constructor(message: string) {
    super(message);
    this.name = "GeminiRateLimitError";
  }
}

function isApiKeyAuthError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const msg = ((err as { message?: string }).message || "").toLowerCase();
  return (
    msg.includes("api_key_invalid") ||
    msg.includes("api key not valid") ||
    msg.includes("invalid api key")
  );
}

function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { status?: number; message?: string };
  if (e.status === 429) return true;
  const msg = (e.message || "").toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("resource_exhausted")
  );
}

function isRetryableToFallback(err: unknown, model: string): boolean {
  if (!err || typeof err !== "object") return false;
  if (isApiKeyAuthError(err)) return false;
  if (isRateLimitError(err)) return true;
  const e = err as { status?: number; message?: string };
  if (
    e.status === 404 ||
    e.status === 503 ||
    e.status === 504 ||
    e.status === 500
  ) {
    return true;
  }
  const msg = (e.message || "").toLowerCase();
  if (
    msg.includes("not found") ||
    msg.includes("unsupported") ||
    msg.includes("503") ||
    msg.includes("high demand") ||
    msg.includes("service_unavailable") ||
    msg.includes("timeout") ||
    msg.includes("aborted") ||
    msg.includes("empty grading") ||
    err instanceof SyntaxError ||
    err instanceof z.ZodError
  ) {
    return true;
  }
  // If a higher/preview/paid-tier model is rejected for billing/tier permissions, fall back to Flash-Lite
  if (
    model !== DEFAULT_GEMINI_MODEL &&
    model !== FALLBACK_GEMINI_MODEL &&
    (e.status === 403 ||
      msg.includes("free tier") ||
      msg.includes("billing") ||
      msg.includes("permission") ||
      msg.includes("not available"))
  ) {
    return true;
  }
  return false;
}

const GradingResultItemSchema = z.object({
  questionId: z.string(),
  score: z.number().min(0).max(10),
  idealMatchPct: z.number().min(0).max(100).optional(),
  coveredKeyPointsCount: z.number().int().min(0).optional(),
  mistakeCategory: z.string().optional(),
  strengths: z.array(z.string()),
  missingPoints: z.array(z.string()),
  improvedAnswer: z.string(),
});

const GradingResponseSchema = z.object({
  overallScore: z.number().min(0).max(100),
  summaryFeedback: z.string(),
  results: z.array(GradingResultItemSchema),
});

export type GeminiGradingOutput = Omit<
  z.infer<typeof GradingResponseSchema>,
  "results"
> & {
  results: Array<{
    questionId: string;
    score: number;
    mistakeCategory: MistakeCategory;
    strengths: string[];
    missingPoints: string[];
    improvedAnswer: string;
  }>;
  modelUsed: string;
  fallbackFrom?: string;
};

const GRADING_JSON_SCHEMA = {
  type: "object",
  properties: {
    overallScore: {
      type: "integer",
      minimum: 0,
      maximum: 100,
    },
    summaryFeedback: {
      type: "string",
    },
    results: {
      type: "array",
      items: {
        type: "object",
        properties: {
          questionId: { type: "string" },
          score: {
            type: "integer",
            minimum: 0,
            maximum: 10,
          },
          idealMatchPct: {
            type: "integer",
            minimum: 0,
            maximum: 100,
          },
          coveredKeyPointsCount: {
            type: "integer",
            minimum: 0,
          },
          mistakeCategory: {
            type: "string",
            enum: [...MISTAKE_CATEGORIES],
          },
          strengths: {
            type: "array",
            items: { type: "string" },
          },
          missingPoints: {
            type: "array",
            items: { type: "string" },
          },
          improvedAnswer: {
            type: "string",
          },
        },
        required: [
          "questionId",
          "score",
          "idealMatchPct",
          "coveredKeyPointsCount",
          "mistakeCategory",
          "strengths",
          "missingPoints",
          "improvedAnswer",
        ],
      },
    },
  },
  required: ["overallScore", "summaryFeedback", "results"],
};

export interface SubmissionAnswerInput {
  questionId: string;
  topic: string;
  difficulty: DifficultyLevel;
  question: string;
  idealAnswer: string;
  keyPoints: string[];
  attempted: boolean;
  answerText: string;
  answerCode: string;
  codeLanguage: CodeLanguage;
  timeSpentSeconds: number;
  targetTimeSeconds: number;
}

function compactText(text: string, maxChars: number): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 3)}...`;
}

export async function gradeMockSubmissionEdge(params: {
  apiKey?: string;
  model?: string;
  candidateModels?: string[];
  mockTitle: string;
  items: SubmissionAnswerInput[];
}): Promise<GeminiGradingOutput> {
  if (!params.apiKey || params.apiKey === "your_gemini_api_key_here") {
    throw new Error(
      "GEMINI_API_KEY is not configured in Cloudflare Worker secrets."
    );
  }

  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { timeout: 35_000 },
  });

  const preferred = params.model || DEFAULT_GEMINI_MODEL;
  const candidates =
    params.candidateModels && params.candidateModels.length > 0
      ? params.candidateModels
      : getFallbackModelChain(preferred);

  // Compact yet complete context per question to conserve input tokens without losing key rubric details
  const itemsBlock = params.items
    .map((item, idx) => {
      const userAnswer = item.attempted
        ? [
            item.answerText.trim(),
            item.answerCode.trim()
              ? `\`\`\`${item.codeLanguage}\n${item.answerCode.trim()}\n\`\`\``
              : "",
          ]
            .filter(Boolean)
            .join("\n\n")
        : "[UNATTEMPTED]";

      return [
        `# Q${idx + 1} [id="${item.questionId}"] (${item.topic} | ${item.difficulty} | ${item.timeSpentSeconds}s/${item.targetTimeSeconds}s)`,
        `Prompt: ${compactText(item.question, 950)}`,
        `KeyPoints (${item.keyPoints.length} total):\n${item.keyPoints.map((k, kIdx) => `${kIdx + 1}. ${k}`).join("\n")}`,
        `Reference (Ideal Answer): ${compactText(item.idealAnswer, 1600)}`,
        `Candidate:\n${compactText(userAnswer, 3200)}`,
      ].join("\n");
    })
    .join("\n---\n");

  const systemInstruction = `You are a Principal Quant & Systems Interview Grader at a top trading firm / tier-1 engineering loop.
Evaluate ALL questions in one strict pass by measuring BOTH:
(A) KeyPoint Coverage (coveredKeyPointsCount out of the listed KeyPoints — count a point ONLY when explained accurately with real mechanism/derivation/numbers, never buzzword name-drops), AND
(B) Closeness to the Reference Ideal Answer (idealMatchPct from 0 to 100 — covering every essential detail, formula, derivation step, edge case, complexity bound, failure mode, and trade-off in the Reference).

Strict Grading Rubric (0–10 per question — NEVER award 10/10 unless EVERY point and detail is covered):
- 10: ONLY when ALL KeyPoints are accurately covered (coveredKeyPointsCount == total) AND idealMatchPct >= 95 AND zero required details, edge cases, derivations, or trade-offs are missing or wrong. missingPoints MUST be [].
- 8–9: Nearly complete (idealMatchPct 80–94%). Core + almost all KeyPoints nailed, missing only 1 minor detail or nuance; explicitly list it in missingPoints.
- 6–7: Solid partial answer (idealMatchPct 60–79%). Right direction, but misses 1–2 KeyPoints, derivation steps, complexity bounds, or important edge cases.
- 4–5: Incomplete (idealMatchPct 40–59%). Roughly half the ideal answer or multiple KeyPoints missing/imprecise.
- 1–3: Superficial or flawed (idealMatchPct 1–39%). Major conceptual/math/complexity error or buzzwords without substance.
- 0: [UNATTEMPTED], completely wrong, or irrelevant.

Hard Consistency Rules:
- Unattempted questions MUST get score=0, idealMatchPct=0, coveredKeyPointsCount=0, mistakeCategory="Unattempted / Skipped" (or "Time Pressure" on timeout).
- Attempted answers with score <= 6: MUST pick a concrete technical flaw (never "Unattempted / Skipped").
- Score >= 7: mistakeCategory="None".
- overallScore (0–100) MUST equal the rounded mean of (score * 10) across all questions.

Token Efficiency Rules (be dense, concrete, never verbose):
- summaryFeedback: max 2 crisp sentences diagnosing overall strength + exact gap vs ideal answers.
- strengths: 1–3 short bullet phrases (<16 words each; empty array if score <= 1).
- missingPoints: [] ONLY when score == 10; otherwise list every exact missed KeyPoint or ideal-answer detail (up to 6 concise bullets).
- improvedAnswer: tight 2–4 sentence model-level synthesis hitting all missed KeyPoints directly.`;

  const input = `Mock: ${params.mockTitle} (${params.items.length} Qs)\n\n${itemsBlock}`;
  const maxOutputTokens = Math.min(
    16384,
    Math.max(2600, params.items.length * 650)
  );

  let lastError: unknown;
  for (const model of candidates) {
    try {
      const modelMeta = GEMINI_MODEL_BY_ID.get(model);
      const response = await ai.interactions.create({
        model,
        system_instruction: systemInstruction,
        input,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: GRADING_JSON_SCHEMA,
        },
        generation_config: {
          thinking_level: modelMeta?.thinkingLevel ?? "low",
          max_output_tokens: maxOutputTokens,
        },
        store: false,
      });

      const text = response.output_text;
      if (!text) {
        throw new Error(`Gemini (${model}) returned an empty grading response.`);
      }

      const parsed = GradingResponseSchema.parse(JSON.parse(text));
      const byId = new Map(parsed.results.map((r) => [r.questionId, r]));
      const normalizedResults = params.items.map((item) => {
        const found = byId.get(item.questionId);
        if (!found) {
          return {
            questionId: item.questionId,
            score: 0,
            mistakeCategory: (item.attempted
              ? "Conceptual Gap"
              : "Unattempted / Skipped") as MistakeCategory,
            strengths: [],
            missingPoints: item.attempted
              ? ["Could not match grading result"]
              : item.keyPoints,
            improvedAnswer: item.idealAnswer,
          };
        }

        const cleanedMissing = found.missingPoints
          .map((m) => m.trim())
          .filter((m) => m.length > 0 && !/^(none|n\/a|nothing|no gaps?)\.?$/i.test(m));

        let normalizedScore = 0;
        if (item.attempted) {
          normalizedScore = Math.max(0, Math.min(10, Math.round(found.score)));

          const totalKP = item.keyPoints.length;
          const coveredKP =
            typeof found.coveredKeyPointsCount === "number"
              ? Math.max(0, Math.min(totalKP || found.coveredKeyPointsCount, Math.round(found.coveredKeyPointsCount)))
              : undefined;
          const idealPct =
            typeof found.idealMatchPct === "number"
              ? Math.max(0, Math.min(100, Math.round(found.idealMatchPct)))
              : undefined;

          // Gate score against closeness to the ideal answer
          if (idealPct !== undefined) {
            const idealCap =
              idealPct >= 95 ? 10 : Math.min(9, Math.round(idealPct / 10));
            normalizedScore = Math.min(normalizedScore, idealCap);
          }

          // Gate score against substantive KeyPoint coverage
          if (totalKP > 0 && coveredKP !== undefined && coveredKP < totalKP) {
            const kpCap = Math.min(9, Math.round((coveredKP / totalKP) * 10));
            normalizedScore = Math.min(normalizedScore, kpCap);
          }

          // Never award 10/10 if any missing detail remains
          if (normalizedScore === 10 && cleanedMissing.length > 0) {
            normalizedScore = 9;
          }
        }

        const finalMissing = !item.attempted
          ? item.keyPoints
          : normalizedScore === 10
            ? []
            : cleanedMissing.length > 0
              ? cleanedMissing
              : item.keyPoints.length > 0
                ? ["Incomplete detail vs. Ideal Answer"]
                : [];

        return {
          questionId: item.questionId,
          score: normalizedScore,
          mistakeCategory: normalizeMistakeCategory(
            found.mistakeCategory,
            normalizedScore,
            item.attempted
          ),
          strengths: normalizedScore <= 1 ? [] : found.strengths,
          missingPoints: finalMissing,
          improvedAnswer: found.improvedAnswer,
        };
      });

      const avg100 = Math.round(
        (normalizedResults.reduce((s, r) => s + r.score, 0) /
          Math.max(1, normalizedResults.length)) *
          10
      );

      return {
        overallScore: Math.max(0, Math.min(100, avg100)),
        summaryFeedback: parsed.summaryFeedback,
        results: normalizedResults,
        modelUsed: model,
        fallbackFrom: model !== candidates[0] ? candidates[0] : undefined,
      };
    } catch (err: unknown) {
      lastError = err;
      if (!isRetryableToFallback(err, model)) {
        throw err;
      }
    }
  }

  if (isRateLimitError(lastError)) {
    throw new GeminiRateLimitError(
      "Gemini API rate limit (429) reached. Showing local ideal answers and key points instead."
    );
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini grading failed.");
}

export async function checkGeminiHealthEdge(
  apiKey?: string,
  livePing = false,
  preferredModel?: string
): Promise<{
  configured: boolean;
  model: string;
  reachable?: boolean;
  error?: string;
}> {
  const activeModel = preferredModel || DEFAULT_GEMINI_MODEL;
  const configured = Boolean(apiKey && apiKey !== "your_gemini_api_key_here");
  if (!configured) {
    return {
      configured: false,
      model: activeModel,
      reachable: false,
      error: "GEMINI_API_KEY is not configured in Worker secrets",
    };
  }
  if (!livePing) {
    return { configured: true, model: activeModel };
  }
  const candidates = getFallbackModelChain(activeModel);
  let lastError = "Failed to reach Gemini API";
  for (const model of candidates) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: 15_000 },
      });
      const res = await ai.interactions.create({
        model,
        input: "Reply OK.",
        generation_config: {
          thinking_level: "low",
          max_output_tokens: 16,
        },
        store: false,
      });
      if (res.output_text) {
        return { configured: true, model, reachable: true };
      }
    } catch (err: unknown) {
      lastError =
        err instanceof Error ? err.message : "Failed to reach Gemini API";
      if (!isRetryableToFallback(err, model)) break;
    }
  }
  return {
    configured: true,
    model: activeModel,
    reachable: false,
    error: lastError,
  };
}
