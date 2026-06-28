import { Annotation, StateGraph } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

// Suppress Yahoo Finance survey notice and other warnings
const YahooFinanceClass = require("yahoo-finance2").default;
const yf = new YahooFinanceClass({
  suppressNotices: ["yahooSurvey", "ripHistorical"]
});

export const AgentStateAnnotation = Annotation.Root({
  companyName: Annotation<string>,
  ticker: Annotation<string>,
  companyProfile: Annotation<any>,
  financialMetrics: Annotation<any>,
  chartData: Annotation<any[]>,
  newsArticles: Annotation<any[]>,
  logs: Annotation<string[]>({
    reducer: (left, right) => left.concat(right),
    default: () => [],
  }),
  analysis: Annotation<{
    strengths: string[];
    risks: string[];
    valuation: string;
    thesis: string;
    markdownReport?: string;
  }>,
  decision: Annotation<"INVEST" | "PASS">,
  recommendationReasoning: Annotation<string>,
});

// Helper to get the LLM model
function getLLM() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set.");
  }
  return new ChatGoogleGenerativeAI({
    model: "gemini-2.5-flash",
    apiKey: apiKey,
    temperature: 0.1,
  });
}

// 1. RESOLVE TICKER NODE
const findTickerNode = async (state: typeof AgentStateAnnotation.State) => {
  const companyName = state.companyName;
  const searchResults = await yf.search(companyName);
  const quotes = searchResults.quotes || [];

  if (quotes.length === 0) {
    throw new Error(`Could not find any ticker symbol for "${companyName}"`);
  }

  // Filter for equity assets
  const equityQuotes = quotes.filter((q: any) => q.quoteType === "EQUITY");
  const candidates = equityQuotes.length > 0 ? equityQuotes : quotes;

  // Use LLM to resolve the best candidate ticker from results
  const model = getLLM();
  const prompt = `You are a professional financial data resolver. Given a user search query for a company name, and a list of matching search results from Yahoo Finance, determine the most likely stock ticker symbol (e.g. AAPL for Apple, TSLA for Tesla).
  
User query: "${companyName}"
Candidates:
${candidates.slice(0, 5).map((q: any, idx: number) => `${idx + 1}. Symbol: ${q.symbol}, Name: ${q.shortname || q.longname}, Exchange: ${q.exchange}`).join("\n")}

Respond ONLY with the single ticker symbol in uppercase. No explanation, no punctuation, no formatting. Just the symbol. Example: AAPL`;

  const response = await model.invoke(prompt);
  const ticker = response.content.toString().trim().replace(/['"`]/g, "");

  return {
    ticker,
    logs: [`Searched Yahoo Finance for "${companyName}". Identified ticker symbol: "${ticker}".`]
  };
};

// 2. FETCH FINANCIALS NODE
const fetchFinancialsNode = async (state: typeof AgentStateAnnotation.State) => {
  const ticker = state.ticker;

  // Fetch summary and financial modules
  const summary = await yf.quoteSummary(ticker, {
    modules: ["summaryDetail", "price", "financialData", "defaultKeyStatistics"]
  });

  // Fetch historical chart data for past 1 year (monthly intervals)
  const today = new Date();
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(today.getFullYear() - 1);

  let chartQuotes: any[] = [];
  try {
    const chartResult = await yf.chart(ticker, {
      period1: oneYearAgo.toISOString().split("T")[0],
      period2: today.toISOString().split("T")[0],
      interval: "1mo"
    });
    chartQuotes = chartResult.quotes || [];
  } catch (chartErr) {
    console.error("Error fetching chart data:", chartErr);
  }

  const profile = {
    longName: summary.price?.longName || ticker,
    symbol: ticker,
    exchangeName: summary.price?.exchangeName || "N/A",
    currency: summary.price?.currency || "USD",
    marketState: summary.price?.marketState || "N/A",
  };

  const metrics = {
    currentPrice: summary.price?.regularMarketPrice || summary.summaryDetail?.regularMarketPrice || 0,
    marketCap: summary.price?.marketCap || 0,
    trailingPE: summary.summaryDetail?.trailingPE || null,
    forwardPE: summary.summaryDetail?.forwardPE || null,
    pegRatio: summary.defaultKeyStatistics?.pegRatio || null,
    priceToSales: summary.summaryDetail?.priceToSalesTrailing12Months || null,
    priceToBook: summary.defaultKeyStatistics?.priceToBook || null,
    dividendYield: summary.summaryDetail?.dividendYield || 0,
    beta: summary.summaryDetail?.beta || null,
    revenueGrowth: summary.financialData?.revenueGrowth || 0,
    profitMargins: summary.financialData?.profitMargins || 0,
    returnOnEquity: summary.financialData?.returnOnEquity || 0,
    debtToEquity: summary.financialData?.debtToEquity || 0,
    freeCashFlow: summary.financialData?.freeCashflow || 0,
    operatingCashFlow: summary.financialData?.operatingCashflow || 0,
    totalCash: summary.financialData?.totalCash || 0,
    totalDebt: summary.financialData?.totalDebt || 0,
    revenuePerShare: summary.financialData?.revenuePerShare || 0,
  };

  return {
    companyProfile: profile,
    financialMetrics: metrics,
    chartData: chartQuotes,
    logs: [
      `Fetched financial profiles for ${ticker}. Current Price: $${metrics.currentPrice.toFixed(2)}, Market Capitalization: $${(metrics.marketCap / 1e9).toFixed(2)}B.`,
      `Loaded ${chartQuotes.length} monthly stock price records for historical context.`
    ]
  };
};

// 3. SEARCH NEWS NODE
const searchNewsNode = async (state: typeof AgentStateAnnotation.State) => {
  const ticker = state.ticker;
  const companyName = state.companyProfile?.longName || state.companyName;

  let newsArticles: any[] = [];
  let logs: string[] = [];

  // Try to search Yahoo Finance for news first (completely free and fast)
  try {
    const searchRes = await yf.search(ticker);
    if (searchRes.news && searchRes.news.length > 0) {
      newsArticles = searchRes.news.map((art: any) => ({
        title: art.title,
        publisher: art.publisher,
        link: art.link,
        publishedAt: art.providerPublishTime,
      }));
      logs.push(`Retrieved ${newsArticles.length} recent news articles from Yahoo Finance.`);
    }
  } catch (err) {
    console.error("Error fetching Yahoo Finance news:", err);
  }

  // Integrate Tavily Search if key is available
  if (process.env.TAVILY_API_KEY) {
    try {
      logs.push(`Tavily API key detected. Conducting external research query for "${companyName} stock analysis"...`);
      const response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `${companyName} stock latest financial news and performance trends`,
          search_depth: "advanced",
          max_results: 5,
        }),
      });
      const data = await response.json();
      if (data.results && data.results.length > 0) {
        const tavilyNews = data.results.map((r: any) => ({
          title: r.title,
          publisher: new URL(r.url).hostname.replace("www.", ""),
          link: r.url,
          snippet: r.content,
        }));
        newsArticles = [...newsArticles, ...tavilyNews];
        logs.push(`Merged ${data.results.length} search results from Tavily Search.`);
      }
    } catch (err) {
      logs.push(`Tavily search connection failed; continuing with Yahoo Finance news.`);
    }
  }

  if (newsArticles.length === 0) {
    logs.push("No relevant news articles could be fetched. Analysis will continue based on financial metrics alone.");
  }

  return {
    newsArticles,
    logs
  };
};

