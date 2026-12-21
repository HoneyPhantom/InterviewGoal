"use client";

import { Loader2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { TestRunner } from "@/components/TestRunner";

function TestRunnerContent() {
  const params = useSearchParams();
  const id = params.get("id");
  if (!id) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Missing mock test ID.
      </div>
    );
  }
  return <TestRunner mockId={id} />;
}

export default function TestPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Loading CBT Test...
        </div>
      }
    >
      <TestRunnerContent />
    </Suspense>
  );
}
