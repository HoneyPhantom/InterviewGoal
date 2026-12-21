"use client";

import { cpp } from "@codemirror/lang-cpp";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { sql } from "@codemirror/lang-sql";
import { oneDark } from "@codemirror/theme-one-dark";
import CodeMirror from "@uiw/react-codemirror";
import { useMemo } from "react";
import { useTheme } from "@/components/ThemeProvider";
import type { CodeLanguage } from "@/types/domain";

const LANGUAGES: Array<{ value: CodeLanguage; label: string }> = [
  { value: "cpp", label: "C++20" },
  { value: "python", label: "Python 3" },
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "rust", label: "Rust" },
  { value: "sql", label: "SQL" },
];

export function CodeAnswerEditor({
  value,
  language,
  onChange,
  onLanguageChange,
  height = "340px",
  readOnly = false,
}: {
  value: string;
  language: CodeLanguage;
  onChange?: (val: string) => void;
  onLanguageChange?: (lang: CodeLanguage) => void;
  height?: string;
  readOnly?: boolean;
}) {
  const { theme } = useTheme();

  const extensions = useMemo(() => {
    switch (language) {
      case "cpp":
        return [cpp()];
      case "python":
        return [python()];
      case "typescript":
        return [javascript({ typescript: true })];
      case "javascript":
        return [javascript({ typescript: false })];
      case "rust":
        return [rust()];
      case "sql":
        return [sql()];
      default:
        return [cpp()];
    }
  }, [language]);

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/90">
        <span className="font-medium text-slate-600 dark:text-slate-300">
          Code Editor
        </span>
        <div className="flex items-center gap-2">
          <label className="text-slate-500 dark:text-slate-400">Language:</label>
          <select
            value={language}
            disabled={readOnly}
            onChange={(e) => onLanguageChange?.(e.target.value as CodeLanguage)}
            className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <CodeMirror
        value={value}
        height={height}
        theme={theme === "dark" ? oneDark : "light"}
        extensions={extensions}
        editable={!readOnly}
        onChange={(val) => onChange?.(val)}
        basicSetup={{
          lineNumbers: true,
          foldGutter: true,
          highlightActiveLine: !readOnly,
          autocompletion: true,
          indentOnInput: true,
          tabSize: 2,
        }}
      />
    </div>
  );
}
