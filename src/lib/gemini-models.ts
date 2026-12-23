import type { UserModelQuota } from "@/types/domain";

export type RestrictedQuotaKey = "neon" | "hydrogen";

export interface GeminiModelOption {
  id: string;
  label: string;
  family: "Gemini 4" | "Gemini 3" | "Gemini 2.5";
  badge: string;
  description: string;
  restrictedTo: RestrictedQuotaKey | null;
  thinkingLevel: "low" | "minimal";
  freeTierFriendly: boolean;
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const FALLBACK_GEMINI_MODEL = "gemini-3.1-flash-lite";

/**
 * Complete list of active text/structured-output Gemini API models.
 * Every model below supports thinking_level: "low" (avoiding default high/medium token burn)
 * so grading stays strict like a principal interviewer while conserving daily quota.
 */
export const GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    family: "Gemini 3",
    badge: "Default • High RPD",
    description: "Fastest & most token-efficient grader; ideal for saving daily quota.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash-Lite",
    family: "Gemini 3",
    badge: "Free Tier • Fast",
    description: "Lightweight Flash-Lite backup with low token footprint.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    family: "Gemini 3",
    badge: "Free Tier • Balanced",
    description: "Balanced reasoning and reduced reasoning-step overhead.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    family: "Gemini 3",
    badge: "Free Tier • Strong Tech",
    description: "High-intelligence Flash for C++, systems & quant coding answers.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3-flash-preview",
    label: "Gemini 3 Flash Preview",
    family: "Gemini 3",
    badge: "Preview • Flash",
    description: "Gemini 3 Flash preview endpoint with fast structured output.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro Preview",
    family: "Gemini 3",
    badge: "Preview • Deep Rubric",
    description: "Deep analytical rubric verification for hard proofs & design.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: false,
  },
  {
    id: "gemini-2.5-flash-lite",
    label: "Gemini 2.5 Flash-Lite",
    family: "Gemini 2.5",
    badge: "Legacy Budget",
    description: "Budget 2.5 Flash-Lite fallback for older accounts.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-4-argon",
    label: "Gemini 4 Argon",
    family: "Gemini 4",
    badge: "Gemini 4 • Efficient",
    description: "Efficient Gemini 4 reasoning with leaner token usage vs Carbon.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: false,
  },
  {
    id: "gemini-4-carbon",
    label: "Gemini 4 Carbon",
    family: "Gemini 4",
    badge: "Gemini 4 • Flagship",
    description: "Strongest general Gemini 4 reasoning model for complex architectures.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: false,
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    family: "Gemini 4",
    badge: "Admin Gated • Limited",
    description: "Cutting-edge speed & accuracy; requires Admin per-user daily limit.",
    restrictedTo: "hydrogen",
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    family: "Gemini 4",
    badge: "Admin Gated • Limited",
    description: "Frontier Gemini 4 reasoning; requires Admin per-user daily limit.",
    restrictedTo: "neon",
    thinkingLevel: "low",
    freeTierFriendly: false,
  },
];

export const GEMINI_MODEL_BY_ID = new Map(GEMINI_MODELS.map((m) => [m.id, m]));

export function isValidGeminiModel(modelId: string | undefined): boolean {
  return Boolean(modelId && GEMINI_MODEL_BY_ID.has(modelId));
}

export function getRestrictedQuotaKey(
  modelId: string | undefined
): RestrictedQuotaKey | null {
  if (!modelId) return null;
  return GEMINI_MODEL_BY_ID.get(modelId)?.restrictedTo ?? null;
}

export function checkUserModelAccess(
  modelId: string,
  quota: UserModelQuota | undefined,
  isAdmin = false
): {
  allowed: boolean;
  quotaKey: RestrictedQuotaKey | null;
  limit: number | null;
  used: number;
  remaining: number | null;
  reason?: string;
} {
  const key = getRestrictedQuotaKey(modelId);
  if (!key) {
    return { allowed: true, quotaKey: null, limit: null, used: 0, remaining: null };
  }
  const limit =
    key === "neon"
      ? quota?.neonDailyLimit ?? 0
      : quota?.hydrogenDailyLimit ?? 0;
  const used =
    key === "neon"
      ? quota?.neonUsedToday ?? 0
      : quota?.hydrogenUsedToday ?? 0;
  const remaining = Math.max(0, limit - used);
  const label = key === "neon" ? "Gemini 4 Neon" : "Gemini 4 Hydrogen";

  if (limit <= 0) {
    return {
      allowed: false,
      quotaKey: key,
      limit,
      used,
      remaining: 0,
      reason: isAdmin
        ? `Set a daily limit > 0 for yourself to use ${label}.`
        : `${label} is restricted. Ask Admin to enable your daily limit.`,
    };
  }
  if (used >= limit) {
    return {
      allowed: false,
      quotaKey: key,
      limit,
      used,
      remaining: 0,
      reason: `Daily limit reached for ${label} (${used}/${limit} used today).`,
    };
  }
  return { allowed: true, quotaKey: key, limit, used, remaining };
}

/**
 * Safe fallback chain that never escalates to restricted models (`neon`/`hydrogen`)
 * if the caller's selected model hits a rate limit or error.
 */
export function getFallbackModelChain(preferredModel: string): string[] {
  const safePreferred = GEMINI_MODEL_BY_ID.has(preferredModel)
    ? preferredModel
    : DEFAULT_GEMINI_MODEL;
  return Array.from(
    new Set([
      safePreferred,
      DEFAULT_GEMINI_MODEL,
      FALLBACK_GEMINI_MODEL,
      "gemini-3.6-flash",
    ])
  );
}
