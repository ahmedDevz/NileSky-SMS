import { Info } from "lucide-react";
import type { RiskCriteria } from "@/types";
import { cn, humanize } from "@/lib/utils";

function cellTone(category: string) {
  if (category === "high") return "bg-red-100/80 border-red-200 text-red-900";
  if (category === "medium") return "bg-amber-100/80 border-amber-200 text-amber-900";
  return "bg-emerald-100/70 border-emerald-200 text-emerald-900";
}

export function RiskMatrix({
  criteria,
  markers = [],
  compact = false,
}: {
  criteria?: RiskCriteria;
  markers?: { likelihood: number; severity: number; label: string; kind: "initial" | "residual" }[];
  compact?: boolean;
}) {
  if (!criteria) return null;
  const likelihoods = [...criteria.likelihood_scale].sort((a, b) => b.value - a.value);
  const severities = [...criteria.severity_scale].sort((a, b) => a.value - b.value);

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <div className={cn("min-w-[520px]", compact ? "text-[10px]" : "text-xs")}>
        <div className="mb-1 grid grid-cols-[92px_repeat(5,minmax(0,1fr))] gap-1">
          <div />
          {severities.map((severity) => (
            <div key={severity.value} className="px-1 pb-1 text-center font-semibold text-slate-600">
              <span className="block">{severity.value}</span>
              <span className="block truncate text-[9px] font-medium uppercase tracking-wide text-slate-400">
                {severity.label}
              </span>
            </div>
          ))}
        </div>
        {likelihoods.map((likelihood) => (
          <div
            key={likelihood.value}
            className="mb-1 grid grid-cols-[92px_repeat(5,minmax(0,1fr))] gap-1"
          >
            <div className="flex flex-col justify-center pr-2 text-right">
              <span className="font-semibold text-slate-600">{likelihood.value}</span>
              <span className="truncate text-[9px] font-medium uppercase tracking-wide text-slate-400">
                {likelihood.label}
              </span>
            </div>
            {severities.map((severity) => {
              const cell = criteria.matrix.find(
                (item) => item.likelihood === likelihood.value && item.severity === severity.value,
              );
              if (!cell) return null;
              const cellMarkers = markers.filter(
                (marker) =>
                  marker.likelihood === likelihood.value && marker.severity === severity.value,
              );
              return (
                <div
                  key={`${likelihood.value}-${severity.value}`}
                  className={cn(
                    "relative flex min-h-[42px] items-center justify-center rounded-md border font-semibold shadow-sm",
                    cellTone(cell.risk_category),
                    compact && "min-h-[34px]",
                  )}
                  title={`Likelihood ${likelihood.value} × Severity ${severity.value} = ${cell.risk_score} (${humanize(cell.risk_category)})`}
                >
                  {cell.risk_score}
                  {cellMarkers.length > 0 ? (
                    <div className="absolute right-1 top-1 flex gap-0.5">
                      {cellMarkers.map((marker, index) => (
                        <span
                          key={index}
                          className={cn(
                            "rounded px-1 text-[8px] font-bold uppercase",
                            marker.kind === "initial"
                              ? "bg-slate-900 text-white"
                              : "bg-white text-slate-900 ring-1 ring-slate-400",
                          )}
                        >
                          {marker.kind === "initial" ? "I" : "R"}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
        <div className="mt-1 grid grid-cols-[92px_repeat(5,minmax(0,1fr))] gap-1">
          <div />
          <div className="col-span-5 text-center text-[10px] font-medium uppercase tracking-wider text-slate-400">
            Severity →
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-emerald-200 bg-emerald-100" /> Low 1–4
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-amber-200 bg-amber-100" /> Medium 5–12
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border border-red-200 bg-red-100" /> High 15–25
          </span>
          <span className="flex items-center gap-1.5">
            <span className="rounded bg-slate-900 px-1 text-[8px] font-bold text-white">I</span> Initial
          </span>
          <span className="flex items-center gap-1.5">
            <span className="rounded bg-white px-1 text-[8px] font-bold ring-1 ring-slate-400">R</span> Residual
          </span>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          {criteria.note}
        </p>
      </div>
    </div>
  );
}
