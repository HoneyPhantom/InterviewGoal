import type { TopicGuide } from "./types";

export const LEAVES_FINANCE_RISK_GUIDES: Record<string, TopicGuide> = {
  "market-microstructure-limit-order-books": {
    id: "market-microstructure-limit-order-books",
    title: "Market Microstructure, Order Books & Matching Engines",
    subtitle: "FIFO matching, O(1) LOB data structures, queue position, spread decomposition & VPIN",
    markdown: `### 1. Limit Order Book (LOB) Data Structure Design
Standard production **O(1) Matching Engine / Order Book** layout:
- **Order Pool:** Pre-allocated flat object pool indexed by handle (zero \`malloc\`!).
- **Order Lookup Map:** Open-addressing hash map \`OrderId -> Order*\` (O(1) cancel/modify!).
- **Price Level Doubly-Linked Lists:** Each \`PriceLevel\` holds \`head\`, \`tail\`, \`totalVolume\`, \`orderCount\` — FIFO queue gives **O(1) append, O(1) cancel (unlink node!), O(1) front match**!
- **Price Level Index:**
  - *Best for dense tick grids (equities/futures):* Contiguous flat array indexed by \`(price - baseTick)\` + **bitmask / bitmap** (\`std::countl_zero\` finds next non-empty level in ~1 cycle!).
  - *Best for sparse/wide ticks (crypto/FX):* Sorted flat vector (fast binary search + tiny cache footprint for top-20 active levels!) or Red-Black Tree / Skip List for deep books.
- **Order Types & Matching Priority:** Limit, Market, IOC (Immediate-or-Cancel), FOK (Fill-or-Kill), Post-Only (maker-only, reject if crosses!), Iceberg (hidden reserve loses queue priority on refresh!), Stop/Stop-Limit. **Matching rules:** Price-Time (FIFO) vs Pro-Rata (rates/STIR futures!). **STP (Self-Trade Prevention):** cancel newest/oldest/both.

### 2. Micro-Price, Order Flow Imbalance (OFI) & Queue Position
- **Mid-Price:** $m = \\frac{P_b + P_a}{2}$ (noisy, ignores depth imbalance!).
- **Weighted Micro-Price (Stoikov):** Pulls toward the *thinner* side (where next tick move is likelier!):
  $$P_{\\text{micro}} = \\frac{V_b P_a + V_a P_b}{V_b + V_a}$$
- **Order Book Imbalance (OBI):** $I = \\frac{V_b - V_a}{V_b + V_a} \\in [-1, 1]$.
- **Cont-Kukanov-Stoikov OFI (Delta-Based):** Tracks *net change* in bid/ask queue sizes between snapshots (price up = full bid add, price unchanged = $\\Delta V_b$, price down = $-V_b^{\\text{prev}}$) -> linear price-impact fit $\\Delta P_t \\approx \\beta \\cdot \\text{OFI}_t + \\epsilon_t$!
- **Queue Position Reality:** Under FIFO, **being 1st vs last** at the touch determines fill profitability (*winner's curse*: orders at the back mostly fill *right before* the price ticks through them!). **Cancellation priority:** Reducing qty preserves FIFO rank; increasing qty or changing price pushes order to **back of queue**!

### 3. Bid-Ask Spread Decomposition & Price Impact Models
Quoted spread compensates market makers for 3 components (**Glosten-Milgrom / Kyle / Huang-Stoll**):
1. **Order Processing & Inventory Costs** (mean-reverting -> bid-ask bounce causes **negative lag-1 autocorrelation** in trade returns, measured by **Roll's Model:** $s = 2\\sqrt{-\\text{Cov}(\\Delta P_t, \\Delta P_{t-1})}$!).
2. **Adverse Selection (Information Asymmetry):** Loss to informed takers!
- **Kyle's Lambda ($\\lambda$):** Permanent linear price impact $\\Delta P = \\lambda \\cdot Q + \\epsilon$, where $\\lambda = \\frac{\\sigma_v}{2\\sigma_u}$ (higher informed vol $\\sigma_v$ / lower noise volume $\\sigma_u \\implies$ wider spread / steeper impact!).
- **Glosten-Milgrom Model:** Dealer sets bid/ask to exact conditional expectations $\\text{Ask} = \\mathbb{E}[V \\mid \\text{Buy}],\\; \\text{Bid} = \\mathbb{E}[V \\mid \\text{Sell}]$.
- **Realized Spread vs Effective Spread:**
  - *Effective Half-Spread:* $s_e = q_t (P_t - m_t)$ ($q_t \\in \\{+1, -1\\}$).
  - *Realized Spread (MM profit after $\\Delta$):* $s_r = q_t (P_t - m_{t+\\Delta})$.
  - *Price Impact (Adverse Selection):* $PI = q_t (m_{t+\\Delta} - m_t) = s_e - s_r$!

### 4. Order Flow Toxicity (PIN & VPIN) & Fragmentation
- **VPIN (Volume-Synchronized Probability of Informed Trading):** Computes imbalance inside equal-volume buckets (not clock-time bars!) via Bulk Volume Classification:
  $$\\text{VPIN} = \\frac{\\sum_{\\tau=1}^n |V_\\tau^S - V_\\tau^B|}{n \\cdot V}$$
- **Market Structure Practicalities:** Tick size (minimum increment), maker-taker vs inverted fee rebates (distort displayed queue depth!), dark pools (midpoint peg, no pre-trade transparency), Reg NMS (Order Protection Rule / NBBO), auction uncrossing (maximizes matched volume minimizing imbalance).`,
    references: [
      "Larry Harris — Trading and Exchanges: Market Microstructure for Practitioners",
      "Maureen O'Hara — Market Microstructure Theory",
      "Cartea, Jaimungal & Penalva — Algorithmic and High-Frequency Trading",
    ],
  },
  "optimal-execution-almgren-chriss-making": {
    id: "optimal-execution-almgren-chriss-making",
    title: "Optimal Execution (Almgren-Chriss), SOR & Market Making",
    subtitle: "Permanent/temporary impact, sinh trajectory, Avellaneda-Stoikov, TWAP/VWAP & SOR",
    markdown: `### 1. Implementation Shortfall & Execution Benchmarks
- **Implementation Shortfall (IS / Perold 1988):** Total gap between paper arrival-price value and realized execution value:
  $$\\text{IS} = X \\cdot S_0 - \\sum n_k \\tilde{S}_k + \\text{fees} + \\text{opportunity cost}$$
- **Benchmarks:** **Arrival Price** (neutral alpha capture), **TWAP** (equal slices over clock time), **VWAP** (proportional to expected intraday **U-shaped volume curve**!), **POV** (fixed % of live market volume — tracks liquidity spikes, risks missing completion!).

### 2. Almgren-Chriss (2000/2001) Optimal Liquidation Framework
Liquidate $X$ shares over horizon $[0, T]$ balancing expected impact cost vs inventory volatility risk (mean-variance objective $\\min \\mathbb{E}[\\text{IS}] + \\lambda \\text{Var}(\\text{IS})$):
- **Permanent Impact ($\\gamma$):** Persistent baseline shift proportional to cumulative shares sold: $\\Delta S \\propto -\\gamma (X_0 - X_t)$.
- **Temporary Impact ($\\eta$):** Instantaneous fee/liquidity penalty proportional to current trading *rate* $v(t) = -\\dot{x}(t)$: cost $= \\eta v(t)$ (vanishes immediately once trading stops!).
- **Continuous-Time Optimal Remaining Inventory Trajectory:**
  $$x(t) = X \\frac{\\sinh(\\kappa (T - t))}{\\sinh(\\kappa T)}, \\qquad \\kappa = \\sqrt{\\frac{\\lambda \\sigma^2}{\\tilde{\\eta}}}$$
  - **Risk-Neutral Limit ($\\lambda \\to 0 \\implies \\kappa \\to 0$):** Collapses to **linear TWAP** $x(t) = X(1 - t/T)$!
  - **High Risk Aversion / High Vol ($\\lambda \\sigma^2$ large):** Large $\\kappa$ -> **front-loaded** liquidation to cut variance exposure!
  - **High Temporary Impact ($\\eta$ large):** Small $\\kappa$ -> trades slower to avoid sweeping the book!
- **Square-Root Law of Metaorder Impact (Empirical):** Real institutional metaorders obey $\\Delta P \\approx Y \\sigma \\sqrt{\\frac{Q}{V_{\\text{daily}}}}$ ($Y \\approx 0.5\\text{–}1.0$) — concave in $Q$, NOT linear!

### 3. Avellaneda-Stoikov (2008) Market-Making Model
Market maker maximizes exponential utility $-\\mathbb{E}[e^{-\\gamma W_T}]$ of terminal wealth with inventory $q$, mid-price volatility $\\sigma$, risk aversion $\\gamma$, and exponential fill arrival intensity $\\lambda(\\delta) = A e^{-\\kappa \\delta}$:
- **Reservation (Indifference) Price:** Shifts *down* when long ($q > 0$) to encourage sells and discourage buys; shifts *up* when short:
  $$r(s, q, t) = s - q \\gamma \\sigma^2 (T - t)$$
- **Optimal Total Bid-Ask Spread:**
  $$\\delta^a + \\delta^b = \\gamma \\sigma^2 (T - t) + \\frac{2}{\\gamma} \\ln\\left(1 + \\frac{\\gamma}{\\kappa}\\right)$$
- **Quotes:** $p^b = r - \\delta/2,\\; p^a = r + \\delta/2$.
- **Practical Extensions (Guéant-Lehalle-Fernandez-Tapia):** Enforce hard inventory caps $|q| \\le Q_{\\max}$; replace finite horizon $(T-t)$ with stationary infinite-horizon decay; add **short-term alpha skew** ($\\alpha$ adjusts $r$) and **toxicity/fill-rate throttling**!

### 4. Smart Order Routing (SOR) & Adverse Selection Control
- **Problem:** Liquidity fragmented across lit exchanges, inverted venues, and dark pools with different fees/rebates, fill probabilities, and latencies.
- **Anti-Signaling:** Sending simultaneous child orders that hit Venue A first lets HFTs race ahead and cancel Venue B (*geographic latency arbitrage!*). Fix with **latency-adjusted staggered release** (earliest departure to farthest venue so packets arrive simultaneously!) and **random sizing / dark sweep first**.
- **Post-Fill Markout Curve:** Track $m_{t+\\Delta} - p_{\\text{fill}}$ at $\\Delta = 10\\text{ms}, 100\\text{ms}, 1\\text{s}, 10\\text{s}$ — a dropping markout diagnoses **toxic adverse selection** even when gross spread looks wide!`,
    references: [
      "Robert Almgren & Neil Chriss — Optimal Execution of Portfolio Transactions (Journal of Risk 2001)",
      "Marco Avellaneda & Sasha Stoikov — High-Frequency Trading in a Limit Order Book (Quant. Finance 2008)",
      "Jean-Philippe Bouchaud et al. — Trades, Quotes and Prices (Cambridge Univ. Press, 2018)",
    ],
  },
  "derivatives-options-black-scholes-greeks": {
    id: "derivatives-options-black-scholes-greeks",
    title: "Derivatives, Black-Scholes, Greeks & Exotics",
    subtitle: "Put-call parity, BSM derivation, Greeks/gamma scalping, Dupire local vol, Heston & exotics",
    markdown: `### 1. Model-Free Arbitrage Bounds & Put-Call Parity
- **Put-Call Parity (European, continuous dividend yield $q$):**
  $$C - P = S e^{-qT} - K e^{-rT}$$
  *(Holds completely model-free! Violation = riskless box/conversion/reversal arbitrage.)*
- **Bounds (Call):** $\\max(0, S e^{-qT} - K e^{-rT}) \\le C \\le S e^{-qT}$.
- **Early Exercise:** Never early-exercise an American **Call** on a *non-dividend-paying* stock ($C_A = C_E$! Time value + interest earned on $K$ strictly dominate!). American **Put** *can* be early-exercised when deep ITM (to earn $rK$ immediately!).
- **No-Arbitrage Surface Conditions:**
  - *Monotonicity:* $-e^{-rT} \\le \\partial C/\\partial K \\le 0$.
  - *Butterfly (Convexity):* $\\partial^2 C / \\partial K^2 = e^{-rT} q(K,T) \\ge 0$ (**Breeden-Litzenberger** risk-neutral PDF!).
  - *Calendar:* Total variance $w(k, T) = \\sigma_{\\text{imp}}^2(k, T) \\cdot T$ must be **non-decreasing in $T$** (for forward moneyness $k = \\ln(K/F)$)!

### 2. Black-Scholes-Merton (BSM) Formula & PDE
Assumptions: frictionless market, continuous delta hedging, constant $r, q, \\sigma$, log-normal spot $dS = (r-q)S\\,dt + \\sigma S\\,dW^{\\mathbb{Q}}$, no jumps.
$$C = S e^{-qT} N(d_1) - K e^{-rT} N(d_2), \\qquad P = K e^{-rT} N(-d_2) - S e^{-qT} N(-d_1)$$
$$d_1 = \\frac{\\ln(S/K) + (r - q + \\frac{1}{2}\\sigma^2)T}{\\sigma\\sqrt{T}}, \\qquad d_2 = d_1 - \\sigma\\sqrt{T}$$
- **Intuition:** $N(d_2) = \\mathbb{Q}(S_T > K)$ (exercise probability / digital call value without $e^{-rT}$); $N(d_1)$ is delta (or stock-numéraire exercise prob!).
- **ATM Call Approximation:** $C_{\\text{ATM}} \\approx 0.4 \\cdot S \\cdot \\sigma \\sqrt{T}$ (since $N(0.5\\sigma\\sqrt{T}) - N(-0.5\\sigma\\sqrt{T}) \\approx \\frac{\\sigma\\sqrt{T}}{\\sqrt{2\\pi}} \\approx 0.3989 \\sigma\\sqrt{T}$!).
- **BSM PDE:** $\\Theta + (r-q)S\\Delta + \\frac{1}{2}\\sigma^2 S^2 \\Gamma - r V = 0$ (**Gamma-Theta trade-off!** Long gamma pays negative theta bleed!).

### 3. Greeks & Gamma Scalping P&L
| Greek | Definition | Vanilla Sign / Peak | Hedging Meaning |
|---|---|---|---|
| **Delta ($\\Delta$)** | $\\partial V/\\partial S$ | Call $[0,1]$, Put $[-1,0]$ | Share hedge ratio |
| **Gamma ($\\Gamma$)** | $\\partial^2 V/\\partial S^2$ | Long $>0$, **peaks ATM near expiry!** | Curvature / delta convexity |
| **Vega ($\\nu$)** | $\\partial V/\\partial \\sigma$ | Long $>0$, **peaks ATM long-dated** ($\\propto \\sqrt{T}$) | Implied vol exposure |
| **Theta ($\\Theta$)** | $\\partial V/\\partial t$ | Long typically $<0$ | Time decay |
| **Vanna / Volga** | $\\partial^2 V/\\partial S\\partial\\sigma$, $\\partial^2 V/\\partial\\sigma^2$ | Skew / vol-of-vol risk | Exotic & surface hedging |

- **Gamma Scalping P&L Identity (Delta-Hedged Portfolio):**
  $$\\Delta \\Pi \\approx \\frac{1}{2} \\Gamma S^2 (\\sigma_{\\text{realized}}^2 - \\sigma_{\\text{implied}}^2)\\,dt$$
  Long gamma profits iff **realized vol > implied vol** (plus rebalancing frequency & transaction cost drag!).

### 4. Volatility Smile, Local Vol (Dupire), Stochastic Vol (Heston/SABR)
- **Why Smile/Skew Exists:** Fat tails/jumps (equity **downside skew** = crash fear + leverage effect!), FX symmetric smile (jump/risk-reversal both ways).
- **Dupire Local Volatility (1994):** Deterministic $\\sigma_{LV}(K, T)$ matching *all* vanilla prices simultaneously via forward PDE:
  $$\\sigma_{LV}^2(K, T) = \\frac{\\frac{\\partial C}{\\partial T} + (r - q)K \\frac{\\partial C}{\\partial K} + qC}{\\frac{1}{2} K^2 \\frac{\\partial^2 C}{\\partial K^2}}$$
  *Weakness:* Flattens forward smile dynamics -> misprices forward-starting/cliquet options (use **SLV — Stochastic Local Vol**!).
- **SABR Model:** Standard for rates/swaptions ($\\alpha, \\beta, \\rho, \\nu$); **Heston Model:** Mean-reverting variance process with closed-form Fourier characteristic-function pricing (Carr-Madan / COS method!).
- **Exotics & Static Replication:**
  - *Barrier (Knock-In/Out):* $K_I + K_O = \\text{Vanilla}$; **put-call reflection** & pin/discontinuity gamma spike near barrier!
  - *Asian:* Path average $\\implies$ lower vol than vanilla (cheaper!).
  - *Variance Swap (Model-Free!):* Replicated statically by $1/K^2$-weighted strip of OTM puts & calls (**VIX formula**!) + dynamic log-contract hedge!`,
    references: [
      "John C. Hull — Options, Futures, and Other Derivatives (11th Ed.)",
      "Euan Sinclair — Volatility Trading & Sheldon Natenberg — Option Volatility and Pricing",
      "Jim Gatheral — The Volatility Surface: A Practitioner's Guide",
    ],
  },
  "fixed-income-bonds-duration-swaps-rates": {
    id: "fixed-income-bonds-duration-swaps-rates",
    title: "Fixed Income, Yield Curves, Swaps & Vasicek/CIR",
    subtitle: "Discount factors, bootstrapping, duration/convexity/DV01, IRS swaps & short-rate models",
    markdown: `### 1. Bond Pricing, Yield Conventions & Bootstrapping
- **Clean vs Dirty Price:** $\\text{Dirty Price} = \\text{Clean Price} + \\text{Accrued Interest}$ (quotes use Clean; cash settlement uses Dirty!).
- **Day-Count Conventions:** \`ACT/360\` (money markets, SOFR/EURIBOR), \`ACT/365\` (UK/JPY), \`30/360\` (US corp/agency), \`ACT/ACT\` (US Treasuries).
- **Zero-Coupon Discount Curve $P(0, T)$:** Price coupon bond $B = \\sum_{i=1}^n c_i P(0, T_i) + F P(0, T_n)$.
  - **Bootstrapping:** Solve $P(0, T_i)$ sequentially from short-end deposits/SOFR futures -> par swaps/Treasuries using cubic/log-linear-on-DF interpolation (**monotone convex** avoids negative forward rates!).
- **Instantaneous Forward Rate:** $f(0, T) = -\\frac{\\partial \\ln P(0, T)}{\\partial T}$; curve steepening/inversion signals macro growth & central-bank expectations.

### 2. Duration, Convexity & DV01
- **Macaulay Duration ($D_{\\text{Mac}}$):** Cash-flow PV-weighted average time (in years): $D_{\\text{Mac}} = \\frac{\\sum t_i PV(CF_i)}{B}$.
- **Modified Duration ($D_{\\text{mod}}$):** First-order sensitivity to yield ($y$, compounding freq $m$):
  $$D_{\\text{mod}} = \\frac{D_{\\text{Mac}}}{1 + y/m} = -\\frac{1}{B}\\frac{\\partial B}{\\partial y}$$
- **DV01 / PV01:** Dollar price change for a **1 bp (0.0001)** parallel shift: $\\text{DV01} \\approx B \\cdot D_{\\text{mod}} \\cdot 10^{-4}$.
- **Convexity ($C$):** Second-order Taylor term ($\\frac{\\Delta B}{B} \\approx -D_{\\text{mod}} \\Delta y + \\frac{1}{2} C (\\Delta y)^2$). Positive for vanilla bonds (**good for holder** — beats duration estimate when rates move either way!); **negative convexity** hits **callable bonds & MBS** (prepayment caps upside when rates drop!).
- **Key Rate Duration (KRD):** Measures sensitivity to non-parallel twists/steepeners at individual curve tenors (2Y, 5Y, 10Y, 30Y).

### 3. Interest Rate Swaps (IRS), FRAs & SOFR
- **Vanilla Fixed-vs-Floating IRS:** Exchange fixed coupon $K$ vs floating rate (e.g., compounded SOFR arrears). **Par Swap Rate** sets NPV = 0 at inception:
  $$S = \\frac{P(0, T_0) - P(0, T_n)}{\\sum_{i=1}^n \\alpha_i P(0, T_i)}$$
  *(Numerator = floating leg PV; Denominator = **Annuity / PVBP**!)*
- **Floating Leg Value:** Always resets to **par (100)** on every reset date (assuming single curve / no credit spread)!
- **Multi-Curve Framework (Post-2008):** Separate **OIS/SOFR discounting curve** (collateralized CSA rate) from **projection/forwarding curve** (basis spreads exist across tenors!).
- **CDS (Credit Default Swap):** Protection buyer pays running spread $s$ for protection against $1 - R$ recovery loss on default: fair spread $s \\approx \\lambda (1 - R)$ (**hazard rate $\\lambda$** $\\approx$ credit spread / LGD!).

### 4. Short-Rate & Term-Structure Models
| Model | SDE | Features / Pitfall |
|---|---|---|
| **Vasicek** | $dr_t = \\kappa(\\theta - r_t)dt + \\sigma dW_t$ | Mean-reverting Gaussian, **closed-form bonds**, *allows negative rates!* |
| **CIR** | $dr_t = \\kappa(\\theta - r_t)dt + \\sigma\\sqrt{r_t} dW_t$ | Non-negative if $2\\kappa\\theta \\ge \\sigma^2$, non-central $\\chi^2$ |
| **Hull-White (1F)** | $dr_t = (\\theta(t) - a r_t)dt + \\sigma dW_t$ | **Fits exact initial market yield curve** via time-dependent $\\theta(t)$! |
| **HJM / LMM (BGM)** | Models entire forward curve $df(t,T)$ directly | **No-arbitrage drift condition** $\\alpha(t,T) = \\sigma(t,T)\\int_t^T \\sigma(t,u)du$! |`,
    references: [
      "Brigo & Mercurio — Interest Rate Models: Theory and Practice (2nd Ed.)",
      "Bruce Tuckman & Angel Serrat — Fixed Income Securities (4th Ed.)",
      "John C. Hull — Options, Futures, and Other Derivatives (Rates & Swaps Chapters)",
    ],
  },
  "portfolio-theory-markowitz-capm-factors": {
    id: "portfolio-theory-markowitz-capm-factors",
    title: "Portfolio Theory, Markowitz, CAPM & Factor Models",
    subtitle: "Mean-variance, Black-Litterman, Risk Parity, Sharpe/IR, CAPM, Fama-French & Fundamental Law",
    markdown: `### 1. Markowitz Mean-Variance Optimization (MVO)
Minimize variance subject to target return & budget $\\mathbf{1}^T w = 1$:
- **Minimum-Variance Portfolio (GMVP):** $w_{\\text{GMV}} = \\frac{\\Sigma^{-1} \\mathbf{1}}{\\mathbf{1}^T \\Sigma^{-1} \\mathbf{1}}$.
- **Tangency (Max Sharpe) Portfolio:** $w^* \\propto \\Sigma^{-1} (\\mu - r_f \\mathbf{1})$!
- **Two-Fund Separation:** Every efficient portfolio mixes $r_f$ and the tangency portfolio!
- **MVO Achille's Heel ("Error Maximizer"):** Tiny errors in estimated $\\mu$ (far noisier than $\\Sigma$!) produce wild concentrated weights after multiplying by ill-conditioned $\\Sigma^{-1}$!
  - *Fixes:* (1) **Shrinkage** (Ledoit-Wolf on $\\Sigma$, Bayes-Stein on $\\mu$), (2) weight/turnover/sector constraints, (3) **Black-Litterman** (blends equilibrium market-cap implied returns $\\Pi = \\delta \\Sigma w_{\\text{mkt}}$ with investor views $P\\mu = Q + \\epsilon$ via Bayesian posterior!), (4) **Risk Parity** (equal risk contribution $w_i (\\Sigma w)_i = \\frac{\\sigma_p^2}{N}$ — ignores noisy $\\mu$ entirely!) or **HRP** (Hierarchical Risk Parity).

### 2. Performance & Risk-Adjusted Ratios
- **Sharpe Ratio (SR):** $\\text{SR} = \\frac{\\mathbb{E}[R_p - R_f]}{\\sigma_p}$ (annualize i.i.d. returns by $\\times \\sqrt{252}$; **autocorrelation** inflates naive annual SR — adjust via Lo 2002!).
- **Sortino Ratio:** Uses **downside deviation** only (doesn't penalize upside spikes!).
- **Information Ratio (IR):** $\\text{IR} = \\frac{\\mathbb{E}[R_p - R_b]}{\\text{Tracking Error}}$ (active skill per unit benchmark-relative risk!).
- **Calmar Ratio:** Annualized return / Max Drawdown.
- **Grinold's Fundamental Law of Active Management:**
  $$\\text{IR} \\approx \\text{IC} \\cdot \\sqrt{\\text{BR}} \\cdot \\text{TC}$$
  where **IC** = correlation of forecast vs realized returns (skill), **BR** = independent bets/year (breadth), **TC** = Transfer Coefficient (constraints/impact loss; 1 if unconstrained!). *(Small IC=0.05 across 1,000 independent bets gives IR=1.58!)*

### 3. CAPM, APT & Multi-Factor Models
- **CAPM:** $\\mathbb{E}[R_i] = r_f + \\beta_i (\\mathbb{E}[R_m] - r_f)$, where $\\beta_i = \\frac{\\text{Cov}(R_i, R_m)}{\\text{Var}(R_m)}$. Only **systematic** risk is priced; idiosyncratic variance diversifies away!
- **Fama-French 5-Factor + Momentum (Carhart):** Market (**MKT**), Size (**SMB**), Value (**HML**), Profitability (**RMW**), Investment (**CMA**), plus Momentum (**MOM**).
- **Factor Return Model (Barra):** $r = B f + \\epsilon \\implies \\Sigma = B F B^T + D$ (reduces estimating $\\frac{N(N+1)}{2}$ covariances on $N=3000$ stocks to tiny $K \\approx 50$ factor cov matrix $F$ + diagonal idiosyncratic $D$!).
- **Dollar-Neutral vs Beta-Neutral vs Factor-Neutral:** Dollar-neutral ($\\sum w_i = 0$) can still carry huge market beta if longs are high-beta tech and shorts are utilities! Neutralize via $B^T w = 0$.

### 4. Practical Alpha Research & Backtest Traps
- **Alpha Decay & Turnover:** Short-horizon signals decay rapidly -> net Sharpe after **slippage + market impact + borrow/financing** determines live viability!
- **Common Fatal Backtest Biases:** Lookahead bias (restated fundamentals, future universe!), **survivorship bias** (missing delisted/bankrupt tickers!), overfitting parameters, ignoring transaction costs/short-borrow fees, and overlapping-label leakage!`,
    references: [
      "Richard Grinold & Ronald Kahn — Active Portfolio Management (2nd Ed.)",
      "Black & Litterman — Global Portfolio Optimization (FAJ 1992)",
      "Marcos López de Prado — Advances in Financial Machine Learning (Ch. 7 & 11)",
    ],
  },
  "econometrics-time-series-arima-garch": {
    id: "econometrics-time-series-arima-garch",
    title: "Econometrics, Time Series (ARIMA/GARCH) & Cointegration",
    subtitle: "Gauss-Markov OLS, stationarity/ADF, ACF/PACF, ARIMA, GARCH & Engle-Granger/Johansen",
    markdown: `### 1. Classical Linear Regression (OLS) & Diagnostics
- **Gauss-Markov Assumptions (BLUE):** Linear in params, strict exogeneity $\\mathbb{E}[\\epsilon \\mid X] = 0$, no perfect multicollinearity, **homoskedasticity**, **no autocorrelation**.
- **Violations & Fixes:**
  | Violation | Symptom | Consequence | Fix |
  |---|---|---|---|
  | **Endogeneity** ($\\text{Cov}(X,\\epsilon) \\ne 0$) | Omitted var / simultaneity | **Biased & inconsistent $\\hat{\\beta}$!** | IV / 2SLS / DiD |
  | **Heteroskedasticity** | Non-constant residual variance | Unbiased $\\hat{\\beta}$, **wrong SEs / t-stats!** | **White / HC3 robust SEs** or WLS |
  | **Autocorrelation** | Residual corr (Durbin-Watson $\\ne 2$) | Wrong SEs (overstated t-stats!) | **Newey-West HAC SEs** or GLS/AR errors |
  | **Multicollinearity** | High **VIF > 5–10**, huge sign flips | Inflated $\\text{Var}(\\hat{\\beta})$ | Ridge/Lasso/PCA or drop redundant feature |
- **Frisch-Waugh-Lovell Theorem:** Multiple regression coeff $\\hat{\\beta}_1$ equals regressing *residualized $y$* on *residualized $x_1$* (after partialling out all other covariates!).
- **Spurious Regression (Granger-Newbold):** Regressing two independent random walks produces huge $R^2$ and fake $|t| \\gg 2$!

### 2. Stationarity, Unit Roots & Box-Jenkins ARIMA
- **Weak (Covariance) Stationarity:** Constant finite mean $\\mu$, constant finite variance $\\sigma^2$, autocovariance $\\gamma(h)$ depends **only on lag $h$**.
- **Prices vs Returns:** Asset prices $P_t$ are $I(1)$ (non-stationary random walk); log-returns $r_t = \\ln(P_t/P_{t-1})$ are approximately $I(0)$ stationary!
- **Unit Root Tests:** **ADF (Augmented Dickey-Fuller)** ($H_0$: unit root / non-stationary!) vs **KPSS** ($H_0$: stationary — run *both* to confirm!).
- **ACF vs PACF Signature Identification:**
  - **AR($p$):** ACF **decays exponentially/damped sine**; PACF **cuts off cleanly after lag $p$**! (Stationary iff all roots of $\\phi(z)=0$ lie *outside* unit circle.)
  - **MA($q$):** ACF **cuts off cleanly after lag $q$**; PACF **decays**! (Invertible iff roots of $\\theta(z)=0$ lie outside unit circle.)
  - **ARMA($p, q$):** Both decay!
  - **ARIMA($p, d, q$):** Difference $d$ times (\`(1-L)^d\`) until stationary.
- **Model Selection:** **BIC** penalizes complexity heavier than **AIC** ($k \\ln n$ vs $2k$ -> preferred to avoid overfitting lag orders). Check residuals are white noise (**Ljung-Box Q test**)!

### 3. Volatility Clustering & ARCH / GARCH Models
- **Stylized Facts of Returns:** Zero linear autocorrelation in $r_t$, **strong positive autocorrelation in $r_t^2$ / $|r_t|$** (volatility clustering!), leptokurtosis (fat tails), negative skewness (leverage effect!).
- **GARCH(1, 1) (Bollerslev 1986):**
  $$\\sigma_t^2 = \\omega + \\alpha r_{t-1}^2 + \\beta \\sigma_{t-1}^2, \\qquad \\omega > 0,\\; \\alpha, \\beta \\ge 0$$
  - **Stationarity Condition:** **$\\alpha + \\beta < 1$**!
  - **Unconditional Long-Run Variance:** $V_L = \\frac{\\omega}{1 - \\alpha - \\beta}$ (**$\\alpha + \\beta$** measures vol persistence; half-life $\\approx \\frac{\\ln 0.5}{\\ln(\\alpha + \\beta)}$!).
  - **Special Case — EWMA (RiskMetrics):** $\\omega = 0,\\; \\alpha = 1 - \\lambda,\\; \\beta = \\lambda \\approx 0.94$ (daily) -> IGARCH ($\\alpha+\\beta=1$, no mean reversion!).
  - **Asymmetric Variants:** **GJR-GARCH / EGARCH** capture leverage effect (negative return shocks raise vol *more* than positive shocks!).

### 4. Cointegration & Statistical Arbitrage (Pairs Trading)
- **Correlation $\\ne$ Cointegration!** Two drifting series can be 0.99 correlated yet diverge forever; **cointegrated** $I(1)$ series share a common stochastic trend so a linear combination $z_t = y_t - \\beta x_t$ is **$I(0)$ stationary**!
- **Engle-Granger (2-Step, 2 assets):** OLS regress $y$ on $x$, run **ADF test on residuals $\\hat{e}_t$** (using **MacKinnon stricter critical values** because $\\hat{\\beta}$ was estimated!).
- **Johansen Test ($> 2$ assets):** Vector Error Correction Model (**VECM**) rank test finding all independent cointegrating vectors!
- **Trading Spread:** Fit OU half-life $\\tau = -\\frac{\\ln 2}{\\theta}$ from $\\Delta z_t = -\\theta(z_{t-1} - \\mu)\\Delta t + \\epsilon_t$; check structural break risk (cointegration breaks on M&A/regime shifts!).`,
    references: [
      "Ruey S. Tsay — Analysis of Financial Time Series (3rd Ed.)",
      "James D. Hamilton — Time Series Analysis",
      "Rob Hyndman & George Athanasopoulos — Forecasting: Principles and Practice (Free Online)",
    ],
  },
  "risk-management-var-cvar-credit-basel": {
    id: "risk-management-var-cvar-credit-basel",
    title: "Risk Management (VaR/CVaR, Credit PD/LGD & Basel)",
    subtitle: "VaR vs Expected Shortfall coherence, Kupiec backtest, FRTB liquidity horizons & Merton credit",
    markdown: `### 1. VaR vs Expected Shortfall (CVaR) & Coherence
- **Value-at-Risk ($\\text{VaR}_\\alpha$):** Loss threshold not exceeded with probability $\\alpha$ (e.g. 99% 1-day VaR): $\\text{VaR}_\\alpha = \\inf\\{l : P(L > l) \\le 1 - \\alpha\\}$.
  - *Parametric (Variance-Covariance):* $\\text{VaR} = z_\\alpha \\sigma_p \\sqrt{T}$ (fails on **fat tails & non-linear options** unless Delta-Gamma!).
  - *Historical Simulation:* Empirical quantile (non-parametric, slow reaction to vol regime shifts unless vol-scaled / filtered historical sim!).
  - *Monte Carlo:* Captures non-linear exotics & correlation structures (slower, model risk!).
- **Why VaR Fails (Artzner et al. 4 Coherence Axioms):**
  1. Monotonicity, 2. Translation Invariance, 3. Positive Homogeneity, **4. Subadditivity: $\\rho(X + Y) \\le \\rho(X) + \\rho(Y)$**.
  - **VaR VIOLATES Subadditivity** on skewed/credit/binary portfolios (diversification can *raise* VaR!) AND is **completely blind to tail severity** beyond the cutoff!
- **Expected Shortfall (CVaR / ES):** Average loss *given* loss exceeds VaR:
  $$\\text{ES}_\\alpha = \\mathbb{E}[L \\mid L \\ge \\text{VaR}_\\alpha] = \\frac{1}{1 - \\alpha} \\int_\\alpha^1 \\text{VaR}_u\\,du$$
  **Strictly Coherent** (satisfies all 4 axioms, convex for optimization!). For Gaussian loss: $\\text{ES}_\\alpha = \\sigma \\frac{\\phi(z_\\alpha)}{1 - \\alpha}$.

### 2. VaR Backtesting (Kupiec & Christoffersen)
- **Kupiec POF Test (Unconditional Coverage):** Count exceedances $x$ over $N$ days vs expected $p N$ ($p = 1 - \\alpha$): likelihood ratio $LR_{\\text{POF}} \\sim \\chi^2_1$.
- **Christoffersen Test (Conditional Coverage):** Also tests **independence** — catches *clustered* consecutive breaches during crises!
- **Basel Traffic Light (250 trading days, 99% VaR):** Green (0–4 breaches), Yellow (5–9 breaches, multiplier hikes), Red ($\\ge 10$ breaches, model failure!).

### 3. Basel III / FRTB Expected Shortfall Framework
Replaces old 10-day 99% VaR with **97.5% Expected Shortfall** calibrated to stressed periods, incorporating **five liquidity horizons ($LH \\in \\{10, 20, 40, 60, 120\\}$ days)** via the cascade formula:
$$\\text{ES} = \\sqrt{\\text{ES}_T(P)^2 + \\sum_{j \\in \\{20,40,60,120\\}} \\left(\\text{ES}_T(P, j) \\sqrt{\\frac{LH_j - LH_{j-1}}{T}}\\right)^2}, \\qquad T = 10\\text{ days}$$
- Incremental window lengths: \`10\` (base), \`10\` (10->20), \`20\` (20->40), \`20\` (40->60), \`60\` (60->120) — scaling 120-day illiquid factors up by $\\sqrt{120/10} \\approx 3.46\\times$!
- Desk-level eligibility requires **P&L Attribution (PLA)** + **backtesting**; non-modellable risk factors (**NMRF**) incur stressed add-on capital!

### 4. Credit Risk, Copulas & Counterparty Exposure (XVA)
- **Expected Loss:** $\\text{EL} = \\text{PD} \\times \\text{LGD} \\times \\text{EAD}$ (pricing uses *risk-neutral* PD; capital uses *physical* PD!).
- **Merton Structural Model (1974):** Firm equity = European **Call option** on firm assets $V_T$ struck at debt face value $D$: $E_0 = V_0 N(d_1) - D e^{-rT} N(d_2)$; default prob $= N(-d_2)$ (**distance-to-default**!).
- **Copulas (Sklar's Theorem):** Separates marginal distributions from dependence structure $F(x_1, \\dots, x_d) = C(F_1(x_1), \\dots, F_d(x_d))$.
  - **Gaussian Copula Trap (2008 CDO crisis!):** **Zero asymptotic tail dependence** ($\\lambda_U = \\lambda_L = 0$ for $\\rho < 1$) — grossly underprices joint systemic defaults! Use **Student-$t$ / Clayton** copulas for lower-tail co-crash!
- **CVA / Wrong-Way Risk:** $\\text{CVA} \\approx (1 - R) \\int \\text{EE}^*(t)\\,d\\text{PD}(t)$ (discounted expected positive exposure times default prob). **Wrong-way risk:** exposure spikes *precisely when* counterparty default probability rises (e.g., selling put on own stock / sovereign CDS)!`,
    references: [
      "John C. Hull — Risk Management and Financial Institutions (6th Ed.)",
      "Alexander McNeil, Rüdiger Frey & Paul Embrechts — Quantitative Risk Management",
      "BCBS — Minimum Capital Requirements for Market Risk (FRTB, BIS)",
    ],
  },
};
