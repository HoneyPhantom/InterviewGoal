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

export const FLASH_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-3-flash-preview",
  "gemini-2.5-flash-lite",
] as const;

/**
 * Flash-only public grading models + Admin-restricted Gemini 4 Hydrogen / Neon.
 * Every model uses thinking_level: "low" so grading stays strict like a
 * principal interviewer while preserving daily quota.
 */
export const GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash-Lite",
    family: "Gemini 3",
    badge: "Default • High RPD",
    description: "Fastest & most token-efficient Flash grader; ideal for saving daily quota.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash-Lite",
    family: "Gemini 3",
    badge: "Flash • Fast",
    description: "Lightweight Flash-Lite automatic fallback when 3.5 is busy.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.6-flash",
    label: "Gemini 3.6 Flash",
    family: "Gemini 3",
    badge: "Flash • Balanced",
    description: "Balanced Flash reasoning fallback for general coding & design.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    family: "Gemini 3",
    badge: "Flash • Strong Tech",
    description: "High-accuracy Flash fallback for C++, systems & quant answers.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-3-flash-preview",
    label: "Gemini 3 Flash Preview",
    family: "Gemini 3",
    badge: "Flash • Preview",
    description: "Gemini 3 Flash preview endpoint for extra fallback headroom.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-2.5-flash-lite",
    label: "Gemini 2.5 Flash-Lite",
    family: "Gemini 2.5",
    badge: "Flash • Backup",
    description: "Budget 2.5 Flash-Lite final fallback when all 3.x quotas finish.",
    restrictedTo: null,
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    family: "Gemini 4",
    badge: "Admin Only • Limited",
    description: "Admin-assigned speed & accuracy tier; requires per-user daily limit.",
    restrictedTo: "hydrogen",
    thinkingLevel: "low",
    freeTierFriendly: true,
  },
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    family: "Gemini 4",
    badge: "Admin Only • Limited",
    description: "Admin-assigned flagship Gemini 4 tier; requires per-user daily limit.",
    restrictedTo: "neon",
    thinkingLevel: "low",
    freeTierFriendly: false,
  },
];

export const GEMINI_MODEL_BY_ID = new Map(GEMINI_MODELS.map((m) => [m.id, m]));

export function isValidGeminiModel(modelId: string | undefined): boolean {
  return Boolean(modelId && GEMINI_MODEL_BY_ID.has(modelId));
}

export function normalizeAssignedModel(modelId: string | undefined): string {
  return isValidGeminiModel(modelId) ? (modelId as string) : DEFAULT_GEMINI_MODEL;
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
 * Authorized fallback chain for mock grading:
 * - Honors Admin-assigned Neon/Hydrogen while daily quota remains
 * - Automatically steps down Neon -> Hydrogen (if permitted) -> full Flash chain
 * - Never escalates into Neon or Hydrogen for unpermitted users
 */
export function buildAuthorizedModelChain(
  assignedModel: string,
  quota: UserModelQuota | undefined,
  isAdmin = false
): {
  chain: string[];
  preFallbackReason?: string;
} {
  const normalized = normalizeAssignedModel(assignedModel);
  const assignedKey = getRestrictedQuotaKey(normalized);
  const ordered: string[] = [];
  let preFallbackReason: string | undefined;

  if (assignedKey) {
    const primaryAccess = checkUserModelAccess(normalized, quota, isAdmin);
    if (primaryAccess.allowed) {
      ordered.push(normalized);
    } else {
      preFallbackReason = primaryAccess.reason;
    }

    // If Neon fell back or is throttled, step down to Hydrogen only if permitted
    if (
      normalized === "gemini-4-neon" &&
      checkUserModelAccess("gemini-4-hydrogen", quota, isAdmin).allowed
    ) {
      ordered.push("gemini-4-hydrogen");
    }
  } else {
    ordered.push(normalized);
  }

  for (const flashId of FLASH_FALLBACK_MODELS) {
    if (!ordered.includes(flashId)) ordered.push(flashId);
  }

  return { chain: ordered, preFallbackReason };
}

export function getFallbackModelChain(preferredModel: string): string[] {
  const normalized = normalizeAssignedModel(preferredModel);
  return Array.from(
    new Set(
      getRestrictedQuotaKey(normalized)
        ? [normalized, ...FLASH_FALLBACK_MODELS]
        : [normalized, ...FLASH_FALLBACK_MODELS]
    )
  );
}
