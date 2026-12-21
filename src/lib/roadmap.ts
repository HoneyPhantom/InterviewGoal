import type { JobRole } from "@/types/domain";

export interface RoadmapLeaf {
  id: string;
  label: string;
  subtopic: string;
  description: string;
  roles: JobRole[];
}

export interface RoadmapBranch {
  id: string;
  title: string;
  subtitle: string;
  leafIds: string[];
}

/**
 * Canonical leaf registry combining Quant-Developers-Resources & SDE/SWE topics.
 * Leaves present in both roles automatically get `roles: ["SDE/SWE", "QuantDeveloper"]`
 * so any question added by admin to a shared leaf appears in BOTH banks with zero duplication.
 */
export const ROADMAP_LEAVES: RoadmapLeaf[] = [
  // === SHARED SYSTEMS, C++, NETWORKING, ALGOS & AI LEAVES ===
  {
    id: "cpp-basics-oop",
    label: "C++ Core, Const & Move Semantics",
    subtopic: "C++ & Systems Programming",
    description: "Value categories, RAII, smart pointers, const correctness, OOP & vtables.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "cpp-templates-stl",
    label: "Templates, STL & Modern C++",
    subtopic: "C++ & Systems Programming",
    description: "STL container internals, CRTP, concepts, constexpr, devirtualization & lambdas.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "cpp-memory-cache",
    label: "CPU Cache, False Sharing & Allocators",
    subtopic: "Computer Architecture & Memory",
    description: "L1/L2/L3 cache lines, false sharing, NUMA, custom arena/pool allocators.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "os-concurrency-atomics",
    label: "OS Internals, Lock-Free & Atomics",
    subtopic: "Operating Systems & Concurrency",
    description: "SPSC/MPSC ring buffers, std::memory_order, mutexes, threads & context switches.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "net-tcp-lowlatency",
    label: "TCP/IP, Epoll & Low-Latency Networking",
    subtopic: "Computer Networks",
    description: "OSI/TCP-IP stack, UDP multicast, epoll, socket buffers & jitter reduction.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "dist-consensus-cap",
    label: "Distributed Systems, CAP & Consensus",
    subtopic: "Distributed Systems",
    description: "Replication, Raft/Paxos, clocks, fault tolerance & distributed storage.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "sql-databases",
    label: "SQL, Indexing & Storage Engines",
    subtopic: "Databases & SQL",
    description: "Query optimization, B+ trees, LSM trees, MVCC, isolation levels & window functions.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "python-perf-async",
    label: "Python Internals, NumPy/Polars & Async",
    subtopic: "Python & Data Stack",
    description: "GIL, asyncio, vectorized NumPy/Pandas/Polars & Cython/profiling optimization.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "dsa-algos-core",
    label: "Core DSA, Graphs & Dynamic Programming",
    subtopic: "Algorithms & Data Structures",
    description: "Trees, shortest paths, DP, randomized algorithms & asymptotic bounds.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "dsa-rolling-streaming",
    label: "Streaming Windows, Heaps & Tries",
    subtopic: "Algorithms & Data Structures",
    description: "Monotonic deques, two-heap rolling medians, order-statistic trees & rate limiters.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "math-info-graph-game",
    label: "Information Theory, Graph & Game Theory",
    subtopic: "Mathematics & Theory",
    description: "Entropy, KL divergence, mutual information, Nash equilibria & combinatorial graphs.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "ai-ml-supervised",
    label: "Machine Learning, Causal Inference & A/B",
    subtopic: "Artificial Intelligence & ML",
    description: "Regression, gradient boosting, feature stores, CUPED & experimentation.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "ai-dl-transformers",
    label: "Deep Learning, RNN/LSTM & Transformers",
    subtopic: "Artificial Intelligence & ML",
    description: "Attention, sequence modeling, PyTorch & distributed model training.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },

  // === QUANT-DEVELOPER-SPECIFIC LEAVES (from Quant-Developers-Resources) ===
  {
    id: "hpc-kernel-bypass",
    label: "HPC, Kernel Bypass (DPDK/RDMA) & SIMD",
    subtopic: "High Performance Computing",
    description: "Solarflare ef_vi/OpenOnload, DPDK, RDMA, compiler intrinsics & SIMD.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "cuda-parallel-gpu",
    label: "CUDA, Work/Span & Parallel Computing",
    subtopic: "High Performance Computing",
    description: "GPU warps, prefix sum, reductions, Amdahl's & Gustafson's laws, MPI/OpenMP.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "signal-processing",
    label: "Signal Processing & Spectral Filtering",
    subtopic: "Quantitative Engineering Tools",
    description: "Fourier transforms, Kalman filtering, noise reduction & tick smoothing.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "r-statsmodels",
    label: "R, Statsmodels & Empirical Modeling",
    subtopic: "Quantitative Engineering Tools",
    description: "Vectorized R/dplyr workflows, OLS diagnostics & statistical testing libraries.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-probability",
    label: "Probability Theory & Markov Chains",
    subtopic: "Mathematics (Quant Foundations)",
    description: "Conditional expectation, limit theorems (LLN/CLT), absorbing & steady states.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-statistics",
    label: "Applied Statistics & Hypothesis Testing",
    subtopic: "Mathematics (Quant Foundations)",
    description: "MLE, confidence intervals, Bayesian inference & non-parametric tests.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-stochastic-ito",
    label: "Stochastic Calculus, Brownian Motion & Ito",
    subtopic: "Mathematics (Quant Foundations)",
    description: "Ito's Lemma, martingales, SDEs, Girsanov theorem & risk-neutral measure.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-linear-algebra",
    label: "Linear Algebra & Matrix Decompositions",
    subtopic: "Mathematics (Quant Foundations)",
    description: "SVD, Cholesky, PCA, eigenvalues & positive semi-definite covariance matrices.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-calculus-ode-pde",
    label: "Calculus, Taylor Series, ODEs & PDEs",
    subtopic: "Mathematics (Quant Foundations)",
    description: "Multivariate calculus, finite-difference schemes & Black-Scholes PDE.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-numerical-montecarlo",
    label: "Numerical Methods & Monte Carlo",
    subtopic: "Mathematics (Quant Foundations)",
    description: "Antithetic/control variates, Quasi-Monte Carlo, root finding & quadrature.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "math-optimization",
    label: "Optimization Theory & Convexity",
    subtopic: "Mathematics (Quant Foundations)",
    description: "Quadratic programming, Lagrange multipliers, simplex & convex duality.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "quant-brainteasers",
    label: "BrainTeasers, Puzzles & Expected Value",
    subtopic: "Quant Interview Puzzles",
    description: "Coin toss Markov patterns, symmetry puzzles, betting & market-making games.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fin-market-microstructure",
    label: "Market Microstructure & Order Books",
    subtopic: "Financial Theory & Markets",
    description: "Limit Order Book (LOB) matching engines, FIX/ITCH/OUCH & tick-to-trade.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fin-derivatives-options",
    label: "Derivatives, Options Pricing & Greeks",
    subtopic: "Financial Theory & Markets",
    description: "Black-Scholes-Merton, Delta/Gamma/Vega/Theta/Rho, vol surface & exotics.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fin-fixed-income-rates",
    label: "Fixed Income, Yield Curves & Rates",
    subtopic: "Financial Theory & Markets",
    description: "Bond pricing, duration/convexity, forward rates, swaps & Vasicek/Hull-White.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fin-portfolio-capm",
    label: "Portfolio Theory, CAPM & Factor Models",
    subtopic: "Financial Theory & Markets",
    description: "Mean-variance efficient frontier, Sharpe ratio, CAPM & Fama-French factors.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fin-econometrics-ts",
    label: "Econometrics, ARIMA, GARCH & Pairs",
    subtopic: "Econometrics & Time Series",
    description: "Stationarity, ACF/PACF, EWMA/GARCH volatility, panel data & cointegration.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fin-risk-var",
    label: "Risk Management (VaR, CVaR & Credit)",
    subtopic: "Risk Management",
    description: "Value at Risk, Expected Shortfall, stress testing, PD/LGD/EAD & liquidity risk.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "ai-rl-execution",
    label: "RL, Optimal Execution & Market Making",
    subtopic: "Algorithmic Trading & RL",
    description: "Almgren-Chriss execution, smart order routing, inventory skew & adverse selection.",
    roles: ["QuantDeveloper"],
  },

  // === SDE/SWE-SPECIFIC LEAVES ===
  {
    id: "swe-system-design",
    label: "Scalable System Design & Caching",
    subtopic: "System Design & Architecture",
    description: "Load balancers, CDNs, consistent hashing, distributed rate limiters & queues.",
    roles: ["SDE/SWE"],
  },
  {
    id: "swe-api-security",
    label: "APIs, Auth, Idempotency & Microservices",
    subtopic: "System Design & Architecture",
    description: "REST/gRPC contracts, JWT/session security, outbox pattern, retries & backpressure.",
    roles: ["SDE/SWE"],
  },
  {
    id: "swe-frontend-react",
    label: "Frontend, React/Next.js & Web Perf",
    subtopic: "Full-Stack & Product Engineering",
    description: "Reconciliation, SSR vs static edge, hydration, caching & Core Web Vitals.",
    roles: ["SDE/SWE"],
  },
  {
    id: "swe-testing-observability",
    label: "Testing, CI/CD & Production Observability",
    subtopic: "Engineering Craft & Operations",
    description: "Unit/integration testing, structured logs, OpenTelemetry traces & SLOs.",
    roles: ["SDE/SWE"],
  },
  {
    id: "swe-behavioral",
    label: "Behavioral, Postmortems & Trade-offs",
    subtopic: "Engineering Craft & Operations",
    description: "Incident postmortems, cross-team alignment, ambiguity & ownership stories.",
    roles: ["SDE/SWE"],
  },
];

export const QUANT_ROADMAP_TREE: RoadmapBranch[] = [
  {
    id: "q_systems_cpp",
    title: "1. Low-Latency C++, Architecture & OS",
    subtitle: "C++, Computer Architecture, OS, HPC & CUDA",
    leafIds: [
      "cpp-basics-oop",
      "cpp-templates-stl",
      "cpp-memory-cache",
      "os-concurrency-atomics",
      "hpc-kernel-bypass",
      "cuda-parallel-gpu",
    ],
  },
  {
    id: "q_net_dist",
    title: "2. Networking, Distributed Systems & SQL",
    subtitle: "Computer Networks, Distributed Systems & SQL",
    leafIds: ["net-tcp-lowlatency", "dist-consensus-cap", "sql-databases"],
  },
  {
    id: "q_math",
    title: "3. Mathematics & Quant Puzzles",
    subtitle: "Probability, Stochastic Calculus, Linear Algebra, Numerical & BrainTeasers",
    leafIds: [
      "math-probability",
      "math-statistics",
      "math-stochastic-ito",
      "math-linear-algebra",
      "math-calculus-ode-pde",
      "math-numerical-montecarlo",
      "math-optimization",
      "math-info-graph-game",
      "quant-brainteasers",
    ],
  },
  {
    id: "q_finance_risk",
    title: "4. Financial Theory, Microstructure & Risk",
    subtitle: "Order Books, Derivatives, Fixed Income, Econometrics & Risk",
    leafIds: [
      "fin-market-microstructure",
      "fin-derivatives-options",
      "fin-fixed-income-rates",
      "fin-portfolio-capm",
      "fin-econometrics-ts",
      "fin-risk-var",
    ],
  },
  {
    id: "q_algos_ai",
    title: "5. DSA, Python/R Tooling & Quant AI",
    subtitle: "Algorithms, Python/Polars, Signal Processing, ML/DL & RL Execution",
    leafIds: [
      "dsa-algos-core",
      "dsa-rolling-streaming",
      "python-perf-async",
      "signal-processing",
      "r-statsmodels",
      "ai-ml-supervised",
      "ai-dl-transformers",
      "ai-rl-execution",
    ],
  },
];

export const SWE_ROADMAP_TREE: RoadmapBranch[] = [
  {
    id: "s_dsa",
    title: "1. Data Structures & Algorithms",
    subtitle: "Core DSA, Streaming Windows & Graph Theory",
    leafIds: [
      "dsa-algos-core",
      "dsa-rolling-streaming",
      "math-info-graph-game",
    ],
  },
  {
    id: "s_systems",
    title: "2. Systems, C++, Concurrency & Networking",
    subtitle: "Memory, Lock-Free Concurrency, OS & TCP/IP",
    leafIds: [
      "cpp-basics-oop",
      "cpp-templates-stl",
      "cpp-memory-cache",
      "os-concurrency-atomics",
      "net-tcp-lowlatency",
    ],
  },
  {
    id: "s_design_db",
    title: "3. System Design, Distributed Systems & Databases",
    subtitle: "Scalability, Consensus, SQL Storage & API Security",
    leafIds: [
      "swe-system-design",
      "dist-consensus-cap",
      "sql-databases",
      "swe-api-security",
    ],
  },
  {
    id: "s_fullstack_ai",
    title: "4. Full-Stack, Python & Applied AI",
    subtitle: "React/Next.js, Python Async & ML/Deep Learning",
    leafIds: [
      "swe-frontend-react",
      "python-perf-async",
      "ai-ml-supervised",
      "ai-dl-transformers",
    ],
  },
  {
    id: "s_craft",
    title: "5. Engineering Craft & Behavioral",
    subtitle: "Testing, Observability & Leadership",
    leafIds: ["swe-testing-observability", "swe-behavioral"],
  },
];

export const LEAF_BY_ID = new Map(ROADMAP_LEAVES.map((l) => [l.id, l]));

export function getRoadmapForRole(role: JobRole): RoadmapBranch[] {
  return role === "QuantDeveloper" ? QUANT_ROADMAP_TREE : SWE_ROADMAP_TREE;
}

export function getLeavesForRole(role: JobRole): RoadmapLeaf[] {
  return ROADMAP_LEAVES.filter((l) => l.roles.includes(role));
}

/**
 * Resolves a leaf by topicId or fuzzy topic label so imported/admin questions
 * automatically inherit shared role membership (`forSwe` and `forQuant`).
 */
export function resolveTopicMetadata(input: {
  topicId?: string;
  topic: string;
}): {
  topicId: string;
  topic: string;
  subtopic: string;
  forSwe: boolean;
  forQuant: boolean;
} {
  if (input.topicId && LEAF_BY_ID.has(input.topicId)) {
    const leaf = LEAF_BY_ID.get(input.topicId)!;
    return {
      topicId: leaf.id,
      topic: leaf.label,
      subtopic: leaf.subtopic,
      forSwe: leaf.roles.includes("SDE/SWE"),
      forQuant: leaf.roles.includes("QuantDeveloper"),
    };
  }

  const normalized = input.topic.trim().toLowerCase();
  const exact = ROADMAP_LEAVES.find(
    (l) =>
      l.id.toLowerCase() === normalized || l.label.toLowerCase() === normalized
  );
  if (exact) {
    return {
      topicId: exact.id,
      topic: exact.label,
      subtopic: exact.subtopic,
      forSwe: exact.roles.includes("SDE/SWE"),
      forQuant: exact.roles.includes("QuantDeveloper"),
    };
  }

  // Fuzzy keyword match to canonical leaf
  const fuzzy = ROADMAP_LEAVES.find((l) => {
    const words = normalized.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    const hay = `${l.label} ${l.subtopic} ${l.description}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });
  if (fuzzy) {
    return {
      topicId: fuzzy.id,
      topic: input.topic.trim() || fuzzy.label,
      subtopic: fuzzy.subtopic,
      forSwe: fuzzy.roles.includes("SDE/SWE"),
      forQuant: fuzzy.roles.includes("QuantDeveloper"),
    };
  }

  // Default custom topic visible in both unless admin overrides
  const slug = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    topicId: slug || "custom-topic",
    topic: input.topic.trim() || "General",
    subtopic: "Custom Topics",
    forSwe: true,
    forQuant: true,
  };
}