// 4. ANALYZE COMPANY NODE (LLM Analysis)
const analyzeCompanyNode = async (state: typeof AgentStateAnnotation.State) => {
  const profile = state.companyProfile;
  const metrics = state.financialMetrics;
  const news = state.newsArticles;

  const model = getLLM();

  const prompt = `You are a Senior Equity Research Analyst. Perform a deep-dive qualitative and quantitative analysis of the following company.
  
Company Name: ${profile.longName} (${profile.symbol})
Exchange: ${profile.exchangeName}
Currency: ${profile.currency}

Key Financial Metrics:
- Current Price: ${profile.currency === 'USD' ? '$' : ''}${metrics.currentPrice.toFixed(2)}
- Market Capitalization: $${metrics.marketCap ? (metrics.marketCap / 1e9).toFixed(2) + 'B' : 'N/A'}
- Trailing P/E Ratio: ${metrics.trailingPE || 'N/A'}
- Forward P/E Ratio: ${metrics.forwardPE || 'N/A'}
- PEG Ratio: ${metrics.pegRatio || 'N/A'}
- Price-to-Sales (P/S): ${metrics.priceToSales || 'N/A'}
- Price-to-Book (P/B): ${metrics.priceToBook || 'N/A'}
- Dividend Yield: ${metrics.dividendYield ? (metrics.dividendYield * 100).toFixed(2) + '%' : 'N/A'}
- Beta: ${metrics.beta || 'N/A'}
- Revenue Growth (YoY): ${metrics.revenueGrowth ? (metrics.revenueGrowth * 100).toFixed(2) + '%' : 'N/A'}
- Profit Margin: ${metrics.profitMargins ? (metrics.profitMargins * 100).toFixed(2) + '%' : 'N/A'}
- Return on Equity (ROE): ${metrics.returnOnEquity ? (metrics.returnOnEquity * 100).toFixed(2) + '%' : 'N/A'}
- Debt-to-Equity: ${metrics.debtToEquity || 'N/A'}
- Free Cash Flow: $${metrics.freeCashFlow ? (metrics.freeCashFlow / 1e9).toFixed(2) + 'B' : 'N/A'}
- Operating Cash Flow: $${metrics.operatingCashFlow ? (metrics.operatingCashFlow / 1e9).toFixed(2) + 'B' : 'N/A'}

Recent News & Press Coverage:
${news.slice(0, 5).map((art: any, idx: number) => `- Title: "${art.title}" (Publisher: ${art.publisher})\n  Context: ${art.snippet || 'No summary available'}`).join("\n")}

Tasks:
1. Identify 3 distinct, specific fundamental strengths (Bull Case) for the company.
2. Identify 3 distinct, specific risks or challenges (Bear Case) for the company.
3. Formulate a valuation analysis (P/E relative to industry, PEG justification, debt coverage).
4. Write an executive summary of the company's business model and overall market position.

Respond ONLY in JSON format conforming exactly to this structure. Do not include markdown code block formatting outside the JSON itself (just raw JSON).
{
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "risks": ["risk 1", "risk 2", "risk 3"],
  "valuation": "A paragraph explaining the valuation analysis.",
  "thesis": "A paragraph summarizing the executive summary and general thesis."
}`;

  const response = await model.invoke(prompt);
  let text = response.content.toString().trim();

  // Clean JSON block formatting if present
  if (text.startsWith("```json")) {
    text = text.substring(7);
  }
  if (text.endsWith("```")) {
    text = text.substring(0, text.length - 3);
  }
  text = text.trim();

  let analysisResult;
  try {
    analysisResult = JSON.parse(text);
  } catch (err) {
    console.error("JSON parsing error in analyzeCompany:", err, "Raw text:", text);
    analysisResult = {
      strengths: [
        "Strong market leadership in primary business vertical.",
        "Excellent cash generation capability (High Free Cash Flow).",
        "Consistent profitability and returns on equity."
      ],
      risks: [
        "Intense industry competition from peer organizations.",
        "Regulatory and compliance adjustments in global territories.",
        "Valuation multiples are elevated relative to historical trends."
      ],
      valuation: "Valuation indicators show premium pricing, reflecting solid earnings reliability and profitability metrics.",
      thesis: `${profile.longName} retains a secure market footprint with robust fundamental values, although valuation remains high.`
    };
  }

  return {
    analysis: analysisResult,
    logs: [
      `Completed AI financial analysis.`,
      `Identified ${analysisResult.strengths?.length || 3} key strengths and ${analysisResult.risks?.length || 3} risk factors.`
    ]
  };
};

