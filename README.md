# Aura: AI Investment Research & Intelligence Agent
live link: https://inside-iim-git-main-bhargavredddys-projects.vercel.app/
Aura is a production-ready, beautiful, and agentic **AI Investment Research Assistant**. It is built with **Next.js**, **React**, and **LangGraph.js**. 

It takes a company name (e.g., "Apple", "Nvidia", "Tesla"), resolves it to a stock ticker, fetches real-time financial statements and recent news articles, performs qualitative and quantitative analysis, and holds a mock "Investment Committee" to deliver a final decision: **INVEST** or **PASS** with a comprehensive investment thesis dossier.

---

## Overview

Aura automates the tedious steps of stock research by executing an agentic pipeline:
1. **Ticker Resolution**: Automatically matches search queries to public stock tickers.
2. **Financial Retrieval**: Fetches key ratios (P/E, PEG, debt ratios, profit margins) and 1-year historical stock prices from Yahoo Finance.
3. **News Sentiment Aggregation**: Pulls recent articles and sentiment triggers.
4. **AI Financial Analysis**: Critically reviews quantitative figures and recent events.
5. **Investment Committee Verdict**: Reaches a firm recommendation (**INVEST** or **PASS**) and generates a premium structured markdown report.

---

## How to Run It

### 1. Prerequisites
- **Node.js** (v18.0 or higher recommended)
- **NPM** (comes with Node)
- **Gemini API Key**: Get a free API key from [Google AI Studio](https://aistudio.google.com/).

### 2. Environment Setup
Create a `.env.local` file in the root directory (or copy from `.env.example`):
```bash
cp .env.example .env.local
```
Add your API keys:
```env
# Required for LLM Analysis (Gemini)
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: Add Tavily API key for advanced external news search
# TAVILY_API_KEY=your_tavily_api_key_here
```

### 3. Install Dependencies
Run the following command in the root folder:
```bash
npm install
```

### 4. Run the Development Server
Start the server locally:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to interact with the dashboard.

### 5. Production Build & Execution
```bash
npm run build
npm run start
```

---

## How it Works: Approach and Architecture

Aura uses an agentic architecture built on **LangGraph.js**, which defines workflows as stateful graphs:

```
[User Input] ➔ Node 1: findTicker ➔ Node 2: fetchFinancials ➔ Node 3: searchNews ➔ Node 4: analyzeCompany ➔ Node 5: makeDecision ➔ [SSE Stream]
```

### Backend Architecture
- **LangGraph.js State Graph**: A cyclic/sequential graph holding a unified `AgentState` object. It coordinates state transitions between specialized worker nodes.
- **Server-Sent Events (SSE) API Route (`/api/analyze`)**: Instead of returning a slow, single JSON blob after 15 seconds, the Next.js API route utilizes standard browser `ReadableStream` to stream execution updates and logs to the client *in real time* as each graph node completes.
- **Data Harvesters**:
  - `yahoo-finance2`: Retreives real financial statement summaries, key ratios, and historical prices.
  - `Tavily Search API` (optional): Conducts external news sentiment checks.

### Frontend Architecture
- **React Dashboard**: Built using React hooks to maintain a streaming state machine connected to the SSE API.
- **Vanilla CSS styling system (`globals.css`)**: Custom dark-themed layout built with HSL color tokens, neon indicators, glassmorphic cards, and smooth CSS transitions.
- **Custom SVG Chart**: A lightweight, responsive, custom-calculated SVG line graph representing 1-year stock price performance with zero charting dependencies.

---

## Key Decisions & Trade-Offs

### 1. Monolithic Next.js Project (App Router)
- **Why**: Standardizing on Next.js allows backend Node.js APIs (for running LangGraph) and frontend React code to reside in a single codebase. This significantly simplifies setup and enables **one-click deployment to Vercel**.
- **Trade-off**: Increases initial compilation sizes compared to plain HTML/React, but is compensated by Next.js code-splitting and asset optimization.

### 2. Yahoo Finance API (`yahoo-finance2`) over Paid Financial APIs
- **Why**: Most premium stock APIs (Bloomberg, AlphaVantage, Polygon) require expensive subscriptions or rate-limit free tiers heavily. `yahoo-finance2` scrapes public Yahoo endpoints reliably without API keys, guaranteeing the app works out-of-the-box for candidates.
- **Trade-off**: Lacks high-frequency real-time stock ticks, but is perfectly adequate for fundamental long-term research.

### 3. Vanilla HSL CSS over Tailwind CSS
- **Why**: Hand-crafted CSS classes provide full control over animations, glassmorphism, responsive breakpoints, and glowing gradients. It prevents bloated configuration files and makes code structure simpler to explain in interviews.
- **Trade-off**: Requires writing more css rules manually, but results in a cleaner, tailored layout.

### 4. Custom SVG Charting over Recharts/Chart.js
- **Why**: Installing a heavy charting package adds 5-10MB of dependencies and often causes Hydration issues in Next.js. Writing raw SVG calculations for coordinates represents high-quality front-end execution.
- **Trade-off**: The chart is limited to a single line visual, but matches our aesthetic perfectly.

---

## Example Runs

Below are summaries of how the agent behaves and reports for different company inputs.

### Example 1: Apple Inc. (AAPL)
*   **Verdict**: **INVEST**
*   **Reasoning**: "Apple's exceptional profit margins (27.15%), high ROE (141%), and massive free cash flow ($101B) offset its elevated trailing P/E. Its Services ecosystem provides reliable recurring revenue."
*   **Key Highlights**:
    *   *Strengths*: High customer loyalty, robust ecosystem margins, dominant balance sheet.
    *   *Risks*: High antitrust scrutiny, hardware upgrade saturation.
    *   *Report excerpt*: `"We recommend a BUY stance on AAPL. While its trailing multiple of 34x represents a historical premium, the stability of its Services segment YoY growth justifies a long-term capital allocation."`

### Example 2: Tesla Inc. (TSLA)
*   **Verdict**: **PASS**
*   **Reasoning**: "Tesla exhibits high volatility (Beta ~1.8) and an elevated forward P/E (~60x) relative to slowing YoY automotive revenue growth. Profit margins have contracted due to global price cuts."
*   **Key Highlights**:
    *   *Strengths*: Global charging network dominance, energy storage division growth.
    *   *Risks*: Lowering margins, rising EV price wars, autonomous driving regulatory delays.
    *   *Report excerpt*: `"Recommendation: PASS. TSLA's valuation multiples require hyper-growth which is currently challenged by high interest rates and premium EV saturation. Recommend waiting for margins to stabilize."`

---

## What We Would Improve With More Time

1. **Portfolio Dashboard**: Support saving previous runs to a local watch-list, showing combined metrics of selected tickers.
2. **SEC Filing RAG**: Integrate Vector databases to perform Retrieval-Augmented Generation (RAG) directly on company 10-K and 10-Q reports.
3. **Advanced Technical Indicators**: Fetch daily data points to calculate SMA, MACD, and RSI on the chart.
4. **Multi-Agent Debate**: Setup a LangGraph cycle where a "Bull Analyst" and a "Bear Analyst" debate each other before the "Investment Committee" votes.
