import type { JobRole } from "@/types/domain";

export interface RoadmapLeaf {
  id: string;
  label: string;
  subtopic: string;
  description: string;
  roles: JobRole[];
}

export interface RoadmapSubtopicGroup {
  id: string;
  title: string;
  subtitle?: string;
  leafIds?: string[];
  children?: RoadmapSubtopicGroup[];
}

export interface RoadmapBranch {
  id: string;
  title: string;
  subtitle: string;
  subtopics: RoadmapSubtopicGroup[];
  leafIds: string[];
}

/**
 * Legacy topicId -> descriptive topicId mapping so pre-existing D1 records
 * and JSON question packs automatically upgrade without breaking links.
 */
export const LEGACY_TOPIC_ID_MAP: Record<string, string> = {
  "cpp-basics-oop": "cpp-core-raii-smart-pointers",
  "cpp-templates-stl": "cpp-templates-crtp-concepts",
  "cpp-memory-cache": "cpu-cache-false-sharing-alignment",
  "os-concurrency-atomics": "lock-free-ring-buffers-atomics-memory-order",
  "net-tcp-lowlatency": "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
  "dist-consensus-cap": "distributed-consensus-cap-raft-paxos",
  "sql-databases": "database-internals-btree-lsm-mvcc",
  "python-perf-async": "python-internals-gil-asyncio-numpy-polars",
  "dsa-algos-core": "core-dsa-arrays-trees-graphs-dp",
  "dsa-rolling-streaming": "streaming-sliding-windows-heaps-tries",
  "math-info-graph-game": "graph-theory-game-theory-info-theory",
  "ai-ml-supervised": "machine-learning-boosting-causal-cuped",
  "ai-dl-transformers": "deep-learning-rnn-lstm-transformers",
  "hpc-kernel-bypass": "kernel-bypass-dpdk-rdma-efvi",
  "cuda-parallel-gpu": "cuda-gpu-architecture-warps-roofline",
  "signal-processing": "signal-processing-fourier-kalman-filter",
  "r-statsmodels": "r-statsmodels-empirical-modeling",
  "math-probability": "probability-theory-limit-theorems-markov",
  "math-statistics": "applied-statistics-mle-bayesian-testing",
  "math-stochastic-ito": "stochastic-calculus-brownian-ito-girsanov",
  "math-linear-algebra": "linear-algebra-eigen-svd-cholesky-pca",
  "math-calculus-ode-pde": "calculus-taylor-odes-pdes",
  "math-numerical-montecarlo": "numerical-methods-monte-carlo-variance",
  "math-optimization": "convex-optimization-qp-lagrange-duality",
  "quant-brainteasers": "quant-brainteasers-expected-value-games",
  "fin-market-microstructure": "market-microstructure-limit-order-books",
  "fin-derivatives-options": "derivatives-options-black-scholes-greeks",
  "fin-fixed-income-rates": "fixed-income-bonds-duration-swaps-rates",
  "fin-portfolio-capm": "portfolio-theory-markowitz-capm-factors",
  "fin-econometrics-ts": "econometrics-time-series-arima-garch",
  "fin-risk-var": "risk-management-var-cvar-credit-basel",
  "ai-rl-execution": "optimal-execution-almgren-chriss-making",
  "swe-system-design": "scalable-system-design-caching-sharding",
  "swe-api-security": "microservices-apis-idempotency-outbox",
  "swe-frontend-react": "frontend-react-nextjs-web-performance",
  "swe-testing-observability": "testing-cicd-opentelemetry-observability",
  "swe-behavioral": "behavioral-postmortems-tradeoffs",
};

/**
 * Comprehensive canonical leaf registry combining Quant-Developers-Resources,
 * Low-Latency Systems Projects, and full SDE/SWE Engineering tracks.
 * Every topicId strictly reflects its exact topic name.
 */
