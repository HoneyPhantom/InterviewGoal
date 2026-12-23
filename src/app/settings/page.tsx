"use client";

import {
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import {
  checkUserModelAccess,
  GEMINI_MODEL_BY_ID,
  GEMINI_MODELS,
} from "@/lib/gemini-models";
import type { AdminUserOverview, JobRole } from "@/types/domain";

export default function SettingsPage() {
  const { user, settings, geminiConfigured, refreshBootstrap, setActiveRole } =
    useApp();

  const [geminiModel, setGeminiModel] = useState(settings.geminiModel);
  const [defaultRole, setDefaultRole] = useState<JobRole>(settings.defaultRole);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [pingResult, setPingResult] = useState<{
    reachable?: boolean;
    model?: string;
    error?: string;
  } | null>(null);
  const [pinging, setPinging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Admin Users & Model Limit Management
  const [adminUsers, setAdminUsers] = useState<AdminUserOverview[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [limitDrafts, setLimitDrafts] = useState<
    Record<string, { neon: string; hydrogen: string }>
  >({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [savedUserId, setSavedUserId] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);

  const loadAdminUsers = useCallback(async () => {
    if (!user?.isAdmin) return;
    setLoadingUsers(true);
    setAdminError(null);
    try {
      const res = await fetch("/api/admin/users");
      const data = (await res.json()) as {
        users?: AdminUserOverview[];
        error?: string;
      };
      if (!res.ok || !data.users) {
        throw new Error(data.error || "Failed to load user list");
      }
      setAdminUsers(data.users);
      const nextDrafts: Record<string, { neon: string; hydrogen: string }> = {};
      for (const u of data.users) {
        nextDrafts[u.id] = {
          neon: String(u.modelQuota.neonDailyLimit),
          hydrogen: String(u.modelQuota.hydrogenDailyLimit),
        };
      }
      setLimitDrafts(nextDrafts);
    } catch (err: unknown) {
      setAdminError(
        err instanceof Error ? err.message : "Failed to load admin user list"
      );
    } finally {
      setLoadingUsers(false);
    }
  }, [user?.isAdmin]);

  useEffect(() => {
    if (user?.isAdmin) {
      void Promise.resolve().then(() => loadAdminUsers());
    }
  }, [user?.isAdmin, loadAdminUsers]);

  const filteredAdminUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    if (!term) return adminUsers;
    return adminUsers.filter(
      (u) =>
        u.username.toLowerCase().includes(term) ||
        u.defaultRole.toLowerCase().includes(term) ||
        u.geminiModel.toLowerCase().includes(term)
    );
  }, [adminUsers, userSearch]);

  const selectedModelMeta = GEMINI_MODEL_BY_ID.get(geminiModel);
  const selectedAccess = checkUserModelAccess(
    geminiModel,
    user?.modelQuota,
    Boolean(user?.isAdmin)
  );

  const handleTestPing = async () => {
    setPinging(true);
    try {
      const res = await fetch("/api/health?ping=true");
      const data = (await res.json()) as {
        gemini?: { reachable?: boolean; model?: string; error?: string };
      };
      if (data.gemini) setPingResult(data.gemini);
    } finally {
      setPinging(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedBanner(false);
    setSaveError(null);
    try {
      const payload: {
        geminiModel: string;
        defaultRole: JobRole;
        geminiApiKey?: string;
      } = { geminiModel, defaultRole };
      if (user?.isAdmin && geminiApiKey.trim()) {
        payload.geminiApiKey = geminiApiKey.trim();
      }
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setSaveError(err.error || "Failed to save settings.");
        return;
      }
      setActiveRole(defaultRole);
      setGeminiApiKey("");
      setPingResult(null);
      await refreshBootstrap();
      if (user?.isAdmin) void loadAdminUsers();
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUserLimits = async (
    targetUser: AdminUserOverview,
    override?: { neon?: number; hydrogen?: number; resetTodayUsage?: boolean }
  ) => {
    setSavingUserId(targetUser.id);
    setAdminError(null);
    setSavedUserId(null);
    try {
      const draft = limitDrafts[targetUser.id] ?? {
        neon: String(targetUser.modelQuota.neonDailyLimit),
        hydrogen: String(targetUser.modelQuota.hydrogenDailyLimit),
      };
      const neonVal =
        override?.neon ??
        Math.max(0, Math.min(10000, Math.round(Number(draft.neon) || 0)));
      const hydrogenVal =
        override?.hydrogen ??
        Math.max(0, Math.min(10000, Math.round(Number(draft.hydrogen) || 0)));

      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(targetUser.id)}/limits`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            neonDailyLimit: neonVal,
            hydrogenDailyLimit: hydrogenVal,
            resetTodayUsage: override?.resetTodayUsage ?? false,
          }),
        }
      );
      const data = (await res.json()) as {
        users?: AdminUserOverview[];
        error?: string;
      };
      if (!res.ok || !data.users) {
        throw new Error(data.error || "Failed to update user limit");
      }
      setAdminUsers(data.users);
      const updatedDrafts: Record<string, { neon: string; hydrogen: string }> =
        {};
      for (const u of data.users) {
        updatedDrafts[u.id] = {
          neon: String(u.modelQuota.neonDailyLimit),
          hydrogen: String(u.modelQuota.hydrogenDailyLimit),
        };
      }
      setLimitDrafts(updatedDrafts);
      if (targetUser.id === user?.id) {
        if (
          (neonVal <= 0 && geminiModel === "gemini-4-neon") ||
          (hydrogenVal <= 0 && geminiModel === "gemini-4-hydrogen")
        ) {
          setGeminiModel("gemini-3.5-flash-lite");
        }
        await refreshBootstrap();
      }
      setSavedUserId(targetUser.id);
      setTimeout(() => setSavedUserId(null), 2000);
    } catch (err: unknown) {
      setAdminError(
        err instanceof Error ? err.message : "Failed to save limits"
      );
    } finally {
      setSavingUserId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Settings className="h-5 w-5 text-[#1557C0]" />
        <h2 className="text-lg font-extrabold text-[#0A224E] dark:text-white">
          Settings &amp; AI Access
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-[#0A224E] dark:text-white">
              <Cpu className="h-4 w-4 text-[#1557C0]" />
              Gemini Grading Status
            </span>
            {geminiConfigured ? (
              <CheckCircle2 className="h-5 w-5 text-[#0CA84B]" />
            ) : (
              <XCircle className="h-5 w-5 text-[#F2541B]" />
            )}
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {geminiConfigured
              ? "API key ready. Low-thinking interviewer grading enabled to preserve daily token quota."
              : user?.isAdmin
                ? "Not configured yet. Add your Gemini API key below (or set Worker secret GEMINI_API_KEY)."
                : "GEMINI_API_KEY not configured yet. Ask your admin to add it in Settings."}
          </p>
          {pingResult && (
            <p
              className={`mt-1.5 text-xs font-semibold ${
                pingResult.reachable
                  ? "text-[#0CA84B] dark:text-emerald-300"
                  : "text-[#F2541B] dark:text-orange-300"
              }`}
            >
              {pingResult.reachable
                ? `Connected (${pingResult.model})`
                : pingResult.error || "Connection failed"}
            </p>
          )}
          <button
            type="button"
            disabled={pinging}
            onClick={handleTestPing}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {pinging ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Test Connection
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-[#0A224E] dark:text-white">
              <Database className="h-4 w-4 text-[#0CA84B]" />
              Your Neon &amp; Hydrogen Quota Today
            </span>
            <Sparkles className="h-5 w-5 text-[#1557C0]" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
              <div className="font-bold text-slate-600 dark:text-slate-400">
                Gemini 4 Hydrogen
              </div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[#0A224E] dark:text-white">
                {(user?.modelQuota?.hydrogenDailyLimit ?? 0) > 0
                  ? `${user?.modelQuota?.hydrogenUsedToday ?? 0} / ${user?.modelQuota?.hydrogenDailyLimit} used`
                  : "Locked (0/day)"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
              <div className="font-bold text-slate-600 dark:text-slate-400">
                Gemini 4 Neon
              </div>
              <div className="mt-0.5 font-mono text-sm font-extrabold text-[#0A224E] dark:text-white">
                {(user?.modelQuota?.neonDailyLimit ?? 0) > 0
                  ? `${user?.modelQuota?.neonUsedToday ?? 0} / ${user?.modelQuota?.neonDailyLimit} used`
                  : "Locked (0/day)"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
          Preferences &amp; Model Selection
        </h3>

        {saveError && (
          <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3.5 py-2.5 text-xs font-semibold text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
            {saveError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Gemini Grading Model
            </label>
            <select
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            >
              <optgroup label="Standard & Free-Tier Models (Open Access)">
                {GEMINI_MODELS.filter(
                  (m) => !m.restrictedTo && m.family !== "Gemini 4"
                ).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} — {m.badge}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Gemini 4 General Models">
                {GEMINI_MODELS.filter(
                  (m) => !m.restrictedTo && m.family === "Gemini 4"
                ).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} — {m.badge}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Gemini 4 Neon & Hydrogen (Admin Approval Required)">
                {GEMINI_MODELS.filter((m) => Boolean(m.restrictedTo)).map((m) => {
                  const access = checkUserModelAccess(
                    m.id,
                    user?.modelQuota,
                    Boolean(user?.isAdmin)
                  );
                  const unlocked = (access.limit ?? 0) > 0;
                  return (
                    <option key={m.id} value={m.id} disabled={!unlocked}>
                      {m.id} —{" "}
                      {unlocked
                        ? `${access.remaining}/${access.limit} left today`
                        : "Locked (Admin Required)"}
                    </option>
                  );
                })}
              </optgroup>
            </select>
            {selectedModelMeta && (
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {!selectedAccess.allowed && selectedModelMeta.restrictedTo && (
                  <Lock className="h-3 w-3 text-[#F2541B]" />
                )}
                <span>{selectedModelMeta.description}</span>
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300">
              Default Track
            </label>
            <select
              value={defaultRole}
              onChange={(e) => setDefaultRole(e.target.value as JobRole)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="QuantDeveloper">QuantDeveloper</option>
              <option value="SDE/SWE">SDE/SWE</option>
            </select>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              All models run with compact prompts and <code className="font-mono">thinking_level: low</code> so mock grading stays rigorous while preserving end-of-day tokens.
            </p>
          </div>
        </div>

        {user?.isAdmin && (
          <div className="rounded-xl border border-[#1557C0]/25 bg-[#F7F9FC] p-4 dark:border-[#1557C0]/40 dark:bg-slate-950">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0A224E] dark:text-white">
              <KeyRound className="h-3.5 w-3.5 text-[#1557C0]" />
              Admin Gemini API Key (Fallback Server Config)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? "text" : "password"}
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  placeholder={
                    geminiConfigured
                      ? "Configured (paste new AIza... key to replace)"
                      : "Paste your Google Gemini API key (AIza...)"
                  }
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-9 pl-3 font-mono text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? "Hide key" : "Show key"}
                  className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showKey ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <button
                type="button"
                disabled={saving || !geminiApiKey.trim()}
                onClick={handleSave}
                className="rounded-xl bg-[#0CA84B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0A8F3F] disabled:opacity-50"
              >
                Save Key
              </button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Stored server-side in D1 <code className="font-mono">system_config</code> for grading when the Worker secret is unset. Never sent back to browsers.
            </p>
          </div>
        )}

        <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white hover:bg-[#10469E] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {savedBanner ? "Saved!" : saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </div>

      {/* Admin Users Directory & Neon/Hydrogen Quota Controls */}
      {user?.isAdmin && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-950">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#0A224E] dark:text-white">
                <Users className="h-4 w-4 text-[#1557C0]" />
                Admin: All Users &amp; Neon / Hydrogen Daily Limits ({adminUsers.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Set daily call limits per user (`0` = disabled). Users who exceed their limit fall back to <code className="font-mono">gemini-3.5-flash-lite</code> automatically.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user or model..."
                  className="w-48 rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#1557C0] dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <button
                type="button"
                disabled={loadingUsers}
                onClick={loadAdminUsers}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingUsers ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
          </div>

          {adminError && (
            <div className="mx-5 mt-4 rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3.5 py-2.5 text-xs font-semibold text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
              {adminError}
            </div>
          )}

          {loadingUsers && adminUsers.length === 0 ? (
            <div className="flex items-center justify-center gap-2 p-8 text-xs font-semibold text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#1557C0]" />
              Loading registered users...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3 font-bold">User</th>
                    <th className="px-4 py-3 font-bold">Track &amp; Mocks</th>
                    <th className="px-4 py-3 font-bold">Model</th>
                    <th className="px-4 py-3 font-bold">Neon Limit / Day</th>
                    <th className="px-4 py-3 font-bold">Hydrogen Limit / Day</th>
                    <th className="px-4 py-3 text-right font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAdminUsers.map((u) => {
                    const draft = limitDrafts[u.id] ?? {
                      neon: String(u.modelQuota.neonDailyLimit),
                      hydrogen: String(u.modelQuota.hydrogenDailyLimit),
                    };
                    const isSavingRow = savingUserId === u.id;
                    const isSavedRow = savedUserId === u.id;
                    return (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5 font-bold text-[#0A224E] dark:text-white">
                            <span>@{u.username}</span>
                            {u.isAdmin && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#FFF3EE] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300">
                                <Shield className="h-2.5 w-2.5" />
                                Admin
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                            {u.id} • Joined{" "}
                            {new Date(u.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-700 dark:text-slate-200">
                            {u.defaultRole}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {u.mocksCompleted}/{u.totalMocks} mocks
                            {u.avgMockScore !== null
                              ? ` • Avg ${u.avgMockScore}/100`
                              : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {u.geminiModel}
                          </code>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              value={draft.neon}
                              onChange={(e) =>
                                setLimitDrafts((prev) => ({
                                  ...prev,
                                  [u.id]: {
                                    ...draft,
                                    neon: e.target.value,
                                  },
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
                            />
                            <span className="font-mono text-[11px] text-slate-500">
                              {u.modelQuota.neonUsedToday} used
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              value={draft.hydrogen}
                              onChange={(e) =>
                                setLimitDrafts((prev) => ({
                                  ...prev,
                                  [u.id]: {
                                    ...draft,
                                    hydrogen: e.target.value,
                                  },
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-950"
                            />
                            <span className="font-mono text-[11px] text-slate-500">
                              {u.modelQuota.hydrogenUsedToday} used
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isSavingRow}
                              onClick={() => handleSaveUserLimits(u)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#1557C0] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#10469E] disabled:opacity-60"
                            >
                              {isSavingRow ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Save className="h-3 w-3" />
                              )}
                              {isSavedRow ? "Saved" : "Save"}
                            </button>
                            <button
                              type="button"
                              disabled={isSavingRow}
                              onClick={() =>
                                handleSaveUserLimits(u, {
                                  resetTodayUsage: true,
                                })
                              }
                              title="Reset today's used count to 0"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
