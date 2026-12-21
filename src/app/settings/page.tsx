"use client";

import {
  CheckCircle2,
  Cpu,
  Database,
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
  const { settings, geminiConfigured, refreshBootstrap, setActiveRole } =
    useApp();

  const [geminiModel, setGeminiModel] = useState(settings.geminiModel);
  const [defaultRole, setDefaultRole] = useState<JobRole>(settings.defaultRole);
  const [pingResult, setPingResult] = useState<{
    reachable?: boolean;
    model?: string;
    error?: string;
  } | null>(null);
  const [pinging, setPinging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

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
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geminiModel, defaultRole }),
      });
      if (res.ok) {
        setActiveRole(defaultRole);
        await refreshBootstrap();
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Settings className="h-5 w-5 text-indigo-600" />
          Settings &amp; Cloudflare Worker Health
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Configure your Gemini grading model, default job role, and verify D1 +
          Worker secrets.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Cpu className="h-4 w-4 text-indigo-600" />
              Gemini Grading API
            </span>
            {geminiConfigured ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-500" />
            )}
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {geminiConfigured
              ? "GEMINI_API_KEY configured in Worker secrets (1 call per exam grading)."
              : "GEMINI_API_KEY missing in Worker secrets (.dev.vars locally or Cloudflare dashboard)."}
          </p>
          {pingResult && (
            <p className="mt-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
              Live Ping:{" "}
              {pingResult.reachable
                ? `Reachable (${pingResult.model})`
                : pingResult.error || "Failed"}
            </p>
          )}
          <button
            type="button"
            disabled={pinging}
            onClick={handleTestPing}
            className="mt-3 inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {pinging ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            Test Live Ping
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Database className="h-4 w-4 text-emerald-600" />
              Cloudflare D1 &amp; Static Assets
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            Static UI served from Cloudflare CDN (0 Worker calls). D1 stores
            users, shared bank, mocks, and per-user evaluations.
          </p>
        </div>
      </div>

      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-bold">User Preferences</h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Gemini Grading Model (1 Call per Exam)
            </label>
            <select
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="gemini-3.5-flash-lite">
                gemini-3.5-flash-lite (Primary — 500 RPD Free Tier)
              </option>
              <option value="gemini-3.1-flash-lite">
                gemini-3.1-flash-lite (Fallback — Fast Free Tier)
              </option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Default Job Role
            </label>
            <select
              value={defaultRole}
              onChange={(e) => setDefaultRole(e.target.value as JobRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="QuantDeveloper">QuantDeveloper</option>
              <option value="SDE/SWE">SDE/SWE</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {savedBanner ? "Saved!" : saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  );
}
