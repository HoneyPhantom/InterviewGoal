import { Compass, Gauge, RefreshCw, Target } from "lucide-react";
import Link from "next/link";

export function ImprovementGuide({
  variant,
}: {
  variant: "dashboard" | "analysis";
}) {
  const isAnalysis = variant === "analysis";

  const steps = isAnalysis
    ? [
        {
          step: "1. Triage Your Time Quadrants",
          accent: "border-[#F2541B]/40 bg-[#FFF5F0] dark:bg-[#F2541B]/10",
          badge: "bg-[#F2541B] text-white",
          text: "Start with Rushed & Weak (slow down to list edge cases before typing) and Overtime & Weak (re-study core concepts before timing yourself again). Leave Overtime & Strong for timed speed drills.",
        },
        {
          step: "2. Audit Missing Key Points",
          accent: "border-[#1557C0]/30 bg-[#EEF4FF] dark:bg-[#1557C0]/10",
          badge: "bg-[#1557C0] text-white",
          text: "Open Question Deep Review, filter by Weak (<= 6/10), and compare Your Answer side-by-side with Key Points and the AI Improved Answer. Write a 1-sentence Personal Note on each missed invariant.",
        },
        {
          step: "3. Practice Only Your Gaps via Remix",
          accent: "border-[#0CA84B]/30 bg-[#ECFDF3] dark:bg-[#0CA84B]/10",
          badge: "bg-[#0CA84B] text-white",
          text: "Click Remix Weak Questions above, pick the difficulty range where your accuracy dropped (e.g., Easy–Medium first to lock fundamentals), and re-test within 48 hours.",
        },
        {
          step: "4. Verify Speed + Score Progress",
          accent:
            "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900",
          badge: "bg-[#0A224E] text-white",
          text: "Watch your Mock-to-Mock +Δ delta on the Dashboard: only move up to harder sets once a difficulty tier stays above 70/100 at or under target time.",
        },
      ]
    : [
        {
          step: "1. Attack Top Error Root Causes First",
          accent: "border-[#F2541B]/40 bg-[#FFF5F0] dark:bg-[#F2541B]/10",
          badge: "bg-[#F2541B] text-white",
          text: "Look at the leftmost bar in your Error Pareto Chart. If Conceptual Gap dominates, read Roadmap & Ideal Answers first; if Time Pressure or Unclear Structure dominates, practice timed 20-minute drills.",
        },
        {
          step: "2. Fix One Weak Roadmap Pillar at a Time",
          accent: "border-[#1557C0]/30 bg-[#EEF4FF] dark:bg-[#1557C0]/10",
          badge: "bg-[#1557C0] text-white",
          text: "Use Places for Improvement and the Topic Radar to pick your lowest-scoring topic (<= 60/100). Click Drill or open Remix Weaknesses scoped to Easy–Medium before tackling Hard problems.",
        },
        {
          step: "3. Balance Speed vs. Accuracy Quadrant",
          accent: "border-[#0CA84B]/30 bg-[#ECFDF3] dark:bg-[#0CA84B]/10",
          badge: "bg-[#0CA84B] text-white",
          text: "Dots below y=60 and left of x=100% mean rushing—outline your answer before writing. Dots above y=60 and right of x=100% mean accurate but slow—practice concise template answers.",
        },
        {
          step: "4. Use Daily Mocks + Δ Score as Your Compass",
          accent:
            "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900",
          badge: "bg-[#0A224E] text-white",
          text: "Stay consistent with the Daily Mock inside Create Mock, log 1-line Mistake Notebook takeaways after every grading, and look for steady positive +Δ deltas across mocks.",
        },
      ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1557C0]/10 text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
            <Compass className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              {isAnalysis
                ? "How to Turn This Report Into Score Gains"
                : "How to Use This Data to Improve"}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Follow this 4-step feedback loop after every mock test
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/remix"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1557C0] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#10469E]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Build Weakness Remix
          </Link>
          <Link
            href="/mistakes"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0A224E] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Target className="h-3.5 w-3.5 text-[#F2541B]" />
            Open Mistake Notebook
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {steps.map((item) => (
          <div
            key={item.step}
            className={`rounded-xl border p-4 ${item.accent}`}
          >
            <div className="mb-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold ${item.badge}`}
              >
                <Gauge className="h-3 w-3" />
                {item.step}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
