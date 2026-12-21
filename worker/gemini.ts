import { GoogleGenAI } from "@google/genai/web";
import { z } from "zod";
import type { CodeLanguage, DifficultyLevel } from "../src/types/domain";

const PRIMARY_GRADING_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GRADING_MODEL = "gemini-3.1-flash-lite";

export class GeminiRateLimitError extends Error {
  readonly status = 429;
  constructor(message: string) {
    super(message);
    this.name = "GeminiRateLimitError";
  }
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

function isRetryableToFallback(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  if (isRateLimitError(err)) return true;
  const e = err as { status?: number; message?: string };
  if (e.status === 404 || e.status === 503 || e.status === 504 || e.status === 500) {
    return true;
  }
  const msg = (e.message || "").toLowerCase();
  return (
    msg.includes("not found") ||
    msg.includes("unsupported") ||
    msg.includes("503") ||
    msg.includes("high demand") ||
    msg.includes("service_unavailable") ||
    msg.includes("timeout") ||
    msg.includes("aborted")
  );
}

const GradingResultItemSchema = z.object({
  questionId: z.string(),
  score: z.number().min(0).max(10),
  strengths: z.array(z.string()),
  missingPoints: z.array(z.string()),
  improvedAnswer: z.string(),
});

const GradingResponseSchema = z.object({
  overallScore: z.number().min(0).max(100),
  summaryFeedback: z.string(),
  results: z.array(GradingResultItemSchema),
});

export type GeminiGradingOutput = z.infer<typeof GradingResponseSchema> & {
  modelUsed: string;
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

export async function gradeMockSubmissionEdge(params: {
  apiKey?: string;
  model?: string;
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
    httpOptions: { timeout: 25_000 },
  });

  const preferred =
    params.model === FALLBACK_GRADING_MODEL
      ? FALLBACK_GRADING_MODEL
      : PRIMARY_GRADING_MODEL;
  const candidates = Array.from(
    new Set([preferred, PRIMARY_GRADING_MODEL, FALLBACK_GRADING_MODEL])
  );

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
        : "[UNATTEMPTED — left blank by candidate]";

      return [
        `### Question ${idx + 1} (questionId: "${item.questionId}")`,
        `Topic: ${item.topic} | Difficulty: ${item.difficulty} | Time: ${item.timeSpentSeconds}s (target ${item.targetTimeSeconds}s)`,
        `Question:\n${item.question}`,
        `Reference Ideal Answer:\n${item.idealAnswer}`,
        `Required Key Points:\n${item.keyPoints.map((k) => `- ${k}`).join("\n")}`,
        `Candidate Answer:\n${userAnswer}`,
      ].join("\n\n");
    })
    .join("\n\n---\n\n");

  const systemInstruction = `You are a Principal Technical Interview Grader.
Grade ALL questions from this single mock exam in one pass by comparing each Candidate Answer against its Reference Ideal Answer and Required Key Points.
Rules:
- Score each question strictly from 0 to 10 (unattempted questions MUST be scored 0).
- Compute overallScore from 0 to 100 matching the average quality across all questions (unattempted counts as 0).
- Write summaryFeedback in 2–3 crisp, actionable sentences.
- For every questionId, return strengths, missingPoints (referencing any missed keyPoints), and a concise improvedAnswer.
- Return strictly valid JSON matching the schema.`;

  const input = `Mock Exam: ${params.mockTitle}\nTotal Questions: ${params.items.length}\n\n${itemsBlock}`;

  let lastError: unknown;
  for (const model of candidates) {
    try {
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
          thinking_level: "low",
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
            strengths: [],
            missingPoints: item.attempted
              ? ["Could not match grading result"]
              : item.keyPoints,
            improvedAnswer: item.idealAnswer,
          };
        }
        return {
          ...found,
          score: item.attempted
            ? Math.max(0, Math.min(10, Math.round(found.score)))
            : 0,
        };
      });

      const avg100 = Math.round(
        (normalizedResults.reduce((s, r) => s + r.score, 0) /
          Math.max(1, normalizedResults.length)) *
          10
      );

      return {
        overallScore: Math.max(
          0,
          Math.min(100, Math.round(parsed.overallScore ?? avg100))
        ),
        summaryFeedback: parsed.summaryFeedback,
        results: normalizedResults,
        modelUsed: model,
      };
    } catch (err: unknown) {
      lastError = err;
      if (!isRetryableToFallback(err)) {
        throw err;
      }
    }
  }

  if (isRateLimitError(lastError)) {
    throw new GeminiRateLimitError(
      "Gemini API free-tier rate limit (429) reached. Showing local ideal answers and key points instead."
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
  const activeModel = preferredModel || PRIMARY_GRADING_MODEL;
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
  const candidates = Array.from(
    new Set([activeModel, PRIMARY_GRADING_MODEL, FALLBACK_GRADING_MODEL])
  );
  let lastError = "Failed to reach Gemini API";
  for (const model of candidates) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { timeout: 15_000 },
      });
      const res = await ai.interactions.create({
        model,
        input: "Reply with the single word OK.",
        store: false,
      });
      if (res.output_text) {
        return { configured: true, model, reachable: true };
      }
    } catch (err: unknown) {
      lastError =
        err instanceof Error ? err.message : "Failed to reach Gemini API";
      if (!isRetryableToFallback(err)) break;
    }
  }
  return {
    configured: true,
    model: activeModel,
    reachable: false,
    error: lastError,
  };
}
