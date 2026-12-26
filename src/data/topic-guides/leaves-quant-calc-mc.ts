import type { TopicGuide } from "./types";

export const LEAVES_QUANT_CALC_MC_GUIDES: Record<string, TopicGuide> = {
  "calculus-taylor-odes-pdes": {
    id: "calculus-taylor-odes-pdes",
    title: "Calculus, Taylor Series, ODEs & Financial PDEs",
    subtitle: "Multivariate gradients/Hessians, Taylor expansions, heat equation & Crank-Nicolson",
    markdown: `### 1. Single & Multivariate Calculus Essentials
- **Taylor Expansion (2nd Order Multivariate):**
  $$f(x + \\Delta x) = f(x) + \\nabla f(x)^T \\Delta x + \\frac{1}{2} \\Delta x^T H_f(x) \\Delta x + O(\\|\\Delta x\\|^3)$$
  - **Direct Quant Link (Option P&L Attribution):** $\\Delta V \\approx \\Theta \\Delta t + \\Delta \\cdot \\Delta S + \\frac{1}{2} \\Gamma (\\Delta S)^2 + \\nu \\Delta \\sigma + \\rho \\Delta r$!
- **Critical Point Classification (Hessian $H$):**
  - All eigenvalues $> 0$ (PD) -> local min; all $< 0$ (ND) -> local max; mixed signs -> saddle point!
- **Leibniz Integral Rule (Differentiating Under the Integral Sign):**
  $$\\frac{d}{dx} \\int_{a(x)}^{b(x)} f(x, t)\\,dt = f(x, b(x)) b'(x) - f(x, a(x)) a'(x) + \\int_{a(x)}^{b(x)} \\frac{\\partial f}{\\partial x}\\,dt$$
- **Fundamental Series:** $e^x = \\sum x^n/n!$, $\\ln(1+x) = x - x^2/2 + x^3/3 - \\cdots$ (convexity drag!), $(1+x)^\\alpha \\approx 1 + \\alpha x + \\frac{\\alpha(\\alpha-1)}{2}x^2$, $\\int_{-\\infty}^\\infty e^{-x^2/2}dx = \\sqrt{2\\pi}$!
- **L'Hôpital's Rule & Integration by Parts:** $\\int u\\,dv = uv - \\int v\\,du$ (key for computing option expectations and moment generating functions!).
- **Change of Variables (Jacobian):** $f_{Y}(y) = f_X(g^{-1}(y)) |\\det J_{g^{-1}}(y)|$.

### 2. Ordinary Differential Equations (ODEs)
- **First-Order Linear ODE:** $y' + p(t)y = q(t)$ solved via integrating factor $\\mu(t) = e^{\\int p(t)dt}$.
- **Separable & Bernoulli / Riccati:** Vasicek/CIR/Heston affine characteristic functions reduce to **Riccati ODEs**!
- **Numerical ODE Solvers:**
  - *Forward Euler:* $y_{n+1} = y_n + h f(t_n, y_n)$ — explicit, $O(h)$ global error, conditionally stable.
  - *Backward Euler:* Implicit, $O(h)$, unconditionally A-stable for stiff systems.
  - *Runge-Kutta 4 (RK4):* $O(h^4)$ global error — workhorse for smooth non-stiff ODEs.

### 3. PDE Classification & Transforming Black-Scholes to the Heat Equation
Second-order linear PDE $A u_{xx} + 2B u_{xy} + C u_{yy} + \\cdots = 0$:
- **Parabolic** ($B^2 - AC = 0$): **Heat / Diffusion / Black-Scholes PDE**!
- **Elliptic** ($B^2 - AC < 0$): Laplace / Poisson steady-state.
- **Hyperbolic** ($B^2 - AC > 0$): Wave equation.

**BSM -> 1D Heat Equation Reduction:**
Substitute $x = \\ln(S/K)$, $\\tau = \\frac{1}{2}\\sigma^2 (T - t)$, $k = \\frac{2r}{\\sigma^2}$, and $V = K e^{-\\frac{1}{2}(k-1)x - \\frac{1}{4}(k+1)^2 \\tau} u(x, \\tau)$ -> yields exact canonical heat equation:
$$\\frac{\\partial u}{\\partial \\tau} = \\frac{\\partial^2 u}{\\partial x^2}$$

### 4. Finite Difference Methods (FDM) for Pricing PDEs
| Scheme | Implicit/Explicit | Truncation Error | Stability Condition | Cost / Step |
|---|---|---|---|---|
| **Explicit (FTCS)** | Explicit | $O(\\Delta \\tau, \\Delta x^2)$ | **Conditional:** $\\nu = \\frac{\\Delta \\tau}{\\Delta x^2} \\le \\frac{1}{2}$ (blows up otherwise!) | $O(M)$ |
| **Fully Implicit (BTCS)** | Implicit (tridiagonal) | $O(\\Delta \\tau, \\Delta x^2)$ | **Unconditionally stable** | $O(M)$ Thomas algo! |
| **Crank-Nicolson (CN)** | Avg (50/50) | **$O(\\Delta \\tau^2, \\Delta x^2)$** | Unconditionally stable (**can oscillate** at non-smooth payoff kink!) | $O(M)$ Thomas algo! |

- **Rannacher Smoothing (Interview Gold!):** Crank-Nicolson suffers spurious oscillations near the strike kink $K$ (or barrier discontinuity). Fix by taking **2–4 half-steps of Fully Implicit Euler** immediately after maturity, then switching to CN!
- **American Options (Free Boundary Problem):** Solved at each backward time step via **PSOR (Projected Successive Over-Relaxation)** enforcing early-exercise constraint $V_i^n = \\max(V_i^n, \\text{payoff}_i)$ (or Brennan-Schwartz).
- **ADI (Alternating Direction Implicit):** Splits 2D/3D PDEs (e.g., Heston stochastic vol) into alternating 1D tridiagonal solves!
- **Boundary Conditions:** Dirichlet ($V$ fixed at $S=0$ / barrier), Neumann ($\\partial V / \\partial S = 1$ at $S \\to \\infty$ for calls, or $\\partial^2 V / \\partial S^2 = 0$).`,
    references: [
      "Paul Wilmott — Paul Wilmott Introduces Quantitative Finance (FDM & BSM PDE)",
      "Daniel J. Duffy — Finite Difference Methods in Financial Engineering",
      "Gilbert Strang — Calculus & Computational Science and Engineering",
    ],
  },
  "convex-optimization-qp-lagrange-duality": {
    id: "convex-optimization-qp-lagrange-duality",
    title: "Optimization Theory, Convexity & Lagrange Duality",
    subtitle: "Convexity, KKT optimality, Lagrangian duality, QP/SOCP, proximal L1 & gradient methods",
    markdown: `### 1. Convex Sets, Functions & Global Optimality
- **Convex Set:** $\\forall x, y \\in C,\\; \\theta \\in [0,1]:\\; \\theta x + (1-\\theta)y \\in C$.
- **Convex Function Checks:**
  1. First-order: $f(y) \\ge f(x) + \\nabla f(x)^T (y - x)$.
  2. Second-order: Hessian **$H_f(x) \\succeq 0$ (PSD)** everywhere on convex domain!
  3. **Fundamental Guarantee:** For convex optimization problems, **every local minimum is a global minimum!**
- **Strictly Convex:** Unique global minimizer (if it exists).

### 2. Lagrangian Duality & KKT Conditions
Primal: $\\min f_0(x)$ s.t. $f_i(x) \\le 0$ ($i=1..m$), $h_j(x) = 0$ ($j=1..p$).
$$\\mathcal{L}(x, \\lambda, \\nu) = f_0(x) + \\sum_{i=1}^m \\lambda_i f_i(x) + \\sum_{j=1}^p \\nu_j h_j(x), \\qquad \\lambda_i \\ge 0$$
- **Dual Function:** $g(\\lambda, \\nu) = \\inf_x \\mathcal{L}(x, \\lambda, \\nu)$ is **always concave** (even if primal is non-convex!).
- **Weak Duality:** $d^* \\le p^*$ always holds.
- **Strong Duality ($d^* = p^*$):** Guaranteed for convex problems satisfying **Slater's Condition** (exists strictly feasible $x$ with $f_i(x) < 0$ for non-affine inequalities).
- **KKT Conditions (Necessary & Sufficient under Convexity + Slater!):**
  1. **Primal feasibility:** $f_i(x^*) \\le 0,\\; h_j(x^*) = 0$.
  2. **Dual feasibility:** $\\lambda_i^* \\ge 0$.
  3. **Complementary slackness:** **$\\lambda_i^* f_i(x^*) = 0$** (binding constraint has $\\lambda_i^* > 0$; inactive constraint has $\\lambda_i^* = 0$!).
  4. **Stationarity:** $\\nabla f_0(x^*) + \\sum \\lambda_i^* \\nabla f_i(x^*) + \\sum \\nu_j^* \\nabla h_j(x^*) = 0$.
- **Shadow Price Meaning:** $\\lambda_i^* = -\\frac{\\partial p^*}{\\partial b_i}$ measures marginal cost of tightening constraint $i$!

### 3. Problem Classes in Quant Finance
| Class | Form | Quant Example | Solver Family |
|---|---|---|---|
| **LP** | Linear obj, linear constraints | Arbitrage check, robust hedging | Simplex / Interior Point (HiGHS, Gurobi) |
| **QP** | $\\frac{1}{2}w^T \\Sigma w - \\mu^T w$ s.t. $Aw \\le b$ | **Markowitz mean-variance** + sector/turnover caps | Active-Set / ADMM (**OSQP**) / IPM |
| **SOCP** | Linear obj + $\\|Ax+b\\|_2 \\le c^T x + d$ | Risk cap $\\sqrt{w^T\\Sigma w} \\le \\sigma_{\\max}$, transaction costs | **ECOS / Clarabel / MOSEK** |
| **SDP** | Linear over PSD cone $X \\succeq 0$ | Nearest valid correlation matrix, robust cov | MOSEK / SCS |
| **MILP / MIQP** | Integer vars | Lot sizes, cardinality ($\\le K$ names) | Branch-and-Bound (Gurobi / CBC — NP-hard!) |

### 4. First-Order, Second-Order & Regularization Solvers
- **Gradient Descent ($x_{k+1} = x_k - \\eta \\nabla f$):** For $L$-smooth, $\\mu$-strongly convex, optimal step gives linear convergence rate depending on **condition number $\\kappa = L/\\mu$** (zig-zags on ill-conditioned valleys -> fix with **Momentum / Nesterov / Adam**!).
- **Newton's Method ($\\Delta x = -H^{-1} \\nabla f$):** **Quadratic** local convergence, affine-invariant, **expensive $O(n^3)$ Hessian solve** per iter (quasi-Newton **BFGS / L-BFGS** approximates $H^{-1}$ in $O(mn)$!).
- **Coordinate Descent / Proximal Gradient (ISTA / FISTA):** Solves non-smooth **$L_1$ Lasso / turnover penalty** $\\lambda \\|w - w_0\\|_1$ via **soft-thresholding operator** $S_{\\alpha}(z) = \\text{sign}(z) \\max(|z| - \\alpha, 0)$!
- **Why $L_1$ Induces Sparsity vs $L_2$:** Diamond-shaped $L_1$ ball corners lie on coordinate axes (level curves hit corners!); spherical $L_2$ ball shrinks coefficients smoothly without exact zeros!
- **ADMM (Alternating Direction Method of Multipliers):** Splits separable smooth + non-smooth constraints (used by **OSQP** for blazing-fast warm-started portfolio QP rebalances!).`,
    references: [
      "Stephen Boyd & Lieven Vandenberghe — Convex Optimization (Stanford, Free PDF)",
      "Jorge Nocedal & Stephen Wright — Numerical Optimization (2nd Ed.)",
      "Stellato et al. — OSQP: An Operator Splitting Solver for Quadratic Programs",
    ],
  },
  "stochastic-calculus-brownian-ito-girsanov": {
    id: "stochastic-calculus-brownian-ito-girsanov",
    title: "Stochastic Calculus, Brownian Motion, Ito & Girsanov",
    subtitle: "Quadratic variation, Ito's Lemma, SDEs, Martingales, Feynman-Kac & Girsanov",
    markdown: `### 1. Standard Brownian Motion ($W_t$) & Quadratic Variation
Properties of $W_t$ on filtered space $(\\Omega, \\mathcal{F}, (\\mathcal{F}_t), \\mathbb{P})$:
1. $W_0 = 0$ a.s., continuous sample paths (yet **nowhere differentiable** a.s.!).
2. Independent stationary Gaussian increments: $W_t - W_s \\sim \\mathcal{N}(0, t - s)$ for $t > s$.
3. **Quadratic Variation:** $\\langle W \\rangle_T = \\lim_{\\|\\Pi\\| \\to 0} \\sum (W_{t_{i+1}} - W_{t_i})^2 = T$ in $L^2$ (**not** 0 like smooth functions!).
4. **Ito Multiplication Box:** $(dt)^2 = 0$, $dt \\cdot dW_t = 0$, **$(dW_t)^2 = dt$**, and for correlated $W^{(1)}, W^{(2)}$ with correlation $\\rho$: **$dW_t^{(1)} dW_t^{(2)} = \\rho\\,dt$**!
- **Key Martingales:** $W_t$, $W_t^2 - t$, and $\\exp(\\theta W_t - \\frac{1}{2}\\theta^2 t)$!
- **Reflection Principle:** For running max $M_T = \\sup_{t \\le T} W_t$ and $a > 0$: **$P(M_T \\ge a) = 2 P(W_T \\ge a)$** (prices barrier/digital touch options!).

### 2. Ito Integral vs Stratonovich & Ito's Lemma
- **Ito Integral $\\int_0^T H_t\\,dW_t$:** Left-endpoint Riemann sum using **adapted (non-anticipating)** integrand $H_t$. Zero-mean martingale (if $\\mathbb{E}\\int H_t^2 dt < \\infty$)!
  - **Ito Isometry:** $\\mathbb{E}\\left[\\left(\\int_0^T H_t\\,dW_t\\right)^2\\right] = \\mathbb{E}\\left[\\int_0^T H_t^2\\,dt\\right]$!
  - Classic: $\\int_0^T W_t\\,dW_t = \\frac{1}{2}(W_T^2 - T)$ (the **$-\\frac{1}{2}T$** comes from quadratic variation — *Stratonovich* midpoint integral keeps ordinary chain rule $\\frac{1}{2}W_T^2$, but loses the martingale property!).
- **Ito's Lemma (1D & Multivariate):** For $dX_t = \\mu_t\\,dt + \\sigma_t\\,dW_t$ and $f \\in C^{1,2}$:
  $$df(t, X_t) = \\left(f_t + \\mu_t f_x + \\frac{1}{2} \\sigma_t^2 f_{xx}\\right) dt + \\sigma_t f_x\\,dW_t$$
  - **Geometric Brownian Motion (GBM):** $dS_t = \\mu S_t\\,dt + \\sigma S_t\\,dW_t$. Apply to $f(S) = \\ln S$:
    $$d(\\ln S_t) = \\left(\\mu - \\frac{1}{2}\\sigma^2\\right) dt + \\sigma\\,dW_t \\implies S_T = S_0 \\exp\\left[\\left(\\mu - \\frac{1}{2}\\sigma^2\\right)T + \\sigma W_T\\right]$$
    (The **$-\\frac{1}{2}\\sigma^2$ volatility drag** arises from strict concavity of $\\ln$ + $(dW)^2 = dt$!)
- **Product Rule (Integration by Parts):** $d(X_t Y_t) = X_t\\,dY_t + Y_t\\,dX_t + dX_t\\,dY_t$.

### 3. Essential SDEs in Quantitative Finance
- **Ornstein-Uhlenbeck (OU / Vasicek):** $dX_t = \\kappa(\\theta - X_t)\\,dt + \\sigma\\,dW_t$ (mean-reverting, Gaussian, can go negative!).
  - Exact solution: $X_t = X_0 e^{-\\kappa t} + \\theta(1 - e^{-\\kappa t}) + \\sigma \\int_0^t e^{-\\kappa(t-s)}\\,dW_s$, stationary variance $\\frac{\\sigma^2}{2\\kappa}$.
- **CIR (Cox-Ingersoll-Ross):** $dr_t = \\kappa(\\theta - r_t)\\,dt + \\sigma\\sqrt{r_t}\\,dW_t$ (**Feller condition $2\\kappa\\theta \\ge \\sigma^2$** keeps $r_t > 0$ strictly!).
- **Heston Stochastic Vol:** $dS = rS\\,dt + \\sqrt{v}S\\,dW_1$, $dv = \\kappa(\\theta - v)\\,dt + \\xi\\sqrt{v}\\,dW_2$, $dW_1 dW_2 = \\rho\\,dt$ ($\\rho < 0$ captures equity leverage/skew!).

### 4. Girsanov's Theorem & Risk-Neutral Pricing ($\\mathbb{P} \\to \\mathbb{Q}$)
- **Radon-Nikodym Derivative:** Define exponential martingale $Z_t = \\exp\\left(-\\int_0^t \\theta_s\\,dW_s - \\frac{1}{2}\\int_0^t \\theta_s^2\\,ds\\right)$ (with Novikov's condition $\\mathbb{E}[e^{\\frac{1}{2}\\int \\theta_s^2 ds}] < \\infty$).
- Under $\\mathbb{Q}$ ($d\\mathbb{Q} = Z_T\\,d\\mathbb{P}$), **$W_t^{\\mathbb{Q}} = W_t + \\int_0^t \\theta_s\\,ds$ is a standard Brownian motion!**
- Setting market price of risk $\\theta = \\frac{\\mu - r}{\\sigma}$ **eliminates physical drift $\\mu$** -> $dS_t = r S_t\\,dt + \\sigma S_t\\,dW_t^{\\mathbb{Q}}$! Discounted asset $e^{-rt} S_t$ becomes a $\\mathbb{Q}$-martingale!
- **Fundamental Theorems of Asset Pricing (FTAP):**
  1. **No Arbitrage (NFLVR)** $\\iff$ exists equivalent martingale measure (EMM) $\\mathbb{Q}$.
  2. **Market Completeness** (every payoff replicable) $\\iff$ EMM $\\mathbb{Q}$ is **unique**!
- **Numéraire Changes:** Money-market ($B_t$ -> $\\mathbb{Q}$), Stock ($S_t$), Zero-Coupon Bond ($P(t,T)$ -> **$T$-forward measure $\\mathbb{Q}^T$**), Annuity (swap measure for swaptions/Black-76!).

### 5. Feynman-Kac & Kolmogorov Equations
Connects PDEs $\\leftrightarrow$ expectations! If $u(t, x) = \\mathbb{E}^{\\mathbb{Q}}\\left[e^{-\\int_t^T r\\,ds} \\Phi(X_T) \\mid X_t = x\\right]$, then $u$ solves the **Kolmogorov Backward PDE** (Black-Scholes PDE!):
$$u_t + \\mu(t,x) u_x + \\frac{1}{2}\\sigma^2(t,x) u_{xx} - r u = 0, \\qquad u(T, x) = \\Phi(x)$$
And the probability density $p(t, x)$ evolves forward via **Fokker-Planck (Kolmogorov Forward) PDE** ($p_t = -(\\mu p)_x + \\frac{1}{2}(\\sigma^2 p)_{xx}$)!`,
    references: [
      "Steven E. Shreve — Stochastic Calculus for Finance II (Continuous-Time Models)",
      "Bernt Øksendal — Stochastic Differential Equations (6th Ed.)",
      "Tomas Björk — Arbitrage Theory in Continuous Time",
    ],
  },
  "numerical-methods-monte-carlo-variance": {
    id: "numerical-methods-monte-carlo-variance",
    title: "Numerical Methods, Monte Carlo & Variance Reduction",
    subtitle: "MC error, antithetic/control variates, importance sampling, QMC, Euler/Milstein & root finding",
    markdown: `### 1. Monte Carlo Convergence & Error Scaling
- Estimator $\\hat{\\mu}_N = \\frac{1}{N} \\sum_{i=1}^N Y_i$ has standard error:
  $$\\text{SE} = \\frac{\\sigma}{\\sqrt{N}} = O(N^{-1/2})$$
  - **Dimension-Independent!** Beats PDE grids once dimension $d \\ge 4$ (curse of dimensionality hits grids at $O(M^d)$!).
  - **Downside:** Cutting error by **10×** requires **100×** more simulation paths!

### 2. Five Core Variance Reduction Techniques
| Technique | Mechanism | Typical Speedup | Key Pitfall |
|---|---|---|---|
| **Antithetic Variates** | Pair each $Z$ with $-Z$; $\\text{Var}(\\frac{Y+Y'}{2}) = \\frac{\\text{Var}(Y)(1+\\rho)}{2}$ | 2×–10× | Fails on symmetric/even payoffs (e.g., straddle!) where $\\rho > 0$! |
| **Control Variates** | $Y_c = Y - c(X - \\mathbb{E}[X])$ with known $\\mathbb{E}[X]$ (e.g., geometric Asian prices arithmetic Asian!) | **10×–1000×** | Estimate $c^* = \\text{Cov}(Y,X)/\\text{Var}(X)$ on pilot run to avoid bias! |
| **Importance Sampling (IS)** | Sample from tilted measure $g$ concentrating on rare tail event, reweight by Radon-Nikodym ratio $f(x)/g(x)$ | Massive for deep OTM / tail VaR | Bad $g$ gives **infinite variance!** |
| **Stratified Sampling** | Partition $[0,1]$ into $K$ strata, sample inside each (Latin Hypercube in $d$ dims) | 2×–20× | Hard in very high dimensions |
| **Common Random Numbers (CRN)** | Reuse identical $Z$ paths for $V(S_0+h)$ vs $V(S_0-h)$ when computing **Greeks** | Huge (kills bump noise!) | Discontinuous payoffs (digital/barrier) break pathwise derivs! |

### 3. Quasi-Monte Carlo (QMC) & Brownian Bridge
- **Low-Discrepancy Sequences (Sobol, Halton, Faure):** Fill $[0,1]^d$ more evenly than pseudo-random draws -> error approaches **$O\\left(\\frac{(\\log N)^d}{N}\\right) \\approx O(N^{-1})$** (far faster than $N^{-1/2}$!).
- **Randomized QMC (Owen Scrambling):** Restores unbiasedness and enables exact error bars!
- **Effective Dimension Reduction:** Use **Brownian Bridge** or **PCA construction** instead of sequential Euler steps so early Sobol coordinates capture the dominant variance!

### 4. SDE Time Discretization Schemes
For $dX_t = a(X_t)\\,dt + b(X_t)\\,dW_t$:
- **Euler-Maruyama:** $X_{n+1} = X_n + a(X_n)\\Delta t + b(X_n)\\sqrt{\\Delta t}\\,Z_n$.
  - *Strong convergence:* $O(\\Delta t^{1/2})$; *Weak convergence (expectations):* $O(\\Delta t)$.
- **Milstein Scheme:** Adds Ito-Taylor correction $+ \\frac{1}{2} b(X_n) b'(X_n) (\\Delta W_n^2 - \\Delta t)$ -> upgrades **strong convergence to $O(\\Delta t)$**!
- **Log-Transform / Exact Schemes:** Always simulate $\\ln S_t$ for GBM (exact, zero discretization error, never negative!). For Heston/CIR, use **Andersen QE (Quadratic-Exponential)** or full truncation to prevent $\\sqrt{v}$ negative-variance NaNs!
- **Discrete Barrier Monitoring Bias:** Continuous barrier hit probability exceeds discrete grid monitoring -> **Broadie-Glasserman-Kou** continuity shift ($B e^{\\pm 0.5826\\sigma\\sqrt{\\Delta t}}$) or Brownian bridge exit probability!
- **American Options via MC — Longstaff-Schwartz (LSM):** Regress continuation value on basis polynomials (Laguerre/Hermite) of in-the-money paths backward from maturity (use separate out-of-sample pass to avoid upward foresight bias!).

### 5. MC Greeks & Numerical Root-Finding / Floating-Point Safety
- **Greeks in MC:** (1) Finite Differences (**bump-and-revalue** with CRN), (2) **Pathwise Derivative** (low variance, fails on discontinuous digital payoffs!), (3) **Likelihood Ratio / Score Function Method** (works for digitals/barriers, higher variance -> combine with pathwise!).
- **Root-Finding (Implied Volatility Inversion):**
  - *Bisection:* Guaranteed linear convergence (bracketed).
  - *Newton-Raphson:* Quadratic ($\\sigma_{k+1} = \\sigma_k - \\frac{C(\\sigma_k) - C_{\\text{mkt}}}{\\text{Vega}(\\sigma_k)}$) — **fails near deep ITM/OTM where Vega $\\approx 0$**!
  - ***Brent's Method:*** Combines bisection + secant + inverse quadratic interpolation -> guaranteed convergence + superlinear speed! (**Jäckel's *Let's Be Rational*** solves exact BS IV in 2 iterations to machine precision!)
- **IEEE-754 Float Traps:** Machine epsilon $\\epsilon \\approx 2.22 \\times 10^{-16}$ (\`double\`); catastrophic cancellation ($\\sqrt{x+1} - \\sqrt{x}$ -> rationalize!); avoid summing small + large (use **Kahan summation** or pairwise sum!).`,
    references: [
      "Paul Glasserman — Monte Carlo Methods in Financial Engineering (Springer)",
      "Peter Jäckel — Monte Carlo Methods in Finance & Let's Be Rational",
      "Nicholas J. Higham — Accuracy and Stability of Numerical Algorithms (2nd Ed.)",
    ],
  },
};
