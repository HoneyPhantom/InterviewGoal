import { Hono } from "hono";
import { z } from "zod";
import {
  DEFAULT_DAILY_RELEASE_TIME,
  DEFAULT_DAILY_TIMEZONE,
  formatReleaseTimestamp,
  isDailyDateReleased,
  isValidDateYmd,
  isValidTimeHm,
  isValidTimeZone,
  zonedDateTimeToUtcIso,
} from "../src/lib/daily-schedule";
import {
  buildAuthorizedModelChain,
  checkUserModelAccess,
  DEFAULT_GEMINI_MODEL,
  getRestrictedQuotaKey,
  isValidGeminiModel,
} from "../src/lib/gemini-models";
import { computeTimeQuadrant } from "../src/lib/presets";
import { resolveTopicMetadata } from "../src/lib/roadmap";
import type {
  AnalysisReport,
  AppSettings,
  JobRole,
  MistakeCategory,
  MockLevel,
  MockQuestionState,
  MockTest,
  QuestionEvaluation,
  SectionBreakdown,
  TimeQuadrant,
  UpcomingDailyDrop,
  UserProfile,
} from "../src/types/domain";
import {
  buildClearCookieHeader,
  buildSessionCookieHeader,
  createSessionToken,
  extractSessionCookie,
  hashPin,
  verifySessionToken,
} from "./auth";
import {
  buildUpsertDailyScheduleStmt,
  ensureInitialized,
  getAdminUsersOverview,
  getDailyMockScheduleMap,
  getDailyMockSchedulesWithCounts,
  getQuestionsForUser,
  getRoadmapNotes,
  getUserSettings,
  mapAnalysisRow,
  mapMockRow,
  mapRoadmapNoteRow,
  mapUserRow,
  recordUserModelUsage,
  resolveEffectiveGeminiKey,
  saveSystemGeminiKey,
  USER_SELECT_COLS,
} from "./db";
import {
  checkGeminiHealthEdge,
  GeminiRateLimitError,
  gradeMockSubmissionEdge,
} from "./gemini";
import type { Bindings, Variables } from "./types";

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

const ImportQuestionSchema = z.object({
  id: z.string().min(1, "Question id is required"),
  topicId: z.string().optional(),
  topic: z.string().min(1, "Topic is required"),
  subtopic: z.string().optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  solveTimeMinutes: z.number().min(1).max(120).optional(),
  question: z.string().min(1, "Question text is required"),
  idealAnswer: z.string().min(1, "idealAnswer is required"),
  keyPoints: z.array(z.string().min(1)).min(1, "At least 1 keyPoint is required"),
  roles: z.array(z.enum(["SDE/SWE", "QuantDeveloper"])).optional(),
  dailyDate: z.string().nullable().optional(),
});

const ImportPayloadSchema = z.object({
  questions: z.array(ImportQuestionSchema).min(1),
  sourceLabel: z.string().optional(),
  markAsDaily: z.boolean().optional(),
  dailyDate: z.string().optional(),
  dailyTitle: z.string().optional(),
  scheduleRelease: z.boolean().optional(),
  releaseTimeLocal: z.string().optional(),
  timezone: z.string().optional(),
});

function inferMistakeCategory(
  scoreOutOf10: number,
  attempted: boolean,
  timeSpent: number,
  targetTime: number
): MistakeCategory {
  if (!attempted) return "Time Pressure";
  if (scoreOutOf10 > 6) return "None";
  if (timeSpent <= targetTime * 0.5) return "Unclear Structure";
  if (timeSpent > targetTime) return "Conceptual Gap";
  return "Missed Edge Cases";
}

function isHttpsRequest(req: Request): boolean {
  const url = new URL(req.url);
  return url.protocol === "https:";
}

// Initialize D1 tables & seed data once per Worker isolate
app.use("/api/*", async (c, next) => {
  await ensureInitialized(c.env.DB, c.env.ADMIN_PIN || "6724");
  await next();
});

// Lightweight session check for login screen (no auth required)
app.get("/api/auth/session", async (c) => {
  const token = extractSessionCookie(c.req.header("cookie"));
  const inviteRequired = Boolean(c.env.INVITE_CODE);
  if (!token) {
    return c.json({ user: null, inviteRequired });
  }
  const payload = await verifySessionToken(token, c.env.AUTH_SECRET);
  if (!payload) {
    return c.json({ user: null, inviteRequired });
  }
  const row = await c.env.DB.prepare(
    `SELECT ${USER_SELECT_COLS} FROM users WHERE id = ?`
  )
    .bind(payload.sub)
    .first<Parameters<typeof mapUserRow>[0]>();

  if (!row) {
    return c.json({ user: null, inviteRequired });
  }
  return c.json({ user: mapUserRow(row), inviteRequired });
});

app.post("/api/auth/login", async (c) => {
  try {
    const body = (await c.req.json()) as {
      username?: string;
      pin?: string;
      inviteCode?: string;
      defaultRole?: JobRole;
    };

    const username = (body.username || "").trim();
    const pin = (body.pin || "").trim();

    if (!/^[a-zA-Z0-9_.-]{2,32}$/.test(username)) {
      return c.json(
        {
          error:
            "Username must be 2–32 characters (letters, numbers, _, ., -).",
        },
        { status: 400 }
      );
    }
    if (!/^\d{4}$/.test(pin)) {
      return c.json({ error: "PIN must be exactly 4 digits." }, { status: 400 });
    }

    const adminPin = c.env.ADMIN_PIN || "6724";
    const isAdminLogin = username.toLowerCase() === "admin";

    if (isAdminLogin) {
      if (pin !== adminPin) {
        return c.json({ error: "Invalid admin PIN." }, { status: 401 });
      }
      const adminRow = await c.env.DB.prepare(
        `SELECT ${USER_SELECT_COLS} FROM users WHERE username = 'admin'`
      ).first<Parameters<typeof mapUserRow>[0]>();

      if (!adminRow) {
        return c.json({ error: "Admin record missing." }, { status: 500 });
      }
      const user = mapUserRow(adminRow);
      const token = await createSessionToken(user, c.env.AUTH_SECRET);
      c.header(
        "Set-Cookie",
        buildSessionCookieHeader(token, isHttpsRequest(c.req.raw))
      );
      return c.json({ user, created: false });
    }

    const existing = await c.env.DB.prepare(
      `SELECT ${USER_SELECT_COLS}, pin_hash FROM users WHERE username = ? COLLATE NOCASE`
    )
      .bind(username)
      .first<Parameters<typeof mapUserRow>[0] & { pin_hash: string }>();

    let user: UserProfile;
    let created = false;
    const computedHash = await hashPin(pin, username);

    if (existing) {
      if (existing.pin_hash !== computedHash) {
        return c.json(
          { error: "Incorrect 4-digit PIN for this username." },
          { status: 401 }
        );
      }
      user = mapUserRow(existing);
    } else {
      // Option A: Auto-register on first login (optionally gated by INVITE_CODE)
      if (
        c.env.INVITE_CODE &&
        (body.inviteCode || "").trim() !== c.env.INVITE_CODE.trim()
      ) {
        return c.json(
          { error: "Valid workspace invite code required for new users." },
          { status: 403 }
        );
      }
      const now = new Date().toISOString();
      const userId = `u_${crypto.randomUUID().slice(0, 12)}`;
      const defaultRole: JobRole =
        body.defaultRole === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper";

      await c.env.DB.batch([
        c.env.DB.prepare(
          "INSERT INTO users (id, username, pin_hash, is_admin, default_role, created_at) VALUES (?, ?, ?, 0, ?, ?)"
        ).bind(userId, username, computedHash, defaultRole, now),
        c.env.DB.prepare(
          "INSERT OR IGNORE INTO user_settings (user_id, gemini_model, default_role, theme) VALUES (?, ?, ?, 'light')"
        ).bind(userId, DEFAULT_GEMINI_MODEL, defaultRole),
      ]);

      user = {
        id: userId,
        username,
        isAdmin: false,
        defaultRole,
        createdAt: now,
        modelQuota: {
          neonDailyLimit: 0,
          hydrogenDailyLimit: 0,
          neonUsedToday: 0,
          hydrogenUsedToday: 0,
          quotaDate: now.slice(0, 10),
        },
      };
      created = true;
    }

    const token = await createSessionToken(user, c.env.AUTH_SECRET);
    c.header(
      "Set-Cookie",
      buildSessionCookieHeader(token, isHttpsRequest(c.req.raw))
    );
    return c.json({ user, created });
  } catch (err: unknown) {
    return c.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
});

app.post("/api/auth/logout", (c) => {
  c.header("Set-Cookie", buildClearCookieHeader(isHttpsRequest(c.req.raw)));
  return c.json({ ok: true });
});

// Protect all other /api/* routes
app.use("/api/*", async (c, next) => {
  const path = new URL(c.req.url).pathname;
  if (path.startsWith("/api/auth/")) {
    return next();
  }
  const token = extractSessionCookie(c.req.header("cookie"));
  if (!token) {
    return c.json({ error: "Authentication required" }, { status: 401 });
  }
  const payload = await verifySessionToken(token, c.env.AUTH_SECRET);
  if (!payload) {
    return c.json({ error: "Session expired. Please sign in again." }, { status: 401 });
  }
  const row = await c.env.DB.prepare(
    `SELECT ${USER_SELECT_COLS} FROM users WHERE id = ?`
  )
    .bind(payload.sub)
    .first<Parameters<typeof mapUserRow>[0]>();

  if (!row) {
    return c.json({ error: "User not found" }, { status: 401 });
  }
  c.set("user", mapUserRow(row));
  return next();
});

// Single-call bootstrap for minimum Worker invocations
app.get("/api/bootstrap", async (c) => {
  const user = c.get("user")!;
  const nowMs = Date.now();
  const [
    settings,
    allQuestions,
    scheduleMap,
    mocksRes,
    analysesRes,
    notesResult,
    effectiveKey,
  ] = await Promise.all([
    getUserSettings(c.env.DB, user.id, user.defaultRole),
    getQuestionsForUser(c.env.DB, user.id),
    getDailyMockScheduleMap(c.env.DB, nowMs),
    c.env.DB.prepare(
      "SELECT * FROM mocks WHERE user_id = ? ORDER BY created_at DESC LIMIT 200"
    )
      .bind(user.id)
      .all<Record<string, unknown>>(),
    c.env.DB.prepare(
      "SELECT * FROM analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 200"
    )
      .bind(user.id)
      .all<Record<string, unknown>>(),
    getRoadmapNotes(c.env.DB, { limit: 100, offset: 0 }),
    resolveEffectiveGeminiKey(c.env.DB, c.env.GEMINI_API_KEY),
  ]);

  const mocks = (mocksRes.results || []).map(mapMockRow);
  const analyses = (analysesRes.results || []).map(mapAnalysisRow);

  const releasedQuestions = allQuestions.filter((q) =>
    isDailyDateReleased(q.dailyDate, scheduleMap, nowMs)
  );
  // Hide unreleased scheduled daily mock questions completely from non-admins
  const questions = user.isAdmin ? allQuestions : releasedQuestions;

  // Compute latest released Daily Mock batches per role
  const findLatestDaily = (role: JobRole) => {
    const matching = releasedQuestions.filter((q) =>
      role === "SDE/SWE" ? q.forSwe : q.forQuant
    );
    const dated = matching.filter((q) => Boolean(q.dailyDate));
    if (dated.length === 0) return { date: null, questionIds: [] as string[] };
    const latestDate = dated
      .map((q) => q.dailyDate!)
      .sort((a, b) => b.localeCompare(a))[0];
    return {
      date: latestDate,
      questionIds: dated
        .filter((q) => q.dailyDate === latestDate)
        .map((q) => q.id),
    };
  };

  // Compute earliest upcoming scheduled Daily Drop (metadata only — never leak question IDs or text)
  const findNextUpcomingDaily = (role: JobRole): UpcomingDailyDrop | null => {
    const upcoming = Array.from(scheduleMap.values())
      .filter((s) => !s.isReleased && Boolean(s.releaseAt))
      .sort((a, b) => Date.parse(a.releaseAt!) - Date.parse(b.releaseAt!));
    for (const s of upcoming) {
      const count = allQuestions.filter(
        (q) =>
          q.dailyDate === s.dailyDate &&
          (role === "SDE/SWE" ? q.forSwe : q.forQuant)
      ).length;
      if (count > 0) {
        return {
          dailyDate: s.dailyDate,
          title: s.title,
          releaseAt: s.releaseAt!,
          releaseTimeLocal: s.releaseTimeLocal,
          timezone: s.timezone,
          questionCount: count,
        };
      }
    }
    return null;
  };

  return c.json({
    user,
    settings,
    questions,
    mocks,
    analyses,
    roadmapNotes: notesResult.notes,
    totalNotesCount: notesResult.totalCount,
    notesHasMore: notesResult.hasMore,
    dailyByRole: {
      "SDE/SWE": findLatestDaily("SDE/SWE"),
      QuantDeveloper: findLatestDaily("QuantDeveloper"),
    },
    nextDailyDropByRole: {
      "SDE/SWE": findNextUpcomingDaily("SDE/SWE"),
      QuantDeveloper: findNextUpcomingDaily("QuantDeveloper"),
    },
    geminiConfigured: Boolean(effectiveKey),
  });
});

// Admin-only Users List & Neon/Hydrogen Quota Controls
app.get("/api/admin/users", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can view users and manage model limits." },
      { status: 403 }
    );
  }
  const users = await getAdminUsersOverview(c.env.DB);
  return c.json({ users });
});