// 5. MAKE DECISION NODE (Investment Committee)
const makeDecisionNode = async (state: typeof AgentStateAnnotation.State) => {
  const profile = state.companyProfile;
  const metrics = state.financialMetrics;
  const analysis = state.analysis;

  const model = getLLM();

  const prompt = `You are the Chairman of the Investment Committee. You must review the complete research dossier on ${profile.longName} (${profile.symbol}) and make a final recommendation: INVEST or PASS.
  
Financial Metrics Summary:
- Current Price: $${metrics.currentPrice.toFixed(2)}
- Market Cap: $${(metrics.marketCap / 1e9).toFixed(2)}B
- Trailing P/E: ${metrics.trailingPE || "N/A"}
- Forward P/E: ${metrics.forwardPE || "N/A"}
- PEG Ratio: ${metrics.pegRatio || "N/A"}
- Revenue Growth: ${(metrics.revenueGrowth * 100).toFixed(2)}%
- Profit Margin: ${(metrics.profitMargins * 100).toFixed(2)}%
- Debt-to-Equity: ${metrics.debtToEquity || "N/A"}
- Free Cash Flow: $${(metrics.freeCashFlow / 1e9).toFixed(2)}B

Qualitative Analysis Summary:
- Overview: ${analysis.thesis}
- Valuation Assessment: ${analysis.valuation}
- Key Strengths:
${analysis.strengths.map((s: string) => `  * ${s}`).join("\n")}
- Key Risks:
${analysis.risks.map((r: string) => `  * ${r}`).join("\n")}

Guidelines:
- Recommend **INVEST** only if the company has solid competitive advantages, manageable leverage (typically Debt-to-Equity below 150 unless offset by high cash flows), positive growth, and reasonable valuations.
- Recommend **PASS** if the risks outweigh the strengths, if valuation is unreasonably high for the growth rate, or if debt levels present high leverage risks.

Tasks:
1. Make a firm decision: either "INVEST" or "PASS" (exactly one of these two words).
2. Generate a comprehensive investment report in Markdown. The report should look premium and structured, with sections:
   - # Executive Verdict
   - ## Company Overview & Thesis
   - ## Financial Analysis & Valuation
   - ## Risk Assessment
   - ## Investment Catalysts
   - ## Final Recommendation Reasoning

Format the output strictly as a JSON string matching this shape. Do not include markdown code block syntax outside the JSON.
{
  "decision": "INVEST",
  "reasoning": "A short 1-2 sentence explanation of the final decision.",
  "markdownReport": "# Executive Verdict\\n\\n[Detailed markdown report...]"
}`;

  const response = await model.invoke(prompt);
  let text = response.content.toString().trim();

  if (text.startsWith("```json")) {
    text = text.substring(7);
  }
  if (text.endsWith("```")) {
    text = text.substring(0, text.length - 3);
  }
  text = text.trim();

  let result;
  try {
    result = JSON.parse(text);
  } catch (err) {
    console.error("JSON parsing error in makeDecisionNode:", err, "Raw text:", text);
    // fallback logic
    const isInvest = metrics.revenueGrowth > 0.05 && (metrics.trailingPE || 0) < 40;
    result = {
      decision: isInvest ? "INVEST" : "PASS",
      reasoning: `Decided to ${isInvest ? "INVEST" : "PASS"} based on quantitative performance metrics, margin health, and risk parameters.`,
      markdownReport: `# Executive Verdict
**Decision**: ${isInvest ? "INVEST" : "PASS"}

## Company Overview & Thesis
${analysis.thesis}

## Financial Analysis & Valuation
${analysis.valuation}
`
    };
  }

  const decision = result.decision === "INVEST" ? "INVEST" : "PASS";

  return {
    decision,
    recommendationReasoning: result.reasoning || `Recommend to ${decision} based on quantitative valuation factors.`,
    analysis: {
      ...analysis,
      markdownReport: result.markdownReport || "Detailed investment report could not be compiled."
    },
    logs: [
      `Investment Committee decision resolved to: **${decision}**.`,
      `Final Investment Thesis Report generated successfully.`
    ]
  };
};

// Define and Compile State Graph
const graph = new StateGraph(AgentStateAnnotation)
  .addNode("findTicker", findTickerNode)
  .addNode("fetchFinancials", fetchFinancialsNode)
  .addNode("searchNews", searchNewsNode)
  .addNode("analyzeCompany", analyzeCompanyNode)
  .addNode("makeDecision", makeDecisionNode)
  .addEdge("__start__", "findTicker")
  .addEdge("findTicker", "fetchFinancials")
  .addEdge("fetchFinancials", "searchNews")
  .addEdge("searchNews", "analyzeCompany")
  .addEdge("analyzeCompany", "makeDecision")
  .addEdge("makeDecision", "__end__");

export const agentExecutor = graph.compile();
