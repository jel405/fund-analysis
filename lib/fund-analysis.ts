import { GoogleGenAI } from "@google/genai";

const FMP_BASE_URL = "https://financialmodelingprep.com";
export const GEMINI_MODEL = "gemini-2.5-flash";

// --- Types ---

export type PricePoint = {
  date: string;
  close: number;
};

export type ManagerItem = {
  name: string;
  tenure_years: number;
  linkedin_url: string | null;
};

export type AssetAllocationItem = {
  category: string;
  percentage: number;
};

export type FundAnalysisResponse = {
  symbol: string;
  fundName: string;
  fundType: "ETF" | "Mutual Fund";
  fundObjective: "Growth" | "Income" | "Capital Preservation" | "Blend";
  price: number | null;
  change: number | null;
  changePercentage: number | null;
  dayLow: number | null;
  dayHigh: number | null;
  yearLow: number | null;
  yearHigh: number | null;
  priceAvg50: number | null;
  priceAvg200: number | null;
  volume: number | null;
  expenseRatio: number | null;
  managementFee: number | null;
  twelveB1Fee: number | null;
  overview: string;
  managers: ManagerItem[];
  turnoverRate: number | null;
  top10Concentration: number | null;
  beta: number | null;
  stdDev: number | null;
  sharpeRatio: number | null;
  assetAllocation: AssetAllocationItem[];
  activeCommentary: string | null;
  isActivelyManaged: boolean;
  benchmarkIndex: string;
  priceHistory: PricePoint[];
  warnings: string[];
};

type FmpProfile = {
  symbol?: string;
  companyName?: string;
  description?: string;
  price?: number;
  marketCap?: number;
  isEtf?: boolean;
  isFund?: boolean;
  sector?: string;
  image?: string;
  range?: string;
};

type FmpQuote = {
  price?: number;
  change?: number;
  changePercentage?: number;
  volume?: number;
  dayLow?: number;
  dayHigh?: number;
  yearHigh?: number;
  yearLow?: number;
  priceAvg50?: number;
  priceAvg200?: number;
};

type GeminiResponse = {
  expense_ratio: number | null;
  management_fee: number | null;
  twelve_b1_fee: number | null;
  fund_objective: string;
  overview: string;
  managers: Array<{ name: string; tenure_years: number; linkedin_url: string | null }>;
  turnover_rate: number | null;
  top_10_concentration: number | null;
  beta: number | null;
  std_dev: number | null;
  sharpe_ratio: number | null;
  asset_allocation: Array<{ category: string; percentage: number }>;
  active_commentary: string | null;
  is_actively_managed: boolean;
  benchmark_index: string;
};

// --- Helpers ---

function getFmpApiKey() {
  const key = process.env.FMP_API_KEY;
  if (!key) throw new Error("FMP_API_KEY is not configured.");
  return key;
}

export function getGeminiClient() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
}

function safeNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function fetchJson<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, init);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return (await response.json()) as T;
}

async function fmpGet<T>(path: string, params?: Record<string, string>) {
  const query = new URLSearchParams({
    apikey: getFmpApiKey(),
    ...params,
  });
  return fetchJson<T>(`${FMP_BASE_URL}${path}?${query.toString()}`, {
    next: { revalidate: 300 },
  });
}

// --- FMP Data Fetchers ---

async function getProfile(symbol: string) {
  const profiles = await fmpGet<FmpProfile[]>("/stable/profile", { symbol });
  return profiles[0] ?? null;
}

async function getQuote(symbol: string) {
  const quotes = await fmpGet<FmpQuote[]>("/stable/quote", { symbol });
  return quotes[0] ?? null;
}

async function getHistoricalPrices(symbol: string): Promise<PricePoint[]> {
  const to = new Date();
  const from = new Date();
  from.setMonth(from.getMonth() - 6);

  const result = await fmpGet<Array<{ date?: string; close?: number }>>(
    "/stable/historical-price-eod/full",
    {
      symbol,
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10),
    },
  );

  return result
    .map((point) => ({
      date: point.date ?? "",
      close: safeNumber(point.close) ?? 0,
    }))
    .filter((point) => point.date && point.close)
    .reverse();
}

// --- Gemini ---

async function getGeminiAnalysis(
  profile: FmpProfile,
  symbol: string,
): Promise<GeminiResponse | null> {
  const client = getGeminiClient();
  if (!client) return null;

  const prompt = `You are a fund analysis expert. Analyze the following ETF or mutual fund and return structured JSON data.

Fund: ${profile.companyName} (${symbol})
Type: ${profile.isEtf ? "ETF" : "Mutual Fund"}
Sector: ${profile.sector ?? "N/A"}
Description: ${profile.description ?? "N/A"}
Current Price: ${profile.price ?? "N/A"}

Return a JSON object with EXACTLY these keys:
- expense_ratio: net expense ratio as a percentage number (e.g. 0.03 for 0.03%), or null if unknown
- management_fee: management fee as a percentage number, or null
- twelve_b1_fee: 12b-1 fee as a percentage number, or null if not applicable
- fund_objective: one of "Growth", "Income", "Capital Preservation", or "Blend"
- overview: 2-3 paragraphs (as a single string) giving an intelligent overview of the fund's strategy, what makes it notable, and who it is for. Do NOT just repeat the raw description.
- managers: array of objects with "name" (string), "tenure_years" (number), and "linkedin_url" (string or null, a LinkedIn profile URL if you can determine it). Include the most notable fund managers.
- turnover_rate: annual portfolio turnover as a percentage number, or null
- top_10_concentration: percentage of assets in top 10 holdings (e.g. 25.5), or null
- beta: fund beta vs benchmark, or null
- std_dev: standard deviation (annualized), or null
- sharpe_ratio: Sharpe ratio, or null
- asset_allocation: array of objects with "category" (one of: "US Stocks", "Intl Stocks", "Bonds", "Cash", "Other") and "percentage" (number). Must sum to approximately 100.
- active_commentary: if actively managed, a paragraph about recent positioning, overweights/underweights vs benchmark. If passively managed, null.
- is_actively_managed: boolean
- benchmark_index: the benchmark index name (e.g. "S&P 500 Index")

Return ONLY valid JSON, no markdown fences or extra text.`;

  try {
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = (response.text ?? "")
      .trim()
      .replace(/^```json\s*/, "")
      .replace(/```\s*$/, "")
      .trim();

    return JSON.parse(text) as GeminiResponse;
  } catch {
    return null;
  }
}

