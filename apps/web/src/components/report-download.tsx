"use client";

import { useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";

const PERIODS = [
  { value: "day", label: "Dernières 24h" },
  { value: "week", label: "7 derniers jours" },
  { value: "month", label: "30 derniers jours" },
  { value: "year", label: "12 derniers mois" },
];

const selectClass =
  "h-10 rounded-full border border-neutral-200 bg-surface px-3 text-xs font-semibold focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function ReportDownload({ scope }: { scope: "admin" | "vendor" }) {
  const [period, setPeriod] = useState("month");
  const basePath = scope === "admin" ? "/api/proxy/admin/exports/report" : "/api/proxy/vendor/exports/report";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select value={period} onChange={(e) => setPeriod(e.target.value)} className={selectClass}>
        {PERIODS.map((p) => (
          <option key={p.value} value={p.value}>
            {p.label}
          </option>
        ))}
      </select>
      <a href={`${basePath}?period=${period}&format=xlsx`}>
        <Button variant="outline" size="sm" className="flex items-center gap-1.5">
          <FileSpreadsheet size={14} strokeWidth={2} />
          Excel
        </Button>
      </a>
      <a href={`${basePath}?period=${period}&format=pdf`}>
        <Button variant="outline" size="sm" className="flex items-center gap-1.5">
          <FileText size={14} strokeWidth={2} />
          PDF
        </Button>
      </a>
    </div>
  );
}
