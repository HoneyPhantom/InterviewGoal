"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type {
  AnalysisReport,
  AppSettings,
  JobRole,
  MockTest,
  QuestionRecord,
  RoadmapNote,
  UserProfile,
} from "@/types/domain";

export interface DailyDropInfo {
  date: string | null;
  questionIds: string[];
}

export interface BootstrapData {
  user: UserProfile;
  settings: AppSettings;
  questions: QuestionRecord[];
  mocks: MockTest[];
  analyses: AnalysisReport[];
  roadmapNotes?: RoadmapNote[];
  dailyByRole: Record<JobRole, DailyDropInfo>;
  geminiConfigured: boolean;
}

interface AppContextValue {
  loading: boolean;
  user: UserProfile | null;
  inviteRequired: boolean;
  activeRole: JobRole;
  settings: AppSettings;
  questions: QuestionRecord[];
  mocks: MockTest[];
  analyses: AnalysisReport[];
  roadmapNotes: RoadmapNote[];
  dailyByRole: Record<JobRole, DailyDropInfo>;
  geminiConfigured: boolean;
  setActiveRole: (role: JobRole) => void;
  refreshBootstrap: () => Promise<void>;
  applyBootstrap: (data: BootstrapData) => void;
  logout: () => Promise<void>;
  patchQuestionLocal: (
    qId: string,
    patch: Partial<QuestionRecord>
  ) => void;
  upsertRoadmapNoteLocal: (note: RoadmapNote) => void;
  removeRoadmapNoteLocal: (noteId: string) => void;
  patchNoteViewLocal: (noteId: string, viewCount: number) => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  geminiModel: "gemini-3.5-flash-lite",
  defaultRole: "QuantDeveloper",
  theme: "light",
};

const EMPTY_DAILY: Record<JobRole, DailyDropInfo> = {
  "SDE/SWE": { date: null, questionIds: [] },
  QuantDeveloper: { date: null, questionIds: [] },
};

const AppContext = createContext<AppContextValue>({
  loading: true,
  user: null,
  inviteRequired: false,
  activeRole: "QuantDeveloper",
  settings: DEFAULT_SETTINGS,
  questions: [],
  mocks: [],
  analyses: [],
  roadmapNotes: [],
  dailyByRole: EMPTY_DAILY,
  geminiConfigured: false,
  setActiveRole: () => {},
  refreshBootstrap: async () => {},
  applyBootstrap: () => {},
  logout: async () => {},
  patchQuestionLocal: () => {},
  upsertRoadmapNoteLocal: () => {},
  removeRoadmapNoteLocal: () => {},
  patchNoteViewLocal: () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [inviteRequired, setInviteRequired] = useState(false);
  const [data, setData] = useState<BootstrapData | null>(null);
  const [activeRole, setActiveRoleState] = useState<JobRole>("QuantDeveloper");

  const applyBootstrap = useCallback((next: BootstrapData) => {
    setData(next);
    const savedRole = localStorage.getItem(
      `ig_role_${next.user.id}`
    ) as JobRole | null;
    const role =
      savedRole === "SDE/SWE" || savedRole === "QuantDeveloper"
        ? savedRole
        : next.settings.defaultRole || next.user.defaultRole || "QuantDeveloper";
    setActiveRoleState(role);
    try {
      localStorage.setItem(`ig_bootstrap_${next.user.id}`, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap");
      if (res.status === 401) {
        setData(null);
        const sessRes = await fetch("/api/auth/session");
        if (sessRes.ok) {
          const sess = (await sessRes.json()) as { inviteRequired?: boolean };
          setInviteRequired(Boolean(sess.inviteRequired));
        }
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as BootstrapData;
      applyBootstrap(json);
    } finally {
      setLoading(false);
    }
  }, [applyBootstrap]);

  useEffect(() => {
    Promise.resolve().then(() => refreshBootstrap());
  }, [refreshBootstrap]);

  const userId = data?.user?.id ?? null;

  const setActiveRole = useCallback(
    (role: JobRole) => {
      setActiveRoleState(role);
      if (userId) {
        localStorage.setItem(`ig_role_${userId}`, role);
      }
    },
    [userId]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    if (userId) {
      localStorage.removeItem(`ig_bootstrap_${userId}`);
    }
    setData(null);
  }, [userId]);

  const patchQuestionLocal = useCallback(
    (qId: string, patch: Partial<QuestionRecord>) => {
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          questions: prev.questions.map((q) =>
            q.id === qId ? { ...q, ...patch } : q
          ),
        };
      });
    },
    []
  );

  const upsertRoadmapNoteLocal = useCallback((note: RoadmapNote) => {
    setData((prev) => {
      if (!prev) return prev;
      const list = prev.roadmapNotes ?? [];
      const exists = list.some((n) => n.id === note.id);
      return {
        ...prev,
        roadmapNotes: exists
          ? list.map((n) => (n.id === note.id ? note : n))
          : [note, ...list],
      };
    });
  }, []);

  const removeRoadmapNoteLocal = useCallback((noteId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        roadmapNotes: (prev.roadmapNotes ?? []).filter((n) => n.id !== noteId),
      };
    });
  }, []);

  const patchNoteViewLocal = useCallback((noteId: string, viewCount: number) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        roadmapNotes: (prev.roadmapNotes ?? []).map((n) =>
          n.id === noteId ? { ...n, viewCount } : n
        ),
      };
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        loading,
        user: data?.user ?? null,
        inviteRequired,
        activeRole,
        settings: data?.settings ?? DEFAULT_SETTINGS,
        questions: data?.questions ?? [],
        mocks: data?.mocks ?? [],
        analyses: data?.analyses ?? [],
        roadmapNotes: data?.roadmapNotes ?? [],
        dailyByRole: data?.dailyByRole ?? EMPTY_DAILY,
        geminiConfigured: data?.geminiConfigured ?? false,
        setActiveRole,
        refreshBootstrap,
        applyBootstrap,
        logout,
        patchQuestionLocal,
        upsertRoadmapNoteLocal,
        removeRoadmapNoteLocal,
        patchNoteViewLocal,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
