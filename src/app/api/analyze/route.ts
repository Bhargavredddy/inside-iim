import { NextRequest } from "next/server";
import { agentExecutor } from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const company = searchParams.get("company");

  if (!company) {
    return new Response(JSON.stringify({ error: "Company name is required." }), {
      status: 400,
      headers: { "Content-Type": "application/json" }
    });
  }

  const responseStream = new TransformStream();
  const writer = responseStream.writable.getWriter();
  const encoder = new TextEncoder();

  // Run the agent graph asynchronously and stream events
  (async () => {
    try {
      // 1. Initial event to signal connection is open
      writer.write(encoder.encode(`event: init\ndata: ${JSON.stringify({ message: "Research agent online. Establishing connection..." })}\n\n`));

      // 2. Stream LangGraph execution
      const stream = await agentExecutor.stream({
        companyName: company,
        logs: [`Initiated analysis workflow for "${company}".`]
      });

      for await (const chunk of stream) {
        // chunk is an object like: { findTicker: { ticker: "AAPL", logs: [...] } }
        const nodeName = Object.keys(chunk)[0];
        const stateUpdate = (chunk as any)[nodeName];

        const payload = {
          node: nodeName,
          logs: stateUpdate.logs || [],
          ticker: stateUpdate.ticker || null,
          profile: stateUpdate.companyProfile || null,
          metrics: stateUpdate.financialMetrics || null,
          chart: stateUpdate.chartData || null,
          news: stateUpdate.newsArticles || null,
          analysis: stateUpdate.analysis || null,
          decision: stateUpdate.decision || null,
          reasoning: stateUpdate.recommendationReasoning || null,
        };

        writer.write(encoder.encode(`event: step\ndata: ${JSON.stringify(payload)}\n\n`));
      }

      // 3. Final event to signal stream completion
      writer.write(encoder.encode(`event: complete\ndata: ${JSON.stringify({ success: true })}\n\n`));
    } catch (error: any) {
      console.error("Stream compilation error:", error);
      writer.write(encoder.encode(`event: error\ndata: ${JSON.stringify({ message: error.message || "An unexpected research execution error occurred." })}\n\n`));
    } finally {
      writer.close();
    }
  })();

  return new Response(responseStream.readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
    }
  });
}
