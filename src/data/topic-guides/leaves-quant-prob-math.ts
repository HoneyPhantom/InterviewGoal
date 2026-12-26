import type { TopicGuide } from "./types";

export const LEAVES_QUANT_PROB_MATH_GUIDES: Record<string, TopicGuide> = {
  "probability-theory-limit-theorems-markov": {
    id: "probability-theory-limit-theorems-markov",
    title: "Probability Theory, LLN/CLT & Markov Chains",
    subtitle: "Measure foundations, conditional expectation, tower law, LLN/CLT & Markov chains",
    markdown: `### 1. Core Axioms, Conditional Probability & Independence
- **Kolmogorov Axioms:** $P(A) \\ge 0$, $P(\\Omega) = 1$, countable additivity on disjoint events.
- **Bayes' Rule:** $P(A \\mid B) = \\frac{P(B \\mid A) P(A)}{\\sum_i P(B \\mid A_i) P(A_i)}$. **Base-rate fallacy** is a top interview trap!
- **Inclusion-Exclusion:** $P(\\bigcup_{i=1}^n A_i) = \\sum P(A_i) - \\sum P(A_i A_j) + \\cdots + (-1)^{n-1} P(\\bigcap A_i)$. (Derangements: $P \\to 1/e \\approx 0.3679$!)
- **Pairwise vs Mutual Independence:** Pairwise independence does **NOT** imply mutual independence (classic XOR coin flips: $X, Y \\perp$, $Z = X \\oplus Y$!).
- **Zero Correlation vs Independence:** $X \\perp Y \\implies \\text{Cov}(X, Y) = 0$; converse **FALSE** (e.g., $X \\sim \\mathcal{N}(0,1),\\; Y = X^2$).

### 2. Expectation, Variance, Tower Law & Key Inequalities
- **Linearity of Expectation:** $\\mathbb{E}[\\sum X_i] = \\sum \\mathbb{E}[X_i]$ holds **always, even when dependent!** (Indicator random variables solve coupon collector, fixed points, records!)
- **Tower Property (Law of Iterated Expectation):** $\\mathbb{E}[\\mathbb{E}[X \\mid Y]] = \\mathbb{E}[X]$.
- **Law of Total Variance (Eve's Law):**
  $$\\text{Var}(X) = \\mathbb{E}[\\text{Var}(X \\mid Y)] + \\text{Var}(\\mathbb{E}[X \\mid Y])$$
- **Tail & Concentration Bounds:**
  - *Markov:* $P(X \\ge a) \\le \\frac{\\mathbb{E}[X]}{a}$ ($X \\ge 0$).
  - *Chebyshev:* $P(|X - \\mu| \\ge k\\sigma) \\le \\frac{1}{k^2}$.
  - *Chernoff / Hoeffding:* Exponential tail decay for bounded/sub-Gaussian independent sums: $P(\\bar{X} - \\mu \\ge t) \\le \\exp\\left(-\\frac{2nt^2}{(b-a)^2}\\right)$.
  - *Jensen's Inequality:* For convex $\\phi$: $\\phi(\\mathbb{E}[X]) \\le \\mathbb{E}[\\phi(X)]$ (e.g., $\\mathbb{E}[e^X] \\ge e^{\\mathbb{E}[X]}$, $\\mathbb{E}[1/X] \\ge 1/\\mathbb{E}[X]$ for $X>0$, convexity drag of volatility!).
  - *Cauchy-Schwarz:* $|\\mathbb{E}[XY]| \\le \\sqrt{\\mathbb{E}[X^2]\\mathbb{E}[Y^2]}$ (implies $|\\rho| \\le 1$).

### 3. Essential Distributions & Order Statistics
| Distribution | Mean / Variance | Memoryless / Key Property |
|---|---|---|
| **Binomial($n,p$)** | $np,\\; np(1-p)$ | Sum of $n$ Bernoulli($p$); $\\to$ Poisson if $np=\\lambda$ |
| **Geometric($p$)** (trials to 1st success) | $1/p,\\; (1-p)/p^2$ | Discrete **memoryless** |
| **Poisson($\\lambda$)** | $\\lambda,\\; \\lambda$ | Additive; inter-arrivals are $\\text{Exp}(\\lambda)$! |
| **Exponential($\\lambda$)** | $1/\\lambda,\\; 1/\\lambda^2$ | Continuous **memoryless**; $\\min(\\text{Exp}(\\lambda_i)) \\sim \\text{Exp}(\\sum \\lambda_i)$ |
| **Gamma($\\alpha, \\beta$)** | $\\alpha/\\beta,\\; \\alpha/\\beta^2$ | Sum of $k$ iid $\\text{Exp}(\\beta)$ is $\\text{Gamma}(k, \\beta)$ |
| **Beta($\\alpha, \\beta$)** | $\\frac{\\alpha}{\\alpha+\\beta}$ | Conjugate prior for Binomial; order stats of $U(0,1)$! |
| **Log-Normal($\\mu, \\sigma^2$)** | $e^{\\mu + \\sigma^2/2}$ | $\\text{Var} = (e^{\\sigma^2}-1)e^{2\\mu + \\sigma^2}$ |

- **Uniform Order Statistics ($U_{(1)} < \\cdots < U_{(n)}$ iid $U(0,1)$):** $U_{(k)} \\sim \\text{Beta}(k, n - k + 1)$, so **$\\mathbb{E}[U_{(k)}] = \\frac{k}{n + 1}$**! (Splits $[0,1]$ into $n+1$ exchangeable gaps!)

### 4. Convergence Modes & Limit Theorems
- **Strength Hierarchy:** Almost Sure ($\\xrightarrow{a.s.}$) / $L^p$ ($\\xrightarrow{L^p}$) $\\implies$ In Probability ($\\xrightarrow{P}$) $\\implies$ In Distribution ($\\xrightarrow{d}$). (Converse only holds for convergence in distribution to a constant, or via subsequences / dominated convergence.)
- **WLLN vs SLLN:** $\\bar{X}_n \\xrightarrow{P} \\mu$ (WLLN, finite variance suffices) vs $\\bar{X}_n \\xrightarrow{a.s.} \\mu$ (SLLN, finite $\\mathbb{E}[|X|]$ suffices!).
- **Central Limit Theorem (CLT):** $\\frac{\\sqrt{n}(\\bar{X}_n - \\mu)}{\\sigma} \\xrightarrow{d} \\mathcal{N}(0, 1)$ (Berry-Esseen bounds convergence rate at $O(1/\\sqrt{n})$). Fails for heavy tails without finite variance (e.g., **Cauchy** — sample mean has same distribution as single draw!).
- **Delta Method:** If $\\sqrt{n}(\\hat{\\theta} - \\theta) \\xrightarrow{d} \\mathcal{N}(0, \\sigma^2)$, then $\\sqrt{n}(g(\\hat{\\theta}) - g(\\theta)) \\xrightarrow{d} \\mathcal{N}(0, [g'(\\theta)]^2 \\sigma^2)$.
- **Borel-Cantelli Lemmas:** (1) $\\sum P(A_n) < \\infty \\implies P(A_n \\text{ i.o.}) = 0$. (2) Independent $A_n$ & $\\sum P(A_n) = \\infty \\implies P(A_n \\text{ i.o.}) = 1$.

### 5. Markov Chains (Discrete & Continuous Time)
- **Markov Property:** $P(X_{n+1} = j \\mid X_n = i, \\dots) = P_{ij}$.
- **Classification:** *Irreducible* (every state reaches every other), *Aperiodic* ($\\gcd\\{n: P_{ii}^{(n)} > 0\\} = 1$; a self-loop makes a class aperiodic!).
- **Stationary Distribution ($\\pi$):** $\\pi P = \\pi,\\; \\sum \\pi_i = 1$. **Unique & limiting** ($\\lim P^n_{ij} = \\pi_j$) when finite chain is **irreducible + aperiodic** (positive recurrent for infinite chains). Mean return time: **$\\mathbb{E}[T_i^+] = 1/\\pi_i$**!
- **Detailed Balance (Reversibility):** $\\pi_i P_{ij} = \\pi_j P_{ji}$ implies $\\pi$ is stationary (basis of Metropolis-Hastings MCMC!).
- **Absorbing Chains ($P = \\begin{pmatrix} Q & R \\\\ 0 & I \\end{pmatrix}$):** Fundamental matrix **$N = (I - Q)^{-1}$** gives expected visits before absorption; expected steps to absorption $= N\\mathbf{1}$; absorption probabilities $= NR$!
- **First-Step Analysis:** Set up linear equations conditioning on step 1 (solves Gambler's Ruin, pattern waiting times, expected dice throws cleanly!).`,
    references: [
      "Joseph Blitzstein & Jessica Hwang — Introduction to Probability (Harvard Stat 110)",
      "Sheldon Ross — Introduction to Probability Models (12th Ed.)",
      "Rick Durrett — Probability: Theory and Examples",
    ],
  },
  "applied-statistics-mle-bayesian-testing": {
    id: "applied-statistics-mle-bayesian-testing",
    title: "Applied Statistics, MLE, Bayesian & Hypothesis Tests",
    subtitle: "Bias-variance, MLE/Fisher/Cramér-Rao, conjugate priors, p-values, FDR & power",
    markdown: `### 1. Estimators, Bias-Variance & Consistency
- **Bias & MSE:** $\\text{Bias}(\\hat{\\theta}) = \\mathbb{E}[\\hat{\\theta}] - \\theta$, **$\\text{MSE}(\\hat{\\theta}) = \\text{Var}(\\hat{\\theta}) + [\\text{Bias}(\\hat{\\theta})]^2$**.
- **Consistency:** $\\hat{\\theta}_n \\xrightarrow{P} \\theta$ (unbiasedness is neither necessary nor sufficient for consistency!).
- **Bessel's Correction:** Sample variance uses $n - 1$ because subtracting $\\bar{X}$ consumes 1 degree of freedom: $\\mathbb{E}[\\sum (X_i - \\bar{X})^2] = (n - 1)\\sigma^2$. (Note: sample std $s = \\sqrt{s^2}$ is still slightly *downward biased* by Jensen's inequality!)

### 2. MLE, Method of Moments, Fisher Info & Cramér-Rao
- **Maximum Likelihood (MLE):** $\\hat{\\theta}_{\\text{MLE}} = \\arg\\max_\\theta \\sum_i \\ln f(x_i; \\theta)$.
  - **Properties:** Consistent, **invariance** ($\\widehat{g(\\theta)} = g(\\hat{\\theta})$!), **asymptotically normal** ($\\sqrt{n}(\\hat{\\theta} - \\theta) \\xrightarrow{d} \\mathcal{N}(0, I(\\theta)^{-1})$), **asymptotically efficient** (achieves CRLB!).
  - *Boundary Traps:* Uniform$[0, \\theta]$ -> $\\hat{\\theta}_{\\text{MLE}} = \\max X_i$ (biased downward; unbiased is $\\frac{n+1}{n}\\max X_i$, NOT asymptotically normal!).
- **Fisher Information:** $I(\\theta) = \\mathbb{E}\\left[\\left(\\frac{\\partial \\ln f}{\\partial \\theta}\\right)^2\\right] = -\\mathbb{E}\\left[\\frac{\\partial^2 \\ln f}{\\partial \\theta^2}\\right]$ (under regularity conditions).
- **Cramér-Rao Lower Bound (CRLB):** For any unbiased estimator $\\hat{\\theta}$:
  $$\\text{Var}(\\hat{\\theta}) \\ge \\frac{1}{n I(\\theta)}$$
- **Sufficiency (Factorization Theorem):** $T(X)$ is sufficient for $\\theta$ iff $f(x; \\theta) = g(T(x), \\theta) h(x)$ (**Rao-Blackwell:** conditioning any estimator on sufficient $T$ reduces variance!).

### 3. Bayesian Inference & Conjugate Priors
- **Posterior:** $p(\\theta \\mid D) \\propto p(D \\mid \\theta) p(\\theta)$. **MAP** = posterior mode (= regularized MLE: Gaussian prior $\\leftrightarrow L_2$ Ridge; Laplace prior $\\leftrightarrow L_1$ Lasso!).
- **Conjugate Pairs:**
  | Likelihood | Prior | Posterior |
  |---|---|---|
  | Binomial($n, p$) | Beta($\\alpha, \\beta$) | Beta($\\alpha + k,\\; \\beta + n - k$) |
  | Poisson($\\lambda$) | Gamma($\\alpha, \\beta$) | Gamma($\\alpha + \\sum x_i,\\; \\beta + n$) |
  | Normal($\\mu, \\sigma^2$ known) | Normal($\\mu_0, \\tau_0^2$) | Precision-weighted avg: $\\frac{\\mu_0/\\tau_0^2 + n\\bar{x}/\\sigma^2}{1/\\tau_0^2 + n/\\sigma^2}$ |
  | Normal($\\mu$ known, $\\tau=1/\\sigma^2$) | Gamma($\\alpha, \\beta$) | Gamma($\\alpha + n/2,\\; \\beta + \\frac{1}{2}\\sum(x_i-\\mu)^2$) |
- **Frequentist CI vs Bayesian Credible Interval:** 95% CI means the *procedure* captures fixed $\\theta$ in 95% of repeated samples — **NOT** "$P(\\theta \\in [a,b]) = 0.95$"!

### 4. Hypothesis Testing, Errors, Power & Multiple Testing
- **Errors:** **Type I ($\\alpha$)** = false positive (reject true $H_0$); **Type II ($\\beta$)** = false negative. **Power $= 1 - \\beta$**.
- **p-value Definition:** Probability of observing a test statistic *at least as extreme* as observed **assuming $H_0$ is true** — **NOT** $P(H_0 \\text{ is true} \\mid \\text{data})$! Under true $H_0$, $p \\sim U(0, 1)$.
- **Sample Size (Two-Sample Means):** $n \\approx \\frac{2(z_{1-\\alpha/2} + z_{1-\\beta})^2 \\sigma^2}{\\delta^2}$ (**quadrupling sample size halves std error!**).
- **Key Parametric vs Non-Parametric Tests:**
  - *z-test / Welch's t-test* (prefer **Welch** over Student's t — no equal-variance assumption!).
  - *Chi-square:* Goodness-of-fit / independence in contingency tables.
  - *Likelihood Ratio Test (Wilks):* $-2 \\ln \\Lambda \\xrightarrow{d} \\chi^2_{\\Delta \\text{df}}$ (nested models).
  - *Mann-Whitney U / Wilcoxon:* Rank-based non-parametric location test.
  - *Kolmogorov-Smirnov (KS):* Max CDF distance $\\sup_x |F_n(x) - F(x)|$ (distribution shape test).
- **Multiple Testing / Backtest Overfitting (Quant Critical!):**
  - Testing $M = 100$ noise alphas at $\\alpha = 0.05$ expects **5 false discoveries** ($P(\\ge 1 \\text{ FP}) = 1 - 0.95^{100} = 99.4\\%$).
  - *Bonferroni (FWER):* Threshold $\\alpha / M$ (conservative!).
  - *Benjamini-Hochberg (FDR):* Controls expected fraction of false discoveries among rejections; **Deflated Sharpe Ratio (DSR)** adjusts for multiple trials, skewness & kurtosis!`,
    references: [
      "George Casella & Roger Berger — Statistical Inference (2nd Ed.)",
      "Larry Wasserman — All of Statistics",
      "Bailey & López de Prado — The Deflated Sharpe Ratio (JPM 2014)",
    ],
  },
  "quant-brainteasers-expected-value-games": {
    id: "quant-brainteasers-expected-value-games",
    title: "Quant BrainTeasers, Expected Value & Betting Games",
    subtitle: "Martingale stopping, coin waiting times, optimal stopping, symmetry & Kelly growth",
    markdown: `### 1. Core Solver Playbook (First 30 Seconds)
Always identify which weapon collapses the problem in 3 lines:
1. **Linearity of Expectation + Indicators** (avoid joint distributions!)
2. **Symmetry / Exchangeability** (every card/position/ball equally likely!)
3. **First-Step Recursion / State Machine** (coin sequences, random walks, absorption!)
4. **Martingale + Optional Stopping Theorem (OST)** (Gambler's Ruin, hitting times, fair betting!)
5. **Backward Induction (Bellman Equation)** (die rerolls, secretary problem, trading games!)

### 2. Coin Sequence Waiting Times (HT vs HH & Conway's Algorithm)
- **Expected tosses for \`HT\` = 4 vs \`HH\` = 6!**
  - Why? After seeing \`H\` in \`HT\`, rolling \`H\` keeps you at 1 match (progress preserved!). After \`H\` in \`HH\`, rolling \`T\` **resets you to 0**!
- **Wait — Head-to-Head (\`HT\` vs \`HH\` race):** Even though $E[T_{HH}] > E[T_{HT}]$, **\`P(HH before HT) = 1/2\`**! (Once first \`H\` arrives, next flip decides \`HH\` vs \`HT\` immediately with 50/50!)
- **Penney's Game (Non-Transitive 3-Coin Patterns!):** Player B picks a counter-pattern to beat A with probability $\\ge 2/3$ (recipe: take middle bit inverted, prepend to A's first 2 bits!).
- **Conway's Leading Number Formula:** For pattern $S$ of length $k$, compute binary overlap code $c(S,S) = \\sum_{i=1}^k 2^{i-1} \\mathbf{1}[\\text{prefix}_i = \\text{suffix}_i]$. Expected time $= 2 \\cdot c(S,S)$ (for $p=0.5$): \`HH\` = $2(2+1) = 6$, \`HT\` = $2(2+0) = 4$, \`HTH\` = $2(4+1) = 10$!

### 3. Martingales & Optional Stopping Theorem (OST)
- **Gambler's Ruin (start $a$, targets $0$ or $N$, fair coin $p=1/2$):**
  - $X_n$ is a martingale $\\implies P(\\text{hit } N) = \\frac{a}{N}$.
  - $X_n^2 - n$ is a martingale $\\implies \\mathbb{E}[T] = a(N - a)$!
- **Biased Coin ($p \\ne 1/2$, $r = q/p = (1-p)/p$):**
  - $r^{X_n}$ is a martingale $\\implies P(\\text{hit } N) = \\frac{1 - r^a}{1 - r^N}$.
  - Wald's Identity $\\mathbb{E}[X_T] = a + (p-q)\\mathbb{E}[T] \\implies \\mathbb{E}[T] = \\frac{N \\cdot P(\\text{hit } N) - a}{p - q}$.
- **OST Caution (Doubling / St. Petersburg Trap):** Martingale betting ($1, 2, 4, 8, \\dots$) guarantees $+1$ **only with infinite wealth & unbounded time** — OST fails because $X_T$ is NOT uniformly integrable ($\\mathbb{E}[T] = \\infty$)!

### 4. Classic Optimal Stopping Problems
- **Die Reroll Game (100-sided die, pay $c$ to reroll):** Stop iff roll $x \\ge V - c$. At integer cutoff $t$: expected one-step improvement above $t$ $\\le c$:
  $$\\frac{1}{100} \\sum_{x=t+1}^{100} (x - t) = \\frac{(100 - t)(101 - t)}{200} \\le c$$
  Solve quadratic for $t$, then plug into Bellman equation $V = \\frac{1}{100}\\sum_{x=t+1}^{100} x + \\frac{t}{100}(V - c)$!
- **Multi-Roll Finite Horizon ($n$ rolls left, free reroll):** Backward induction $V_1 = 3.5$, $V_2 = \\frac{4+5+6}{6} + \\frac{3}{6}(3.5) = 4.25$, $V_3 = \\frac{5+6}{6} + \\frac{4}{6}(4.25) = 4.67$!
- **Secretary Problem ($N$ applicants):** Reject first $\\approx N/e$ (**36.8%**), then pick first candidate better than everyone seen so far -> win probability **$\\to 1/e \\approx 36.8\\%$**!

### 5. Kelly Criterion & Trading Game Intuition
- **Binary Bet (win $b$ per $1$ risked with prob $p$, lose $1$ with prob $q = 1-p$):** Maximize $\\mathbb{E}[\\ln(1 + f R)]$:
  $$f^* = \\frac{bp - q}{b} = \\frac{\\text{edge}}{\\text{odds}}$$
  (Even odds $b=1$: $f^* = p - q = 2p - 1$!)
- **Continuous Return (mean $\\mu$, risk-free $r$, variance $\\sigma^2$):**
  $$f^* = \\frac{\\mu - r}{\\sigma^2}, \\qquad g(f^*) = r + \\frac{1}{2}\\left(\\frac{\\mu - r}{\\sigma}\\right)^2 = r + \\frac{\\text{SR}^2}{2}$$
- **Half-Kelly Trade-Off:** Betting $\\frac{1}{2} f^*$ achieves **75%** of max log-growth rate with **only 25%** of the variance (and far lower drawdown risk against parameter estimation error!).
- **Mental-Math Sanity Checks:** Always verify boundary cases ($p=0.5, N=2$), symmetry bounds, and trivial lower bounds before quoting your final number!`,
    references: [
      "Xinfeng Zhou — A Practical Guide to Quantitative Finance Interviews (Green Book)",
      "Mark Joshi — Quant Job Interview Questions and Answers",
      "Edward Thorp — The Kelly Criterion in Blackjack, Sports Betting, and the Stock Market",
    ],
  },
  "linear-algebra-eigen-svd-cholesky-pca": {
    id: "linear-algebra-eigen-svd-cholesky-pca",
    title: "Linear Algebra, Eigenvalues, SVD, Cholesky & PCA",
    subtitle: "Spectral theorem, SVD conditioning, Cholesky LL^T, PSD shrinkage, PCA & QR",
    markdown: `### 1. Vector Spaces, Rank & Fundamental Subspaces
- **Rank-Nullity Theorem:** For $A \\in \\mathbb{R}^{m \\times n}$: $\\text{rank}(A) + \\text{nullity}(A) = n$.
- **Four Fundamental Subspaces (Strang):**
  - $\\text{Row}(A) \\perp \\text{Null}(A)$ in $\\mathbb{R}^n$
  - $\\text{Col}(A) \\perp \\text{Null}(A^T)$ in $\\mathbb{R}^m$
- **OLS Normal Equations & Projection Matrix:** $P = X(X^T X)^{-1} X^T$ is symmetric & idempotent ($P^2 = P$), projecting $y$ onto $\\text{Col}(X)$; **Hat Matrix** diagonal $h_{ii}$ measures leverage; residuals $(I - P)y \\perp \\text{Col}(X)$.
- **Never Form $(X^T X)^{-1}$ Directly!** Squares the condition number $\\kappa(X^T X) = \\kappa(X)^2$! Solve via **QR decomposition** or **SVD**!

### 2. Eigenvalues, Spectral Theorem & Positive Definite Matrices
- **Characteristic:** $\\det(A - \\lambda I) = 0$; $\\sum \\lambda_i = \\text{tr}(A)$; $\\prod \\lambda_i = \\det(A)$.
- **Spectral Theorem (Real Symmetric $A = A^T$):** All eigenvalues are **real**, eigenvectors for distinct $\\lambda$ are **orthogonal**, and $A = Q \\Lambda Q^T$ ($Q^T Q = I$).
- **Positive Definite (PD) / PSD ($x^T A x > 0$ / $\\ge 0$ for $x \\ne 0$):**
  - Equivalent tests: (1) all eigenvalues $> 0$ ($\\ge 0$), (2) all leading principal minors $> 0$ (Sylvester's criterion, PD), (3) admits unique **Cholesky** $A = L L^T$ (PD), (4) Gram matrix $B^T B$ is always PSD!
- **Valid Correlation Matrix Test:** Symmetric, unit diagonal, all eigenvalues $\\ge 0$ (for 3 assets with equal pairwise $\\rho$: **$\\rho \\ge -1/2$**! General $n$: **$\\rho \\ge -1/(n-1)$**!).

### 3. Essential Matrix Factorizations Compared
| Decomposition | Applies To | Form | Cost | Primary Quant / SWE Use |
|---|---|---|---|---|
| **Cholesky** | Symmetric **PD** | $A = L L^T$ | $\\frac{1}{3} n^3$ | **Generating correlated Brownian paths** ($Z_{\\text{corr}} = L Z$), fast SPD solves |
| **LU (+ Pivoting)** | Square general | $PA = LU$ | $\\frac{2}{3} n^3$ | General linear solves, determinant |
| **QR (Householder)** | General $m \\times n$ | $A = QR$ | $2mn^2 - \\frac{2}{3}n^3$ | Numerically stable OLS regression |
| **Eigendecomposition** | Symmetric / Diag | $A = Q \\Lambda Q^T$ | $O(n^3)$ | Covariance spectra, Markov steady states |
| **SVD** | **Any $m \\times n$** | $A = U \\Sigma V^T$ | $O(\\min(m^2n, mn^2))$ | Pseudoinverse $V\\Sigma^+ U^T$, PCA, low-rank compression, conditioning |

- **Condition Number:** $\\kappa_2(A) = \\frac{\\sigma_{\\max}(A)}{\\sigma_{\\min}(A)}$ (measures relative sensitivity of $Ax=b$ to perturbations; $\\kappa \\approx 10^k$ loses ~$k$ decimal digits in float64!).
- **Correlated Normals via Cholesky:** Given $Z \\sim \\mathcal{N}(0, I)$, compute $L L^T = \\Sigma$, then $X = LZ \\implies \\text{Cov}(X) = L I L^T = \\Sigma$! (If $\\Sigma$ is nearly singular / PSD from noisy estimation, use eigenvalue clipping or Higham nearest correlation matrix.)
- **Sherman-Morrison-Woodbury Formula:** Rank-$k$ inverse update without $O(n^3)$ recomputation:
  $$(A + UCV)^{-1} = A^{-1} - A^{-1} U (C^{-1} + V A^{-1} U)^{-1} V A^{-1}$$

### 4. PCA (Principal Component Analysis) & Covariance Shrinkage
- **Derivation:** Center data $X_c$; covariance $\\hat{\\Sigma} = \\frac{1}{n-1} X_c^T X_c$. Top $k$ right singular vectors $V_k$ of $X_c$ (= top eigenvectors of $\\hat{\\Sigma}$) **maximize captured variance** $\\sum_{i=1}^k \\lambda_i$ AND **minimize rank-$k$ Frobenius reconstruction error** (Eckart-Young-Mirsky Theorem!).
- **Always Standardize** when features have different units/scales (otherwise PCA chases whichever unit has the largest variance!).
- **Quant Fixed-Income PCA:** Yield-curve movements decompose ~90–98% into PC1 (**Level** / parallel shift), PC2 (**Slope** / twist), PC3 (**Curvature** / butterfly)!
- **Curse of Dimensionality & Marchenko-Pastur Law (RMT):** When $p/n$ is non-trivial ($p$ assets, $n$ days), empirical sample covariance eigenvalues spread out severely (small $\\lambda$ severely **underestimated**, inverting $\\hat{\\Sigma}^{-1}$ blows up Markowitz weights!).
  - **Fix — Ledoit-Wolf Shrinkage:** $\\Sigma_{\\text{shrunk}} = (1 - \\delta) \\hat{\\Sigma} + \\delta F$ (target $F$ = scaled identity or constant-correlation matrix) or RMT eigenvalue clipping!`,
    references: [
      "Gilbert Strang — Introduction to Linear Algebra (6th Ed.)",
      "Lloyd N. Trefethen & David Bau — Numerical Linear Algebra",
      "Ledoit & Wolf — Honey, I Shrunk the Sample Covariance Matrix (JPM 2004)",
    ],
  },
};