const AdminLimitSchema = z.object({
  neonDailyLimit: z.number().int().min(0).max(10000).optional(),
  hydrogenDailyLimit: z.number().int().min(0).max(10000).optional(),
  geminiModel: z.string().optional(),
  resetTodayUsage: z.boolean().optional(),
});

app.put("/api/admin/users/:id/limits", async (c) => {
  const adminUser = c.get("user")!;
  if (!adminUser.isAdmin) {
    return c.json(
      { error: "Only admin can update user model limits." },
      { status: 403 }
    );
  }
  const targetUserId = c.req.param("id");
  const existing = await c.env.DB.prepare(
    `SELECT ${USER_SELECT_COLS} FROM users WHERE id = ?`
  )
    .bind(targetUserId)
    .first<Parameters<typeof mapUserRow>[0]>();

  if (!existing) {
    return c.json({ error: "User not found" }, { status: 404 });
  }

  const parsed = AdminLimitSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) {
    return c.json(
      { error: "Limits must be integers between 0 and 10000." },
      { status: 400 }
    );
  }

  if (
    parsed.data.geminiModel !== undefined &&
    !isValidGeminiModel(parsed.data.geminiModel)
  ) {
    return c.json(
      { error: `Unsupported Gemini model: ${parsed.data.geminiModel}` },
      { status: 400 }
    );
  }

  let nextNeonLimit =
    parsed.data.neonDailyLimit ?? Number(existing.neon_daily_limit ?? 0);
  let nextHydrogenLimit =
    parsed.data.hydrogenDailyLimit ?? Number(existing.hydrogen_daily_limit ?? 0);

  if (parsed.data.geminiModel === "gemini-4-neon") {
    if (parsed.data.neonDailyLimit === 0) {
      return c.json(
        { error: "Set Neon daily limit > 0 to assign Gemini 4 Neon." },
        { status: 400 }
      );
    }
    if (nextNeonLimit <= 0) nextNeonLimit = 5;
  }
  if (parsed.data.geminiModel === "gemini-4-hydrogen") {
    if (parsed.data.hydrogenDailyLimit === 0) {
      return c.json(
        { error: "Set Hydrogen daily limit > 0 to assign Gemini 4 Hydrogen." },
        { status: 400 }
      );
    }
    if (nextHydrogenLimit <= 0) nextHydrogenLimit = 5;
  }

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `UPDATE users SET
        neon_daily_limit = ?,
        hydrogen_daily_limit = ?,
        neon_used_count = CASE WHEN ? = 1 THEN 0 ELSE neon_used_count END,
        hydrogen_used_count = CASE WHEN ? = 1 THEN 0 ELSE hydrogen_used_count END
      WHERE id = ?`
    ).bind(
      nextNeonLimit,
      nextHydrogenLimit,
      parsed.data.resetTodayUsage ? 1 : 0,
      parsed.data.resetTodayUsage ? 1 : 0,
      targetUserId
    ),
  ];

  if (parsed.data.geminiModel !== undefined) {
    const fallbackRole =
      existing.default_role === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper";
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO user_settings (user_id, gemini_model, default_role, theme)
         VALUES (?, ?, ?, 'light')
         ON CONFLICT(user_id) DO UPDATE SET gemini_model = excluded.gemini_model`
      ).bind(targetUserId, parsed.data.geminiModel, fallbackRole)
    );
  }

  // If admin revoked access to Neon or Hydrogen while user had it selected, revert setting to safe default
  if (nextNeonLimit <= 0) {
    stmts.push(
      c.env.DB.prepare(
        "UPDATE user_settings SET gemini_model = ? WHERE user_id = ? AND gemini_model = 'gemini-4-neon'"
      ).bind(DEFAULT_GEMINI_MODEL, targetUserId)
    );
  }
  if (nextHydrogenLimit <= 0) {
    stmts.push(
      c.env.DB.prepare(
        "UPDATE user_settings SET gemini_model = ? WHERE user_id = ? AND gemini_model = 'gemini-4-hydrogen'"
      ).bind(DEFAULT_GEMINI_MODEL, targetUserId)
    );
  }

  await c.env.DB.batch(stmts);
  const users = await getAdminUsersOverview(c.env.DB);
  return c.json({ users });
});

// Shared Roadmap Notes (Personal + Public All Users list, with view counter on expand)
const VIEW_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours per user per note

const CreateRoadmapNoteSchema = z.object({
  role: z.enum(["SDE/SWE", "QuantDeveloper"]),
  scopeType: z.enum(["branch", "subtopic", "leaf"]),
  scopeId: z.string().min(1).max(160),
  scopeLabel: z.string().min(1).max(200),
  questionId: z.string().min(1).max(160).optional(),
  heading: z.string().trim().min(1, "Heading is required").max(160),
  content: z.string().trim().min(1, "Notes body is required").max(20000),
});

const UpdateRoadmapNoteSchema = z.object({
  heading: z.string().trim().min(1, "Heading is required").max(160),
  content: z.string().trim().min(1, "Notes body is required").max(20000),
});

app.get("/api/roadmap-notes", async (c) => {
  const limitRaw = c.req.query("limit");
  const offsetRaw = c.req.query("offset");
  const search = c.req.query("search") || undefined;
  const roleParam = c.req.query("role");
  const scopeIdsRaw = c.req.query("scopeIds");
  const userId = c.req.query("userId") || undefined;
  const questionId = c.req.query("questionId") || undefined;

  const limit = limitRaw ? Number(limitRaw) : 100;
  const offset = offsetRaw ? Number(offsetRaw) : 0;
  const role: JobRole | undefined =
    roleParam === "SDE/SWE" || roleParam === "QuantDeveloper"
      ? roleParam
      : undefined;
  const scopeIds = scopeIdsRaw
    ? scopeIdsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : undefined;

  const result = await getRoadmapNotes(c.env.DB, {
    limit: Number.isFinite(limit) ? limit : 100,
    offset: Number.isFinite(offset) ? offset : 0,
    search,
    role,
    scopeIds,
    userId,
    questionId,
  });
  return c.json(result);
});

app.post("/api/roadmap-notes", async (c) => {
  const user = c.get("user")!;
  const parsed = CreateRoadmapNoteSchema.safeParse(
    await c.req.json().catch(() => ({}))
  );
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return c.json(
      { error: issue?.message || "Invalid note payload" },
      { status: 400 }
    );
  }
  const now = new Date().toISOString();
  const noteId = `note_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  const d = parsed.data;
  await c.env.DB.prepare(
    `INSERT INTO roadmap_notes (
      id, user_id, username, role, scope_type, scope_id, scope_label, question_id, heading, content, view_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  )
    .bind(
      noteId,
      user.id,
      user.username,
      d.role,
      d.scopeType,
      d.scopeId.trim(),
      d.scopeLabel.trim(),
      d.questionId ?? null,
      d.heading,
      d.content,
      now,
      now
    )
    .run();

  const row = await c.env.DB.prepare(
    "SELECT * FROM roadmap_notes WHERE id = ?"
  )
    .bind(noteId)
    .first<Record<string, unknown>>();
  return c.json({ note: row ? mapRoadmapNoteRow(row) : null });
});

app.put("/api/roadmap-notes/:id", async (c) => {
  const user = c.get("user")!;
  const noteId = c.req.param("id");
  const existing = await c.env.DB.prepare(
    "SELECT * FROM roadmap_notes WHERE id = ?"
  )
    .bind(noteId)
    .first<Record<string, unknown>>();

  if (!existing) {
    return c.json({ error: "Note not found" }, { status: 404 });
  }
  if (String(existing.user_id) !== user.id && !user.isAdmin) {
    return c.json({ error: "You can only edit your own notes." }, { status: 403 });
  }

  const parsed = UpdateRoadmapNoteSchema.safeParse(
    await c.req.json().catch(() => ({}))
  );
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return c.json(
      { error: issue?.message || "Invalid note update" },
      { status: 400 }
    );
  }
  const now = new Date().toISOString();
  const updateStmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      "UPDATE roadmap_notes SET heading = ?, content = ?, updated_at = ? WHERE id = ?"
    ).bind(parsed.data.heading, parsed.data.content, now, noteId),
  ];
  if (noteId.startsWith("qnote_") && existing.question_id) {
    updateStmts.push(
      c.env.DB.prepare(
        "UPDATE user_question_stats SET personal_note = ? WHERE user_id = ? AND question_id = ?"
      ).bind(
        parsed.data.content,
        String(existing.user_id),
        String(existing.question_id)
      )
    );
  }
  await c.env.DB.batch(updateStmts);

  const updated = await c.env.DB.prepare(
    "SELECT * FROM roadmap_notes WHERE id = ?"
  )
    .bind(noteId)
    .first<Record<string, unknown>>();
  return c.json({ note: updated ? mapRoadmapNoteRow(updated) : null });
});

app.delete("/api/roadmap-notes/:id", async (c) => {
  const user = c.get("user")!;
  const noteId = c.req.param("id");
  const existing = await c.env.DB.prepare(
    "SELECT user_id, question_id FROM roadmap_notes WHERE id = ?"
  )
    .bind(noteId)
    .first<{ user_id: string; question_id: string | null }>();

  if (!existing) {
    return c.json({ error: "Note not found" }, { status: 404 });
  }
  if (existing.user_id !== user.id && !user.isAdmin) {
    return c.json({ error: "You can only delete your own notes." }, { status: 403 });
  }
  const delStmts: D1PreparedStatement[] = [
    c.env.DB.prepare("DELETE FROM roadmap_notes WHERE id = ?").bind(noteId),
    c.env.DB.prepare("DELETE FROM roadmap_note_views WHERE note_id = ?").bind(
      noteId
    ),
  ];
  if (noteId.startsWith("qnote_") && existing.question_id) {
    delStmts.push(
      c.env.DB.prepare(
        "UPDATE user_question_stats SET personal_note = '' WHERE user_id = ? AND question_id = ?"
      ).bind(existing.user_id, existing.question_id)
    );
  }
  await c.env.DB.batch(delStmts);
  return c.json({ ok: true });
});

app.post("/api/roadmap-notes/:id/view", async (c) => {
  const user = c.get("user")!;
  const noteId = c.req.param("id");
  const [existingNote, lastView] = await Promise.all([
    c.env.DB.prepare("SELECT id, view_count FROM roadmap_notes WHERE id = ?")
      .bind(noteId)
      .first<{ id: string; view_count: number }>(),
    c.env.DB.prepare(
      "SELECT last_viewed_at FROM roadmap_note_views WHERE note_id = ? AND user_id = ?"
    )
      .bind(noteId, user.id)
      .first<{ last_viewed_at: string }>(),
  ]);

  if (!existingNote) {
    return c.json({ error: "Note not found" }, { status: 404 });
  }

  const nowMs = Date.now();
  const lastMs = lastView?.last_viewed_at
    ? Date.parse(lastView.last_viewed_at)
    : 0;
  const shouldIncrement =
    !lastView || !Number.isFinite(lastMs) || nowMs - lastMs >= VIEW_COOLDOWN_MS;

  if (!shouldIncrement) {
    return c.json({
      id: noteId,
      viewCount: Number(existingNote.view_count ?? 0),
      incremented: false,
    });
  }

  const nowIso = new Date(nowMs).toISOString();
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE roadmap_notes SET view_count = view_count + 1 WHERE id = ?"
    ).bind(noteId),
    c.env.DB.prepare(
      `INSERT INTO roadmap_note_views (note_id, user_id, last_viewed_at)
       VALUES (?, ?, ?)
       ON CONFLICT(note_id, user_id) DO UPDATE SET last_viewed_at = excluded.last_viewed_at`
    ).bind(noteId, user.id, nowIso),
  ]);

  const updated = await c.env.DB.prepare(
    "SELECT view_count FROM roadmap_notes WHERE id = ?"
  )
    .bind(noteId)
    .first<{ view_count: number }>();
  return c.json({
    id: noteId,
    viewCount: Number(updated?.view_count ?? Number(existingNote.view_count ?? 0) + 1),
    incremented: true,
  });
});

// Admin-only Question Bank import (auto-syncs shared leaf topics to both roles!)
app.post("/api/questions/import", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can add questions to the shared Question Bank." },
      { status: 403 }
    );
  }

  try {
    const rawBody = await c.req.json();
    const payload = Array.isArray(rawBody)
      ? { questions: rawBody }
      : rawBody;
    const parsed = ImportPayloadSchema.safeParse(payload);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return c.json(
        {
          error: `Invalid question JSON at ${issue?.path.join(".") || "root"}: ${issue?.message || "check schema"}`,
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const defaultDailyDate =
      parsed.data.markAsDaily === false
        ? null
        : parsed.data.dailyDate || now.slice(0, 10);
    const sourceLabel = parsed.data.sourceLabel || "Admin Import";

    const stmts: D1PreparedStatement[] = parsed.data.questions.map((item) => {
      const meta = resolveTopicMetadata({
        topicId: item.topicId,
        topic: item.topic,
      });

      // Shared leaf rule: if leaf belongs to both SDE/SWE & QuantDeveloper,
      // automatically add to BOTH roles even if only one role was selected.
      const explicitRoles = item.roles || [];
      const forSwe =
        meta.forSwe || explicitRoles.includes("SDE/SWE") ? 1 : 0;
      const forQuant =
        meta.forQuant || explicitRoles.includes("QuantDeveloper") ? 1 : 0;

      const itemDailyDate =
        item.dailyDate !== undefined ? item.dailyDate : defaultDailyDate;

      const defaultMinutes =
        item.difficulty === "Easy" ? 7 : item.difficulty === "Hard" ? 15 : 10;
      const solveSeconds =
        Math.max(1, Math.round(item.solveTimeMinutes ?? defaultMinutes)) * 60;

      return c.env.DB.prepare(
        `INSERT INTO questions (
          id, topic_id, topic, subtopic, difficulty, solve_time_seconds, for_swe, for_quant,
          question, ideal_answer, key_points_json, source_label, daily_date, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          topic_id = excluded.topic_id,
          topic = excluded.topic,
          subtopic = excluded.subtopic,
          difficulty = excluded.difficulty,
          solve_time_seconds = excluded.solve_time_seconds,
          for_swe = excluded.for_swe,
          for_quant = excluded.for_quant,
          question = excluded.question,
          ideal_answer = excluded.ideal_answer,
          key_points_json = excluded.key_points_json,
          source_label = excluded.source_label,
          daily_date = COALESCE(excluded.daily_date, questions.daily_date)`
      ).bind(
        item.id.trim(),
        meta.topicId,
        meta.topic,
        item.subtopic || meta.subtopic,
        item.difficulty,
        solveSeconds,
        forSwe,
        forQuant,
        item.question.trim(),
        item.idealAnswer.trim(),
        JSON.stringify(item.keyPoints),
        sourceLabel,
        itemDailyDate,
        user.username,
        now
      );
    });

    let scheduledReleaseAt: string | null = null;
    if (
      defaultDailyDate &&
      isValidDateYmd(defaultDailyDate) &&
      typeof parsed.data.scheduleRelease === "boolean"
    ) {
      const tz =
        parsed.data.timezone && isValidTimeZone(parsed.data.timezone)
          ? parsed.data.timezone
          : DEFAULT_DAILY_TIMEZONE;
      const timeLocal =
        parsed.data.releaseTimeLocal &&
        isValidTimeHm(parsed.data.releaseTimeLocal)
          ? parsed.data.releaseTimeLocal
          : DEFAULT_DAILY_RELEASE_TIME;

      if (parsed.data.scheduleRelease) {
        scheduledReleaseAt = zonedDateTimeToUtcIso(
          defaultDailyDate,
          timeLocal,
          tz
        );
        stmts.push(
          buildUpsertDailyScheduleStmt(c.env.DB, {
            dailyDate: defaultDailyDate,
            title: parsed.data.dailyTitle ?? null,
            releaseAt: scheduledReleaseAt,
            releaseTimeLocal: timeLocal,
            timezone: tz,
            isReleasedOverride: false,
            updatedBy: user.username,
            nowIso: now,
          })
        );
      } else {
        stmts.push(
          buildUpsertDailyScheduleStmt(c.env.DB, {
            dailyDate: defaultDailyDate,
            title: parsed.data.dailyTitle ?? null,
            releaseAt: null,
            releaseTimeLocal: null,
            timezone: tz,
            isReleasedOverride: true,
            updatedBy: user.username,
            nowIso: now,
          })
        );
      }
    }

    await c.env.DB.batch(stmts);
    return c.json({
      importedCount: parsed.data.questions.length,
      dailyDate: defaultDailyDate,
      releaseAt: scheduledReleaseAt,
    });
  } catch (err: unknown) {
    return c.json(
      { error: err instanceof Error ? err.message : "Failed to import questions" },
      { status: 400 }
    );
  }
});

// Admin Daily Mock Scheduler (store any date + optional exact 4:00 PM auto-release)
const AdminDailyMockSaveSchema = z.object({
  dailyDate: z.string().refine(isValidDateYmd, "dailyDate must be YYYY-MM-DD"),
  title: z.string().max(120).nullable().optional(),
  releaseScheduled: z.boolean().default(true),
  releaseTimeLocal: z.string().optional(),
  timezone: z.string().optional(),
  replaceExisting: z.boolean().default(false),
  questionIds: z.array(z.string().min(1)).optional(),
  questions: z.array(ImportQuestionSchema).optional(),
  sourceLabel: z.string().optional(),
});

const AdminDailyReleaseSchema = z.object({
  action: z.enum(["release_now", "schedule"]),
  releaseTimeLocal: z.string().optional(),
  timezone: z.string().optional(),
});

app.get("/api/admin/daily-mocks", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can manage scheduled Daily Mocks." },
      { status: 403 }
    );
  }
  const allQuestions = await getQuestionsForUser(c.env.DB, user.id);
  const schedules = await getDailyMockSchedulesWithCounts(
    c.env.DB,
    allQuestions
  );
  return c.json({ schedules });
});

app.post("/api/admin/daily-mocks", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can schedule Daily Mocks." },
      { status: 403 }
    );
  }
  const parsed = AdminDailyMockSaveSchema.safeParse(
    await c.req.json().catch(() => ({}))
  );
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return c.json(
      {
        error: `Invalid daily mock schedule at ${issue?.path.join(".") || "root"}: ${issue?.message || "check input"}`,
      },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  const tz =
    d.timezone && isValidTimeZone(d.timezone)
      ? d.timezone
      : DEFAULT_DAILY_TIMEZONE;
  const timeLocal =
    d.releaseTimeLocal && isValidTimeHm(d.releaseTimeLocal)
      ? d.releaseTimeLocal
      : DEFAULT_DAILY_RELEASE_TIME;

  const releaseAt = d.releaseScheduled
    ? zonedDateTimeToUtcIso(d.dailyDate, timeLocal, tz)
    : null;

  const stmts: D1PreparedStatement[] = [];
  if (d.replaceExisting) {
    stmts.push(
      c.env.DB.prepare(
        "UPDATE questions SET daily_date = NULL WHERE daily_date = ?"
      ).bind(d.dailyDate)
    );
  }

  const sourceLabel = d.sourceLabel?.trim() || `Daily Drop (${d.dailyDate})`;
  let importedCount = 0;

  if (d.questions && d.questions.length > 0) {
    for (const item of d.questions) {
      const meta = resolveTopicMetadata({
        topicId: item.topicId,
        topic: item.topic,
      });
      const explicitRoles = item.roles || [];
      const forSwe = meta.forSwe || explicitRoles.includes("SDE/SWE") ? 1 : 0;
      const forQuant =
        meta.forQuant || explicitRoles.includes("QuantDeveloper") ? 1 : 0;
      const defaultMinutes =
        item.difficulty === "Easy" ? 7 : item.difficulty === "Hard" ? 15 : 10;
      const solveSeconds =
        Math.max(1, Math.round(item.solveTimeMinutes ?? defaultMinutes)) * 60;

      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO questions (
            id, topic_id, topic, subtopic, difficulty, solve_time_seconds, for_swe, for_quant,
            question, ideal_answer, key_points_json, source_label, daily_date, created_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            topic_id = excluded.topic_id,
            topic = excluded.topic,
            subtopic = excluded.subtopic,
            difficulty = excluded.difficulty,
            solve_time_seconds = excluded.solve_time_seconds,
            for_swe = excluded.for_swe,
            for_quant = excluded.for_quant,
            question = excluded.question,
            ideal_answer = excluded.ideal_answer,
            key_points_json = excluded.key_points_json,
            source_label = excluded.source_label,
            daily_date = excluded.daily_date`
        ).bind(
          item.id.trim(),
          meta.topicId,
          meta.topic,
          item.subtopic || meta.subtopic,
          item.difficulty,
          solveSeconds,
          forSwe,
          forQuant,
          item.question.trim(),
          item.idealAnswer.trim(),
          JSON.stringify(item.keyPoints),
          sourceLabel,
          d.dailyDate,
          user.username,
          now
        )
      );
      importedCount += 1;
    }
  }

  let assignedExistingCount = 0;
  if (d.questionIds && d.questionIds.length > 0) {
    const uniqueIds = Array.from(new Set(d.questionIds.map((id) => id.trim())));
    for (const qId of uniqueIds) {
      stmts.push(
        c.env.DB.prepare(
          "UPDATE questions SET daily_date = ? WHERE id = ?"
        ).bind(d.dailyDate, qId)
      );
      assignedExistingCount += 1;
    }
  }

  stmts.push(
    buildUpsertDailyScheduleStmt(c.env.DB, {
      dailyDate: d.dailyDate,
      title: d.title ?? null,
      releaseAt,
      releaseTimeLocal: d.releaseScheduled ? timeLocal : null,
      timezone: tz,
      isReleasedOverride: !d.releaseScheduled,
      updatedBy: user.username,
      nowIso: now,
    })
  );

  await c.env.DB.batch(stmts);
  const allQuestions = await getQuestionsForUser(c.env.DB, user.id);
  const schedules = await getDailyMockSchedulesWithCounts(
    c.env.DB,
    allQuestions
  );
  return c.json({
    importedCount,
    assignedExistingCount,
    schedules,
    schedule: schedules.find((s) => s.dailyDate === d.dailyDate) ?? null,
  });
});

