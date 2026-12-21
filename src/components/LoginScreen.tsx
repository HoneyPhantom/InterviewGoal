"use client";

import { KeyRound, Loader2, ShieldCheck, User } from "lucide-react";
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
      setError("Enter a 4-digit numeric PIN.");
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
    <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] p-4 dark:bg-[#0B1220]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex justify-center rounded-xl bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="InterviewGoal"
            className="h-28 w-auto object-contain"
          />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0A224E] dark:text-slate-200">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username (new accounts auto-create)"
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-[#0A224E] focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0A224E] dark:text-slate-200">
              4-Digit PIN
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-9 font-mono text-base tracking-[0.4em] text-[#0A224E] focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {inviteRequired && username.trim().toLowerCase() !== "admin" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#0A224E] dark:text-slate-200">
                Invite Code
              </label>
              <input
                type="password"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="Required for new accounts"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0A224E] dark:text-slate-200">
              Track
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {(["QuantDeveloper", "SDE/SWE"] as JobRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setDefaultRole(role)}
                  className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                    defaultRole === role
                      ? "border-[#1557C0] bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] px-3.5 py-2.5 text-xs font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1557C0] px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#10469E] disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing In...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                Continue
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