function buildFallbackGemini(profile: FmpProfile): GeminiResponse {
  return {
    expense_ratio: null,
    management_fee: null,
    twelve_b1_fee: null,
    fund_objective: "Blend",
    overview: profile.description ?? "Fund analysis data is currently unavailable. Please check back later.",
    managers: [],
    turnover_rate: null,
    top_10_concentration: null,
    beta: null,
    std_dev: null,
    sharpe_ratio: null,
    asset_allocation: [
      { category: "US Stocks", percentage: 60 },
      { category: "Intl Stocks", percentage: 20 },
      { category: "Bonds", percentage: 15 },
      { category: "Cash", percentage: 5 },
    ],
    active_commentary: null,
    is_actively_managed: false,
    benchmark_index: "Unknown",
  };
}

function normalizeObjective(
  value: string | undefined,
): FundAnalysisResponse["fundObjective"] {
  const lower = (value ?? "").toLowerCase();
  if (lower.includes("growth")) return "Growth";
  if (lower.includes("income")) return "Income";
  if (lower.includes("capital") || lower.includes("preservation")) return "Capital Preservation";
  return "Blend";
}

// --- Public API ---

export async function validateFundSymbol(
  symbolInput: string,
): Promise<{ valid: boolean; name?: string; isEtf?: boolean; isFund?: boolean }> {
  const symbol = symbolInput.trim().toUpperCase();
  if (!symbol) return { valid: false };

  try {
    const profile = await getProfile(symbol);
    if (!profile?.companyName) return { valid: false };
    if (!profile.isEtf && !profile.isFund) return { valid: false };

    return {
      valid: true,
      name: profile.companyName,
      isEtf: profile.isEtf,
      isFund: profile.isFund,
    };
  } catch {
    return { valid: false };
  }
}

export async function analyzeFund(
  symbolInput: string,
): Promise<FundAnalysisResponse> {
  const symbol = symbolInput.trim().toUpperCase();
  const warnings: string[] = [];

  const [profile, quote, priceHistory] = await Promise.all([
    getProfile(symbol),
    getQuote(symbol),
    getHistoricalPrices(symbol).catch(() => {
      warnings.push("Price history unavailable.");
      return [] as PricePoint[];
    }),
  ]);

  if (!profile?.companyName) {
    throw new Error("Fund not found.");
  }

  if (!profile.isEtf && !profile.isFund) {
    throw new Error("This symbol is not an ETF or mutual fund.");
  }

  const gemini = await getGeminiAnalysis(profile, symbol);
  const data = gemini ?? buildFallbackGemini(profile);

  if (!gemini) {
    warnings.push("AI analysis unavailable — showing fallback data.");
  }

  return {
    symbol,
    fundName: profile.companyName,
    fundType: profile.isEtf ? "ETF" : "Mutual Fund",
    fundObjective: normalizeObjective(data.fund_objective),
    price: safeNumber(quote?.price),
    change: safeNumber(quote?.change),
    changePercentage: safeNumber(quote?.changePercentage),
    dayLow: safeNumber(quote?.dayLow),
    dayHigh: safeNumber(quote?.dayHigh),
    yearLow: safeNumber(quote?.yearLow),
    yearHigh: safeNumber(quote?.yearHigh),
    priceAvg50: safeNumber(quote?.priceAvg50),
    priceAvg200: safeNumber(quote?.priceAvg200),
    volume: safeNumber(quote?.volume),
    expenseRatio: safeNumber(data.expense_ratio),
    managementFee: safeNumber(data.management_fee),
    twelveB1Fee: safeNumber(data.twelve_b1_fee),
    overview: typeof data.overview === "string" ? data.overview : String(data.overview ?? ""),
    managers: Array.isArray(data.managers)
      ? data.managers.map((m) => ({
          name: String(m.name ?? "Unknown"),
          tenure_years: safeNumber(m.tenure_years) ?? 0,
          linkedin_url: typeof m.linkedin_url === "string" ? m.linkedin_url : null,
        }))
      : [],
    turnoverRate: safeNumber(data.turnover_rate),
    top10Concentration: safeNumber(data.top_10_concentration),
    beta: safeNumber(data.beta),
    stdDev: safeNumber(data.std_dev),
    sharpeRatio: safeNumber(data.sharpe_ratio),
    assetAllocation: Array.isArray(data.asset_allocation)
      ? data.asset_allocation.map((a) => ({
          category: String(a.category ?? "Other"),
          percentage: safeNumber(a.percentage) ?? 0,
        }))
      : [],
    activeCommentary:
      typeof data.active_commentary === "string" ? data.active_commentary : null,
    isActivelyManaged:
      typeof data.is_actively_managed === "boolean" ? data.is_actively_managed : false,
    benchmarkIndex:
      typeof data.benchmark_index === "string" ? data.benchmark_index : "Unknown",
    priceHistory,
    warnings,
  };
}
