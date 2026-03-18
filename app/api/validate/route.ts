import { NextResponse } from "next/server";
import { validateFundSymbol } from "@/lib/fund-analysis";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { symbol?: string };
    const symbol = body.symbol?.trim().toUpperCase();

    if (!symbol) {
      return NextResponse.json(
        { valid: false, error: "Symbol is required." },
        { status: 400 },
      );
    }

    const result = await validateFundSymbol(symbol);

    if (!result.valid) {
      return NextResponse.json(
        { valid: false, error: "Not a valid ETF or mutual fund symbol." },
        { status: 404 },
      );
    }

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { valid: false, error: "Validation failed." },
      { status: 500 },
    );
  }
}