export const ROADMAP_LEAVES: RoadmapLeaf[] = [
  // === 1. MODERN C++, ARCHITECTURE, OS & LOW-LATENCY HPC ===
  {
    id: "cpp-core-raii-smart-pointers",
    label: "C++ Core, RAII, Smart Pointers & OOP",
    subtopic: "Modern C++ > Core Language & Memory Ownership",
    description:
      "RAII, Rule of 0/3/5, unique_ptr vs shared_ptr control blocks, virtual vtables & const correctness.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "cpp-move-semantics-value-categories",
    label: "Move Semantics, Rvalue References & Perfect Forwarding",
    subtopic: "Modern C++ > Core Language & Memory Ownership",
    description:
      "lvalues/xvalues/prvalues, std::move, std::forward, NRVO/RVO & exception-safe noexcept moves.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "cpp-templates-crtp-concepts",
    label: "Templates, SFINAE, Concepts & CRTP",
    subtopic: "Modern C++ > Metaprogramming & Compile-Time",
    description:
      "Variadic templates, C++20 concepts, constexpr/consteval, CRTP static polymorphism & type erasure.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "cpp-stl-container-internals",
    label: "STL Internals & Allocator-Aware Containers",
    subtopic: "Modern C++ > Metaprogramming & Compile-Time",
    description:
      "std::vector vs deque vs flat_hash_map, small-buffer optimization, PMR allocators & iterator invalidation.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "cpu-cache-false-sharing-alignment",
    label: "CPU Cache, False Sharing, NUMA & Data Alignment",
    subtopic: "Computer Architecture & Memory Layout",
    description:
      "64B L1/L2/L3 cache lines, MESI coherency, alignas(64), AoS vs SoA, NUMA pinning & hugepages.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "custom-memory-allocators-arenas",
    label: "Custom Memory Allocators, Arenas & Object Pools",
    subtopic: "Computer Architecture & Memory Layout",
    description:
      "Bump/arena allocators, lock-free slab & fixed-size object pools, tcmalloc/jemalloc & zero-malloc hot paths.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "compiler-optimization-branchless-simd",
    label: "Compiler Optimizations, Branchless Code & SIMD",
    subtopic: "Computer Architecture & Memory Layout",
    description:
      "AVX2/AVX-512 intrinsics, branch prediction, [[likely]]/cmov, strict aliasing, LTO/PGO & inlining.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "linux-virtual-memory-syscalls-scheduling",
    label: "Linux Virtual Memory, Page Tables & Syscalls",
    subtopic: "Operating Systems > Linux Kernel & Low-Level I/O",
    description:
      "TLB shootdowns, page faults, CFS vs SCHED_FIFO, isolcpus, context switches & vDSO clock_gettime.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "ipc-shared-memory-mmap-zerocopy",
    label: "IPC, Shared Memory (shm), mmap & Zero-Copy",
    subtopic: "Operating Systems > Linux Kernel & Low-Level I/O",
    description:
      "POSIX shm_open, mmap MAP_SHARED/MAP_POPULATE, io_uring, sendfile, eventfd & cross-process rings.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "multithreading-mutexes-thread-pools",
    label: "Multithreading, Mutexes, Condition Variables & Pools",
    subtopic: "Operating Systems > Concurrency & Synchronization",
    description:
      "std::mutex vs shared_mutex, spurious wakeups, futex contention, work-stealing queues & deadlock prevention.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "lock-free-ring-buffers-atomics-memory-order",
    label: "Lock-Free Ring Buffers, Atomics & Memory Order",
    subtopic: "Operating Systems > Concurrency & Synchronization",
    description:
      "SPSC/MPSC circular buffers, acquire-release vs seq_cst, CAS loops, ABA problem & epoch reclamation.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "kernel-bypass-dpdk-rdma-efvi",
    label: "Kernel Bypass Networking (DPDK, RDMA, ef_vi)",
    subtopic: "High Performance Computing & Acceleration",
    description:
      "Solarflare OpenOnload/ef_vi, DPDK PMDs, InfiniBand RDMA verbs, busy-polling RX descriptors & NIC tuning.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "cuda-gpu-architecture-warps-roofline",
    label: "CUDA, GPU Warps, Memory Coalescing & Roofline",
    subtopic: "High Performance Computing & Acceleration",
    description:
      "SM warps, SIMT divergence, shared memory bank conflicts, coalesced global loads & roofline intensity.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "parallel-computing-openmp-mpi-work-span",
    label: "Parallel Computing (OpenMP, MPI, Work/Span)",
    subtopic: "High Performance Computing & Acceleration",
    description:
      "Work/Span DAGs, Brent's theorem, Amdahl vs Gustafson laws, parallel prefix scans & OpenMP/MPI reductions.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fpga-hardware-pipelines-vhdl",
    label: "FPGA Low-Latency Hardware Pipelines & VHDL",
    subtopic: "High Performance Computing & Acceleration",
    description:
      "RTL tick-to-trade pipelines, BRAM lookup tables, LUT/FF timing closure, AXI streams & deterministic jitter.",
    roles: ["QuantDeveloper"],
  },

  // === 2. NETWORKING, DISTRIBUTED SYSTEMS & DATA STORAGE ===
  {
    id: "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
    label: "TCP/IP, UDP Multicast & Epoll/Kqueue Non-Blocking I/O",
    subtopic: "Computer Networks & Market Data",
    description:
      "TCP Nagle/TCP_NODELAY, SYN/ACK congestion control, UDP multicast gap recovery, epoll edge-triggered & kqueue.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "network-security-tls-oauth-firewalls",
    label: "Network Security, TLS/SSL, NAT & OAuth",
    subtopic: "Computer Networks & Market Data",
    description:
      "TLS 1.3 handshake, asymmetric vs symmetric ciphers, mTLS, NAT traversal, OAuth2/JWT & zero-trust gateways.",
    roles: ["SDE/SWE"],
  },
  {
    id: "market-data-feeds-fix-itch-ptp-sync",
    label: "Market Data Feeds (FIX/ITCH/FAST), ZeroMQ & PTP Sync",
    subtopic: "Computer Networks & Market Data",
    description:
      "Binary ITCH/OUCH vs FIX/FAST decoding, A/B feed arbitration, sequence recovery, PTP IEEE-1588 clock sync & colocation.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "distributed-consensus-cap-raft-paxos",
    label: "Distributed Systems, CAP, Consensus (Raft/Paxos)",
    subtopic: "Distributed Systems > Consensus & Fault Tolerance",
    description:
      "CAP/PACELC, Raft leader election & log replication, Paxos, Lamport/Vector clocks, fencing tokens & split-brain.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "distributed-storage-gfs-s3-kafka-streams",
    label: "Distributed Storage (GFS/S3) & Streaming (Kafka)",
    subtopic: "Distributed Systems > Consensus & Fault Tolerance",
    description:
      "Partitioned append-only logs, Kafka consumer offsets & ISR, GFS/HDFS chunk masters & exactly-once semantics.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "scalable-system-design-caching-sharding",
    label: "Scalable System Design, Caching, CDN & Sharding",
    subtopic: "Distributed Systems > High-Scale Web Architecture",
    description:
      "Consistent hashing, virtual nodes, Redis write-through/back caching, CDNs, token-bucket rate limiters & queues.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "microservices-apis-idempotency-outbox",
    label: "APIs (REST/gRPC), Idempotency & Outbox Pattern",
    subtopic: "Distributed Systems > High-Scale Web Architecture",
    description:
      "Protobuf/gRPC streaming, idempotency keys, transactional outbox, circuit breakers, DLQs & load shedding.",
    roles: ["SDE/SWE"],
  },
  {
    id: "sql-joins-ctes-window-functions",
    label: "SQL Joins, CTEs, Window Functions & Pivoting",
    subtopic: "Databases > SQL Query & Analytical Mastery",
    description:
      "Self/outer joins, recursive CTEs, ROW_NUMBER/LAG/LEAD window frames, GROUPING SETS & time-series as-of joins.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "database-internals-btree-lsm-mvcc",
    label: "Database Internals (B+ Trees, LSM, MVCC & Tuning)",
    subtopic: "Databases > Storage Engines & Transactions",
    description:
      "B+ tree page splits vs LSM compaction & bloom filters, WAL recovery, MVCC snapshot isolation & write skew.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },

  // === 3. DATA STRUCTURES, ALGORITHMS & DISCRETE THEORY ===
  {
    id: "core-dsa-arrays-trees-graphs-dp",
    label: "Core DSA (Arrays, Trees, Shortest Paths & DP)",
    subtopic: "Algorithms & Data Structures > Core Problem Solving",
    description:
      "Two-pointer, BFS/DFS, Dijkstra/Bellman-Ford, topological DAGs, segment trees, state compression & DP transitions.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "randomized-bit-amortized-algorithms",
    label: "Randomized Algorithms, Bit Manipulation & Amortized Bounds",
    subtopic: "Algorithms & Data Structures > Core Problem Solving",
    description:
      "Reservoir sampling, Bloom/Count-Min sketches, QuickSelect, skip lists, bitmasks & potential-method amortization.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "streaming-sliding-windows-heaps-tries",
    label: "Streaming Sliding Windows, Heaps, Tries & Order Trees",
    subtopic: "Algorithms & Data Structures > Streaming & Real-Time Windows",
    description:
      "Monotonic deques, dual-heap running medians, compressed radix tries, Fenwick/BIT & sliding VWAP aggregators.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "graph-theory-game-theory-info-theory",
    label: "Information Theory, Game Theory & Graph Theory",
    subtopic: "Discrete Mathematics & Theory",
    description:
      "Shannon entropy, KL divergence, cross-entropy, Nash equilibria, max-flow min-cut & bipartite matching.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },

  // === 4. QUANT MATHEMATICS, STOCHASTIC CALCULUS & PUZZLES ===
  {
    id: "probability-theory-limit-theorems-markov",
    label: "Probability Theory, LLN/CLT & Markov Chains",
    subtopic: "Probability, Stats & Puzzles > Probability & Stochastic Chains",
    description:
      "Bayes rule, tower property E[E[X|Y]], LLN/CLT convergence, transition matrices, absorbing & stationary states.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "applied-statistics-mle-bayesian-testing",
    label: "Applied Statistics, MLE, Bayesian & Hypothesis Tests",
    subtopic: "Probability, Stats & Puzzles > Probability & Stochastic Chains",
    description:
      "MLE/Fisher information, Cramér-Rao lower bound, conjugate priors, p-values, power analysis & non-parametric tests.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "quant-brainteasers-expected-value-games",
    label: "Quant BrainTeasers, Expected Value & Betting Games",
    subtopic: "Probability, Stats & Puzzles > BrainTeasers & Trading Games",
    description:
      "Martingale stopping bets, coin-sequence waiting times, dice/card symmetry, Kelly growth & auction strategies.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "linear-algebra-eigen-svd-cholesky-pca",
    label: "Linear Algebra, Eigenvalues, SVD, Cholesky & PCA",
    subtopic: "Continuous Math & Numerical > Linear Algebra, Calculus & Optimization",
    description:
      "Spectral decomposition, SVD conditioning, Cholesky LL^T for correlated Brownian paths, PSD covariance shrinkage & PCA.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "calculus-taylor-odes-pdes",
    label: "Calculus, Taylor Series, ODEs & Financial PDEs",
    subtopic: "Continuous Math & Numerical > Linear Algebra, Calculus & Optimization",
    description:
      "Multivariate gradients/Hessians, Taylor expansions, heat equation transform & Crank-Nicolson finite differences.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "convex-optimization-qp-lagrange-duality",
    label: "Optimization Theory, Convexity & Lagrange Duality",
    subtopic: "Continuous Math & Numerical > Linear Algebra, Calculus & Optimization",
    description:
      "KKT optimality, quadratic programming, SOCP/LP duality, interior-point solvers & L1/L2 regularized portfolios.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "stochastic-calculus-brownian-ito-girsanov",
    label: "Stochastic Calculus, Brownian Motion, Ito & Girsanov",
    subtopic: "Continuous Math & Numerical > Stochastic Calculus & Numerical",
    description:
      "Quadratic variation (dW)^2 = dt, Ito's Lemma, SDE solutions, Feynman-Kac, Radon-Nikodym & risk-neutral pricing.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "numerical-methods-monte-carlo-variance",
    label: "Numerical Methods, Monte Carlo & Variance Reduction",
    subtopic: "Continuous Math & Numerical > Stochastic Calculus & Numerical",
    description:
      "Antithetic & control variates, importance sampling, Halton/Sobol Quasi-MC, Euler-Maruyama/Milstein & Brent root finding.",
    roles: ["QuantDeveloper"],
  },

  // === 5. FINANCIAL THEORY, MICROSTRUCTURE, ECONOMETRICS & RISK ===
  {
    id: "market-microstructure-limit-order-books",
    label: "Market Microstructure, Order Books & Matching Engines",
    subtopic: "Microstructure & Optimal Execution",
    description:
      "Price-time FIFO matching, O(1) limit-level doubly linked lists, queue position, spread decomposition & toxicity (VPIN).",
    roles: ["QuantDeveloper"],
  },
  {
    id: "optimal-execution-almgren-chriss-making",
    label: "Optimal Execution (Almgren-Chriss), SOR & Market Making",
    subtopic: "Microstructure & Optimal Execution",
    description:
      "Temporary vs permanent market impact, Avellaneda-Stoikov inventory skew, TWAP/VWAP schedules & adverse selection.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "derivatives-options-black-scholes-greeks",
    label: "Derivatives, Black-Scholes, Greeks & Exotics",
    subtopic: "Asset Pricing & Markets > Derivatives, Options & Fixed Income",
    description:
      "Put-call parity, BSM hedging & gamma scalping, volatility smile/Dupire local vol, Heston & barrier/Asian exotics.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "fixed-income-bonds-duration-swaps-rates",
    label: "Fixed Income, Yield Curves, Swaps & Vasicek/CIR",
    subtopic: "Asset Pricing & Markets > Derivatives, Options & Fixed Income",
    description:
      "Zero-coupon bootstrapping, DV01/Macaulay/modified duration, convexity, IRS swaps & Vasicek/CIR/Hull-White short rates.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "portfolio-theory-markowitz-capm-factors",
    label: "Portfolio Theory, Markowitz, CAPM & Factor Models",
    subtopic: "Asset Pricing & Markets > Portfolio Theory & Time Series",
    description:
      "Mean-variance frontier, Black-Litterman, Risk Parity, Sharpe/Sortino/IR, CAPM, Fama-French 5-factor & IC/IR alpha decay.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "econometrics-time-series-arima-garch",
    label: "Econometrics, Time Series (ARIMA/GARCH) & Cointegration",
    subtopic: "Asset Pricing & Markets > Portfolio Theory & Time Series",
    description:
      "ADF unit roots, ACF/PACF, Box-Jenkins ARIMA, EWMA/ARCH/GARCH volatility clustering, OLS assumptions & Engle-Granger/Johansen.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "risk-management-var-cvar-credit-basel",
    label: "Risk Management (VaR/CVaR, Credit PD/LGD & Basel)",
    subtopic: "Quantitative & Regulatory Risk Management",
    description:
      "Historical/parametric/MC VaR, Expected Shortfall coherence, Kupiec backtesting, Copulas, Merton structural credit & Basel III.",
    roles: ["QuantDeveloper"],
  },

  // === 6. PYTHON/R DATA STACK, SIGNAL PROCESSING & APPLIED AI ===
  {
    id: "python-internals-gil-asyncio-numpy-polars",
    label: "Python Internals (GIL/Asyncio), NumPy & Polars",
    subtopic: "Quant Data Stack & Signal Tooling",
    description:
      "GIL contention, asyncio event loop, NumPy strided memory views/broadcasting, Polars lazy Arrow plans & Cython/pybind11.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "signal-processing-fourier-kalman-filter",
    label: "Signal Processing, Fourier Transforms & Kalman Filter",
    subtopic: "Quant Data Stack & Signal Tooling",
    description:
      "FFT spectral decomposition, aliasing/Nyquist, FIR/EMA phase lag, discrete state-space Kalman filtering & innovation residuals.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "r-statsmodels-empirical-modeling",
    label: "R, Statsmodels, Panel Regression & Diagnostics",
    subtopic: "Quant Data Stack & Signal Tooling",
    description:
      "R vectorized data.table/dplyr, statsmodels OLS/GLM Newey-West HAC standard errors, panel fixed-effects & ANOVA.",
    roles: ["QuantDeveloper"],
  },
  {
    id: "machine-learning-boosting-causal-cuped",
    label: "Machine Learning, Boosting, Causal Inference & CUPED",
    subtopic: "AI & ML Engineering > Classical ML & Experimentation",
    description:
      "Bias-variance, GBDT/XGBoost/LightGBM, purged cross-validation vs lookahead bias, causal DiD/propensity & CUPED variance reduction.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "deep-learning-rnn-lstm-transformers",
    label: "Deep Learning, RNN/LSTM, Transformers & PyTorch",
    subtopic: "AI & ML Engineering > Deep Learning, Sequence & Scaling",
    description:
      "Backprop gradients, LSTM vs multi-head self-attention complexity, LayerNorm, KV caching, mixed precision & DDP training.",
    roles: ["SDE/SWE", "QuantDeveloper"],
  },
  {
    id: "reinforcement-learning-mdp-ppo-trading",
    label: "Reinforcement Learning (MDP, Q-Learning, PPO) in Finance",
    subtopic: "AI & ML Engineering > Deep Learning, Sequence & Scaling",
    description:
      "Bellman equations, Double Q-Learning, policy gradients/GAE, PPO clipping, exploration UCB/Thompson & backtest slippage traps.",
    roles: ["QuantDeveloper"],
  },

  // === 7. FULL-STACK PRODUCT ENGINEERING, OPS & BEHAVIORAL ===
  {
    id: "frontend-react-nextjs-web-performance",
    label: "Frontend Engineering, React/Next.js & Web Perf",
    subtopic: "Full-Stack Product & Engineering Craft",
    description:
      "React reconciliation/fiber, SSR vs RSC vs static edge, hydration waterfalls, INP/LCP optimization & state memoization.",
    roles: ["SDE/SWE"],
  },
  {
    id: "testing-cicd-opentelemetry-observability",
    label: "Testing, CI/CD & Production Observability (SLOs)",
    subtopic: "Full-Stack Product & Engineering Craft",
    description:
      "Unit vs contract vs chaos testing, canary rollouts, OpenTelemetry distributed traces, p99 latency histograms & error budgets.",
    roles: ["SDE/SWE"],
  },
  {
    id: "behavioral-postmortems-tradeoffs",
    label: "Behavioral Interviews, Postmortems & Trade-offs",
    subtopic: "Full-Stack Product & Engineering Craft",
    description:
      "Blameless incident postmortems, architectural conflict resolution, scope cuts under deadlines & ownership narratives.",
    roles: ["SDE/SWE"],
  },
];

export function getGroupLeafIds(group: RoadmapSubtopicGroup): string[] {
  const ids: string[] = [...(group.leafIds ?? [])];
  if (group.children) {
    for (const child of group.children) {
      ids.push(...getGroupLeafIds(child));
    }
  }
  return Array.from(new Set(ids));
}

export function getBranchLeafIds(branch: RoadmapBranch): string[] {
  return branch.leafIds;
}

function makeBranch(def: {
  id: string;
  title: string;
  subtitle: string;
  subtopics: RoadmapSubtopicGroup[];
}): RoadmapBranch {
  const allLeafIds: string[] = [];
  for (const sg of def.subtopics) {
    allLeafIds.push(...getGroupLeafIds(sg));
  }
  return {
    ...def,
    leafIds: Array.from(new Set(allLeafIds)),
  };
}

export const QUANT_ROADMAP_TREE: RoadmapBranch[] = [
  makeBranch({
    id: "pillar-cpp-os-hpc",
    title: "1. Low-Latency C++, Architecture, OS & HPC",
    subtitle: "Modern C++, Memory Layout, Linux/Atomics & Kernel Bypass / GPU / FPGA",
    subtopics: [
      {
        id: "subtopic-modern-cpp",
        title: "Modern C++ Engineering",
        subtitle: "Language ownership fundamentals & zero-overhead abstractions",
        children: [
          {
            id: "nested-cpp-ownership",
            title: "Core C++, Ownership & Move Semantics",
            leafIds: [
              "cpp-core-raii-smart-pointers",
              "cpp-move-semantics-value-categories",
            ],
          },
          {
            id: "nested-cpp-metaprogramming",
            title: "Templates, CRTP & STL Internals",
            leafIds: [
              "cpp-templates-crtp-concepts",
              "cpp-stl-container-internals",
            ],
          },
        ],
      },
      {
        id: "subtopic-arch-memory",
        title: "Computer Architecture & Ultra-Low-Latency Memory",
        leafIds: [
          "cpu-cache-false-sharing-alignment",
          "custom-memory-allocators-arenas",
          "compiler-optimization-branchless-simd",
        ],
      },
      {
        id: "subtopic-os-concurrency",
        title: "Operating Systems & Concurrency",
        subtitle: "Kernel internals, IPC & lock-free synchronization",
        children: [
          {
            id: "nested-linux-kernel-io",
            title: "Linux Virtual Memory, Syscalls & Zero-Copy IPC",
            leafIds: [
              "linux-virtual-memory-syscalls-scheduling",
              "ipc-shared-memory-mmap-zerocopy",
            ],
          },
          {
            id: "nested-lockfree-atomics",
            title: "Multithreading, Mutexes & Lock-Free Ring Buffers",
            leafIds: [
              "multithreading-mutexes-thread-pools",
              "lock-free-ring-buffers-atomics-memory-order",
            ],
          },
        ],
      },
      {
        id: "subtopic-hpc-hardware",
        title: "High Performance Computing, CUDA & FPGA",
        leafIds: [
          "kernel-bypass-dpdk-rdma-efvi",
          "cuda-gpu-architecture-warps-roofline",
          "parallel-computing-openmp-mpi-work-span",
          "fpga-hardware-pipelines-vhdl",
        ],
      },
    ],
  }),
  makeBranch({
    id: "pillar-networking-distributed-db",
    title: "2. Networking, Market Feeds, Distributed Systems & SQL",
    subtitle: "TCP/UDP/FIX/ITCH, Consensus & Storage Engines",
    subtopics: [
      {
        id: "subtopic-networks-feeds",
        title: "Low-Latency Networking & Market Feeds",
        leafIds: [
          "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
          "market-data-feeds-fix-itch-ptp-sync",
        ],
      },
      {
        id: "subtopic-distributed-core",
        title: "Distributed Systems & Storage",
        leafIds: [
          "distributed-consensus-cap-raft-paxos",
          "distributed-storage-gfs-s3-kafka-streams",
          "scalable-system-design-caching-sharding",
        ],
      },
      {
        id: "subtopic-databases-sql",
        title: "Databases & SQL Engineering",
        children: [
          {
            id: "nested-sql-analytics",
            title: "SQL Joins, Window Functions & Pivoting",
            leafIds: ["sql-joins-ctes-window-functions"],
          },
          {
            id: "nested-storage-engines",
            title: "Storage Engines (B+ Trees, LSM & MVCC)",
            leafIds: ["database-internals-btree-lsm-mvcc"],
          },
        ],
      },
    ],
  }),
  makeBranch({
    id: "pillar-quant-math-puzzles",
    title: "3. Quantitative Mathematics & Puzzles",
    subtitle: "Probability, Stochastic Calculus, Linear Algebra, Numerical & BrainTeasers",
    subtopics: [
      {
        id: "subtopic-prob-stats-puzzles",
        title: "Probability, Statistics & Puzzles",
        children: [
          {
            id: "nested-prob-markov",
            title: "Probability, Limit Theorems, Markov & Statistics",
            leafIds: [
              "probability-theory-limit-theorems-markov",
              "applied-statistics-mle-bayesian-testing",
            ],
          },
          {
            id: "nested-brainteasers",
            title: "BrainTeasers & Market-Making Games",
            leafIds: ["quant-brainteasers-expected-value-games"],
          },
        ],
      },
      {
        id: "subtopic-continuous-stochastic",
        title: "Linear Algebra, Stochastic Calculus & Numerical Methods",
        children: [
          {
            id: "nested-linalg-calc-opt",
            title: "Linear Algebra, Calculus/PDEs & Convex Optimization",
            leafIds: [
              "linear-algebra-eigen-svd-cholesky-pca",
              "calculus-taylor-odes-pdes",
              "convex-optimization-qp-lagrange-duality",
            ],
          },
          {
            id: "nested-stochastic-mc",
            title: "Stochastic Calculus (Ito) & Monte Carlo Simulation",
            leafIds: [
              "stochastic-calculus-brownian-ito-girsanov",
              "numerical-methods-monte-carlo-variance",
            ],
          },
        ],
      },
      {
        id: "subtopic-discrete-info-game",
        title: "Information, Graph & Game Theory",
        leafIds: ["graph-theory-game-theory-info-theory"],
      },
    ],
  }),
  makeBranch({
    id: "pillar-finance-microstructure-risk",
    title: "4. Financial Theory, Microstructure, Econometrics & Risk",
    subtitle: "LOBs, Derivatives, Fixed Income, Time Series & VaR/CVaR",
    subtopics: [
      {
        id: "subtopic-microstructure-execution",
        title: "Market Microstructure & Optimal Execution",
        leafIds: [
          "market-microstructure-limit-order-books",
          "optimal-execution-almgren-chriss-making",
        ],
      },
      {
        id: "subtopic-pricing-econometrics",
        title: "Asset Pricing, Portfolios & Time Series Econometrics",
        children: [
          {
            id: "nested-derivatives-rates",
            title: "Derivatives (Options/Greeks) & Fixed Income",
            leafIds: [
              "derivatives-options-black-scholes-greeks",
              "fixed-income-bonds-duration-swaps-rates",
            ],
          },
          {
            id: "nested-portfolio-econometrics",
            title: "Portfolio Factor Models & ARIMA/GARCH Econometrics",
            leafIds: [
              "portfolio-theory-markowitz-capm-factors",
              "econometrics-time-series-arima-garch",
            ],
          },
        ],
      },
      {
        id: "subtopic-risk-mgmt",
        title: "Risk Management & Regulatory Models",
        leafIds: ["risk-management-var-cvar-credit-basel"],
      },
    ],
  }),
  makeBranch({
    id: "pillar-dsa-python-quant-ai",
    title: "5. DSA, Python/R Tooling, Signals & Quant AI",
    subtitle: "Algorithms, Python/Polars, Signal Processing, ML/DL & Financial RL",
    subtopics: [
      {
        id: "subtopic-dsa-quant",
        title: "Data Structures & Streaming Algorithms",
        leafIds: [
          "core-dsa-arrays-trees-graphs-dp",
          "randomized-bit-amortized-algorithms",
          "streaming-sliding-windows-heaps-tries",
        ],
      },
      {
        id: "subtopic-python-r-signals",
        title: "Python/NumPy/Polars, R & Signal Processing",
        leafIds: [
          "python-internals-gil-asyncio-numpy-polars",
          "signal-processing-fourier-kalman-filter",
          "r-statsmodels-empirical-modeling",
        ],
      },
      {
        id: "subtopic-quant-ai-ml",
        title: "Machine Learning, Deep Learning & Reinforcement Learning",
        children: [
          {
            id: "nested-ml-dl",
            title: "ML, Boosting, Causal A/B & Sequence Transformers",
            leafIds: [
              "machine-learning-boosting-causal-cuped",
              "deep-learning-rnn-lstm-transformers",
            ],
          },
          {
            id: "nested-fin-rl",
            title: "Reinforcement Learning in Quantitative Trading",
            leafIds: ["reinforcement-learning-mdp-ppo-trading"],
          },
        ],
      },
    ],
  }),
];

export const SWE_ROADMAP_TREE: RoadmapBranch[] = [
  makeBranch({
    id: "swe-pillar-dsa",
    title: "1. Data Structures, Algorithms & Theory",
    subtitle: "Graphs, DP, Streaming Windows, Randomized & Graph/Game Theory",
    subtopics: [
      {
        id: "swe-sub-core-dsa",
        title: "Problem Solving & Core Algorithms",
        children: [
          {
            id: "swe-nested-graphs-dp",
            title: "Arrays, Trees, Shortest Paths & Dynamic Programming",
            leafIds: [
              "core-dsa-arrays-trees-graphs-dp",
              "randomized-bit-amortized-algorithms",
            ],
          },
          {
            id: "swe-nested-streaming-dsa",
            title: "Real-Time Sliding Windows, Heaps & Tries",
            leafIds: ["streaming-sliding-windows-heaps-tries"],
          },
        ],
      },
      {
        id: "swe-sub-theory",
        title: "Graph, Information & Game Theory",
        leafIds: ["graph-theory-game-theory-info-theory"],
      },
    ],
  }),
  makeBranch({
    id: "swe-pillar-systems-cpp",
    title: "2. Systems, C++, Concurrency & Memory",
    subtitle: "Modern C++, CPU Cache Layout, OS Internals & Lock-Free Concurrency",
    subtopics: [
      {
        id: "swe-sub-cpp",
        title: "Modern C++ & Performance",
        children: [
          {
            id: "swe-nested-cpp-lang",
            title: "C++ Core, Ownership, Move Semantics & Templates",
            leafIds: [
              "cpp-core-raii-smart-pointers",
              "cpp-move-semantics-value-categories",
              "cpp-templates-crtp-concepts",
              "cpp-stl-container-internals",
            ],
          },
          {
            id: "swe-nested-cpp-mem",
            title: "CPU Cache Lines & Custom Memory Allocators",
            leafIds: [
              "cpu-cache-false-sharing-alignment",
              "custom-memory-allocators-arenas",
            ],
          },
        ],
      },
      {
        id: "swe-sub-os",
        title: "Operating Systems, IPC & Concurrency",
        leafIds: [
          "linux-virtual-memory-syscalls-scheduling",
          "ipc-shared-memory-mmap-zerocopy",
          "multithreading-mutexes-thread-pools",
          "lock-free-ring-buffers-atomics-memory-order",
        ],
      },
    ],
  }),
  makeBranch({
    id: "swe-pillar-design-dist-db",
    title: "3. System Design, Distributed Systems, Networks & Databases",
    subtitle: "Scalability, Microservices, Consensus, Security & SQL Internals",
    subtopics: [
      {
        id: "swe-sub-architecture",
        title: "Scalable Architecture & Distributed Systems",
        children: [
          {
            id: "swe-nested-scale-apis",
            title: "High-Scale Caching, Sharding & API Idempotency",
            leafIds: [
              "scalable-system-design-caching-sharding",
              "microservices-apis-idempotency-outbox",
            ],
          },
          {
            id: "swe-nested-consensus-storage",
            title: "Consensus (Raft/Paxos) & Distributed Storage (Kafka/S3)",
            leafIds: [
              "distributed-consensus-cap-raft-paxos",
              "distributed-storage-gfs-s3-kafka-streams",
            ],
          },
        ],
      },
      {
        id: "swe-sub-net-db",
        title: "Networking, Security & Databases",
        leafIds: [
          "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
          "network-security-tls-oauth-firewalls",
          "sql-joins-ctes-window-functions",
          "database-internals-btree-lsm-mvcc",
        ],
      },
    ],
  }),
  makeBranch({
    id: "swe-pillar-fullstack-ai",
    title: "4. Full-Stack, Python Internals & Applied AI",
    subtitle: "React/Next.js, Async Python & ML/Deep Learning Engineering",
    subtopics: [
      {
        id: "swe-sub-web-py",
        title: "Frontend Performance & Python Internals",
        leafIds: [
          "frontend-react-nextjs-web-performance",
          "python-internals-gil-asyncio-numpy-polars",
        ],
      },
      {
        id: "swe-sub-ai-ml",
        title: "Applied ML & Deep Learning Systems",
        leafIds: [
          "machine-learning-boosting-causal-cuped",
          "deep-learning-rnn-lstm-transformers",
        ],
      },
    ],
  }),
  makeBranch({
    id: "swe-pillar-craft",
    title: "5. Engineering Craft, Testing & Behavioral",
    subtitle: "Observability, CI/CD, Postmortems & Engineering Trade-offs",
    subtopics: [
      {
        id: "swe-sub-ops-behavioral",
        title: "Reliability & Leadership",
        leafIds: [
          "testing-cicd-opentelemetry-observability",
          "behavioral-postmortems-tradeoffs",
        ],
      },
    ],
  }),
];

export const LEAF_BY_ID = new Map(ROADMAP_LEAVES.map((l) => [l.id, l]));

export function normalizeTopicId(topicId?: string): string | undefined {
  if (!topicId) return undefined;
  const trimmed = topicId.trim();
  if (LEAF_BY_ID.has(trimmed)) return trimmed;
  return LEGACY_TOPIC_ID_MAP[trimmed] || trimmed;
}

export function getRoadmapForRole(role: JobRole): RoadmapBranch[] {
  return role === "QuantDeveloper" ? QUANT_ROADMAP_TREE : SWE_ROADMAP_TREE;
}

export function getLeavesForRole(role: JobRole): RoadmapLeaf[] {
  return ROADMAP_LEAVES.filter((l) => l.roles.includes(role));
}

/**
 * Resolves a leaf by canonical/legacy topicId or fuzzy topic label so imported/admin
 * questions inherit shared role membership (`forSwe` and `forQuant`) cleanly.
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
  const mappedId = normalizeTopicId(input.topicId);
  if (mappedId && LEAF_BY_ID.has(mappedId)) {
    const leaf = LEAF_BY_ID.get(mappedId)!;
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

  // Fuzzy keyword match across descriptive labels, subtopics, and keywords
  const fuzzy = ROADMAP_LEAVES.find((l) => {
    const words = normalized.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    const hay = `${l.id} ${l.label} ${l.subtopic} ${l.description}`.toLowerCase();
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

  const slug = normalized.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    topicId: slug || "custom-topic",
    topic: input.topic.trim() || "General",
    subtopic: "Custom Topics",
    forSwe: true,
    forQuant: true,
  };
}
