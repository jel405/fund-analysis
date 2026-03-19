import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient, GEMINI_MODEL } from "@/lib/fund-analysis";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatRequest = {
  message: string;
  symbol: string;
  context: string;
  history: ChatMessage[];
};

export async function POST(request: NextRequest) {
  const body = (await request.json()) as ChatRequest;
  const { message, symbol, context, history } = body;

  if (!message || !symbol) {
    return NextResponse.json({ error: "Missing message or symbol" }, { status: 400 });
  }

  const client = getGeminiClient();
  if (!client) {
    return NextResponse.json(
      { error: "Gemini API key not configured" },
      { status: 500 },
    );
  }

  const systemPrompt = `You are a financial analyst assistant specializing in ETFs and mutual funds. You have access to the following research data about ${symbol}. Answer questions based on this data and your financial knowledge. Be concise and direct.

Research data:
${context}`;

  const contents = [
    { role: "user" as const, parts: [{ text: systemPrompt }] },
    { role: "model" as const, parts: [{ text: "Understood. I have the fund research data loaded and I'm ready to answer questions." }] },
    ...history.map((msg) => ({
      role: (msg.role === "user" ? "user" : "model") as "user" | "model",
      parts: [{ text: msg.content }],
    })),
    { role: "user" as const, parts: [{ text: message }] },
  ];

  try {
    const response = await client.models.generateContentStream({
      model: GEMINI_MODEL,
      contents,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of response) {
            const text = chunk.text ?? "";
            if (text) {
              controller.enqueue(encoder.encode(text));
            }
          }
          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Chat generation failed";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
