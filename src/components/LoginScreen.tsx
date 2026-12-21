"use client";

import { KeyRound, Loader2, ShieldCheck, Terminal, User } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import type { JobRole } from "@/types/domain";

export function LoginScreen() {
  const { inviteRequired, refreshBootstrap } = useApp();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [defaultRole, setDefaultRole] = useState<JobRole>("QuantDeveloper");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{4}$/.test(pin.trim())) {
      setError("Please enter a valid 4-digit PIN (e.g. 1234).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          pin: pin.trim(),
          inviteCode: inviteCode.trim() || undefined,
          defaultRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Sign in failed");
      }
      await refreshBootstrap();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Terminal className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">InterviewGoal</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign in with username &amp; 4-digit PIN (stays logged in 30 days)
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Username</label>
            <div className="relative">
              <User className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. honey or admin"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              4-Digit PIN
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                required
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 font-mono text-base tracking-[0.4em] focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {inviteRequired && username.trim().toLowerCase() !== "admin" && (
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Invite Code (New Users Only)
              </label>
              <input
                type="password"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Required when creating a new username"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold">
              Primary Job Role
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(["QuantDeveloper", "SDE/SWE"] as JobRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setDefaultRole(role)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    defaultRole === role
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Sign In / Create Account
              </>
            )}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] text-slate-500 dark:text-slate-400">
          First time with a username? Your private profile is created
          automatically with that 4-digit PIN. Only <code className="font-mono">admin</code>{" "}
          can manage the shared Question Bank.
        </p>
      </div>
    </div>
  );
}
