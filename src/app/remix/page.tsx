"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RemixRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/create?mode=weakness");
  }, [router]);

  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
      <Loader2 className="h-4 w-4 animate-spin text-[#1557C0]" />
      Opening Weakness Drill inside Start Mock...
    </div>
  );
}
