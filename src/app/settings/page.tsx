"use client";

import {
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Settings,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import type { JobRole } from "@/types/domain";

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
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Settings className="h-5 w-5 text-[#1557C0]" />
        <h2 className="text-lg font-extrabold text-[#0A224E] dark:text-white">
          Settings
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
              ? "API key ready for automated AI grading."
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
              Cloud Database
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#0CA84B]" />
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            Connected to Cloudflare D1 storage.
          </p>
        </div>
      </div>

      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold text-[#0A224E] dark:text-white">
          Preferences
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
              <option value="gemini-3.5-flash-lite">
                gemini-3.5-flash-lite (Primary)
              </option>
              <option value="gemini-3.1-flash-lite">
                gemini-3.1-flash-lite (Fallback)
              </option>
            </select>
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
    </div>
  );
}