app.patch("/api/admin/daily-mocks/:date/release", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can update Daily Mock release timing." },
      { status: 403 }
    );
  }
  const dailyDate = c.req.param("date");
  if (!isValidDateYmd(dailyDate)) {
    return c.json({ error: "Invalid date format (YYYY-MM-DD)" }, { status: 400 });
  }
  const parsed = AdminDailyReleaseSchema.safeParse(
    await c.req.json().catch(() => ({}))
  );
  if (!parsed.success) {
    return c.json({ error: "Invalid release update payload" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const tz =
    parsed.data.timezone && isValidTimeZone(parsed.data.timezone)
      ? parsed.data.timezone
      : DEFAULT_DAILY_TIMEZONE;
  const timeLocal =
    parsed.data.releaseTimeLocal && isValidTimeHm(parsed.data.releaseTimeLocal)
      ? parsed.data.releaseTimeLocal
      : DEFAULT_DAILY_RELEASE_TIME;

  const isReleaseNow = parsed.data.action === "release_now";
  const releaseAt = isReleaseNow
    ? null
    : zonedDateTimeToUtcIso(dailyDate, timeLocal, tz);

  await buildUpsertDailyScheduleStmt(c.env.DB, {
    dailyDate,
    releaseAt,
    releaseTimeLocal: isReleaseNow ? null : timeLocal,
    timezone: tz,
    isReleasedOverride: isReleaseNow,
    updatedBy: user.username,
    nowIso: now,
  }).run();

  const allQuestions = await getQuestionsForUser(c.env.DB, user.id);
  const schedules = await getDailyMockSchedulesWithCounts(
    c.env.DB,
    allQuestions
  );
  return c.json({
    schedules,
    schedule: schedules.find((s) => s.dailyDate === dailyDate) ?? null,
  });
});

app.delete("/api/admin/daily-mocks/:date", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can delete a scheduled Daily Mock." },
      { status: 403 }
    );
  }
  const dailyDate = c.req.param("date");
  if (!isValidDateYmd(dailyDate)) {
    return c.json({ error: "Invalid date format (YYYY-MM-DD)" }, { status: 400 });
  }

  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE questions SET daily_date = NULL WHERE daily_date = ?"
    ).bind(dailyDate),
    c.env.DB.prepare("DELETE FROM daily_mock_schedules WHERE daily_date = ?").bind(
      dailyDate
    ),
  ]);

  const allQuestions = await getQuestionsForUser(c.env.DB, user.id);
  const schedules = await getDailyMockSchedulesWithCounts(
    c.env.DB,
    allQuestions
  );
  return c.json({ ok: true, schedules });
});

