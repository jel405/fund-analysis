"use client";

import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { formatCurrency } from "@/lib/formatters";
import type { PricePoint } from "@/lib/fund-analysis";

type PriceChartProps = {
  data: PricePoint[];
};

export function PriceChart({ data }: PriceChartProps) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <XAxis
            dataKey="date"
            stroke="rgba(148, 163, 184, 0.65)"
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: string) =>
              new Intl.DateTimeFormat("en-US", { month: "short" }).format(new Date(value))
            }
            minTickGap={32}
          />
          <YAxis
            stroke="rgba(148, 163, 184, 0.65)"
            tickLine={false}
            axisLine={false}
            domain={["dataMin - 5", "dataMax + 5"]}
            tickFormatter={(value: number) => `$${Math.round(value)}`}
          />
          <Tooltip
            cursor={{ stroke: "rgba(74, 140, 114, 0.3)", strokeWidth: 1 }}
            contentStyle={{
              background: "rgba(8, 17, 13, 0.95)",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "14px",
            }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(value: any) => formatCurrency(Number(value ?? 0))}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            labelFormatter={(value: any) =>
              new Intl.DateTimeFormat("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }).format(new Date(value))
            }
          />
          <Line
            type="monotone"
            dataKey="close"
            stroke="#4a8c72"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4, fill: "#7fb299" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
