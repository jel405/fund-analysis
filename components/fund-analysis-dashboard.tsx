"use client";

import { useState } from "react";
import {
  ArrowRight,
  ExternalLink,
  LoaderCircle,
  RefreshCcw,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";

import type { FundAnalysisResponse } from "@/lib/fund-analysis";
import { formatCurrency, formatNumber, formatPercent } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PriceChart } from "@/components/price-chart";
import { AssetAllocationChart } from "@/components/asset-allocation-chart";
import { ChatPanel } from "@/components/chat-panel";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="border-b border-white/8 pb-5">
        <CardTitle className="text-base">{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent className="pt-5">{children}</CardContent>
    </Card>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="text-sm text-slate-400">{message}</p>;
}

function FundTypeBadge({ type }: { type: string }) {
  return (
    <span className="inline-flex items-center rounded-lg border border-[#4a8c72]/30 bg-[#4a8c72]/15 px-2.5 py-1 text-xs font-medium text-[#7fb299]">
      {type}
    </span>
  );
}

function ObjectiveBadge({ objective }: { objective: string }) {
  const colors: Record<string, string> = {
    Growth: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    Income: "border-blue-500/30 bg-blue-500/10 text-blue-300",
    "Capital Preservation": "border-amber-500/30 bg-amber-500/10 text-amber-300",
    Blend: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  };

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ${colors[objective] ?? colors.Blend}`}
    >
      {objective}
    </span>
  );
}

function FiftyTwoWeekBar({
  low,
  high,
  current,
}: {
  low: number | null;
  high: number | null;
  current: number | null;
}) {
  if (low === null || high === null || current === null) {
    return <EmptyState message="52-week range unavailable." />;
  }

  const range = high - low;
  const pct = range > 0 ? ((current - low) / range) * 100 : 50;

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs text-slate-500">
        <span>52W Low: {formatCurrency(low)}</span>
        <span>52W High: {formatCurrency(high)}</span>
      </div>
      <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/8">
        <div
          className="absolute left-0 top-0 h-full rounded-full bg-[#4a8c72]"
          style={{ width: `${Math.min(Math.max(pct, 2), 98)}%` }}
        />
      </div>
      <p className="text-center text-xs text-slate-400">
        Current: {formatCurrency(current)}
      </p>
    </div>
  );
}

function buildChatContext(data: FundAnalysisResponse): string {
  const parts: string[] = [
    `Fund: ${data.fundName} (${data.symbol})`,
    `Type: ${data.fundType} | Objective: ${data.fundObjective}`,
    `Price: ${data.price !== null ? `$${data.price}` : "N/A"}`,
    `Expense Ratio: ${data.expenseRatio !== null ? `${data.expenseRatio}%` : "N/A"}`,
    `Actively Managed: ${data.isActivelyManaged ? "Yes" : "No"}`,
    `Benchmark: ${data.benchmarkIndex}`,
  ];
  if (data.beta !== null) parts.push(`Beta: ${data.beta}`);
  if (data.sharpeRatio !== null) parts.push(`Sharpe Ratio: ${data.sharpeRatio}`);
  if (data.turnoverRate !== null) parts.push(`Turnover: ${data.turnoverRate}%`);
  if (data.top10Concentration !== null) parts.push(`Top 10 Concentration: ${data.top10Concentration}%`);
  if (data.managers.length > 0) {
    parts.push(`Managers: ${data.managers.map((m) => `${m.name} (${m.tenure_years}yr)`).join(", ")}`);
  }
  if (data.assetAllocation.length > 0) {
    parts.push(`Allocation: ${data.assetAllocation.map((a) => `${a.category} ${a.percentage}%`).join(", ")}`);
  }
  if (data.overview) parts.push(`Overview: ${data.overview.slice(0, 500)}`);
  if (data.activeCommentary) parts.push(`Commentary: ${data.activeCommentary.slice(0, 300)}`);
  return parts.join("\n");
}

export function FundAnalysisDashboard() {
  const [symbolInput, setSymbolInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<FundAnalysisResponse | null>(null);

  async function handleSearch() {
    const symbol = symbolInput.trim().toUpperCase();
    if (!symbol) {
      setError("Enter a fund symbol.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const valRes = await fetch("/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      const valData = (await valRes.json()) as {
        valid: boolean;
        error?: string;
      };

      if (!valRes.ok || !valData.valid) {
        throw new Error(
          valData.error ?? "Not a valid ETF or mutual fund symbol.",
        );
      }

      setLoading(false);
      setAnalyzing(true);

      const analyzeRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      const analyzeData = (await analyzeRes.json()) as
        | FundAnalysisResponse
        | { error?: string };

      if (!analyzeRes.ok) {
        throw new Error(
          "error" in analyzeData
            ? (analyzeData.error ?? "Analysis failed.")
            : "Analysis failed.",
        );
      }

      setData(analyzeData as FundAnalysisResponse);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong.",
      );
    } finally {
      setLoading(false);
      setAnalyzing(false);
    }
  }

  function resetSearch() {
    setSymbolInput("");
    setData(null);
    setError(null);
  }

  return (
    <main className="min-h-screen px-4 py-4 lg:px-6">
      <div className="hero-grid mx-auto min-h-[calc(100vh-2rem)] max-w-[1600px] rounded-[2rem] border border-white/6 bg-black/10 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-[1320px] flex-col gap-6">
          {/* Header */}
          <header className="flex flex-col gap-4 rounded-[2rem] border border-white/8 bg-black/20 px-5 py-5 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-3 flex items-center gap-3">
                <TrendingUp className="h-7 w-7 text-[#7fb299]" />
                <span className="text-[11px] uppercase tracking-[0.22em] text-[#7fb299]">
                  Rubicon Systems
                </span>
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
                Fund Analysis
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
                AI-powered analysis for ETFs and mutual funds. Enter a ticker to get
                costs, performance, allocation, and manager insights.
              </p>
            </div>
            {data ? (
              <div className="rounded-2xl border border-white/8 bg-white/[0.03] px-4 py-3 text-right">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                  Active Fund
                </p>
                <p className="mt-1 text-xl font-semibold text-slate-50">
                  {data.symbol}
                </p>
                <p className="text-sm text-slate-400">{data.fundName}</p>
              </div>
            ) : null}
          </header>

          {/* Error */}
          {error ? (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          ) : null}

          {/* Search - Landing */}
          {!data && !analyzing ? (
            <Card className="mx-auto w-full max-w-3xl">
              <CardHeader className="border-b border-white/8 pb-6 text-center">
                <CardTitle className="text-2xl">Search for a Fund</CardTitle>
                <CardDescription>
                  Enter an ETF or mutual fund ticker symbol (e.g. SPY, VFIAX, QQQ).
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-500" />
                    <Input
                      value={symbolInput}
                      onChange={(e) => setSymbolInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleSearch();
                      }}
                      className="pl-10 text-base"
                      placeholder="Enter a fund symbol"
                    />
                  </div>
                  <Button
                    size="lg"
                    disabled={loading}
                    onClick={() => void handleSearch()}
                  >
                    {loading ? (
                      <>
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                        Validating
                      </>
                    ) : (
                      <>
                        Analyze
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Loading spinner */}
          {analyzing ? (
            <div className="flex flex-col items-center gap-4 py-20">
              <LoaderCircle className="h-10 w-10 animate-spin text-[#4a8c72]" />
              <p className="text-sm text-slate-400">
                Analyzing fund data with AI...
              </p>
            </div>
          ) : null}

          {/* Results */}
          {data ? (
            <div className="space-y-6">
              {/* Sub-header with badges */}
              <div className="flex flex-col gap-3 rounded-[2rem] border border-white/8 bg-black/20 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="mb-2 flex flex-wrap gap-2">
                    <FundTypeBadge type={data.fundType} />
                    <ObjectiveBadge objective={data.fundObjective} />
                  </div>
                  <h2 className="text-3xl font-semibold text-slate-50">
                    {data.symbol}{" "}
                    <span className="text-slate-400">- {data.fundName}</span>
                  </h2>
                </div>
                <Button variant="outline" onClick={resetSearch}>
                  <RefreshCcw className="h-4 w-4" />
                  New Search
                </Button>
              </div>

              {/* Warnings */}
              {data.warnings.length > 0 ? (
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                  {data.warnings.join(" ")}
                </div>
              ) : null}

              {/* 1. Price Section */}
              <Section title="Current Price">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Price
                    </p>
                    <div className="mt-3 flex items-end gap-3">
                      <span className="text-4xl font-semibold text-slate-50">
                        {formatCurrency(data.price)}
                      </span>
                      <span
                        className={`pb-1 text-sm font-medium ${(data.change ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                      >
                        {data.change === null
                          ? ""
                          : `${(data.change ?? 0) >= 0 ? "+" : ""}${formatCurrency(data.change)}`}{" "}
                        {data.changePercentage === null
                          ? ""
                          : `(${(data.changePercentage ?? 0) >= 0 ? "+" : ""}${formatPercent(data.changePercentage)})`}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
                    <FiftyTwoWeekBar
                      low={data.yearLow}
                      high={data.yearHigh}
                      current={data.price}
                    />
                  </div>
                </div>
              </Section>

              {/* 2. Cost & Fees */}
              <Section
                title="Cost & Fees"
                description="Fund expense structure"
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#7fb299]/20 bg-[#7fb299]/10 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-[#a7d2be]">
                      Expense Ratio
                    </p>
                    <p className="mt-2 text-3xl font-semibold text-slate-50">
                      {data.expenseRatio !== null
                        ? `${data.expenseRatio}%`
                        : "N/A"}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Management Fee
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-slate-100">
                      {data.managementFee !== null
                        ? `${data.managementFee}%`
                        : "N/A"}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      12b-1 Fee
                    </p>
                    <p className="mt-2 text-2xl font-semibold text-slate-100">
                      {data.twelveB1Fee !== null
                        ? `${data.twelveB1Fee}%`
                        : "None"}
                    </p>
                  </div>
                </div>
              </Section>

              {/* 3. Fund Overview */}
              <Section title="Fund Overview">
                <div className="max-w-4xl space-y-4 text-sm leading-7 text-slate-300">
                  {data.overview.split("\n\n").map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </div>
              </Section>

              {/* 4. 6-Month Performance Chart */}
              <Section title="6-Month Performance">
                {data.priceHistory.length > 0 ? (
                  <PriceChart data={data.priceHistory} />
                ) : (
                  <EmptyState message="Price history unavailable." />
                )}
              </Section>

              {/* 5. Fund Managers */}
              <Section title="Fund Managers">
                {data.managers.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {data.managers.map((manager) => (
                      <div
                        key={manager.name}
                        className="flex items-center gap-4 rounded-2xl border border-white/8 bg-white/[0.02] p-4"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#4a8c72]/20 text-[#7fb299]">
                          <Users className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-50">
                              {manager.name}
                            </p>
                            {manager.linkedin_url ? (
                              <a
                                href={manager.linkedin_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center rounded-md p-1 text-slate-500 transition-colors hover:bg-white/5 hover:text-[#0a66c2]"
                                title="View LinkedIn profile"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                          </div>
                          <p className="text-xs text-slate-500">
                            {manager.tenure_years > 0
                              ? `${manager.tenure_years} year${manager.tenure_years !== 1 ? "s" : ""} tenure`
                              : "Tenure unknown"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState message="Manager data unavailable." />
                )}
              </Section>

              {/* 6. Key Metrics Grid */}
              <Section title="Key Metrics">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  {[
                    {
                      label: "Turnover Rate",
                      value:
                        data.turnoverRate !== null
                          ? `${formatNumber(data.turnoverRate)}%`
                          : "N/A",
                    },
                    {
                      label: "Top 10 Concentration",
                      value:
                        data.top10Concentration !== null
                          ? `${formatNumber(data.top10Concentration)}%`
                          : "N/A",
                    },
                    {
                      label: "Beta",
                      value:
                        data.beta !== null ? formatNumber(data.beta) : "N/A",
                    },
                    {
                      label: "Std Deviation",
                      value:
                        data.stdDev !== null
                          ? `${formatNumber(data.stdDev)}%`
                          : "N/A",
                    },
                    {
                      label: "Sharpe Ratio",
                      value:
                        data.sharpeRatio !== null
                          ? formatNumber(data.sharpeRatio)
                          : "N/A",
                    },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className="rounded-2xl border border-white/8 bg-white/[0.02] p-4"
                    >
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        {metric.label}
                      </p>
                      <p className="mt-2 text-xl font-semibold text-slate-100">
                        {metric.value}
                      </p>
                    </div>
                  ))}
                </div>
              </Section>

              {/* 7. Asset Allocation Pie Chart */}
              <Section title="Asset Allocation">
                <AssetAllocationChart data={data.assetAllocation} />
              </Section>

              {/* 8. Active Position Commentary */}
              <Section
                title="Position Commentary"
                description={
                  data.isActivelyManaged
                    ? "Active management positioning analysis"
                    : `Passively managed — tracks the ${data.benchmarkIndex}`
                }
              >
                {data.isActivelyManaged && data.activeCommentary ? (
                  <p className="max-w-4xl text-sm leading-7 text-slate-300">
                    {data.activeCommentary}
                  </p>
                ) : (
                  <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-4">
                    <p className="text-sm text-slate-300">
                      This is a passively managed index fund tracking the{" "}
                      <span className="font-medium text-slate-100">
                        {data.benchmarkIndex}
                      </span>
                      . It aims to replicate the index&apos;s performance rather than
                      outperform it through active security selection.
                    </p>
                  </div>
                )}
              </Section>

              {/* Chat */}
              <ChatPanel symbol={data.symbol} context={buildChatContext(data)} />
            </div>
          ) : null}

          <footer className="pb-6 pt-2 text-center text-xs uppercase tracking-[0.2em] text-slate-500">
            Powered by Rubicon Systems
          </footer>
        </div>
      </div>
    </main>
  );
}
