import { NextResponse } from "next/server";
import { analyzeFund } from "@/lib/fund-analysis";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { symbol?: string };
    const symbol = body.symbol?.trim().toUpperCase();

    if (!symbol) {
      return NextResponse.json(
        { error: "Symbol is required." },
        { status: 400 },
      );
    }

    const result = await analyzeFund(symbol);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Analysis failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
