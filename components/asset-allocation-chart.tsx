"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import type { AssetAllocationItem } from "@/lib/fund-analysis";

const COLORS = [
  "#4a8c72", // US Stocks — primary green
  "#7fb299", // Intl Stocks — lighter green
  "#3b82f6", // Bonds — blue
  "#f59e0b", // Cash — amber
  "#8b5cf6", // Other — purple
];

type AssetAllocationChartProps = {
  data: AssetAllocationItem[];
};

export function AssetAllocationChart({ data }: AssetAllocationChartProps) {
  const filtered = data.filter((d) => d.percentage > 0);

  if (filtered.length === 0) {
    return <p className="text-sm text-slate-400">Asset allocation data unavailable.</p>;
  }

  return (
    <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
      <div className="h-64 w-64 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={filtered}
              dataKey="percentage"
              nameKey="category"
              cx="50%"
              cy="50%"
              outerRadius={100}
              innerRadius={50}
              strokeWidth={2}
              stroke="rgba(8, 17, 13, 0.9)"
            >
              {filtered.map((entry, index) => (
                <Cell
                  key={entry.category}
                  fill={COLORS[index % COLORS.length]}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                background: "rgba(8, 17, 13, 0.95)",
                border: "1px solid rgba(255,255,255,0.08)",
                borderRadius: "14px",
              }}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              formatter={(value: any) => `${Number(value ?? 0).toFixed(1)}%`}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-col gap-3">
        {filtered.map((item, index) => (
          <div key={item.category} className="flex items-center gap-3">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: COLORS[index % COLORS.length] }}
            />
            <span className="text-sm text-slate-300">
              {item.category}
            </span>
            <span className="text-sm font-medium text-slate-100">
              {item.percentage.toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
