"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Search, 
  Loader2, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle, 
  TrendingUp, 
  TrendingDown, 
  ArrowUpRight, 
  Shield, 
  RefreshCw, 
  BarChart2, 
  BookOpen, 
  FileText, 
  Download,
  Clock,
  ExternalLink,
  Info
} from "lucide-react";

// Inline stock chart component using SVG
function StockChart({ data }: { data: any[] }) {
  if (!data || data.length === 0) return null;
  
  // Filter for valid close quotes
  const validQuotes = data.filter(q => q && typeof q.close === "number");
  if (validQuotes.length === 0) {
    return <div style={{ color: "var(--text-muted)", padding: "1rem", textAlign: "center" }}>No historical chart data available.</div>;
  }

  const closes = validQuotes.map(q => q.close);
  const minVal = Math.min(...closes);
  const maxVal = Math.max(...closes);
  const range = maxVal - minVal || 1;

  const width = 600;
  const height = 180;
  const padding = 15;
  const chartHeight = height - padding * 2;
  const chartWidth = width - padding * 2;

  const points = validQuotes.map((q, idx) => {
    const x = padding + (idx / (validQuotes.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((q.close - minVal) / range) * chartHeight;
    return { x, y, date: q.date, close: q.close };
  });

  const pathD = points.reduce((acc, p, idx) => {
    return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
  }, "");

  const areaD = `${pathD} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;

  return (
    <div className="mt-6 w-full">
      <div className="flex justify-between text-xs text-slate-400 mb-2">
        <span className="font-semibold flex items-center gap-1"><BarChart2 className="w-3.5 h-3.5 text-indigo-400" /> 1-Year Stock Price Trend (Monthly)</span>
        <span>Low: ${minVal.toFixed(2)} | High: ${maxVal.toFixed(2)}</span>
      </div>
      <div className="relative w-full h-[180px] bg-slate-950/40 border border-slate-800/80 rounded-xl p-2">
        <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" preserveAspectRatio="none" style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          {/* Horizontal grid lines */}
          <line x1="0" y1={padding} x2={width} y2={padding} stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
          <line x1="0" y1={padding + chartHeight / 2} x2={width} y2={padding + chartHeight / 2} stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
          <line x1="0" y1={padding + chartHeight} x2={width} y2={padding + chartHeight} stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />

          {/* Fill Area */}
          <path d={areaD} fill="url(#chartGradient)" />
          {/* Line Path */}
          <path d={pathD} fill="none" stroke="var(--color-primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

          {/* Coordinates Dots */}
          {points.map((p, idx) => (
            <g key={idx}>
              <circle cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="var(--color-primary)" strokeWidth="2.5" />
              <circle cx={p.x} cy={p.y} r="9" fill="var(--color-primary)" opacity="0" className="cursor-pointer">
                <title>{new Date(p.date).toLocaleDateString(undefined, { month: "short", year: "numeric" })}: ${p.close.toFixed(2)}</title>
              </circle>
            </g>
          ))}
        </svg>
      </div>
      <div className="flex justify-between text-[10px] text-slate-500 mt-2 font-mono px-1">
        <span>{new Date(validQuotes[0].date).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>
        <span>{new Date(validQuotes[validQuotes.length - 1].date).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>
      </div>
    </div>
  );
}

// Markdown parser helper
function parseMarkdown(md?: string) {
  if (!md) return "";
  let html = md;
  // Replace titles
  html = html.replace(/^#\s+(.+)$/gm, "<h1>$1</h1>");
  html = html.replace(/^##\s+(.+)$/gm, "<h2>$1</h2>");
  html = html.replace(/^###\s+(.+)$/gm, "<h3>$1</h3>");
  // Replace bold
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  // Replace bullet points
  html = html.replace(/^\s*[\-\*]\s+(.+)$/gm, "<li>$1</li>");
  // Handle paragraph breaks
  html = html.split("\n\n").map(p => {
    const trimmed = p.trim();
    if (trimmed.startsWith("<h") || trimmed.startsWith("<li>") || trimmed.startsWith("<ul>")) {
      return p;
    }
    return `<p>${p.replace(/\n/g, "<br/>")}</p>`;
  }).join("\n");
  return html;
}

// Formatting helpers
const formatCurrency = (val: number, currency: string = "USD") => {
  if (!val) return "N/A";
  const symbol = currency === "USD" ? "$" : "";
  if (val >= 1e12) return `${symbol}${(val / 1e12).toFixed(2)}T`;
  if (val >= 1e9) return `${symbol}${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `${symbol}${(val / 1e6).toFixed(2)}M`;
  return `${symbol}${val.toLocaleString()}`;
};

const formatPercent = (val: number) => {
  if (val === undefined || val === null) return "N/A";
  return `${(val * 100).toFixed(2)}%`;
};

const formatNumber = (val: number) => {
  if (val === undefined || val === null) return "N/A";
  return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
};

export default function Dashboard() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("summary");
  
  // Agent states
  const [currentNode, setCurrentNode] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [ticker, setTicker] = useState<string | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [metrics, setMetrics] = useState<any>(null);
  const [chart, setChart] = useState<any[]>([]);
  const [news, setNews] = useState<any[]>([]);
  const [analysis, setAnalysis] = useState<any>(null);
  const [decision, setDecision] = useState<"INVEST" | "PASS" | null>(null);
  const [reasoning, setReasoning] = useState<string | null>(null);
  
  // Search history state
  const [history, setHistory] = useState<string[]>([]);
  
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Load history from localStorage on client mount
  useEffect(() => {
    const saved = localStorage.getItem("research_history");
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  // Autoscroll logs panel
  useEffect(() => {
    if (logsEndRef.current) {
      logsEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs]);

  // Run research call
  const triggerResearch = (companyName: string) => {
    if (!companyName.trim() || loading) return;
    
    // Reset state variables
    setQuery(companyName);
    setLoading(true);
    setCurrentNode("Initializing");
    setLogs([`Connecting to Investment Research Agent...`]);
    setTicker(null);
    setProfile(null);
    setMetrics(null);
    setChart([]);
    setNews([]);
    setAnalysis(null);
    setDecision(null);
    setReasoning(null);
    setActiveTab("summary");

    // Add companyName to history list
    const updatedHistory = [companyName, ...history.filter(h => h.toLowerCase() !== companyName.toLowerCase())].slice(0, 5);
    setHistory(updatedHistory);
    localStorage.setItem("research_history", JSON.stringify(updatedHistory));

    // Connect Server-Sent Events (SSE)
    const eventSource = new EventSource(`/api/analyze?company=${encodeURIComponent(companyName)}`);

    eventSource.addEventListener("init", (event: any) => {
      const data = JSON.parse(event.data);
      setLogs(prev => [...prev, data.message]);
    });

    eventSource.addEventListener("step", (event: any) => {
      const data = JSON.parse(event.data);
      setCurrentNode(data.node);
      
      // Update logs if new logs exist
      if (data.logs && data.logs.length > 0) {
        setLogs(prev => [...prev, ...data.logs]);
      }

      // Populate accumulated results
      if (data.ticker) setTicker(data.ticker);
      if (data.profile) setProfile(data.profile);
      if (data.metrics) setMetrics(data.metrics);
      if (data.chart) setChart(data.chart);
      if (data.news && data.news.length > 0) setNews(data.news);
      if (data.analysis) setAnalysis(data.analysis);
      if (data.decision) setDecision(data.decision);
      if (data.reasoning) setReasoning(data.reasoning);
    });

    eventSource.addEventListener("complete", () => {
      setLogs(prev => [...prev, "✓ Investment research completed successfully."]);
      setLoading(false);
      setCurrentNode(null);
      eventSource.close();
    });

    eventSource.addEventListener("error", (event: any) => {
      let msg = "An error occurred during analysis.";
      if (event.data) {
        try {
          const errData = JSON.parse(event.data);
          msg = errData.message || msg;
        } catch (e) {}
      }
      setLogs(prev => [...prev, `❌ Error: ${msg}`]);
      setLoading(false);
      setCurrentNode(null);
      eventSource.close();
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerResearch(query);
  };

  // Export report to txt file
  const handleExport = () => {
    if (!analysis?.markdownReport) return;
    const element = document.createElement("a");
    const file = new Blob([analysis.markdownReport], { type: "text/plain" });
    element.href = URL.createObjectURL(file);
    element.download = `${profile?.symbol || "Stock"}_Research_Report.md`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Premium Header */}
      <header className="app-header py-4 px-6 md:px-12 flex justify-between items-center">
        <div className="flex items-center gap-2.5">
          <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-lg shadow-indigo-600/30">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <span className="logo-text text-xl font-extrabold tracking-tight">AURA INVEST</span>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
          <span className="bg-slate-800/80 px-3 py-1.5 rounded-full border border-slate-700/50 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-indigo-400" /> Powered by LangGraph
          </span>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 flex flex-col gap-8">
        
        {/* Search Layout */}
        <section className="text-center py-6">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3">
            AI-Driven <span className="text-indigo-400">Investment Committee</span>
          </h1>
          <p className="text-slate-400 text-sm md:text-base max-w-2xl mx-auto mb-8">
            Enter a company name. Aura retrieves real-time financial statements, news, runs agentic analysis graphs, and reaches a final decision.
          </p>

          <form onSubmit={handleSearchSubmit} className="search-container mb-6">
            <input 
              id="company-input"
              type="text" 
              placeholder="Enter company name (e.g. Nvidia, Microsoft, Apple, Tesla)..." 
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={loading}
              required
            />
            <button 
              id="analyze-btn"
              type="submit" 
              className="search-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Analyzing
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" /> Research
                </>
              )}
            </button>
          </form>

          {/* Quick History Recommendations */}
          {history.length > 0 && (
            <div className="flex justify-center items-center gap-2 flex-wrap text-xs text-slate-400">
              <Clock className="w-3 h-3 text-slate-500" /> Recent Runs:
              {history.map((name, idx) => (
                <button
                  key={idx}
                  onClick={() => { setQuery(name); triggerResearch(name); }}
                  className="bg-slate-800/40 hover:bg-slate-800/80 hover:text-white px-2.5 py-1 rounded-md border border-slate-800 transition-colors"
                  disabled={loading}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Onboarding Guide (visible when not loading and no search results displayed yet) */}
        {!profile && !loading && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-panel">
              <h3 className="text-base font-bold text-indigo-400 mb-3 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" /> About the Project
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Aura is an <strong>AI-Powered Investment Research Agent</strong>. It conducts deep fundamental analysis on public equities by harvesting real-time financial statements, processing public sentiment, and rendering automated investment ratings.
              </p>
            </div>

            <div className="glass-panel">
              <h3 className="text-base font-bold text-indigo-400 mb-3 flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-400" /> Stateful Agent Loop
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Powered by <strong>LangGraph.js</strong>, Aura runs a stateful graph of worker nodes: ticker lookup ➔ financial extraction ➔ news aggregation ➔ quantitative analyst models ➔ final investment committee decision.
              </p>
            </div>

            <div className="glass-panel">
              <h3 className="text-base font-bold text-indigo-400 mb-3 flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-indigo-400" /> Ratios Evaluated
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                The AI committee reviews core criteria: trailing/forward earnings multiples, PEG ratios relative to growth, profit margins, capital return indexes (ROE), leverage, and aggregated press releases.
              </p>
            </div>
          </section>
        )}

        {/* Streaming Logs Tracker */}
        {(loading || logs.length > 0) && (
          <section className="glass-panel">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-sm font-semibold text-indigo-400 flex items-center gap-2">
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-indigo-400" : "text-emerald-400"}`} /> 
                {loading ? `Agent Graph node executing: [${currentNode || "Initializing"}]` : "Research Pipeline Logs"}
              </h2>
              {loading && (
                <span className="text-[10px] bg-indigo-950 text-indigo-300 border border-indigo-800 px-2 py-0.5 rounded">
                  STREAMING LOGS
                </span>
              )}
            </div>
            <div className="logs-container">
              {logs.map((log, idx) => (
                <div key={idx} className="log-item">
                  <span className="log-bullet">❯</span>
                  <span className="text-slate-300 font-mono text-xs">{log}</span>
                </div>
              ))}
              {loading && (
                <div className="log-item animate-pulse">
                  <span className="log-bullet">❯</span>
                  <span className="text-indigo-400 font-mono text-xs">Waiting for next node update...</span>
                </div>
              )}
              <div ref={logsEndRef} />
            </div>
          </section>
        )}

        {/* Analysis Results Display */}
        {profile && (
          <section className="dashboard-grid">
            
            {/* Left Column: Decision Card */}
            <div className="flex flex-col gap-6">
              <div className="glass-panel decision-card flex-1 flex flex-col justify-center items-center min-h-[300px]">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                  Committee Verdict
                </h3>
                
                {decision ? (
                  <>
                    <div className={`decision-badge ${decision.toLowerCase()}`}>
                      {decision}
                    </div>
                    <p className="text-sm text-slate-300 font-medium text-center px-4">
                      "{reasoning}"
                    </p>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-4 py-8">
                    <Loader2 className="w-10 h-10 animate-spin text-indigo-500" />
                    <span className="text-xs text-slate-500 font-mono">Formulating investment recommendation...</span>
                  </div>
                )}

                <div className="w-full border-t border-slate-800/80 mt-6 pt-4 flex flex-col gap-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Name</span>
                    <span className="font-semibold text-white">{profile.longName}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Ticker</span>
                    <span className="font-mono bg-slate-800 px-1.5 py-0.5 rounded text-white font-semibold">{profile.symbol}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Exchange</span>
                    <span className="text-white">{profile.exchangeName}</span>
                  </div>
                </div>
              </div>

              {/* Ticker Snapshot */}
              {metrics && (
                <div className="glass-panel">
                  <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-widest mb-4">
                    Price & Capitalization
                  </h3>
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-baseline">
                      <span className="text-2xl font-bold">${metrics.currentPrice.toFixed(2)}</span>
                      <span className="text-xs font-mono text-slate-400">{profile.currency}</span>
                    </div>
                    
                    <div className="flex justify-between text-xs border-t border-slate-800/50 pt-2.5">
                      <span className="text-slate-400">Market Cap</span>
                      <span className="font-semibold text-white">{formatCurrency(metrics.marketCap, profile.currency)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Trailing P/E</span>
                      <span className="font-semibold text-white">{formatNumber(metrics.trailingPE)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">Forward P/E</span>
                      <span className="font-semibold text-white">{formatNumber(metrics.forwardPE)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">PEG Ratio</span>
                      <span className="font-semibold text-white">{formatNumber(metrics.pegRatio)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Tabbed Details */}
            <div className="glass-panel flex flex-col">
              <nav className="tabs-header">
                <button 
                  onClick={() => setActiveTab("summary")}
                  className={`tab-btn ${activeTab === "summary" ? "active" : ""}`}
                >
                  Overview & Chart
                </button>
                <button 
                  onClick={() => setActiveTab("metrics")}
                  className={`tab-btn ${activeTab === "metrics" ? "active" : ""}`}
                  disabled={!metrics}
                >
                  Key Financials
                </button>
                <button 
                  onClick={() => setActiveTab("analysis")}
                  className={`tab-btn ${activeTab === "analysis" ? "active" : ""}`}
                  disabled={!analysis}
                >
                  AI Risk & Strengths
                </button>
                <button 
                  onClick={() => setActiveTab("report")}
                  className={`tab-btn ${activeTab === "report" ? "active" : ""}`}
                  disabled={!analysis?.markdownReport}
                >
                  Committee Report
                </button>
                <button 
                  onClick={() => setActiveTab("news")}
                  className={`tab-btn ${activeTab === "news" ? "active" : ""}`}
                  disabled={news.length === 0}
                >
                  News ({news.length})
                </button>
              </nav>

              {/* TAB CONTENTS */}
              <div className="flex-1">
                
                {/* 1. OVERVIEW & CHART */}
                {activeTab === "summary" && (
                  <div className="flex flex-col h-full justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-indigo-300 mb-2">Company Overview</h4>
                      <p className="text-sm text-slate-300 leading-relaxed">
                        {analysis?.thesis || "Retrieving company overview and general qualitative thesis details..."}
                      </p>
                    </div>
                    
                    {chart.length > 0 ? (
                      <StockChart data={chart} />
                    ) : (
                      <div className="mt-8 border border-dashed border-slate-800 rounded-lg p-6 text-center text-xs text-slate-500">
                        Historical stock performance chart is loading...
                      </div>
                    )}
                  </div>
                )}

                {/* 2. KEY FINANCIALS */}
                {activeTab === "metrics" && metrics && (
                  <div>
                    <h4 className="text-sm font-semibold text-indigo-300 mb-3">Core Performance Metrics</h4>
                    <div className="metrics-grid">
                      <div className="metric-card">
                        <div className="metric-label">Revenue Growth (YoY)</div>
                        <div className={`metric-value ${metrics.revenueGrowth > 0 ? "positive" : metrics.revenueGrowth < 0 ? "negative" : ""}`}>
                          {formatPercent(metrics.revenueGrowth)}
                        </div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Profit Margin</div>
                        <div className={`metric-value ${metrics.profitMargins > 0.15 ? "positive" : ""}`}>
                          {formatPercent(metrics.profitMargins)}
                        </div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Return on Equity (ROE)</div>
                        <div className="metric-value">{formatPercent(metrics.returnOnEquity)}</div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Debt-to-Equity</div>
                        <div className={`metric-value ${metrics.debtToEquity > 150 ? "negative" : "positive"}`}>
                          {formatNumber(metrics.debtToEquity)}
                        </div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Operating Cash Flow</div>
                        <div className="metric-value">{formatCurrency(metrics.operatingCashFlow, profile.currency)}</div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Free Cash Flow</div>
                        <div className="metric-value">{formatCurrency(metrics.freeCashFlow, profile.currency)}</div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Total Debt</div>
                        <div className="metric-value">{formatCurrency(metrics.totalDebt, profile.currency)}</div>
                      </div>
                      <div className="metric-card">
                        <div className="metric-label">Beta (Volatility)</div>
                        <div className="metric-value">{formatNumber(metrics.beta)}</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. AI RISK & STRENGTHS */}
                {activeTab === "analysis" && analysis && (
                  <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Bull Case */}
                      <div className="border border-emerald-900/30 bg-emerald-950/10 p-4 rounded-xl">
                        <h4 className="text-xs font-bold uppercase text-emerald-400 tracking-wider mb-3 flex items-center gap-1.5">
                          <CheckCircle className="w-4 h-4" /> Bull Case (Strengths)
                        </h4>
                        <ul className="flex flex-col gap-2 text-sm text-slate-300">
                          {analysis.strengths?.map((s: string, idx: number) => (
                            <li key={idx} className="flex gap-2 items-start">
                              <span className="text-emerald-400 font-bold">•</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      
                      {/* Bear Case */}
                      <div className="border border-rose-900/20 bg-rose-950/10 p-4 rounded-xl">
                        <h4 className="text-xs font-bold uppercase text-rose-400 tracking-wider mb-3 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" /> Bear Case (Risks)
                        </h4>
                        <ul className="flex flex-col gap-2 text-sm text-slate-300">
                          {analysis.risks?.map((r: string, idx: number) => (
                            <li key={idx} className="flex gap-2 items-start">
                              <span className="text-rose-400 font-bold">•</span>
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold uppercase text-indigo-400 tracking-wider mb-2 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5" /> Valuation Assessment
                      </h4>
                      <p className="text-sm text-slate-300 leading-relaxed bg-slate-900/50 border border-slate-800 p-3.5 rounded-lg">
                        {analysis.valuation}
                      </p>
                    </div>
                  </div>
                )}

                {/* 4. COMMITTEE REPORT */}
                {activeTab === "report" && analysis?.markdownReport && (
                  <div className="flex flex-col h-full">
                    <div className="flex justify-end mb-3">
                      <button 
                        onClick={handleExport}
                        className="bg-indigo-600/80 hover:bg-indigo-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" /> Export Markdown
                      </button>
                    </div>
                    <div 
                      className="markdown-content bg-slate-950/30 border border-slate-900 p-6 rounded-xl max-h-[450px] overflow-y-auto"
                      dangerouslySetInnerHTML={{ __html: parseMarkdown(analysis.markdownReport) }}
                    />
                  </div>
                )}

                {/* 5. NEWS */}
                {activeTab === "news" && news.length > 0 && (
                  <div className="flex flex-col gap-3 max-h-[450px] overflow-y-auto pr-1">
                    {news.map((item, idx) => (
                      <a 
                        key={idx}
                        href={item.link} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="bg-slate-900/40 hover:bg-slate-900 border border-slate-800 p-4 rounded-xl flex justify-between items-start gap-4 transition-all hover:translate-x-1"
                      >
                        <div className="flex-1">
                          <h5 className="text-sm font-semibold text-white leading-snug mb-1.5 hover:text-indigo-400 transition-colors">
                            {item.title}
                          </h5>
                          <div className="flex items-center gap-2.5 text-xs text-slate-400">
                            <span className="bg-indigo-950/50 text-indigo-300 border border-indigo-900/40 px-2 py-0.5 rounded">
                              {item.publisher}
                            </span>
                            {item.publishedAt && (
                              <span>• {new Date(item.publishedAt).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-slate-500 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

              </div>
            </div>

          </section>
        )}

      </main>

      {/* Footer */}
      <footer className="py-6 border-t border-slate-800/80 text-center text-xs text-slate-500 mt-12 bg-slate-950/20">
        <p>© 2026 Aura Investment Research Agent. Strictly for demonstration and mock academic evaluation.</p>
      </footer>
    </div>
  );
}
