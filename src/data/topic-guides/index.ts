import type { TopicGuide } from "./types";

export type { TopicGuide };

type GuideMap = Record<string, TopicGuide>;
type ChunkLoader = () => Promise<GuideMap>;

const loadCppMem: ChunkLoader = () =>
  import("./leaves-cpp-mem").then((m) => m.LEAVES_CPP_MEM_GUIDES);
const loadOsHpc: ChunkLoader = () =>
  import("./leaves-os-hpc").then((m) => m.LEAVES_OS_HPC_GUIDES);
const loadNetDistDb: ChunkLoader = () =>
  import("./leaves-net-dist-db").then((m) => m.LEAVES_NET_DIST_DB_GUIDES);
const loadDsaTheory: ChunkLoader = () =>
  import("./leaves-dsa-theory").then((m) => m.LEAVES_DSA_THEORY_GUIDES);
const loadQuantProbMath: ChunkLoader = () =>
  import("./leaves-quant-prob-math").then((m) => m.LEAVES_QUANT_PROB_MATH_GUIDES);
const loadQuantCalcMc: ChunkLoader = () =>
  import("./leaves-quant-calc-mc").then((m) => m.LEAVES_QUANT_CALC_MC_GUIDES);
const loadFinanceRisk: ChunkLoader = () =>
  import("./leaves-finance-risk").then((m) => m.LEAVES_FINANCE_RISK_GUIDES);
const loadPythonAiCraft: ChunkLoader = () =>
  import("./leaves-python-ai-craft").then((m) => m.LEAVES_PYTHON_AI_CRAFT_GUIDES);
const loadQuantGroups: ChunkLoader = () =>
  import("./groups-quant").then((m) => m.QUANT_GROUP_GUIDES);
const loadSweGroups: ChunkLoader = () =>
  import("./groups-swe").then((m) => m.SWE_GROUP_GUIDES);