const UpdateQuestionSchema = z.object({
  topicId: z.string().min(1),
  topic: z.string().min(1).optional(),
  subtopic: z.string().optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  solveTimeMinutes: z.number().min(1).max(120),
  forSwe: z.boolean(),
  forQuant: z.boolean(),
  dailyDate: z.string().nullable().optional(),
  sourceLabel: z.string().optional(),
  question: z.string().min(1),
  idealAnswer: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(1),
});

app.put("/api/questions/:id", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can edit questions in the bank." },
      { status: 403 }
    );
  }
  const qId = c.req.param("id");
  try {
    const body = UpdateQuestionSchema.parse(await c.req.json());
    if (!body.forSwe && !body.forQuant) {
      return c.json(
        { error: "Enable at least one track (SDE/SWE or QuantDeveloper)." },
        { status: 400 }
      );
    }

    const existing = await c.env.DB.prepare(
      "SELECT id FROM questions WHERE id = ?"
    )
      .bind(qId)
      .first<{ id: string }>();
    if (!existing) {
      return c.json({ error: "Question not found" }, { status: 404 });
    }

    const meta = resolveTopicMetadata({
      topicId: body.topicId,
      topic: body.topic || body.topicId,
    });
    const solveSeconds = Math.round(body.solveTimeMinutes * 60);

    await c.env.DB.prepare(
      `UPDATE questions SET
        topic_id = ?,
        topic = ?,
        subtopic = ?,
        difficulty = ?,
        solve_time_seconds = ?,
        for_swe = ?,
        for_quant = ?,
        question = ?,
        ideal_answer = ?,
        key_points_json = ?,
        source_label = ?,
        daily_date = ?
      WHERE id = ?`
    )
      .bind(
        meta.topicId,
        body.topic?.trim() || meta.topic,
        body.subtopic?.trim() || meta.subtopic,
        body.difficulty,
        solveSeconds,
        body.forSwe ? 1 : 0,
        body.forQuant ? 1 : 0,
        body.question.trim(),
        body.idealAnswer.trim(),
        JSON.stringify(body.keyPoints),
        (body.sourceLabel || "Admin Bank").trim(),
        body.dailyDate ? body.dailyDate.trim() : null,
        qId
      )
      .run();

    const updated = await getQuestionsForUser(c.env.DB, user.id);
    const item = updated.find((q) => q.id === qId);
    return c.json({ question: item ?? null });
  } catch (err: unknown) {
    return c.json(
      { error: err instanceof Error ? err.message : "Failed to update question" },
      { status: 400 }
    );
  }
});

