"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function DailyRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/create?mode=daily");
  }, [router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
      <Loader2 className="h-4 w-4 animate-spin text-[#1557C0]" />
      Opening Daily Mock inside Create Mock...
    </div>
  );
}