const GUIDE_LOADER_BY_ID: Record<string, ChunkLoader> = {
  // === Leaves: C++ & Memory (7) ===
  "cpp-core-raii-smart-pointers": loadCppMem,
  "cpp-move-semantics-value-categories": loadCppMem,
  "cpp-templates-crtp-concepts": loadCppMem,
  "cpp-stl-container-internals": loadCppMem,
  "cpu-cache-false-sharing-alignment": loadCppMem,
  "custom-memory-allocators-arenas": loadCppMem,
  "compiler-optimization-branchless-simd": loadCppMem,

  // === Leaves: OS & HPC (8) ===
  "linux-virtual-memory-syscalls-scheduling": loadOsHpc,
  "ipc-shared-memory-mmap-zerocopy": loadOsHpc,
  "multithreading-mutexes-thread-pools": loadOsHpc,
  "lock-free-ring-buffers-atomics-memory-order": loadOsHpc,
  "kernel-bypass-dpdk-rdma-efvi": loadOsHpc,
  "cuda-gpu-architecture-warps-roofline": loadOsHpc,
  "parallel-computing-openmp-mpi-work-span": loadOsHpc,
  "fpga-hardware-pipelines-vhdl": loadOsHpc,

  // === Leaves: Networking, Distributed & DB (9) ===
  "osi-tcp-ip-udp-nonblocking-epoll-kqueue": loadNetDistDb,
  "network-security-tls-oauth-firewalls": loadNetDistDb,
  "market-data-feeds-fix-itch-ptp-sync": loadNetDistDb,
  "distributed-consensus-cap-raft-paxos": loadNetDistDb,
  "distributed-storage-gfs-s3-kafka-streams": loadNetDistDb,
  "scalable-system-design-caching-sharding": loadNetDistDb,
  "microservices-apis-idempotency-outbox": loadNetDistDb,
  "sql-joins-ctes-window-functions": loadNetDistDb,
  "database-internals-btree-lsm-mvcc": loadNetDistDb,

  // === Leaves: DSA & Theory (4) ===
  "core-dsa-arrays-trees-graphs-dp": loadDsaTheory,
  "randomized-bit-amortized-algorithms": loadDsaTheory,
  "streaming-sliding-windows-heaps-tries": loadDsaTheory,
  "graph-theory-game-theory-info-theory": loadDsaTheory,

  // === Leaves: Quant Probability & Math (4) ===
  "probability-theory-limit-theorems-markov": loadQuantProbMath,
  "applied-statistics-mle-bayesian-testing": loadQuantProbMath,
  "quant-brainteasers-expected-value-games": loadQuantProbMath,
  "linear-algebra-eigen-svd-cholesky-pca": loadQuantProbMath,

  // === Leaves: Quant Calculus & Monte Carlo (4) ===
  "calculus-taylor-odes-pdes": loadQuantCalcMc,
  "convex-optimization-qp-lagrange-duality": loadQuantCalcMc,
  "stochastic-calculus-brownian-ito-girsanov": loadQuantCalcMc,
  "numerical-methods-monte-carlo-variance": loadQuantCalcMc,

  // === Leaves: Finance & Risk (7) ===
  "market-microstructure-limit-order-books": loadFinanceRisk,
  "optimal-execution-almgren-chriss-making": loadFinanceRisk,
  "derivatives-options-black-scholes-greeks": loadFinanceRisk,
  "fixed-income-bonds-duration-swaps-rates": loadFinanceRisk,
  "portfolio-theory-markowitz-capm-factors": loadFinanceRisk,
  "econometrics-time-series-arima-garch": loadFinanceRisk,
  "risk-management-var-cvar-credit-basel": loadFinanceRisk,

  // === Leaves: Python, AI & Craft (9) ===
  "python-internals-gil-asyncio-numpy-polars": loadPythonAiCraft,
  "signal-processing-fourier-kalman-filter": loadPythonAiCraft,
  "r-statsmodels-empirical-modeling": loadPythonAiCraft,
  "machine-learning-boosting-causal-cuped": loadPythonAiCraft,
  "deep-learning-rnn-lstm-transformers": loadPythonAiCraft,
  "reinforcement-learning-mdp-ppo-trading": loadPythonAiCraft,
  "frontend-react-nextjs-web-performance": loadPythonAiCraft,
  "testing-cicd-opentelemetry-observability": loadPythonAiCraft,
  "behavioral-postmortems-tradeoffs": loadPythonAiCraft,

  // === Quant Branches, Subtopics & Nested Subtopics (31) ===
  "pillar-cpp-os-hpc": loadQuantGroups,
  "subtopic-modern-cpp": loadQuantGroups,
  "nested-cpp-ownership": loadQuantGroups,
  "nested-cpp-metaprogramming": loadQuantGroups,
  "subtopic-arch-memory": loadQuantGroups,
  "subtopic-os-concurrency": loadQuantGroups,
  "nested-linux-kernel-io": loadQuantGroups,
  "nested-lockfree-atomics": loadQuantGroups,
  "subtopic-hpc-hardware": loadQuantGroups,
  "pillar-networking-distributed-db": loadQuantGroups,
  "subtopic-networks-feeds": loadQuantGroups,
  "subtopic-distributed-core": loadQuantGroups,
  "subtopic-databases-sql": loadQuantGroups,
  "nested-sql-analytics": loadQuantGroups,
  "nested-storage-engines": loadQuantGroups,
  "pillar-quant-math-puzzles": loadQuantGroups,
  "subtopic-prob-stats-puzzles": loadQuantGroups,
  "nested-prob-markov": loadQuantGroups,
  "nested-brainteasers": loadQuantGroups,
  "subtopic-continuous-stochastic": loadQuantGroups,
  "nested-linalg-calc-opt": loadQuantGroups,
  "nested-stochastic-mc": loadQuantGroups,
  "subtopic-discrete-info-game": loadQuantGroups,
  "pillar-finance-microstructure-risk": loadQuantGroups,
  "subtopic-microstructure-execution": loadQuantGroups,
  "subtopic-pricing-econometrics": loadQuantGroups,
  "nested-derivatives-rates": loadQuantGroups,
  "nested-portfolio-econometrics": loadQuantGroups,
  "subtopic-risk-mgmt": loadQuantGroups,
  "pillar-dsa-python-quant-ai": loadQuantGroups,
  "subtopic-dsa-quant": loadQuantGroups,
  "subtopic-python-r-signals": loadQuantGroups,
  "subtopic-quant-ai-ml": loadQuantGroups,

  // === SWE Branches, Subtopics & Nested Subtopics (22) ===
  "swe-pillar-dsa": loadSweGroups,
  "swe-sub-core-dsa": loadSweGroups,
  "swe-nested-graphs-dp": loadSweGroups,
  "swe-nested-streaming-dsa": loadSweGroups,
  "swe-sub-theory": loadSweGroups,
  "swe-pillar-systems-cpp": loadSweGroups,
  "swe-sub-cpp": loadSweGroups,
  "swe-nested-cpp-lang": loadSweGroups,
  "swe-nested-cpp-mem": loadSweGroups,
  "swe-sub-os": loadSweGroups,
  "swe-sub-hardware-gpu": loadSweGroups,
  "swe-pillar-design-dist-db": loadSweGroups,
  "swe-sub-architecture": loadSweGroups,
  "swe-nested-scale-apis": loadSweGroups,
  "swe-nested-consensus-storage": loadSweGroups,
  "swe-sub-net-db": loadSweGroups,
  "swe-pillar-fullstack-ai": loadSweGroups,
  "swe-sub-web-py": loadSweGroups,
  "swe-sub-ai-ml": loadSweGroups,
  "swe-pillar-craft": loadSweGroups,
  "swe-sub-ops-behavioral": loadSweGroups,
  "swe-sub-fintech-domain": loadSweGroups,
};

const chunkCache = new Map<ChunkLoader, Promise<GuideMap>>();

function loadChunkCached(loader: ChunkLoader): Promise<GuideMap> {
  let promise = chunkCache.get(loader);
  if (!promise) {
    promise = loader();
    chunkCache.set(loader, promise);
  }
  return promise;
}

export async function loadTopicGuide(
  scopeId: string
): Promise<TopicGuide | null> {
  const loader = GUIDE_LOADER_BY_ID[scopeId];
  if (!loader) return null;
  const map = await loadChunkCached(loader);
  return map[scopeId] ?? null;
}

export async function loadLeafGuidesBatch(
  leafIds: string[]
): Promise<TopicGuide[]> {
  if (leafIds.length === 0) return [];
  const uniqueLoaders = Array.from(
    new Set(
      leafIds
        .map((id) => GUIDE_LOADER_BY_ID[id])
        .filter((l): l is ChunkLoader => Boolean(l))
    )
  );
  const maps = await Promise.all(uniqueLoaders.map(loadChunkCached));
  const merged = new Map<string, TopicGuide>();
  for (const m of maps) {
    for (const [k, v] of Object.entries(m)) {
      merged.set(k, v);
    }
  }
  return leafIds
    .map((id) => merged.get(id))
    .filter((g): g is TopicGuide => Boolean(g));
}
