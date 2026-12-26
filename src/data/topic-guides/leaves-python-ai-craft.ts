import type { TopicGuide } from "./types";

export const LEAVES_PYTHON_AI_CRAFT_GUIDES: Record<string, TopicGuide> = {
  "python-internals-gil-asyncio-numpy-polars": {
    id: "python-internals-gil-asyncio-numpy-polars",
    title: "Python Internals (GIL/Asyncio), NumPy & Polars",
    subtitle: "CPython object model, GIL & 3.13+ free-threading, asyncio, NumPy strides & Polars Arrow",
    markdown: `### 1. CPython Object Model, Memory & GC
- **Everything Is a \`PyObject\`:** Even a Python \`int\` costs **28 bytes** (refcount + type pointer + size + digit!), vs 4–8B raw C/NumPy scalar! A Python \`list\` holds an array of *pointers* (pointer chasing -> terrible cache locality!).
- **Memory Management:** **Reference counting** (immediate deterministic cleanup on 0) + **cyclic generational GC** (3 generations 0/1/2 breaking reference cycles — causes occasional latency spikes in trading control loops!).
- **\`__slots__\`:** Eliminates per-instance \`__dict__\` hash table -> slashes RAM ~40–60% and speeds attribute lookups!
- **Mutable Default Argument Trap:** \`def f(x=[]):\` binds ONE shared list at function *definition* time -> always default to \`None\`. Late-binding closure trap in loops: capture via \`lambda i=i: ...\`.

### 2. The GIL, Multiprocessing & Free-Threaded Python
- **GIL (Global Interpreter Lock):** Mutex ensuring only 1 thread runs **Python bytecode** at a time in standard CPython (protects refcounts & C extensions).
- **Important Nuance:** **I/O syscalls and C/NumPy/Polars kernels RELEASE the GIL!** So \`threading\` speeds up network I/O and C vectorized math; CPU-bound pure Python threads *slow down* due to GIL ping-pong!
- **Concurrency Choice:**
  - *I/O-bound:* \`asyncio\` (single-threaded cooperative event loop on \`epoll\`/\`kqueue\`) or \`ThreadPoolExecutor\`.
  - *CPU-bound pure Python:* \`ProcessPoolExecutor\` / \`multiprocessing\` (separate processes; watch pickling/IPC cost -> use \`multiprocessing.shared_memory\`!) OR **Cython / Numba / pybind11 / Rust PyO3** releasing GIL!
  - *Python 3.13+ (PEP 703):* Experimental **free-threaded** (\`--disable-gil\`) build uses biased refcounting + \`mimalloc\`.
- **\`asyncio\` Critical Pitfall:** Blocking inside an \`async def\` coroutine (e.g., \`time.sleep()\`, sync \`requests\`, heavy CPU loop) **freezes the entire event loop!** Offload via \`asyncio.to_thread()\` or process pool. Keep strong refs to \`create_task()\` tasks (otherwise GC cancels unreferenced tasks!).

### 3. NumPy Strides, Views vs Copies & Vectorization
- **\`ndarray\` Layout:** Contiguous raw memory buffer + \`shape\` + **\`strides\`** (byte jumps per axis) + \`dtype\`.
- **C-order (row-major)** vs **Fortran-order (col-major):** Iterating along the contiguous inner axis (\`stride == itemsize\`) maximizes L1 cache hits!
- **View vs Copy Rule:**
  - Basic slicing (\`a[::2, 1:5]\`), \`.T\`, \`.reshape()\` (when contiguous): **O(1) zero-copy view** (mutating view mutates original!).
  - **Fancy indexing** (\`a[[0, 2]]\`) and **boolean masking** (\`a[a > 0]\`): **always return a COPY**!
- **Broadcasting Rules:** Align shapes right-to-left; dimensions match if equal or one is \`1\`. Watch accidental giant materializations (e.g., \`(N, 1) - (1, N)\` allocates $N^2$!).
- **\`np.einsum\` & \`stride_tricks\`:** Express matrix contractions cleanly without temporary arrays.

### 4. Pandas vs Polars (Apache Arrow)
| Feature | **Pandas (classic)** | **Polars (Rust + Apache Arrow)** |
|---|---|---|
| **Execution** | Eager, mostly single-threaded Python/NumPy | **Lazy query optimizer** (predicate/projection pushdown!) + multi-threaded Rust |
| **Memory** | Copy-heavy, fragmented NumPy/object strings | **Columnar Apache Arrow** (zero-copy IPC, SIMD, compact UTF-8, native nulls) |
| **Joins / Windowing** | Slower on >10M rows | **5×–30× faster**, streaming out-of-core support |

- **Zero-Copy C++/Rust Bridges:** \`pybind11\` / \`nanobind\` (buffer protocol, zero-copy NumPy arrays), **PyO3**, **Apache Arrow C Data Interface** (share dataframes between Python/Polars/DuckDB/C++ with zero serialization!).`,
    references: [
      "Luciano Ramalho — Fluent Python (2nd Ed.)",
      "CPython Internals & PEP 703 (Free-Threaded CPython)",
      "Polars User Guide & Apache Arrow Columnar Format Specification",
    ],
  },
  "signal-processing-fourier-kalman-filter": {
    id: "signal-processing-fourier-kalman-filter",
    title: "Signal Processing, Fourier Transforms & Kalman Filter",
    subtitle: "FFT/DFT, Nyquist/aliasing, spectral leakage, FIR/IIR/EMA lag & discrete Kalman filter",
    markdown: `### 1. Discrete Fourier Transform (DFT) & FFT
- **DFT Definition:** $X[k] = \\sum_{n=0}^{N-1} x[n] e^{-i 2\\pi k n / N}$ converts time series -> frequency spectrum in $O(N^2)$; **Cooley-Tukey FFT** achieves **$O(N \\log N)$**!
- **Parseval's Theorem:** Total signal energy is preserved: $\\sum |x[n]|^2 = \\frac{1}{N} \\sum |X[k]|^2$.
- **Convolution Theorem:** Linear convolution in time $\\leftrightarrow$ **pointwise multiply** in frequency ($O(N \\log N)$ vs $O(N^2)$ — requires zero-padding to length $\\ge N + M - 1$ to prevent circular wraparound aliasing!).
- **Nyquist-Shannon Sampling Theorem:** Sampling at rate $f_s$ captures frequencies up to **Nyquist frequency $f_N = f_s / 2$**. Higher frequencies fold back (**aliasing** -> irreversible corruption; apply anti-alias low-pass filter *before* downsampling!).
- **Spectral Leakage & Windowing:** Finite truncation multiplies by a rectangular box (wide sinc sidelobes). Multiply by **Hann / Hamming / Blackman window** before FFT to suppress leakage (at slight main-lobe resolution cost!).

### 2. Digital Filters: FIR, IIR & EMA Phase Lag
- **FIR (Finite Impulse Response):** $y_t = \\sum_{k=0}^{M} b_k x_{t-k}$ (e.g., SMA). Always **stable**, can achieve **linear phase** (constant group delay $\\frac{M}{2}$).
- **IIR (Infinite Impulse Response):** $y_t = \\sum b_k x_{t-k} - \\sum a_j y_{t-j}$ (e.g., **EMA**: $y_t = \\alpha x_t + (1-\\alpha) y_{t-1}$). Very cheap ($O(1)$ state!), lower latency than SMA for same cutoff, **non-linear phase distortion**, can become unstable if poles exit the unit circle ($|z| < 1$ required!).
- **EMA Equivalent Center-of-Mass / Half-Life:** Effective lag $\\approx \\frac{1 - \\alpha}{\\alpha}$; decay half-life $\\tau_{1/2} = \\frac{\\ln 0.5}{\\ln(1 - \\alpha)}$. **Zero-phase filtering (\`filtfilt\`) is CAUSAL-VIOLATING (lookahead bias!) — NEVER use in trading backtests!**

### 3. Discrete Linear Kalman Filter (Optimal Recursive State Estimator)
**State-Space Model:**
$$x_k = F x_{k-1} + B u_k + w_k \\quad (w_k \\sim \\mathcal{N}(0, Q))$$
$$z_k = H x_k + v_k \\quad (v_k \\sim \\mathcal{N}(0, R))$$
**Predict Step (Time Update):**
- $\\hat{x}_{k|k-1} = F \\hat{x}_{k-1|k-1} + B u_k$
- $P_{k|k-1} = F P_{k-1|k-1} F^T + Q$

**Update Step (Measurement Update):**
- Innovation residual: $\\tilde{y}_k = z_k - H \\hat{x}_{k|k-1}$
- Innovation covariance: $S_k = H P_{k|k-1} H^T + R$
- **Kalman Gain:** $K_k = P_{k|k-1} H^T S_k^{-1}$
- State update: $\\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k \\tilde{y}_k$
- Covariance update (**Joseph Form** for numerical PSD symmetry!):
  $$P_{k|k} = (I - K_k H) P_{k|k-1} (I - K_k H)^T + K_k R K_k^T$$

### 4. Tuning Intuition & Quant Applications
- **$Q$ (Process Noise) vs $R$ (Measurement Noise):**
  - High $R$ (noisy ticks) -> small $K$ -> trusts model prediction more (heavy smoothing, slower reaction).
  - High $Q$ (fast regime/beta shift) -> large $K$ -> trusts new measurement more (fast adaptation, noisier!).
- **Innovations Check:** Properly tuned Kalman filter produces **zero-mean, white (uncorrelated)** innovation residuals $\\tilde{y}_k$!
- **Quant Uses:** Dynamic hedge-ratio $\\beta_t$ estimation in pairs trading, fair-value micro-price denoising across stale multi-exchange feeds, latent volatility/trend filtering.
- **Nonlinear Extensions:** **EKF** (first-order Jacobian linearization), **UKF** (sigma points — better accuracy for strongly nonlinear!), **Particle Filter (SMC)** (non-Gaussian multimodal).`,
    references: [
      "Steven W. Smith — The Scientist and Engineer's Guide to Digital Signal Processing",
      "Greg Welch & Gary Bishop — An Introduction to the Kalman Filter",
      "Petre Stoica & Randolph Moses — Spectral Analysis of Signals",
    ],
  },
  "r-statsmodels-empirical-modeling": {
    id: "r-statsmodels-empirical-modeling",
    title: "R, Statsmodels, Panel Regression & Diagnostics",
    subtitle: "data.table/dplyr vectorization, statsmodels OLS/GLM, HAC SEs, panel FE/RE & Hausman",
    markdown: `### 1. R Vectorized Stack & Performance
- **Base R Copy-on-Modify:** Modifying a vector triggers copy *only* when refcount $> 1$; growing vectors in a \`for\` loop is $O(N^2)$ — **always pre-allocate** (\`numeric(n)\`)!
- **\`data.table\` vs \`dplyr\`:**
  - *\`data.table\` (\`DT[i, j, by]\`):* **In-place mutation (\`:=\`)**, radix sort keying, C-level parallel \`fread\`/\`fwrite\` -> dramatically faster and lower RAM for tens of millions of rows!
  - *\`dplyr\` / \`tidyverse\`:* Clean readable grammar (\`filter\`, \`mutate\`, \`group_by\`, \`summarise\`), lazy DB backends via \`dbplyr\`.
- **Vectorization Trap:** \`ifelse()\` evaluates *both* branches and strips class attributes (e.g., Dates!) -> use \`dplyr::if_else()\` or \`data.table::fifelse()\`.

### 2. Python \`statsmodels\` vs \`scikit-learn\`
- **\`scikit-learn\`:** Built for **out-of-sample prediction** (no p-values, defaults to regularization, drops intercept details cleanly).
- **\`statsmodels\`:** Built for **statistical inference & econometrics** (note: **\`sm.OLS\` does NOT add an intercept automatically** — must call \`sm.add_constant(X)\` unless using formula API \`smf.ols("y ~ x1 + C(cat)", data)\`!).
- **GLMs (Generalized Linear Models):** Link function connects $\\mathbb{E}[Y \\mid X]$ to linear predictor $\\eta = X\\beta$:
  - *Logistic (Binomial + logit):* Binary probabilities (default, churn, up/down).
  - *Poisson / Negative Binomial (log link):* Count data (trade arrivals, defaults; **overdispersion** $\\text{Var} > \\text{Mean}$ -> use NegBin or quasi-Poisson!).

### 3. Panel Data Models (Cross-Section × Time)
$$y_{it} = \\alpha_i + \\gamma_t + X_{it}^T \\beta + \\epsilon_{it}$$
- **Pooled OLS:** Ignores unobserved entity heterogeneity $\\alpha_i$ -> severe omitted-variable bias!
- **Fixed Effects (FE / Within Estimator):** Demeans each entity ($y_{it} - \\bar{y}_i$) or adds entity dummies -> **eliminates ALL time-invariant unobserved confounders** (sector, firm culture), *cannot* estimate time-invariant regressors! (Two-way FE also absorbs time shocks $\\gamma_t$!)
- **Random Effects (RE / GLS):** Assumes $\\alpha_i \\perp X_{it}$ (more efficient if true, **inconsistent if correlated**!).
- **Hausman Test:** Tests $H_0$: RE consistent ($\\text{Cov}(\\alpha_i, X_{it}) = 0$) vs FE — reject $H_0 \\implies$ **must use Fixed Effects**!
- **Clustered Standard Errors (Petersen 2009):** Stock/entity panel residuals correlate within firm across time AND across firms on the same day -> use **double-clustered (firm + date) SEs** or **Fama-MacBeth** cross-sectional regressions!

### 4. Residual Diagnostics & Spec Checks
- **Normality:** QQ-plot, Jarque-Bera (skew/kurtosis), Shapiro-Wilk.
- **Heteroskedasticity:** Breusch-Pagan / White test -> fix via **\`cov_type='HC3'\`** (small-sample robust!) or **\`cov_type='HAC'\`** (Newey-West for autocorrelation + heteroskedasticity!).
- **ANOVA / F-test:** Joint significance of multiple dummies or nested model comparisons ($H_0: \\beta_j = 0$).`,
    references: [
      "Jeffrey Wooldridge — Econometric Analysis of Cross Section and Panel Data",
      "Hadley Wickham — Advanced R (2nd Ed.) & data.table Documentation",
      "Mitchell A. Petersen — Estimating Standard Errors in Finance Panel Data Sets (RFS 2009)",
    ],
  },
  "machine-learning-boosting-causal-cuped": {
    id: "machine-learning-boosting-causal-cuped",
    title: "Machine Learning, Boosting, Causal Inference & CUPED",
    subtitle: "Bias-variance, GBDT/XGBoost/LightGBM, purged CV, causal inference & CUPED",
    markdown: `### 1. Bias-Variance Decomposition & Regularization
$$\\mathbb{E}[(y - \\hat{f}(x))^2] = \\text{Bias}(\\hat{f})^2 + \\text{Var}(\\hat{f}) + \\sigma_\\epsilon^2$$
- **Bagging (Random Forest):** Trains deep low-bias/high-variance trees independently on bootstrap samples + random feature subsets -> **reduces Variance** without raising Bias!
- **Boosting (GBDT):** Fits shallow high-bias/low-variance trees **sequentially** to negative gradients (**pseudo-residuals**) -> **reduces Bias**!

### 2. GBDT Internals: XGBoost vs LightGBM vs CatBoost
- **Second-Order Objective (XGBoost):** Approximates arbitrary loss $l(y_i, \\hat{y}_i)$ using gradient $g_i$ and Hessian $h_i$:
  $$\\text{Optimal leaf weight } w_j^* = -\\frac{\\sum_{i \\in I_j} g_i}{\\sum_{i \\in I_j} h_i + \\lambda}, \\qquad \\text{Gain} = \\frac{1}{2}\\left[\\frac{G_L^2}{H_L+\\lambda} + \\frac{G_R^2}{H_R+\\lambda} - \\frac{(G_L+G_R)^2}{H_L+H_R+\\lambda}\\right] - \\gamma$$
- **Algorithmic Differences:**
  - *XGBoost:* Level-wise tree growth, exact/histogram splits, $L_1/L_2$ leaf penalties.
  - *LightGBM:* **Leaf-wise (best-first)** growth + histogram binning + **GOSS** (gradient-based sampling) + **EFB** (exclusive feature bundling) -> fastest on huge tabular data (watch overfitting on small $N$ -> cap \`num_leaves\`!).
  - *CatBoost:* **Symmetric (oblivious) trees** (all nodes at depth $d$ share split!) + ordered target encoding preventing target leakage!
- **Missing Values:** Learned default split direction per node!
- **Evaluation Metrics:** ROC-AUC (ranking, invariant to threshold/class balance), **PR-AUC** (preferred for rare classes like fraud/default!), LogLoss/Brier (calibration -> Platt scaling / isotonic regression!).

### 3. Time-Series Validation & Preventing Leakage (Quant Critical!)
- **Why K-Fold CV Fails on Finance:** Random shuffling leaks future volatility/price regimes and **overlapping forward-return labels** (\`t -> t+10\`) straight into the training set!
- **Fixes (López de Prado):**
  1. **Walk-Forward / Expanding Window** CV (chronological only).
  2. **Purged K-Fold CV:** Drop training rows whose label window overlaps *any* test row!
  3. **Embargo Period:** Add buffer gap *after* each test fold to kill serial-correlation leakage!
- **Target Leakage Checklist:** Never fit scalers/imputers/target encoders/feature selection *before* splitting train/val — wrap strictly inside a Pipeline!

### 4. Causal Inference (Beyond Correlation)
- **Potential Outcomes Framework (Rubin):** Fundamental problem — we never observe both $Y_i(1)$ and $Y_i(0)$ for the same unit!
- **Confounding:** $Z \\to X$ and $Z \\to Y$; **Collider Bias:** conditioning on common effect $X \\to C \\leftarrow Y$ *creates* spurious correlation!
- **Core Quasi-Experimental Tools:**
  1. **RCT / A/B Test** (gold standard — check **SRM: Sample Ratio Mismatch** via $\\chi^2$ first!).
  2. **Difference-in-Differences (DiD):** Requires **parallel trends** assumption!
  3. **Propensity Score Matching / IPW / Doubly Robust (AIPW):** Reweights by $e(x) = P(T=1 \\mid X=x)$ (needs positivity/overlap!).
  4. **Instrumental Variables (2SLS):** Instrument $Z$ must satisfy *relevance* ($Z \\to X$) and *exclusion* ($Z$ affects $Y$ **only** via $X$!).
  5. **Regression Discontinuity (RDD):** Local causal effect at sharp cutoff!

### 5. CUPED (Variance Reduction in A/B Experiments — Deng et al., 2013)
Adjust post-experiment outcome $Y$ using a **pre-experiment covariate $X$** (strictly unaffected by treatment assignment!):
$$Y_{\\text{cuped}} = Y - \\theta (X - \\mathbb{E}[X]), \\qquad \\theta^* = \\frac{\\text{Cov}(Y, X)}{\\text{Var}(X)}$$
- **Unbiasedness:** Preserves exact ATE ($\\mathbb{E}[Y_{\\text{cuped}}(1) - Y_{\\text{cuped}}(0)] = \\mathbb{E}[Y(1) - Y(0)]$).
- **Exact Variance Reduction Factor:**
  $$\\text{Var}(Y_{\\text{cuped}}) = \\text{Var}(Y) \\cdot (1 - \\rho^2)$$
  Example: If $\\rho = 0.7$, CUPED removes **49%** of variance, cutting required sample size/runtime nearly in **half**! (Generalization: **CUPAC** uses ML prediction $\\hat{Y}_{\\text{pre}}$ as covariate $X$!)`,
    references: [
      "Trevor Hastie, Robert Tibshirani & Jerome Friedman — The Elements of Statistical Learning",
      "Deng, Xu, Kohavi & Walker — Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data (WSDM 2013)",
      "Marcos López de Prado — Advances in Financial Machine Learning (Purged CV & Embargo)",
    ],
  },
  "deep-learning-rnn-lstm-transformers": {
    id: "deep-learning-rnn-lstm-transformers",
    title: "Deep Learning, RNN/LSTM, Transformers & PyTorch",
    subtitle: "Backprop/norm/AdamW, LSTM gates, self-attention, RoPE, FlashAttention, GQA & KV cache",
    markdown: `### 1. Training Stability, Normalization & Optimization
- **Vanishing / Exploding Gradients:** Chain rule multiplies Jacobians across depth/time -> fix via **residual skip connections**, proper init (**Xavier/Glorot** for tanh, **He/Kaiming** for ReLU!), **gradient clipping**, and normalization!
- **BatchNorm vs LayerNorm vs RMSNorm:**
  - *BatchNorm:* Normalizes across batch \`(N, H, W)\` — unstable for tiny batches / variable-length sequences (maintains running stats for eval!).
  - *LayerNorm:* Normalizes across feature dim per token — standard for Transformers (no batch dependence!).
  - *RMSNorm:* Drops mean subtraction (only scales by RMS) -> faster, equivalent quality in modern LLMs!
- **Pre-LN vs Post-LN:** Pre-LN (\`x + Attn(LN(x))\`) gives clean unimpeded gradient highway -> trains deep Transformers without delicate warmup!
- **AdamW (Decoupled Weight Decay):** Adaptive moments ($m_t / \\sqrt{v_t} + \\epsilon$) + **decoupled** $L_2$ shrink ($\\theta \\leftarrow \\theta(1 - \\eta \\lambda)$), unlike broken $L_2$-in-gradient Adam!
- **Mixed Precision (BF16 vs FP16):** **BF16** shares FP32's 8-bit exponent (no overflow, **no loss scaling needed!**); FP16 has narrow range (requires dynamic loss scaling!). Master weights stay FP32 for optimizer updates.

### 2. RNNs vs LSTMs vs Transformers
- **LSTM:** Cell state highway $c_t = f_t \\odot c_{t-1} + i_t \\odot \\tilde{c}_t$ (additive update fights vanishing gradient!), Forget/Input/Output gates. *Strength:* $O(1)$ inference state per step, streaming! *Weakness:* **Sequential $O(T)$ training** (cannot parallelize across time!).
- **Scaled Dot-Product Self-Attention:**
  $$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^T}{\\sqrt{d_k}} + M\\right) V$$
  - **Why divide by $\\sqrt{d_k}$?** If $q, k$ are unit-variance, $q \\cdot k$ has variance $d_k$ — dividing by $\\sqrt{d_k}$ prevents extreme logits from saturating **softmax into vanishing gradients**!
  - **Causal Mask $M$:** Sets upper-triangular future entries to $-\\infty$ so token $t$ cannot see $t+1..T$.
  - **Complexity:** Compute $O(T^2 d)$, naive memory $O(T^2)$!

### 3. Modern Transformer Stack (RoPE, SwiGLU, FlashAttention, GQA, KV Cache)
- **RoPE (Rotary Position Embedding):** Rotates $Q$ and $K$ vector pairs by angle $m\\theta_i$ so dot product $q_m \\cdot k_n$ depends purely on **relative offset $(m - n)$**! Zero extra KV cache bytes!
- **FlashAttention (IO-Aware Exact Attention):** Tiles $Q, K, V$ into fast GPU **SRAM** using **online softmax** rescaling -> computes *exact* attention without ever writing the giant $T \\times T$ matrix to slow HBM! Drops workspace memory from **$O(T^2) \\to O(T)$** and yields 2×–4× speedup! *(Does NOT shrink the persistent inference KV cache!)*
- **KV Cache Memory Complexity (Autoregressive Inference):**
  $$\\text{Memory}_{\\text{KV}} = 2 \\times L \\times n_{\\text{kv}} \\times d_h \\times s \\times \\text{Bytes}$$
  (2 = K+V, $L$ layers, $n_{\\text{kv}}$ KV heads, $d_h$ head dim, $s$ context length, Bytes=2 for FP16/BF16.)
- **GQA (Grouped-Query Attention) vs MQA vs MHA:**
  - *MHA:* $n_{\\text{kv}} = n_q$ (largest cache).
  - *MQA:* $n_{\\text{kv}} = 1$ (tiny cache, slight quality loss).
  - *GQA:* $1 < n_{\\text{kv}} < n_q$ (e.g., 32 Q heads share 8 KV heads -> **4× smaller KV cache** at near-MHA quality!).

### 4. Scaling, Distributed Training & Quant/PyTorch Tips
- **DDP (Distributed Data Parallel):** Replicates model on each GPU, overlaps backward pass with bucketed **Ring AllReduce** of gradients.
- **FSDP / ZeRO-1/2/3:** Shards optimizer states (ZeRO-1), gradients (ZeRO-2), and model parameters (ZeRO-3) across GPUs to train giant models!
- **Inference Optimization:** Continuous batching, **PagedAttention** (virtual memory paging eliminates KV fragmentation!), speculative decoding, INT8/FP8/AWQ quantization, \`torch.compile\` kernel fusion.
- **PyTorch Gotchas:** Always \`model.eval()\` + \`with torch.inference_mode():\` at inference; remember \`optimizer.zero_grad(set_to_none=True)\`; watch unintended GPU-CPU syncs (\`.item()\`, \`print(tensor)\`) stalling CUDA streams!`,
    references: [
      "Vaswani et al. — Attention Is All You Need (NeurIPS 2017)",
      "Tri Dao et al. — FlashAttention-2 & Ainslie et al. — GQA (2023)",
      "Su et al. — RoFormer (RoPE) & PyTorch Distributed / FSDP Documentation",
    ],
  },
  "reinforcement-learning-mdp-ppo-trading": {
    id: "reinforcement-learning-mdp-ppo-trading",
    title: "Reinforcement Learning (MDP, Q-Learning, PPO) in Finance",
    subtitle: "MDPs, Bellman equations, DQN/Double-Q, Policy Gradient/GAE, PPO clipping & market traps",
    markdown: `### 1. Markov Decision Process (MDP) & Bellman Equations
Tuple $(\\mathcal{S}, \\mathcal{A}, P, R, \\gamma)$ where discount $\\gamma \\in [0, 1)$.
- **Value Functions:** $V^\\pi(s) = \\mathbb{E}_\\pi[\\sum_{k=0}^\\infty \\gamma^k R_{t+k+1} \\mid S_t=s]$, $Q^\\pi(s,a) = \\mathbb{E}_\\pi[G_t \\mid S_t=s, A_t=a]$.
- **Bellman Optimality Equations:**
  $$V^*(s) = \\max_a \\sum_{s'} P(s'|s,a)\\big[R(s,a,s') + \\gamma V^*(s')\\big]$$
  $$Q^*(s,a) = \\sum_{s'} P(s'|s,a)\\big[R(s,a,s') + \\gamma \\max_{a'} Q^*(s', a')\\big]$$
- **Value Iteration vs Policy Iteration:** Guaranteed contraction mapping (unique fixed point!) for tabular discounted MDPs.

### 2. Model-Free Value Methods: Monte Carlo, TD, SARSA, Q-Learning & DQN
- **TD(0) Target:** $R + \\gamma V(S')$ (**bootstraps** -> lower variance than full-episode MC, slight bias!).
- **On-Policy (SARSA) vs Off-Policy (Q-Learning):**
  - *SARSA:* $Q(s,a) \\leftarrow Q(s,a) + \\alpha [r + \\gamma Q(s', a') - Q(s,a)]$ (accounts for exploration risk!).
  - *Q-Learning:* Uses $\\max_{a'} Q(s', a')$ directly (learns optimal greedy policy even under $\\epsilon$-greedy exploration).
- **Deadly Triad (Divergence Risk!):** Combining (1) Function approximation (neural net), (2) Bootstrapping, and (3) Off-policy learning can diverge!
- **DQN Stabilizers:** (1) **Experience Replay Buffer** (breaks temporal correlation), (2) **Target Network** (frozen copy updated periodically), (3) **Double DQN** (selects $\\arg\\max$ action with online net, evaluates value with target net -> fixes **maximization overestimation bias!**), (4) **Dueling DQN** ($V(s) + A(s,a)$).

### 3. Policy Gradients, Actor-Critic, GAE & PPO
- **Policy Gradient Theorem (REINFORCE):** $\\nabla_\\theta J(\\theta) = \\mathbb{E}\\left[\\nabla_\\theta \\log \\pi_\\theta(a_t|s_t) \\cdot \\hat{A}_t\\right]$.
- **Advantage & GAE (Generalized Advantage Estimation):** $A(s,a) = Q(s,a) - V(s)$ slashes variance; GAE($\\lambda$) blends TD residuals $\\delta_t = r_t + \\gamma V(s_{t+1}) - V(s_t)$ exponentially to balance bias vs variance!
- **PPO (Proximal Policy Optimization — Clipped Surrogate):** Prevents destructive large policy updates using probability ratio $r_t(\\theta) = \\frac{\\pi_\\theta(a_t|s_t)}{\\pi_{\\theta_{\\text{old}}}(a_t|s_t)}$:
  $$L^{\\text{CLIP}}(\\theta) = \\mathbb{E}\\left[\\min\\big(r_t(\\theta)\\hat{A}_t,\\; \\text{clip}(r_t(\\theta), 1 - \\epsilon, 1 + \\epsilon)\\hat{A}_t\\big)\\right]$$
  Usually paired with entropy bonus (encourages exploration!) and value-function MSE loss.
- **Bandits (Exploration vs Exploitation):** Stateless 1-step RL! **UCB1** (optimism under uncertainty: $\\hat{\\mu}_a + c\\sqrt{\\frac{\\ln t}{N_a}}$), **Thompson Sampling** (posterior draw per arm — great Bayesian default!).

### 4. Why Raw RL Fails in Live Trading (Critical Interview Points!)
1. **Non-Stationarity & Low SNR:** Financial markets adapt and react to *your* actions (unlike fixed Atari physics!).
2. **Market Impact & Slippage Simulator Gap:** Training on historical tape assumes trades didn't alter subsequent order book ticks (**reward hacking** exploits simulator quirks!).
3. **Sample Inefficiency:** Market offers only ~252 daily steps/year — nowhere near millions of game frames!
4. **Reward Design Trap:** Maximizing raw PnL encourages reckless tail-risk leverage; penalize variance/inventory/drawdown (risk-adjusted Sharpe/CARA utility, **Almgren-Chriss shaped reward**!).
5. **Where RL *Does* Help:** Narrow, high-frequency **optimal execution & routing / inventory skew** where state transitions over seconds are well-bounded and calibrated simulators exist!`,
    references: [
      "Richard S. Sutton & Andrew G. Barto — Reinforcement Learning: An Introduction (2nd Ed.)",
      "Schulman et al. — Proximal Policy Optimization Algorithms (PPO, 2017)",
      "Hambly, Xu & Yang — Recent Advances in Reinforcement Learning in Finance (Math. Finance 2023)",
    ],
  },
  "frontend-react-nextjs-web-performance": {
    id: "frontend-react-nextjs-web-performance",
    title: "Frontend Engineering, React/Next.js & Web Perf",
    subtitle: "React Fiber, RSC/SSR/SSG/hydration, Suspense streaming, Core Web Vitals (LCP/INP/CLS)",
    markdown: `### 1. React Rendering, Fiber & Reconciliation
- **Virtual DOM & Fiber:** Fiber splits reconciliation into interruptible work units (**Concurrent Rendering**: \`startTransition\`, \`useDeferredValue\`), prioritizing urgent user input over slow re-renders!
- **Key Rules of Keys:** Always use stable unique IDs (never array index when list reorders/inserts — causes stale input state & wasted DOM mutations!).
- **Re-Render Traps:** Parent state update re-renders *all* child subtrees by default unless memoized (\`React.memo\`, \`useMemo\`, \`useCallback\`, or **React Compiler**). **Context API** re-renders *every* consumer when value reference changes -> split volatile state from stable actions!
- **Hooks Rules:** Never call hooks conditionally (tracked by call-order linked list on Fiber!); avoid stale closures in \`useEffect\`/\`setInterval\`; never derive state via \`useEffect\` + \`setState\` (compute directly during render!).

### 2. Rendering Architectures: CSR vs SSR vs SSG vs ISR vs RSC
| Mode | Where HTML Builds | JS Sent to Client | Best Fit |
|---|---|---|---|
| **CSR (SPA)** | Browser after JS downloads | Large | Authenticated private dashboards |
| **SSG (Static Export)** | Build time (CDN edge!) | Small–Med | Docs, marketing, Cloudflare static-asset apps |
| **SSR** | Server per request | Med (needs hydration!) | Dynamic SEO / personalized HTML |
| **ISR** | Static + background revalidate | Small–Med | News/catalogs |
| **RSC (React Server Components)** | Server only (**0 KB client JS!**) | **Zero for server components!** | Heavy Markdown/DB/charts data-fetch shells |

- **Hydration & Waterfalls:** SSR sends visible HTML fast, then browser downloads JS and attaches event listeners (**hydration** — **hydration mismatch** occurs when server HTML differs from initial client render, e.g., \`Date.now()\`, \`localStorage\`, \`Math.random()\`!).
- **Streaming SSR + Suspense:** Sends shell immediately and streams slow chunks out-of-order as promises resolve, cutting TTFB!
- **Client vs Server Boundary (\`"use client"\`):** Push \`"use client"\` down to interactive leaf components; keep data-fetching/formatting/secret keys strictly on Server!

### 3. Core Web Vitals (75th Percentile Real-User Thresholds)
| Metric | Measures | **Good** | Needs Improvement | Poor |
|---|---|---|---|---|
| **LCP** (Largest Contentful Paint) | Loading speed of hero element | **$\\le 2.5\\text{ s}$** | $2.5\\text{–}4.0\\text{ s}$ | $> 4.0\\text{ s}$ |
| **INP** (Interaction to Next Paint) | Responsiveness across *all* clicks/keys (replaced FID!) | **$\\le 200\\text{ ms}$** | $200\\text{–}500\\text{ ms}$ | $> 500\\text{ ms}$ |
| **CLS** (Cumulative Layout Shift) | Visual stability / unexpected jumps | **$\\le 0.1$** | $0.1\\text{–}0.25$ | $> 0.25$ |

- **Concrete Fixes:**
  - *LCP:* Preload hero image (\`fetchPriority="high"\`), avoid client request waterfalls, serve compressed AVIF/WebP via CDN, inline critical CSS, eliminate render-blocking JS.
  - *INP:* Break up **long main-thread tasks (>50 ms)** with \`scheduler.yield()\` / \`startTransition\`, virtualize huge tables/lists (\`react-window\` / TanStack Virtual), debounce heavy filtering, offload heavy parsing to Web Workers.
  - *CLS:* Always set explicit \`width\`/\`height\` or \`aspect-ratio\` on images/charts/skeletons; use \`font-display: swap\` with metric-matched fallback fonts!

### 4. Browser Event Loop, Security & State Caching
- **Event Loop Order:** Call Stack -> **Microtask Queue** (\`Promise.then\`, \`queueMicrotask\` — drains completely!) -> **Rendering (rAF / layout / paint)** -> next **Macrotask** (\`setTimeout\`, I/O).
- **Server State vs UI State:** Prefer TanStack Query / SWR (deduping, stale-while-revalidate, retries, optimistic updates) for server data over stuffing everything into global Redux!
- **Accessibility & Security:** Semantic HTML + ARIA labels + keyboard focus traps for modals; sanitize raw HTML (\`DOMPurify\`) before \`dangerouslySetInnerHTML\`; strict CSP headers.`,
    references: [
      "web.dev — Core Web Vitals (LCP, INP, CLS Thresholds & Optimization Guides)",
      "React 19 Official Docs — Server Components, Transitions & You Might Not Need an Effect",
      "Next.js Documentation — App Router, Static Export & Caching Semantics",
    ],
  },
  "testing-cicd-opentelemetry-observability": {
    id: "testing-cicd-opentelemetry-observability",
    title: "Testing, CI/CD & Production Observability (SLOs)",
    subtitle: "Testing pyramid, contract/chaos tests, canary rollouts, OpenTelemetry & error budgets",
    markdown: `### 1. Testing Strategy & Pyramid
- **Unit Tests (Fast, deterministic, ~70%):** Pure logic, edge cases, invariants, property-based testing (fuzz random inputs verifying invariants!).
- **Integration & Contract Tests (~20%):** Real DB/schema migrations, API wire contracts (OpenAPI/Protobuf/Pact — catch breaking field changes before deploy!), mock external HTTP cleanly.
- **End-to-End Smoke Tests (~10%):** Critical user flows (auth, core mutation, report render) — keep minimal & flake-free!
- **Mutation & Chaos Testing:** Fault injection (latency spikes, dropped packets, killed replicas) verifying timeouts, circuit breakers, and graceful degradation *before* an outage!
- **Quant Backtest / Shadow Parity:** Replay identical historical packet captures into staging and assert **bit-exact** (or tolerance-bounded) order/fill equivalence against production!

### 2. Safe CI/CD & Zero-Downtime Deployment Patterns
- **Expand-and-Contract DB Migrations (Critical!):** Never drop/rename a column in the same deploy as app code!
  1. *Expand:* Add nullable/defaulted new column.
  2. *Dual-Write & Backfill:* App writes both old + new; backfill historical rows in throttled batches.
  3. *Switch Reads:* App reads from new column.
  4. *Contract:* Later deploy drops old column safely!
- **Deployment Strategies:**
  - *Blue-Green:* Two identical environments; instant LB flip + instant rollback (2× infra cost!).
  - *Canary Rollout:* Route 1% -> 5% -> 25% -> 100% traffic while gating on automated SLO metrics!
  - *Shadow / Dark Launch:* Mirror read/non-side-effecting live traffic to new version comparing output/latency with **zero user impact**!
  - *Feature Flags:* Decouple code **deploy** from feature **release** (instant kill switch!).

### 3. Three Pillars of Observability & OpenTelemetry (OTel)
- **Logs (Structured JSON):** Discrete immutable events with \`trace_id\`, \`span_id\`, severity, sanitized fields (never log PINs, tokens, or PII!).
- **Metrics (Aggregatable Time-Series):**
  - *Counter* (monotonic: req count, errors)
  - *Gauge* (point-in-time: queue depth, active conns, memory)
  - *Histogram* (**never average latency!** Always track **p50, p95, p99, p99.9** percentiles — use HdrHistogram or native exponential histograms!).
  - **Cardinality Trap:** Never put unbounded values (\`user_id\`, \`order_id\`, raw URLs) as metric labels -> explodes TSDB memory! Put them in **logs/traces**.
- **Distributed Traces (OTel W3C \`traceparent\`):** Follows a single request end-to-end across services as a tree of timed **spans**! Use **tail-based sampling** (keep 100% of errors & slow p99 traces, sample 1–5% of healthy traffic!).
- **Golden Signals (Google SRE):** **Latency**, **Traffic**, **Errors**, **Saturation** (RED for services: Rate, Errors, Duration; USE for resources: Utilization, Saturation, Errors).

### 4. SLIs, SLOs, SLAs & Error Budgets
- **SLI (Indicator):** Measurable ratio (e.g., \`good HTTP requests < 300ms / total requests\`).
- **SLO (Objective):** Internal target (e.g., \`99.9%\` over rolling 30 days -> **43.2 min/mo** allowed downtime!).
- **SLA (Agreement):** External contract with legal/financial penalties (always looser than internal SLO!).
- **Error Budget = $1 - \\text{SLO}$:** Turns reliability vs feature velocity into data! High budget remaining -> ship aggressively; budget exhausted -> **freeze non-critical launches** and invest in reliability/tests!
- **Alerting Rule:** Page humans **only on actionable symptom-based burn-rate alerts** (SLO actually burning fast — multi-window multi-burn-rate!), not noisy CPU spikes!`,
    references: [
      "Betsy Beyer et al. — Site Reliability Engineering & The Site Reliability Workbook (Google SRE)",
      "OpenTelemetry Specification — Traces, Metrics, Logs & W3C Trace Context",
      "Charity Majors, Liz Fong-Jones & George Miranda — Observability Engineering",
    ],
  },
  "behavioral-postmortems-tradeoffs": {
    id: "behavioral-postmortems-tradeoffs",
    title: "Behavioral Interviews, Postmortems & Trade-offs",
    subtitle: "STAR-L framing, blameless postmortems, architectural disagreements & scope cuts",
    markdown: `### 1. High-Signal Story Structure (STAR + Lessons & Metrics)
Every senior/quant behavioral answer should fit cleanly in **2–3 minutes** using **"I"** (your exact decisions & actions, never hiding behind "we"!):
- **S (Situation — 15s):** Concrete context, scale, stakes (latency budget, revenue/day, users, team size).
- **T (Task — 10s):** Your exact ownership and constraint (hard deadline, SLA, regulatory limit).
- **A (Action — 75s):** **2–3 crisp technical & cross-functional decisions you made**, explicitly explaining **what alternative you rejected and why** (trade-off!).
- **R (Result — 20s):** **Quantified outcome** (p99 dropped 18ms -> 2.4ms, saved \$40k/mo, cut deploy rollbacks 70%, zero breaches).
- **L (Learning — 15s):** Systemic change you institutionalized afterward so the class of problem never recurs!

### 2. Core Story Bank (Prepare 6–8 Reusable Stories!)
1. **Production Outage / Hard Debug:** Finding subtle race, memory leak, feed gap, or DB lock spike under pressure.
2. **High-Stakes Architectural Trade-off:** Speed vs correctness, consistency vs availability, build vs buy, simplicity vs micro-optimization.
3. **Disagreement With Peer / Senior / PM:** How you disagreed *with data/benchmarks*, committed cleanly after decision, or influenced outcome without ego (**Disagree and Commit**).
4. **Mistake / Failure You Owned:** Genuine personal mistake (not humble-brag!), rapid mitigation, honest root cause, durable guardrail!
5. **Ambiguous Problem / Deadline Scope Cut:** Breaking vague ask into milestones, ruthlessly cutting non-essential scope to ship safe v1 on time while logging tech debt explicitly.
6. **Mentoring / Force Multiplier:** Unblocking junior engineers, writing RFCs/playbooks, automating recurring manual toil.

### 3. Blameless Postmortem Template (Google SRE Standard)
- **Header:** Incident title, severity, duration, impact (orders/users affected), owners.
- **Executive Summary & Impact:** Objective facts (no finger-pointing — assume engineers acted rationally with the information/tools they had!).
- **Timeline (UTC):** Detection -> Triage -> Mitigation (always *stop bleeding first* before chasing root cause!) -> Recovery.
- **Root Cause & Contributing Factors:** Use **5 Whys** focusing on *systemic gaps* (missing alert, missing invariant test, unsafe default config, unthrottled retry) — **never "human error"**!
- **What Went Well / Poorly / Got Lucky:** Honestly capture accidental buffers that prevented worse damage.
- **Action Items (P0 / P1 / P2):** Concrete, owner-assigned, dated engineering guardrails (automated Canary gate, runbook, circuit breaker, test regression).

### 4. Explaining Engineering Trade-Offs Under Interrogation
Interviewers probe for **judgment, not dogma**:
- State **explicit assumptions** and **constraint priorities** (tail latency vs throughput vs dev velocity vs cost).
- Name **2 options + concrete pros/cons + when you'd switch** (e.g., *"We picked SQLite/D1 single-call bootstrap over microservices to eliminate Worker round-trips on free tier; we'd revisit with read replicas/queues once concurrent write contention exceeds X."*).
- Show intellectual honesty: acknowledge what broke or what you'd do differently with 2× more time!`,
    references: [
      "Google SRE Book — Postmortem Culture: Learning from Failure (Ch. 15)",
      "Will Larson — Staff Engineer: Leadership Beyond the Management Track",
      "Camille Fournier — The Manager's Path",
    ],
  },
};
