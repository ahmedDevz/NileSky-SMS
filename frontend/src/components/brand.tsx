import { PlaneTakeoff } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary-500 to-primary-800 text-white shadow-sm ring-1 ring-white/20">
        <PlaneTakeoff className="h-5 w-5" />
      </div>
      {!compact ? (
        <div className="leading-tight">
          <div className={cn("text-sm font-bold tracking-tight", light ? "text-white" : "text-slate-900")}>
            NileSky <span className="font-medium text-primary-400">SMS</span>
          </div>
          <div className={cn("text-[10px] font-medium uppercase tracking-[0.13em]", light ? "text-slate-400" : "text-slate-500")}>
            Safety Management
          </div>
        </div>
      ) : null}
    </div>
  );
}
