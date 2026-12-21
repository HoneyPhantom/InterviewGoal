"use client";

import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AnalysisReportView } from "@/components/AnalysisReportView";

function AnalysisContent() {
  const params = useSearchParams();
  const id = params.get("id");
  if (!id) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Missing mock test ID.
      </div>
    );
  }
  return <AnalysisReportView mockId={id} />;
}

export default function AnalysisPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Loading Analysis Report...
        </div>
      }
    >
      <AnalysisContent />
    </Suspense>
  );
}