app.delete("/api/questions/:id", async (c) => {
  const user = c.get("user")!;
  if (!user.isAdmin) {
    return c.json(
      { error: "Only admin can delete questions from the bank." },
      { status: 403 }
    );
  }
  const qId = c.req.param("id");
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM questions WHERE id = ?").bind(qId),
    c.env.DB.prepare("DELETE FROM user_question_stats WHERE question_id = ?").bind(
      qId
    ),
  ]);
  return c.json({ ok: true });
});

// Per-user note, flag, bookmark persistence (personal notes also publish into All Users notes)
app.patch("/api/questions/:id/note", async (c) => {
  const user = c.get("user")!;
  const qId = c.req.param("id");
  const body = (await c.req.json()) as {
    personalNote?: string;
    flaggedDifficult?: boolean;
    bookmarked?: boolean;
    role?: JobRole;
  };

  await c.env.DB.prepare(
    `INSERT INTO user_question_stats (
      user_id, question_id, bookmarked, flagged_difficult, personal_note
    ) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user_id, question_id) DO UPDATE SET
      bookmarked = COALESCE(?, user_question_stats.bookmarked),
      flagged_difficult = COALESCE(?, user_question_stats.flagged_difficult),
      personal_note = COALESCE(?, user_question_stats.personal_note)`
  )
    .bind(
      user.id,
      qId,
      body.bookmarked ? 1 : 0,
      body.flaggedDifficult ? 1 : 0,
      body.personalNote ?? null,
      body.bookmarked === undefined ? null : body.bookmarked ? 1 : 0,
      body.flaggedDifficult === undefined ? null : body.flaggedDifficult ? 1 : 0,
      body.personalNote === undefined ? null : body.personalNote
    )
    .run();

  let publishedNote: ReturnType<typeof mapRoadmapNoteRow> | null = null;
  let deletedNoteId: string | undefined;

  if (body.personalNote !== undefined) {
    const trimmedNote = body.personalNote.trim();
    const autoNoteId = `qnote_${user.id}_${qId}`;

    if (trimmedNote.length === 0) {
      await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM roadmap_notes WHERE id = ?").bind(
          autoNoteId
        ),
        c.env.DB.prepare("DELETE FROM roadmap_note_views WHERE note_id = ?").bind(
          autoNoteId
        ),
      ]);
      deletedNoteId = autoNoteId;
    } else {
      const qRow = await c.env.DB.prepare(
        "SELECT id, topic_id, topic, for_swe, for_quant, question FROM questions WHERE id = ?"
      )
        .bind(qId)
        .first<{
          id: string;
          topic_id: string;
          topic: string;
          for_swe: number;
          for_quant: number;
          question: string;
        }>();

      if (qRow) {
        const noteRole: JobRole =
          body.role === "SDE/SWE" && qRow.for_swe
            ? "SDE/SWE"
            : body.role === "QuantDeveloper" && qRow.for_quant
              ? "QuantDeveloper"
              : qRow.for_quant && (!qRow.for_swe || user.defaultRole !== "SDE/SWE")
                ? "QuantDeveloper"
                : "SDE/SWE";

        const rawFirst =
          qRow.question
            .replace(/[`*_#$>]/g, "")
            .split(/\r?\n/)
            .map((l) => l.trim())
            .find(Boolean) || qRow.topic;
        const heading =
          rawFirst.length > 96 ? `${rawFirst.slice(0, 93)}...` : rawFirst;
        const now = new Date().toISOString();

        await c.env.DB.prepare(
          `INSERT INTO roadmap_notes (
            id, user_id, username, role, scope_type, scope_id, scope_label, question_id, heading, content, view_count, created_at, updated_at
          ) VALUES (?, ?, ?, ?, 'leaf', ?, ?, ?, ?, ?, 0, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            role = excluded.role,
            scope_id = excluded.scope_id,
            scope_label = excluded.scope_label,
            question_id = excluded.question_id,
            heading = excluded.heading,
            content = excluded.content,
            updated_at = excluded.updated_at`
        )
          .bind(
            autoNoteId,
            user.id,
            user.username,
            noteRole,
            qRow.topic_id,
            qRow.topic,
            qId,
            heading,
            trimmedNote,
            now,
            now
          )
          .run();

        const noteRow = await c.env.DB.prepare(
          "SELECT * FROM roadmap_notes WHERE id = ?"
        )
          .bind(autoNoteId)
          .first<Record<string, unknown>>();
        if (noteRow) {
          publishedNote = mapRoadmapNoteRow(noteRow);
        }
      }
    }
  }

  return c.json({ ok: true, publishedNote, deletedNoteId });
});

// Create Mock (Create / Remix / Daily) — 0 Gemini calls!
app.post("/api/mocks", async (c) => {
  const user = c.get("user")!;
  try {
    const body = (await c.req.json()) as {
      title?: string;
      role: JobRole;
      mode: "create" | "remix_retry" | "daily";
      source?: string;
      mockLevel?: MockLevel;
      difficulties?: Array<"Easy" | "Medium" | "Hard">;
      topicIds?: string[];
      questionIds?: string[];
      questionCount?: number;
      timeLimitMinutes?: number;
      dailyDate?: string;
    };

    const role: JobRole =
      body.role === "SDE/SWE" ? "SDE/SWE" : "QuantDeveloper";
    const mode = body.mode || "create";

    const validDiffs = Array.from(
      new Set(
        (body.difficulties || []).filter(
          (d): d is "Easy" | "Medium" | "Hard" =>
            d === "Easy" || d === "Medium" || d === "Hard"
        )
      )
    );

    const mockLevel: MockLevel =
      validDiffs.length === 1
        ? validDiffs[0]
        : validDiffs.length === 2
          ? validDiffs.includes("Easy") && validDiffs.includes("Medium")
            ? "Easy–Medium"
            : validDiffs.includes("Medium") && validDiffs.includes("Hard")
              ? "Medium–Hard"
              : "Custom Range"
          : validDiffs.length === 3
            ? "Mixed"
            : body.mockLevel || "Mixed";

    const matchesDifficulty = (diff: string): boolean => {
      if (validDiffs.length > 0) {
        return validDiffs.includes(diff as "Easy" | "Medium" | "Hard");
      }
      if (
        mockLevel === "Easy" ||
        mockLevel === "Medium" ||
        mockLevel === "Hard"
      ) {
        return diff === mockLevel;
      }
      if (mockLevel === "Easy–Medium") {
        return diff === "Easy" || diff === "Medium";
      }
      if (mockLevel === "Medium–Hard") {
        return diff === "Medium" || diff === "Hard";
      }
      return true;
    };

    const nowMs = Date.now();
    const [allQuestions, scheduleMap] = await Promise.all([
      getQuestionsForUser(c.env.DB, user.id),
      getDailyMockScheduleMap(c.env.DB, nowMs),
    ]);
    const accessibleQuestions = user.isAdmin
      ? allQuestions
      : allQuestions.filter((q) =>
          isDailyDateReleased(q.dailyDate, scheduleMap, nowMs)
        );
    const roleQuestions = accessibleQuestions.filter((q) =>
      role === "SDE/SWE" ? q.forSwe : q.forQuant
    );

    let selected = [];
    let dailyDateUsed: string | null = null;

    if (mode === "daily") {
      if (body.dailyDate && !user.isAdmin) {
        const requestedSchedule = scheduleMap.get(body.dailyDate);
        if (
          requestedSchedule &&
          !isDailyDateReleased(body.dailyDate, scheduleMap, nowMs)
        ) {
          const releaseLabel = formatReleaseTimestamp(
            requestedSchedule.releaseAt,
            requestedSchedule.timezone
          );
          return c.json(
            {
              error: `Daily Mock (${body.dailyDate}) is scheduled and will unlock automatically at ${releaseLabel}.`,
            },
            { status: 403 }
          );
        }
      }
      const dated = roleQuestions.filter((q) => Boolean(q.dailyDate));
      if (dated.length === 0) {
        return c.json(
          {
            error: `No Daily Mock questions published yet for ${role}.`,
          },
          { status: 400 }
        );
      }
      dailyDateUsed =
        body.dailyDate ||
        dated.map((q) => q.dailyDate!).sort((a, b) => b.localeCompare(a))[0];
      selected = dated.filter((q) => q.dailyDate === dailyDateUsed);
    } else if (body.questionIds && body.questionIds.length > 0) {
      const idSet = new Set(body.questionIds);
      const filteredPool = accessibleQuestions.filter(
        (q) => idSet.has(q.id) && matchesDifficulty(q.difficulty)
      );
      const limit =
        typeof body.questionCount === "number" && body.questionCount > 0
          ? Math.min(40, body.questionCount)
          : filteredPool.length;
      selected = filteredPool
        .sort((a, b) => a.avgScore - b.avgScore)
        .slice(0, limit);
    } else {
      let pool = roleQuestions.filter((q) => matchesDifficulty(q.difficulty));
      if (body.topicIds && body.topicIds.length > 0) {
        const tSet = new Set(body.topicIds);
        const matches = pool.filter((q) => tSet.has(q.topicId));
        if (matches.length > 0) pool = matches;
      }
      const count = Math.max(1, Math.min(40, Number(body.questionCount) || 5));
      selected = pool
        .map((q) => ({ q, rand: Math.random() }))
        .sort((a, b) =>
          a.q.attemptCount !== b.q.attemptCount
            ? a.q.attemptCount - b.q.attemptCount
            : a.rand - b.rand
        )
        .slice(0, count)
        .map((x) => x.q);
    }

    if (selected.length === 0) {
      return c.json(
        {
          error:
            "No matching questions found for this difficulty range or topic filter. Widen your range or ask admin to add questions.",
        },
        { status: 400 }
      );
    }

    const actualCount = selected.length;
    const totalSolveSeconds = selected.reduce(
      (s, q) => s + (q.solveTimeSeconds || 600),
      0
    );
    const defaultTotalMinutes = Math.max(5, Math.round(totalSolveSeconds / 60));
    const timeLimitMinutes = Math.max(
      5,
      Math.min(300, Number(body.timeLimitMinutes) || defaultTotalMinutes)
    );
    const timeLimitSeconds = timeLimitMinutes * 60;
    const targetTimePerQuestionSeconds = Math.round(
      timeLimitSeconds / actualCount
    );
    const timeScale =
      totalSolveSeconds > 0 ? timeLimitSeconds / totalSolveSeconds : 1;

    const now = new Date().toISOString();
    const questionStates: Record<string, MockQuestionState> = {};
    selected.forEach((q, idx) => {
      questionStates[q.id] = {
        questionId: q.id,
        order: idx,
        section: q.subtopic || q.topic,
        paletteState: idx === 0 ? "not_answered" : "not_visited",
        answerMode: "markdown",
        answerText: "",
        answerCode: "",
        codeLanguage: role === "QuantDeveloper" ? "cpp" : "typescript",
        scratchpad: "",
        timeSpentSeconds: 0,
        targetTimeSeconds: Math.max(
          60,
          Math.round((q.solveTimeSeconds || targetTimePerQuestionSeconds) * timeScale)
        ),
        flaggedDifficult: false,
        bookmarked: q.bookmarked,
        visited: idx === 0,
      };
    });

    const mockId = `mock_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
    const title =
      body.title?.trim() ||
      (mode === "daily"
        ? `${role} Daily Mock (${dailyDateUsed}) • ${actualCount}Q`
        : mode === "remix_retry"
          ? `${role} Weakness Remix • ${actualCount}Q`
          : `${role} Mock (${mockLevel}) • ${actualCount}Q`);

    const sections = Array.from(
      new Set(selected.map((q) => q.subtopic || q.topic))
    );
    const topics = Array.from(new Set(selected.map((q) => q.topic)));
    const questionIds = selected.map((q) => q.id);

    const mock: MockTest = {
      id: mockId,
      userId: user.id,
      role,
      title,
      mode,
      source:
        body.source ||
        (mode === "daily"
          ? `Admin Daily Drop (${dailyDateUsed})`
          : mode === "remix_retry"
            ? "Mistake Vault Remix"
            : `${role} Bank`),
      mockLevel,
      dailyDate: dailyDateUsed,
      sections,
      topics,
      timeLimitSeconds,
      remainingSeconds: timeLimitSeconds,
      targetTimePerQuestionSeconds,
      status: "in_progress",
      currentQuestionIndex: 0,
      questionIds,
      questionStates,
      createdAt: now,
      startedAt: now,
    };

    await c.env.DB.prepare(
      `INSERT INTO mocks (
        id, user_id, role, title, mode, source, mock_level, daily_date,
        sections_json, topics_json, time_limit_seconds, remaining_seconds,
        target_time_per_question_seconds, status, current_question_index,
        question_ids_json, question_states_json, created_at, started_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
    )
      .bind(
        mock.id,
        mock.userId,
        mock.role,
        mock.title,
        mock.mode,
        mock.source,
        mock.mockLevel,
        mock.dailyDate ?? null,
        JSON.stringify(mock.sections),
        JSON.stringify(mock.topics),
        mock.timeLimitSeconds,
        mock.remainingSeconds,
        mock.targetTimePerQuestionSeconds,
        mock.status,
        JSON.stringify(mock.questionIds),
        JSON.stringify(mock.questionStates),
        mock.createdAt,
        mock.startedAt
      )
      .run();

    return c.json({ mock, questions: selected });
  } catch (err: unknown) {
    return c.json(
      { error: err instanceof Error ? err.message : "Failed to create mock" },
      { status: 500 }
    );
  }
});

app.get("/api/mocks/:id", async (c) => {
  const user = c.get("user")!;
  const mockId = c.req.param("id");
  const mockRow = await c.env.DB.prepare(
    "SELECT * FROM mocks WHERE id = ? AND user_id = ?"
  )
    .bind(mockId, user.id)
    .first<Record<string, unknown>>();

  if (!mockRow) {
    return c.json({ error: "Mock not found" }, { status: 404 });
  }
  const mock = mapMockRow(mockRow);
  const allQuestions = await getQuestionsForUser(c.env.DB, user.id);
  const qMap = new Map(allQuestions.map((q) => [q.id, q]));
  const questions = mock.questionIds
    .map((id) => qMap.get(id))
    .filter(Boolean);

  const analysisRow = await c.env.DB.prepare(
    "SELECT * FROM analyses WHERE mock_id = ? AND user_id = ?"
  )
    .bind(mockId, user.id)
    .first<Record<string, unknown>>();

  return c.json({
    mock,
    questions,
    analysis: analysisRow ? mapAnalysisRow(analysisRow) : null,
  });
});

app.put("/api/mocks/:id", async (c) => {
  const user = c.get("user")!;
  const mockId = c.req.param("id");
  const mockRow = await c.env.DB.prepare(
    "SELECT * FROM mocks WHERE id = ? AND user_id = ?"
  )
    .bind(mockId, user.id)
    .first<Record<string, unknown>>();

  if (!mockRow) {
    return c.json({ error: "Mock not found" }, { status: 404 });
  }
  const existing = mapMockRow(mockRow);
  if (existing.status === "submitted" || existing.status === "evaluated") {
    return c.json(
      { error: "Submitted mocks cannot be overwritten as drafts." },
      { status: 400 }
    );
  }

  const body = (await c.req.json().catch(() => ({}))) as {
    remainingSeconds?: number;
    currentQuestionIndex?: number;
    status?: "in_progress" | "paused";
    questionStates?: Record<string, Partial<MockQuestionState>>;
  };

  const mergedStates: Record<string, MockQuestionState> = {
    ...existing.questionStates,
  };
  if (body.questionStates) {
    for (const [qId, patch] of Object.entries(body.questionStates)) {
      if (mergedStates[qId]) {
        mergedStates[qId] = { ...mergedStates[qId], ...patch };
      }
    }
  }

  const nextRemaining =
    typeof body.remainingSeconds === "number"
      ? Math.max(0, Math.min(existing.timeLimitSeconds, Math.round(body.remainingSeconds)))
      : existing.remainingSeconds;
  const maxIdx = Math.max(0, existing.questionIds.length - 1);
  const nextIndex =
    typeof body.currentQuestionIndex === "number"
      ? Math.max(0, Math.min(maxIdx, Math.round(body.currentQuestionIndex)))
      : existing.currentQuestionIndex;
  const nextStatus: MockTest["status"] =
    body.status === "paused" || body.status === "in_progress"
      ? body.status
      : existing.status;

  await c.env.DB.prepare(
    `UPDATE mocks SET
      remaining_seconds = ?,
      current_question_index = ?,
      status = ?,
      question_states_json = ?
    WHERE id = ? AND user_id = ?`
  )
    .bind(
      nextRemaining,
      nextIndex,
      nextStatus,
      JSON.stringify(mergedStates),
      mockId,
      user.id
    )
    .run();

  const updatedRow = await c.env.DB.prepare(
    "SELECT * FROM mocks WHERE id = ? AND user_id = ?"
  )
    .bind(mockId, user.id)
    .first<Record<string, unknown>>();

  return c.json({ mock: updatedRow ? mapMockRow(updatedRow) : existing });
});

app.delete("/api/mocks/:id", async (c) => {
  const user = c.get("user")!;
  const mockId = c.req.param("id");
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM mocks WHERE id = ? AND user_id = ?").bind(
      mockId,
      user.id
    ),
    c.env.DB.prepare("DELETE FROM analyses WHERE mock_id = ? AND user_id = ?").bind(
      mockId,
      user.id
    ),
  ]);
  return c.json({ ok: true });
});

// Single-call Gemini grading + batched D1 persistence
app.post("/api/mocks/:id/submit", async (c) => {
  const user = c.get("user")!;
  const mockId = c.req.param("id");

  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      remainingSeconds?: number;
      questionStates?: Record<string, Partial<MockQuestionState>>;
    };

    const [mockRow, allQuestions, settings, existingAnalysis] =
      await Promise.all([
        c.env.DB.prepare("SELECT * FROM mocks WHERE id = ? AND user_id = ?")
          .bind(mockId, user.id)
          .first<Record<string, unknown>>(),
        getQuestionsForUser(c.env.DB, user.id),
        getUserSettings(c.env.DB, user.id, user.defaultRole),
        c.env.DB.prepare(
          "SELECT id FROM analyses WHERE mock_id = ? AND user_id = ?"
        )
          .bind(mockId, user.id)
          .first<{ id: string }>(),
      ]);

    if (!mockRow) {
      return c.json({ error: "Mock not found" }, { status: 404 });
    }
    const mock = mapMockRow(mockRow);

    const mergedStates: Record<string, MockQuestionState> = {
      ...mock.questionStates,
    };
    if (body.questionStates) {
      for (const [qId, patch] of Object.entries(body.questionStates)) {
        if (mergedStates[qId]) {
          mergedStates[qId] = { ...mergedStates[qId], ...patch };
        }
      }
    }

    const finalRemaining =
      typeof body.remainingSeconds === "number"
        ? Math.max(0, body.remainingSeconds)
        : mock.remainingSeconds;

    const qMap = new Map(allQuestions.map((q) => [q.id, q]));

    const submissionItems = mock.questionIds
      .map((qId) => {
        const q = qMap.get(qId);
        const st = mergedStates[qId];
        if (!q || !st) return null;

        const hasText = st.answerText.trim().length > 0;
        const codeTrim = st.answerCode.trim();
        const attempted = hasText || codeTrim.length > 0;

        return {
          questionId: q.id,
          topic: q.topic,
          section: q.subtopic || q.topic,
          difficulty: q.difficulty,
          question: q.question,
          idealAnswer: q.idealAnswer,
          keyPoints: q.keyPoints,
          attempted,
          answerText: st.answerText,
          answerCode: st.answerCode,
          codeLanguage: st.codeLanguage,
          timeSpentSeconds: st.timeSpentSeconds,
          targetTimeSeconds:
            st.targetTimeSeconds ??
            q.solveTimeSeconds ??
            mock.targetTimePerQuestionSeconds,
          flaggedDifficult: st.flaggedDifficult,
          bookmarked: st.bookmarked,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    let gradingStatus: AnalysisReport["gradingStatus"] = "graded";
    let gradingModel: string | undefined;
    let gradingError: string | undefined;
    let overallScore = 0;
    let summaryFeedback = "";
    const evalById = new Map<
      string,
      {
        score: number;
        mistakeCategory: MistakeCategory;
        strengths: string[];
        missingPoints: string[];
        improvedAnswer: string;
      }
    >();

    try {
      const effectiveKey = await resolveEffectiveGeminiKey(
        c.env.DB,
        c.env.GEMINI_API_KEY
      );
      const { chain, preFallbackReason } = buildAuthorizedModelChain(
        settings.geminiModel,
        user.modelQuota,
        user.isAdmin
      );

      const graded = await gradeMockSubmissionEdge({
        apiKey: effectiveKey,
        candidateModels: chain,
        mockTitle: mock.title,
        items: submissionItems,
      });
      gradingStatus = "graded";
      gradingModel = graded.modelUsed;
      overallScore = graded.overallScore;
      const fallbackNotes: string[] = [];
      if (preFallbackReason) {
        fallbackNotes.push(
          `${preFallbackReason} Automatically fell back to ${graded.modelUsed}.`
        );
      } else if (graded.fallbackFrom) {
        fallbackNotes.push(
          `${graded.fallbackFrom} hit quota/capacity; automatically fell back to ${graded.modelUsed}.`
        );
      }
      summaryFeedback =
        fallbackNotes.length > 0
          ? `${graded.summaryFeedback} (${fallbackNotes.join(" ")})`
          : graded.summaryFeedback;
      graded.results.forEach((r) => evalById.set(r.questionId, r));

      const usedRestrictedKey = getRestrictedQuotaKey(graded.modelUsed);
      if (usedRestrictedKey) {
        await recordUserModelUsage(c.env.DB, user.id, usedRestrictedKey);
      }
    } catch (err: unknown) {
      if (err instanceof GeminiRateLimitError) {
        gradingStatus = "rate_limited";
        gradingError = err.message;
        summaryFeedback =
          "Gemini API rate limit (429) reached. Your answers have been saved locally alongside each question's Ideal Answer and Key Points. Click 'Retry AI Grading' once your quota resets.";
      } else {
        gradingStatus = "fallback_local";
        gradingError =
          err instanceof Error ? err.message : "AI grading unavailable.";
        summaryFeedback =
          "AI grading is temporarily unavailable. Review your answers directly against each question's local Ideal Answer and Key Points below.";
      }
    }

    const quadrantCounts: Record<TimeQuadrant, number> = {
      fast_and_strong: 0,
      overtime_and_strong: 0,
      rushed_and_weak: 0,
      overtime_and_weak: 0,
    };

    const questionEvaluations: QuestionEvaluation[] = submissionItems.map(
      (item) => {
        const ev = evalById.get(item.questionId);
        const scoreOutOf10 =
          gradingStatus === "graded" && ev
            ? item.attempted
              ? ev.score
              : 0
            : 0;
        const scoreNormalized100 = scoreOutOf10 * 10;
        const quadrant = computeTimeQuadrant(
          item.timeSpentSeconds,
          item.targetTimeSeconds,
          scoreNormalized100
        );
        if (gradingStatus === "graded") {
          quadrantCounts[quadrant] += 1;
        }
        const mistakeCategory: MistakeCategory =
          gradingStatus !== "graded"
            ? "None"
            : !item.attempted
              ? ev?.mistakeCategory === "Time Pressure"
                ? "Time Pressure"
                : "Unattempted / Skipped"
              : scoreOutOf10 > 6
                ? "None"
                : ev?.mistakeCategory && ev.mistakeCategory !== "None"
                  ? ev.mistakeCategory
                  : inferMistakeCategory(
                      scoreOutOf10,
                      item.attempted,
                      item.timeSpentSeconds,
                      item.targetTimeSeconds
                    );

        return {
          questionId: item.questionId,
          score: scoreOutOf10,
          scoreNormalized100,
          attempted: item.attempted,
          timeSpentSeconds: item.timeSpentSeconds,
          targetTimeSeconds: item.targetTimeSeconds,
          quadrant,
          mistakeCategory,
          strengths: ev?.strengths ?? [],
          missingPoints:
            ev?.missingPoints ??
            (gradingStatus === "graded" ? [] : item.keyPoints),
          improvedAnswer: ev?.improvedAnswer ?? item.idealAnswer,
          idealAnswer: item.idealAnswer,
          keyPoints: item.keyPoints,
        };
      }
    );

    const totalQuestions = Math.max(1, questionEvaluations.length);
    if (gradingStatus === "graded" && overallScore === 0) {
      overallScore = Math.round(
        questionEvaluations.reduce((s, e) => s + e.scoreNormalized100, 0) /
          totalQuestions
      );
    }
    const passedCount = questionEvaluations.filter(
      (e) => e.scoreNormalized100 > 60
    ).length;
    const accuracyPercent =
      gradingStatus === "graded"
        ? Math.round((passedCount / totalQuestions) * 100)
        : 0;
    const attemptedCount = questionEvaluations.filter((e) => e.attempted).length;
    const totalTimeTakenSeconds = Math.max(
      mock.timeLimitSeconds - finalRemaining,
      questionEvaluations.reduce((s, e) => s + e.timeSpentSeconds, 0)
    );

    const sectionMap = new Map<
      string,
      { scoreSum: number; attempted: number; total: number; timeSum: number }
    >();
    submissionItems.forEach((item, idx) => {
      const ev = questionEvaluations[idx];
      const cur = sectionMap.get(item.section) ?? {
        scoreSum: 0,
        attempted: 0,
        total: 0,
        timeSum: 0,
      };
      cur.scoreSum += ev.scoreNormalized100;
      cur.attempted += ev.attempted ? 1 : 0;
      cur.total += 1;
      cur.timeSum += item.timeSpentSeconds;
      sectionMap.set(item.section, cur);
    });

    const sectionBreakdown: SectionBreakdown[] = Array.from(
      sectionMap.entries()
    ).map(([section, data]) => ({
      section,
      avgScore: Math.round(data.scoreSum / data.total),
      attempted: data.attempted,
      total: data.total,
      avgTimeSeconds: Math.round(data.timeSum / data.total),
    }));

    const now = new Date().toISOString();
    const analysisId =
      existingAnalysis?.id ||
      `analysis_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;

    const report: AnalysisReport = {
      id: analysisId,
      mockId: mock.id,
      userId: user.id,
      role: mock.role,
      mockTitle: mock.title,
      mockMode: mock.mode,
      createdAt: now,
      overallScore,
      summaryFeedback,
      gradingStatus,
      gradingModel,
      gradingError,
      accuracyPercent,
      attemptedCount,
      totalQuestions: questionEvaluations.length,
      totalTimeTakenSeconds,
      timeLimitSeconds: mock.timeLimitSeconds,
      targetTimePerQuestionSeconds: mock.targetTimePerQuestionSeconds,
      sectionBreakdown,
      quadrantCounts,
      questionEvaluations,
    };

    const batchStmts: D1PreparedStatement[] = [
      c.env.DB.prepare(
        `INSERT INTO analyses (
          id, mock_id, user_id, role, mock_title, mock_mode, created_at,
          overall_score, summary_feedback, grading_status, grading_model, grading_error,
          accuracy_percent, attempted_count, total_questions, total_time_taken_seconds,
          time_limit_seconds, target_time_per_question_seconds,
          section_breakdown_json, quadrant_counts_json, question_evaluations_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          overall_score = excluded.overall_score,
          summary_feedback = excluded.summary_feedback,
          grading_status = excluded.grading_status,
          grading_model = excluded.grading_model,
          grading_error = excluded.grading_error,
          accuracy_percent = excluded.accuracy_percent,
          attempted_count = excluded.attempted_count,
          total_time_taken_seconds = excluded.total_time_taken_seconds,
          section_breakdown_json = excluded.section_breakdown_json,
          quadrant_counts_json = excluded.quadrant_counts_json,
          question_evaluations_json = excluded.question_evaluations_json`
      ).bind(
        report.id,
        report.mockId,
        report.userId,
        report.role,
        report.mockTitle,
        report.mockMode,
        report.createdAt,
        report.overallScore,
        report.summaryFeedback,
        report.gradingStatus,
        report.gradingModel ?? null,
        report.gradingError ?? null,
        report.accuracyPercent,
        report.attemptedCount,
        report.totalQuestions,
        report.totalTimeTakenSeconds,
        report.timeLimitSeconds,
        report.targetTimePerQuestionSeconds,
        JSON.stringify(report.sectionBreakdown),
        JSON.stringify(report.quadrantCounts),
        JSON.stringify(report.questionEvaluations)
      ),
      c.env.DB.prepare(
        `UPDATE mocks SET
          remaining_seconds = ?,
          question_states_json = ?,
          status = ?,
          submitted_at = ?,
          overall_score = ?,
          accuracy_percent = ?,
          total_time_taken_seconds = ?,
          analysis_id = ?
        WHERE id = ? AND user_id = ?`
      ).bind(
        finalRemaining,
        JSON.stringify(mergedStates),
        gradingStatus === "graded" ? "evaluated" : "submitted",
        now,
        gradingStatus === "graded" ? overallScore : null,
        gradingStatus === "graded" ? accuracyPercent : null,
        totalTimeTakenSeconds,
        report.id,
        mock.id,
        user.id
      ),
    ];

    // Update per-user question stats in same batch
    for (const ev of questionEvaluations) {
      const q = qMap.get(ev.questionId);
      const st = mergedStates[ev.questionId];
      if (!q || !st) continue;

      if (gradingStatus === "graded") {
        const newAttemptCount = q.attemptCount + 1;
        const newAvgScore =
          q.attemptCount === 0
            ? ev.scoreNormalized100
            : Math.round((q.avgScore + ev.scoreNormalized100) / 2);
        batchStmts.push(
          c.env.DB.prepare(
            `INSERT INTO user_question_stats (
              user_id, question_id, attempt_count, avg_score, last_score, last_score_10,
              flag_count, bookmarked, flagged_difficult, last_mistake_category, last_attempted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, question_id) DO UPDATE SET
              attempt_count = excluded.attempt_count,
              avg_score = excluded.avg_score,
              last_score = excluded.last_score,
              last_score_10 = excluded.last_score_10,
              flag_count = user_question_stats.flag_count + ?,
              bookmarked = MAX(user_question_stats.bookmarked, excluded.bookmarked),
              flagged_difficult = MAX(user_question_stats.flagged_difficult, excluded.flagged_difficult),
              last_mistake_category = excluded.last_mistake_category,
              last_attempted_at = excluded.last_attempted_at`
          ).bind(
            user.id,
            q.id,
            newAttemptCount,
            newAvgScore,
            ev.scoreNormalized100,
            ev.score,
            st.flaggedDifficult ? 1 : 0,
            st.bookmarked ? 1 : 0,
            st.flaggedDifficult ? 1 : 0,
            ev.mistakeCategory,
            now,
            st.flaggedDifficult ? 1 : 0
          )
        );
      } else {
        batchStmts.push(
          c.env.DB.prepare(
            `INSERT INTO user_question_stats (
              user_id, question_id, flag_count, bookmarked, flagged_difficult
            ) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id, question_id) DO UPDATE SET
              flag_count = user_question_stats.flag_count + ?,
              bookmarked = MAX(user_question_stats.bookmarked, excluded.bookmarked),
              flagged_difficult = MAX(user_question_stats.flagged_difficult, excluded.flagged_difficult)`
          ).bind(
            user.id,
            q.id,
            st.flaggedDifficult ? 1 : 0,
            st.bookmarked ? 1 : 0,
            st.flaggedDifficult ? 1 : 0,
            st.flaggedDifficult ? 1 : 0
          )
        );
      }
    }

    await c.env.DB.batch(batchStmts);
    return c.json({
      analysis: report,
      rateLimited: gradingStatus === "rate_limited",
    });
  } catch (err: unknown) {
    return c.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to submit mock test",
      },
      { status: 500 }
    );
  }
});

app.put("/api/settings", async (c) => {
  const user = c.get("user")!;
  const body = (await c.req.json()) as Partial<AppSettings> & {
    geminiApiKey?: string;
  };
  const current = await getUserSettings(c.env.DB, user.id, user.defaultRole);

  if (
    !user.isAdmin &&
    typeof body.geminiModel === "string" &&
    body.geminiModel !== current.geminiModel
  ) {
    return c.json(
      {
        error:
          "Only admin can change your Gemini grading model. Flash models with auto-fallback are enabled for all users.",
      },
      { status: 403 }
    );
  }

  const requestedModel = user.isAdmin
    ? body.geminiModel || current.geminiModel
    : current.geminiModel;

  if (!isValidGeminiModel(requestedModel)) {
    return c.json(
      { error: `Unsupported Gemini model: ${requestedModel}` },
      { status: 400 }
    );
  }

  const quotaKey = getRestrictedQuotaKey(requestedModel);
  if (quotaKey) {
    const limit =
      quotaKey === "neon"
        ? user.modelQuota?.neonDailyLimit ?? 0
        : user.modelQuota?.hydrogenDailyLimit ?? 0;
    if (limit <= 0) {
      return c.json(
        {
          error:
            quotaKey === "neon"
              ? "Access to Gemini 4 Neon is restricted. Ask Admin to grant you a daily limit."
              : "Access to Gemini 4 Hydrogen is restricted. Ask Admin to grant you a daily limit.",
        },
        { status: 403 }
      );
    }
  }

  const next: AppSettings = {
    geminiModel: requestedModel,
    defaultRole:
      body.defaultRole === "SDE/SWE"
        ? "SDE/SWE"
        : body.defaultRole === "QuantDeveloper"
          ? "QuantDeveloper"
          : current.defaultRole,
    theme:
      body.theme === "dark"
        ? "dark"
        : body.theme === "light"
          ? "light"
          : current.theme,
  };

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO user_settings (user_id, gemini_model, default_role, theme)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         gemini_model = excluded.gemini_model,
         default_role = excluded.default_role,
         theme = excluded.theme`
    ).bind(user.id, next.geminiModel, next.defaultRole, next.theme),
    c.env.DB.prepare("UPDATE users SET default_role = ? WHERE id = ?").bind(
      next.defaultRole,
      user.id
    ),
  ]);

  if (
    user.isAdmin &&
    typeof body.geminiApiKey === "string" &&
    body.geminiApiKey.trim().length > 0
  ) {
    await saveSystemGeminiKey(c.env.DB, body.geminiApiKey.trim());
  }

  const effectiveKey = await resolveEffectiveGeminiKey(
    c.env.DB,
    c.env.GEMINI_API_KEY
  );

  return c.json({
    settings: next,
    geminiConfigured: Boolean(effectiveKey),
  });
});

app.get("/api/health", async (c) => {
  const user = c.get("user")!;
  const ping = c.req.query("ping") === "true";
  const [settings, effectiveKey] = await Promise.all([
    getUserSettings(c.env.DB, user.id, user.defaultRole),
    resolveEffectiveGeminiKey(c.env.DB, c.env.GEMINI_API_KEY),
  ]);
  const accessCheck = checkUserModelAccess(
    settings.geminiModel,
    user.modelQuota,
    user.isAdmin
  );
  const modelToCheck = accessCheck.allowed
    ? settings.geminiModel
    : DEFAULT_GEMINI_MODEL;
  const gemini = await checkGeminiHealthEdge(
    effectiveKey,
    ping,
    modelToCheck
  );
  return c.json({ gemini });
});

// Fallback for non-API requests in dev (in prod run_worker_first serves static assets directly)
app.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
