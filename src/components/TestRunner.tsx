"use client";

import {
  AlertCircle,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  Loader2,
  Maximize2,
  Minimize2,
  NotebookPen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Save,
  Send,
  Star,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/AppContext";
import { MarkdownRenderer } from "@/components/MarkdownRenderer";
import { formatDuration, getQuestionTitle } from "@/lib/presets";
import type {
  MockQuestionState,
  MockTest,
  PaletteState,
  QuestionRecord,
} from "@/types/domain";

function hasCandidateResponse(state: MockQuestionState): boolean {
  return state.answerText.trim().length > 0 || state.answerCode.trim().length > 0;
}

function getPaletteBadgeClass(state: PaletteState, active: boolean): string {
  const ring = active
    ? "ring-2 ring-[#0A224E] ring-offset-2 dark:ring-white dark:ring-offset-slate-900"
    : "";
  switch (state) {
    case "answered":
      return `bg-[#0CA84B] text-white border-[#0CA84B] ${ring}`;
    case "not_answered":
      return `bg-[#F2541B] text-white border-[#F2541B] ${ring}`;
    case "marked_for_review":
      return `bg-[#1557C0] text-white border-[#1557C0] ${ring}`;
    case "answered_and_marked":
      return `bg-[#1557C0] text-white border-[#1557C0] ${ring}`;
    case "not_visited":
    default:
      return `bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 ${ring}`;
  }
}

export function TestRunner({ mockId }: { mockId: string }) {
  const router = useRouter();
  const {
    mocks: cachedMocks,
    questions: cachedQuestions,
    refreshBootstrap,
  } = useApp();

  const [mock, setMock] = useState<MockTest | null>(null);
  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [paused, setPaused] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [markdownPreview, setMarkdownPreview] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingExit, setSavingExit] = useState(false);

  const mockRef = useRef<MockTest | null>(null);
  useEffect(() => {
    mockRef.current = mock;
  }, [mock]);

  // Zero-Worker-cost hydration: try cached bootstrap first, fetch /api/mocks/:id only if needed
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        let loadedMock = cachedMocks.find((m) => m.id === mockId) || null;
        let loadedQs: QuestionRecord[] = [];

        if (loadedMock) {
          const qMap = new Map(cachedQuestions.map((q) => [q.id, q]));
          loadedQs = loadedMock.questionIds
            .map((id) => qMap.get(id))
            .filter((q): q is QuestionRecord => Boolean(q));
        }

        if (!loadedMock || loadedQs.length === 0) {
          const res = await fetch(`/api/mocks/${encodeURIComponent(mockId)}`);
          const data = (await res.json()) as {
            mock?: MockTest;
            questions?: QuestionRecord[];
            error?: string;
          };
          if (!res.ok || !data.mock || !data.questions) {
            throw new Error(data.error || "Failed to load mock test");
          }
          loadedMock = data.mock;
          loadedQs = data.questions;
        }

        if (
          loadedMock.status === "evaluated" ||
          loadedMock.status === "submitted"
        ) {
          router.replace(`/analysis?id=${encodeURIComponent(mockId)}`);
          return;
        }

        let hydratedMock = loadedMock;
        try {
          const cachedRaw = localStorage.getItem(`ig_mock_${mockId}`);
          if (cachedRaw) {
            const cached = JSON.parse(cachedRaw) as {
              remainingSeconds: number;
              currentQuestionIndex: number;
              questionStates: Record<string, MockQuestionState>;
            };
            if (cached.questionStates) {
              hydratedMock = {
                ...hydratedMock,
                remainingSeconds: Math.min(
                  hydratedMock.remainingSeconds,
                  cached.remainingSeconds ?? hydratedMock.remainingSeconds
                ),
                currentQuestionIndex:
                  cached.currentQuestionIndex ?? hydratedMock.currentQuestionIndex,
                questionStates: {
                  ...hydratedMock.questionStates,
                  ...cached.questionStates,
                },
              };
            }
          }
        } catch {
          // Ignore invalid cache
        }

        if (!cancelled) {
          setMock(hydratedMock);
          setQuestions(loadedQs);
          setPaused(hydratedMock.status === "paused");
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load test");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [mockId, cachedMocks, cachedQuestions, router]);

  // Pure localStorage auto-save -> 0 Worker requests while taking test!
  const saveLocalSnapshot = useCallback(
    (target?: MockTest) => {
      const m = target ?? mockRef.current;
      if (!m || m.status === "evaluated" || m.status === "submitted") return;
      try {
        localStorage.setItem(
          `ig_mock_${mockId}`,
          JSON.stringify({
            savedAt: Date.now(),
            remainingSeconds: m.remainingSeconds,
            currentQuestionIndex: m.currentQuestionIndex,
            questionStates: m.questionStates,
          })
        );
      } catch {
        // Ignore quota errors
      }
    },
    [mockId]
  );

  useEffect(() => {
    const interval = setInterval(() => saveLocalSnapshot(), 2000);
    return () => clearInterval(interval);
  }, [saveLocalSnapshot]);

  useEffect(() => {
    const onBeforeUnload = () => saveLocalSnapshot();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveLocalSnapshot]);

  const hasMock = Boolean(mock);
  useEffect(() => {
    if (loading || paused || submitting || !hasMock) return;
    const timer = setInterval(() => {
      setMock((prev) => {
        if (
          !prev ||
          prev.status === "evaluated" ||
          prev.status === "submitted"
        ) {
          return prev;
        }
        const activeQId = prev.questionIds[prev.currentQuestionIndex];
        const activeState = prev.questionStates[activeQId];
        const nextRemaining = Math.max(0, prev.remainingSeconds - 1);
        const nextStates = activeState
          ? {
              ...prev.questionStates,
              [activeQId]: {
                ...activeState,
                timeSpentSeconds: activeState.timeSpentSeconds + 1,
              },
            }
          : prev.questionStates;
        return {
          ...prev,
          remainingSeconds: nextRemaining,
          questionStates: nextStates,
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, paused, submitting, hasMock]);

  const currentQuestion = useMemo(() => {
    if (!mock || questions.length === 0) return null;
    const qId = mock.questionIds[mock.currentQuestionIndex];
    return questions.find((q) => q.id === qId) ?? questions[0];
  }, [mock, questions]);

  const currentState = useMemo(() => {
    if (!mock || !currentQuestion) return null;
    return mock.questionStates[currentQuestion.id] ?? null;
  }, [mock, currentQuestion]);

  const updateCurrentState = useCallback((patch: Partial<MockQuestionState>) => {
    setMock((prev) => {
      if (!prev) return prev;
      const qId = prev.questionIds[prev.currentQuestionIndex];
      const cur = prev.questionStates[qId];
      if (!cur) return prev;
      return {
        ...prev,
        questionStates: {
          ...prev.questionStates,
          [qId]: { ...cur, ...patch },
        },
      };
    });
  }, []);

  const goToQuestion = useCallback(
    (targetIndex: number, finalizeCurrentMode?: "save" | "review") => {
      setMock((prev) => {
        if (!prev) return prev;
        if (targetIndex < 0 || targetIndex >= prev.questionIds.length) {
          return prev;
        }
        const curQId = prev.questionIds[prev.currentQuestionIndex];
        const curState = prev.questionStates[curQId];
        const nextStates = { ...prev.questionStates };

        if (curState) {
          const answered = hasCandidateResponse(curState);
          let nextPalette = curState.paletteState;
          if (finalizeCurrentMode === "save") {
            nextPalette = answered ? "answered" : "not_answered";
          } else if (finalizeCurrentMode === "review") {
            nextPalette = answered
              ? "answered_and_marked"
              : "marked_for_review";
          } else if (curState.paletteState === "not_visited") {
            nextPalette = answered ? "answered" : "not_answered";
          }
          nextStates[curQId] = {
            ...curState,
            visited: true,
            paletteState: nextPalette,
          };
        }

        const targetQId = prev.questionIds[targetIndex];
        const targetState = nextStates[targetQId];
        if (targetState && !targetState.visited) {
          nextStates[targetQId] = {
            ...targetState,
            visited: true,
            paletteState:
              targetState.paletteState === "not_visited"
                ? "not_answered"
                : targetState.paletteState,
          };
        }

        const updated: MockTest = {
          ...prev,
          currentQuestionIndex: targetIndex,
          questionStates: nextStates,
        };
        saveLocalSnapshot(updated);
        return updated;
      });
    },
    [saveLocalSnapshot]
  );

  const handleSaveAndNext = useCallback(() => {
    if (!mock) return;
    const nextIdx =
      mock.currentQuestionIndex + 1 < mock.questionIds.length
        ? mock.currentQuestionIndex + 1
        : 0;
    goToQuestion(nextIdx, "save");
  }, [mock, goToQuestion]);

  const handleMarkForReviewAndNext = useCallback(() => {
    if (!mock) return;
    const nextIdx =
      mock.currentQuestionIndex + 1 < mock.questionIds.length
        ? mock.currentQuestionIndex + 1
        : 0;
    goToQuestion(nextIdx, "review");
  }, [mock, goToQuestion]);

  const handleClearResponse = useCallback(() => {
    updateCurrentState({
      answerText: "",
      answerCode: "",
      paletteState: "not_answered",
    });
  }, [updateCurrentState]);

  const handlePrevious = useCallback(() => {
    if (!mock) return;
    if (mock.currentQuestionIndex > 0) {
      goToQuestion(mock.currentQuestionIndex - 1);
    }
  }, [mock, goToQuestion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "n") {
        e.preventDefault();
        handleSaveAndNext();
      } else if (key === "p") {
        e.preventDefault();
        handlePrevious();
      } else if (key === "m") {
        e.preventDefault();
        handleMarkForReviewAndNext();
      } else if (key === "f" && currentState) {
        e.preventDefault();
        updateCurrentState({ flaggedDifficult: !currentState.flaggedDifficult });
      } else if (key === "s") {
        e.preventDefault();
        setScratchpadOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleSaveAndNext,
    handlePrevious,
    handleMarkForReviewAndNext,
    currentState,
    updateCurrentState,
  ]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    setMock((prev) => {
      if (!prev) return prev;
      const updated: MockTest = {
        ...prev,
        status: next ? "paused" : "in_progress",
      };
      saveLocalSnapshot(updated);
      return updated;
    });
  };

  const handleSaveAndExit = async () => {
    if (!mock || savingExit) return;
    setSavingExit(true);
    const updated: MockTest = { ...mock, status: "paused" };
    saveLocalSnapshot(updated);
    try {
      const res = await fetch(`/api/mocks/${encodeURIComponent(mockId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remainingSeconds: updated.remainingSeconds,
          currentQuestionIndex: updated.currentQuestionIndex,
          status: "paused",
          questionStates: updated.questionStates,
        }),
      });
      if (res.ok) {
        localStorage.removeItem(`ig_mock_${mockId}`);
        await refreshBootstrap();
      }
    } catch {
      // Keep localStorage snapshot so local resume still works offline
    } finally {
      router.push("/vault");
    }
  };

  const handleSubmitTest = async () => {
    if (!mock || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/mocks/${encodeURIComponent(mockId)}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            remainingSeconds: mock.remainingSeconds,
            questionStates: mock.questionStates,
          }),
        }
      );
      const data = (await res.json()) as {
        analysis?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || "Grading failed");
      }
      localStorage.removeItem(`ig_mock_${mockId}`);
      await refreshBootstrap();
      router.push(`/analysis?id=${encodeURIComponent(mockId)}`);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to submit test for grading"
      );
      setSubmitting(false);
      setSubmitModalOpen(false);
    }
  };

  const counts = useMemo(() => {
    const res = {
      answered: 0,
      not_answered: 0,
      marked_for_review: 0,
      answered_and_marked: 0,
      not_visited: 0,
      attempted: 0,
      unattempted: 0,
    };
    if (!mock) return res;
    for (const qId of mock.questionIds) {
      const st = mock.questionStates[qId];
      if (!st) continue;
      res[st.paletteState] += 1;
      if (hasCandidateResponse(st)) res.attempted += 1;
      else res.unattempted += 1;
    }
    return res;
  }, [mock]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F9FC] dark:bg-[#0B1220]">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#0A224E] dark:text-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-[#1557C0]" />
          Loading Exam...
        </div>
      </div>
    );
  }

  if (error && !mock) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#F7F9FC] p-6 dark:bg-[#0B1220]">
        <div className="rounded-xl border border-[#F2541B]/40 bg-[#FFF5F0] p-6 text-sm font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          {error}
        </div>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  if (!mock || !currentQuestion || !currentState) return null;

  const pctLeft =
    mock.timeLimitSeconds > 0
      ? (mock.remainingSeconds / mock.timeLimitSeconds) * 100
      : 100;
  const timerColor =
    pctLeft <= 5
      ? "border-[#F2541B] bg-[#FFF5F0] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300 animate-pulse"
      : pctLeft <= 20
        ? "border-[#FB8C59] bg-[#FFF8F4] text-[#D95B26] dark:bg-[#FB8C59]/20 dark:text-orange-300"
        : "border-slate-200 bg-slate-100 text-[#0A224E] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F7F9FC] text-[#0A224E] dark:bg-[#0B1220] dark:text-slate-100">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            disabled={savingExit || submitting}
            onClick={handleSaveAndExit}
            title="Save progress to server and exit so you can resume on any device"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {savingExit ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1557C0]" />
            ) : (
              <Save className="h-3.5 w-3.5 text-[#1557C0]" />
            )}
            <span>{savingExit ? "Saving..." : "Save & Exit"}</span>
          </button>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[#0A224E] dark:text-white">
              {mock.title}
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>{mock.role}</span>
              <span className="font-semibold text-[#0CA84B]">• Saved</span>
            </div>
          </div>
        </div>

        <div className="hidden items-center gap-1 overflow-x-auto md:flex">
          {mock.sections.map((sec) => {
            const firstIdx = mock.questionIds.findIndex(
              (qId) => mock.questionStates[qId]?.section === sec
            );
            const active =
              (currentQuestion.subtopic || currentQuestion.topic) === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => firstIdx >= 0 && goToQuestion(firstIdx)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  active
                    ? "bg-[#1557C0] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-xs font-bold tabular-nums ${timerColor}`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{formatDuration(mock.remainingSeconds)}</span>
          </div>

          <button
            type="button"
            onClick={togglePause}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5 text-[#0CA84B]" />
                <span className="hidden sm:inline">Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pause</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 sm:inline-flex"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen((v) => !v)}
            className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {paletteOpen ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubmitModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0CA84B] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-90"
          >
            <Send className="h-3.5 w-3.5" />
            Submit
          </button>
        </div>
      </header>

      {error && (
        <div className="flex items-center gap-2 border-b border-[#F2541B]/30 bg-[#FFF5F0] px-4 py-2 text-xs font-medium text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {!error && mock.remainingSeconds === 0 && (
        <div className="flex items-center justify-between gap-2 border-b border-[#F2541B]/30 bg-[#FFF5F0] px-4 py-2 text-xs font-semibold text-[#C83D0B] dark:bg-[#F2541B]/15 dark:text-orange-300">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span>Time is up! Review your answers or submit for grading.</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmitModalOpen(true)}
            className="rounded-lg bg-[#0CA84B] px-3 py-1 text-xs font-bold text-white hover:opacity-90"
          >
            Submit Now
          </button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <section
          className={`flex min-w-0 flex-col bg-white dark:bg-slate-900 ${
            paletteOpen ? "w-full lg:w-3/4" : "w-full"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#0A224E] px-2.5 py-1 text-xs font-bold text-white">
                Q#{mock.currentQuestionIndex + 1} / {mock.questionIds.length}
              </span>
              <span className="rounded-full bg-[#EEF4FF] px-3 py-0.5 text-xs font-bold text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300">
                {currentQuestion.topic}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  currentQuestion.difficulty === "Easy"
                    ? "bg-[#ECFDF3] text-[#0CA84B] dark:bg-[#0CA84B]/20 dark:text-emerald-300"
                    : currentQuestion.difficulty === "Medium"
                      ? "bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                      : "bg-[#FFF3EE] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                }`}
              >
                {currentQuestion.difficulty}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900">
                <Clock className="h-3.5 w-3.5 text-[#1557C0]" />
                <span
                  className={
                    currentState.timeSpentSeconds >
                    (currentState.targetTimeSeconds ??
                      currentQuestion.solveTimeSeconds ??
                      mock.targetTimePerQuestionSeconds)
                      ? "font-bold text-[#F2541B]"
                      : "font-semibold"
                  }
                >
                  {formatDuration(currentState.timeSpentSeconds)}
                </span>
                <span className="text-[11px] text-slate-400">
                  /{" "}
                  {formatDuration(
                    currentState.targetTimeSeconds ??
                      currentQuestion.solveTimeSeconds ??
                      mock.targetTimePerQuestionSeconds
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateCurrentState({
                    flaggedDifficult: !currentState.flaggedDifficult,
                  })
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  currentState.flaggedDifficult
                    ? "border-[#F2541B]/40 bg-[#FFF5F0] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {currentState.flaggedDifficult ? "Flagged" : "Flag"}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateCurrentState({ bookmarked: !currentState.bookmarked })
                }
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  currentState.bookmarked
                    ? "border-[#1557C0]/30 bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    currentState.bookmarked
                      ? "fill-[#1557C0] text-[#1557C0]"
                      : ""
                  }`}
                />
                <span className="hidden sm:inline">
                  {currentState.bookmarked ? "Saved" : "Save"}
                </span>
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <div>
              <div className="mb-1 font-mono text-[11px] text-slate-400">
                ID: {currentQuestion.id} • {currentQuestion.subtopic}
              </div>
              <MarkdownRenderer content={currentQuestion.question} />
            </div>

            <div className="space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A224E] dark:text-slate-100">
                  <NotebookPen className="h-3.5 w-3.5 text-[#1557C0]" />
                  <span>Your Answer (Markdown &amp; Code Blocks)</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMarkdownPreview((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      markdownPreview
                        ? "border-[#1557C0]/30 bg-[#EEF4FF] text-[#1557C0] dark:bg-[#1557C0]/20 dark:text-sky-300"
                        : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {markdownPreview ? "Write" : "Preview"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setScratchpadOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      scratchpadOpen
                        ? "border-[#F2541B]/40 bg-[#FFF5F0] text-[#F2541B] dark:bg-[#F2541B]/20 dark:text-orange-300"
                        : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    Scratchpad
                  </button>
                </div>
              </div>

              {markdownPreview ? (
                <div className="min-h-[260px] rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                  {(currentState.answerText || currentState.answerCode).trim() ? (
                    <MarkdownRenderer
                      content={
                        currentState.answerText ||
                        `\`\`\`${currentState.codeLanguage}\n${currentState.answerCode}\n\`\`\``
                      }
                    />
                  ) : (
                    <p className="text-xs text-slate-400">
                      Nothing written yet.
                    </p>
                  )}
                </div>
              ) : (
                <textarea
                  value={
                    currentState.answerText ||
                    (currentState.answerCode
                      ? `\`\`\`${currentState.codeLanguage}\n${currentState.answerCode}\n\`\`\``
                      : "")
                  }
                  onChange={(e) =>
                    updateCurrentState({
                      answerMode: "markdown",
                      answerText: e.target.value,
                      answerCode: "",
                    })
                  }
                  placeholder="Write your explanation, derivations, or fenced ```cpp / ```python code blocks here..."
                  rows={13}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-[#0A224E] focus:border-[#1557C0] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              )}

              {scratchpadOpen && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    <span>Rough Scratchpad (local only)</span>
                    <span>Alt+S</span>
                  </div>
                  <textarea
                    value={currentState.scratchpad}
                    onChange={(e) =>
                      updateCurrentState({ scratchpad: e.target.value })
                    }
                    rows={4}
                    placeholder="Jot down bounds, formulas, or edge cases..."
                    className="w-full rounded-md border border-amber-200 bg-white p-2 font-mono text-xs focus:border-amber-400 focus:outline-none dark:border-amber-800 dark:bg-slate-950"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkForReviewAndNext}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1557C0]/30 bg-[#EEF4FF] px-3.5 py-2 text-xs font-bold text-[#1557C0] hover:bg-[#1557C0]/15 dark:bg-[#1557C0]/20 dark:text-sky-300"
              >
                <Bookmark className="h-3.5 w-3.5" />
                Mark for Review &amp; Next
              </button>
              <button
                type="button"
                onClick={handleClearResponse}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Response
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={mock.currentQuestionIndex === 0}
                onClick={handlePrevious}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <button
                type="button"
                onClick={handleSaveAndNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1557C0] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#10469E]"
              >
                <Check className="h-3.5 w-3.5" />
                Save &amp; Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>

        {paletteOpen && (
          <aside className="fixed inset-y-14 right-0 z-20 flex w-72 shrink-0 flex-col border-l border-slate-200 bg-slate-50 shadow-xl lg:static lg:w-1/4 lg:shadow-none dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 p-4 dark:border-slate-800">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Question Palette
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0CA84B] font-bold text-white tabular-nums">
                    {counts.answered}
                  </span>
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F2541B] font-bold text-white tabular-nums">
                    {counts.not_answered}
                  </span>
                  <span>Not Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1557C0] font-bold text-white tabular-nums">
                    {counts.marked_for_review}
                  </span>
                  <span>Marked</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="relative flex h-6 w-6 items-center justify-center rounded-md bg-[#1557C0] font-bold text-white tabular-nums">
                    {counts.answered_and_marked}
                    <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white bg-[#0CA84B]" />
                  </span>
                  <span className="leading-tight">Ans &amp; Marked</span>
                </div>
                <div className="col-span-2 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-300 bg-slate-200 font-bold text-slate-700 tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {counts.not_visited}
                  </span>
                  <span>Not Visited</span>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-5 gap-2">
                {mock.questionIds.map((qId, idx) => {
                  const st = mock.questionStates[qId];
                  const q = questions.find((item) => item.id === qId);
                  const active = idx === mock.currentQuestionIndex;
                  const pState = st?.paletteState ?? "not_visited";
                  return (
                    <button
                      key={qId}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={`relative flex h-10 items-center justify-center rounded-lg border text-xs font-bold tabular-nums transition hover:opacity-90 ${getPaletteBadgeClass(
                        pState,
                        active
                      )}`}
                      title={
                        q
                          ? `Q#${idx + 1}: ${getQuestionTitle(q)}`
                          : `Question #${idx + 1}`
                      }
                    >
                      {idx + 1}
                      {pState === "answered_and_marked" && (
                        <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-white bg-[#0CA84B] dark:border-slate-900" />
                      )}
                      {st?.flaggedDifficult && (
                        <span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#F2541B]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}

        {paused && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-[#0A224E]/90 text-white backdrop-blur-sm">
            <Pause className="h-10 w-10 text-[#F2541B]" />
            <div className="text-center">
              <h2 className="text-lg font-bold">Exam Paused</h2>
              <p className="mt-1 text-xs text-slate-300">
                Timers paused. Drafts are saved locally.
              </p>
            </div>
            <button
              type="button"
              onClick={togglePause}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1557C0] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#10469E]"
            >
              <Play className="h-4 w-4" />
              Resume Test
            </button>
          </div>
        )}
      </div>

      {submitModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-[#0A224E] dark:text-white">
              Submit &amp; Grade Mock Test?
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              All responses will be graded and compared against ideal answers.
            </p>

            <div className="my-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#0CA84B]/30 bg-[#ECFDF3] p-3 dark:bg-[#0CA84B]/15">
                <div className="text-slate-600 dark:text-slate-300">
                  Attempted
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-[#0CA84B] tabular-nums">
                  {counts.attempted}
                </div>
              </div>
              <div className="rounded-xl border border-[#F2541B]/30 bg-[#FFF5F0] p-3 dark:bg-[#F2541B]/15">
                <div className="text-slate-600 dark:text-slate-300">
                  Unattempted
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-[#F2541B] tabular-nums">
                  {counts.unattempted}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setSubmitModalOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitTest}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0CA84B] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Grading...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    Submit &amp; Grade
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
