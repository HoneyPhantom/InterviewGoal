import type { TopicGuide } from "./types";

export const SWE_GROUP_GUIDES: Record<string, TopicGuide> = {
  // =========================================================================
  // SWE BRANCH 1: DATA STRUCTURES, ALGORITHMS & THEORY
  // =========================================================================
  "swe-pillar-dsa": {
    id: "swe-pillar-dsa",
    title: "1. Data Structures, Algorithms & Theory",
    subtitle: "Core interview problem solving, randomized/bit algorithms, streaming structures & graph/game/info theory",
    childLeafIds: [
      "core-dsa-arrays-trees-graphs-dp",
      "randomized-bit-amortized-algorithms",
      "streaming-sliding-windows-heaps-tries",
      "graph-theory-game-theory-info-theory",
    ],
    markdown: `## Master Map: Algorithmic Problem Solving & Theoretical Foundations

| Category | Core Pattern | Time / Space | Production SWE Use |
| --- | --- | --- | --- |
| Arrays, Trees & Graphs | Two-pointer, BFS/DFS, Dijkstra, Union-Find, Topo Sort | $O(V + E)$ / $O(E \\log V)$ | Build schedulers, routing, dependency graphs |
| Dynamic Programming | Memo/tabulation, Knapsack, LIS, bitmask DP | $O(S \\cdot T)$ | Diffing, text layout, query optimization |
| Randomized & Bitwise | Reservoir sampling, Bloom/CMS, QuickSelect, potential method | $O(1)$–$O(N)$ avg | LSM disk filters, top-K metrics, log sampling |
| Streaming Windows | Monotonic deque, dual heaps, Fenwick/BIT, radix tries | $O(1)$ amort / $O(\\log N)$ | Rate limiters, sliding p50/p99, prefix routing |
| Discrete Theory | Entropy/KL, Nash equilibria, Max-Flow/Min-Cut, matching | Poly / $O(E \\sqrt{V})$ | Compression, ad auctions, network capacity |

### 4-Step Interview Execution Framework
1. **Clarify constraints:** Input bounds ($N \\le 10^5 \\implies O(N \\log N)$), mutability, duplicates, overflow, streaming vs batch.
2. **State brute force + bottleneck:** Identify repeated work, sorting overhead, or unnecessary scans.
3. **Select invariant-preserving structure:** Hash map / monotonic deque / DP state / graph transformation.
4. **Trace edge cases aloud:** Empty input, single node, cycles, negative weights, all-equal elements, off-by-one bounds.`,
    references: [
      "Cormen et al. — Introduction to Algorithms (CLRS, 4th ed.)",
      "Steven Skiena — The Algorithm Design Manual",
    ],
  },

  "swe-sub-core-dsa": {
    id: "swe-sub-core-dsa",
    title: "Problem Solving & Core Algorithms",
    subtitle: "Trees, shortest paths, dynamic programming, probabilistic sketches & streaming window structures",
    childLeafIds: [
      "core-dsa-arrays-trees-graphs-dp",
      "randomized-bit-amortized-algorithms",
      "streaming-sliding-windows-heaps-tries",
    ],
    markdown: `## Synthesis: Selecting the Right Algorithmic Paradigm

- **Exact vs Approximate:** When memory is bounded below $N$, swap exact hash maps/sets for **Bloom filters** (zero false negatives, controlled FPR $p \\approx (1 - e^{-kn/m})^k$), **Count-Min Sketch** (frequency upper bounds), **HyperLogLog** (cardinality), or **Reservoir Sampling** (uniform stream sample).
- **Amortized Proofs:** Dynamic arrays (\`std::vector\`), Disjoint Set Union (path compression + union by rank $\\approx O(\\alpha(N))$), and monotonic deques are fast *on average per op* despite occasional $O(N)$ spikes — watch tail latency in real-time loops!`,
    references: [
      "CLRS — Chapters on Amortized Analysis, DP & Graph Algorithms",
      "Michael Mitzenmacher — Probability and Computing",
    ],
  },

  "swe-nested-graphs-dp": {
    id: "swe-nested-graphs-dp",
    title: "Arrays, Trees, Shortest Paths, Randomized & DP",
    subtitle: "BFS/DFS/Dijkstra/Bellman-Ford, segment trees, DP transitions, sketches & bit manipulation",
    childLeafIds: [
      "core-dsa-arrays-trees-graphs-dp",
      "randomized-bit-amortized-algorithms",
    ],
    markdown: `## Synthesis: Shortest Paths, DP & Low-Space Tricks

- **Shortest-Path Matrix:** Unweighted $\\to$ BFS; non-negative weights $\\to$ Dijkstra ($O((V+E)\\log V)$); negative edges/cycle detection $\\to$ Bellman-Ford ($O(VE)$); all-pairs dense $\\to$ Floyd-Warshall ($O(V^3)$).
- **DP Design Rule:** Write the recurrence $dp[\\text{state}]$ in plain English *before* coding; verify DAG ordering (no circular dependency) and roll arrays to cut space when only the previous row/layer is read.
- **Bitwise Idioms:** \`x & (x - 1)\` clears lowest set bit (popcount / power-of-2 check); \`x & -x\` isolates LSB (Fenwick tree stride); XOR cancels pairs.`,
    references: [
      "Jeff Erickson — Algorithms (jeffe.cs.illinois.edu)",
      "Henry Warren — Hacker's Delight",
    ],
  },

  "swe-nested-streaming-dsa": {
    id: "swe-nested-streaming-dsa",
    title: "Real-Time Sliding Windows, Heaps & Tries",
    subtitle: "Monotonic deques, dual-heap running medians, compressed radix tries & Fenwick/BIT trees",
    childLeafIds: ["streaming-sliding-windows-heaps-tries"],
    markdown: `## Synthesis: Bounded-Memory Online Aggregation

- **Monotonic Deque:** Stores indices in decreasing/increasing value order; pop expired head indices and dominated tail indices $\\implies O(1)$ amortized sliding min/max.
- **Sliding Window Median:** Max-heap (lower half) + min-heap (upper half) with hash-map **lazy deletion** and balanced effective sizes; avoid $O(W)$ arbitrary removal scans!
- **Radix / Patricia Tries:** Compress single-child chains to turn IP-prefix routing (LPM) and autocomplete into compact, cache-friendly lookups.`,
    references: [
      "CLRS — Data Structures & Augmented Trees",
      "Sedgewick & Wayne — Algorithms (4th ed.)",
    ],
  },

  "swe-sub-theory": {
    id: "swe-sub-theory",
    title: "Graph, Information & Game Theory",
    subtitle: "Shannon entropy, KL divergence, Nash equilibria & max-flow/min-cut bipartite matching",
    childLeafIds: ["graph-theory-game-theory-info-theory"],
    markdown: `## Synthesis: Theory Behind ML Losses, Compression & Distributed Incentives

- **Cross-Entropy Loss:** Minimizing $H(P, Q) = H(P) + D_{KL}(P\\|Q)$ matches model distribution $Q$ to empirical labels $P$ (equivalent to MLE).
- **Flow Networks:** Max-Flow = Min-Cut solves bipartite assignment, job scheduling, and image/graph segmentation; Dinic's runs in $O(E \\sqrt{V})$ on unit-capacity bipartite graphs.
- **Mechanism Design:** Truthful auctions (Vickrey second-price / VCG) incentivize bidders to reveal true valuations; protocol designers use Nash stability to prevent selfish routing/spam.`,
    references: [
      "Cover & Thomas — Elements of Information Theory",
      "Kleinberg & Tardos — Algorithm Design (Network Flow)",
    ],
  },

  // =========================================================================
  // SWE BRANCH 2: SYSTEMS, C++, CONCURRENCY & HARDWARE
  // =========================================================================
  "swe-pillar-systems-cpp": {
    id: "swe-pillar-systems-cpp",
    title: "2. Systems, C++, Concurrency & Hardware",
    subtitle: "Modern C++, CPU cache layout, custom allocators, Linux OS, lock-free queues, CUDA GPUs & FPGA hardware",
    childLeafIds: [
      "cpp-core-raii-smart-pointers",
      "cpp-move-semantics-value-categories",
      "cpp-templates-crtp-concepts",
      "cpp-stl-container-internals",
      "cpu-cache-false-sharing-alignment",
      "custom-memory-allocators-arenas",
      "linux-virtual-memory-syscalls-scheduling",
      "ipc-shared-memory-mmap-zerocopy",
      "multithreading-mutexes-thread-pools",
      "lock-free-ring-buffers-atomics-memory-order",
      "cuda-gpu-architecture-warps-roofline",
      "fpga-hardware-pipelines-vhdl",
    ],
    markdown: `## Master Systems Architecture: Language $\\to$ Memory $\\to$ OS $\\to$ Accelerators

| Layer | Core Mental Model | Primary Bottleneck |
| --- | --- | --- |
| Modern C++ | RAII ownership, \`noexcept\` moves, concepts/CRTP, flat containers | Hidden copies, vtable misses, heap fragmentation |
| CPU & Allocators | 64B cache lines, MESI, NUMA, arena/slab pools | False sharing, cache/TLB misses, \`malloc\` locks |
| Linux OS & IPC | Virtual memory pages, \`mmap\`/\`shm\`, \`io_uring\`, \`futex\` | Page faults, context switches, syscall overhead |
| Concurrency | Mutex/CV $\\to$ thread pools $\\to$ acquire/release lock-free rings | Contention, deadlocks, priority inversion, ABA |
| GPU (CUDA) | SIMT 32-thread warps, coalescing, shared-mem banks, roofline | HBM bandwidth, warp divergence, PCIe transfers |
| FPGA (RTL/VHDL) | Spatial synchronous pipelines, LUT/FF/BRAM, AXI streams | Critical-path timing closure & BRAM capacity |

### Unified SWE Systems Principle
Match the abstraction layer to the workload: **managed/safe code for cold orchestration**, **cache-friendly C++/lock-free/zero-copy for hot backend services**, **GPUs for massive data-parallel throughput (ML/sim)**, and **FPGAs for ultra-deterministic sub-100ns wire pipelines**.`,
    references: [
      "Bryant & O'Hallaron — Computer Systems: A Programmer's Perspective (CS:APP)",
      "Michael Kerrisk — The Linux Programming Interface",
      "Kirk & Hwu — Programming Massively Parallel Processors (CUDA)",
    ],
  },

  "swe-sub-cpp": {
    id: "swe-sub-cpp",
    title: "Modern C++ & Performance",
    subtitle: "Core language safety, templates/STL internals, cache coherency & custom memory pools",
    childLeafIds: [
      "cpp-core-raii-smart-pointers",
      "cpp-move-semantics-value-categories",
      "cpp-templates-crtp-concepts",
      "cpp-stl-container-internals",
      "cpu-cache-false-sharing-alignment",
      "custom-memory-allocators-arenas",
    ],
    markdown: `## Synthesis: Writing Predictably Fast C++

Combine **semantic safety** (RAII, \`unique_ptr\`, \`noexcept\` moves, C++20 concepts) with **hardware-aware data layout** (flat contiguous containers, \`alignas(64)\` padding, SoA layout, and arena/slab allocators). Most 5–10x speedups in production C++ come from **fewer heap allocations and better cache locality**, not clever bit tricks.`,
    references: [
      "Scott Meyers — Effective Modern C++",
      "Ulrich Drepper — What Every Programmer Should Know About Memory",
    ],
  },

  "swe-nested-cpp-lang": {
    id: "swe-nested-cpp-lang",
    title: "C++ Core, Ownership, Move Semantics & Templates",
    subtitle: "RAII, smart pointers, rvalue references, perfect forwarding, CRTP/concepts & STL internals",
    childLeafIds: [
      "cpp-core-raii-smart-pointers",
      "cpp-move-semantics-value-categories",
      "cpp-templates-crtp-concepts",
      "cpp-stl-container-internals",
    ],
    markdown: `## Synthesis: Modern C++ Language Mastery Checklist

- **Ownership:** Prefer stack values & \`unique_ptr\`; \`shared_ptr\` only when lifetime is truly shared; watch cyclic refs (\`weak_ptr\`).
- **Moves:** Mark move ctor/assign \`noexcept\` for \`std::vector\` growth safety; never \`std::move\` a local return value (blocks NRVO).
- **Polymorphism & Containers:** Use CRTP/concepts on hot paths, \`virtual\` on plugin boundaries; know \`vector\` / \`deque\` / node-map / \`flat_hash_map\` invalidation rules and PMR allocators.`,
    references: [
      "cppreference.com — Modern C++ Language & STL Reference",
      "Nicolai Josuttis — C++ Move Semantics",
    ],
  },

  "swe-nested-cpp-mem": {
    id: "swe-nested-cpp-mem",
    title: "CPU Cache Lines & Custom Memory Allocators",
    subtitle: "False sharing, MESI, NUMA pinning, hugepages, arenas & slab pools",
    childLeafIds: [
      "cpu-cache-false-sharing-alignment",
      "custom-memory-allocators-arenas",
    ],
    markdown: `## Synthesis: Memory Layout & Allocation Speed

- **Eliminate false sharing:** Separate concurrently mutated fields across 64-byte boundaries (\`alignas(64)\`).
- **Choose the right allocator:** General-purpose concurrent apps $\\to$ \`jemalloc\`/\`tcmalloc\` (thread-local caches, low fragmentation); per-request scratch $\\to$ bump/arena allocator (reset pointer in $O(1)$); fixed-size objects $\\to$ slab/freelist pool.`,
    references: [
      "Ulrich Drepper — What Every Programmer Should Know About Memory",
      "Jason Evans — Scalable Memory Allocation Using jemalloc",
    ],
  },

  "swe-sub-os": {
    id: "swe-sub-os",
    title: "Operating Systems, IPC & Concurrency",
    subtitle: "Linux VM/scheduling, mmap/shm/io_uring zero-copy IPC, mutexes/pools & lock-free atomics",
    childLeafIds: [
      "linux-virtual-memory-syscalls-scheduling",
      "ipc-shared-memory-mmap-zerocopy",
      "multithreading-mutexes-thread-pools",
      "lock-free-ring-buffers-atomics-memory-order",
    ],
    markdown: `## Synthesis: Mastering Concurrency & OS Primitives

1. **Address Space & Syscalls:** Understand copy-on-write \`fork()\`, page faults, TLB, \`SCHED_FIFO\` vs CFS, and \`io_uring\` batched async I/O.
2. **Data Sharing:** Across processes $\\to$ \`mmap\` / POSIX \`shm_open\` (avoid unnecessary copies); across threads $\\to$ clear lock hierarchy (prevents deadlock), condition variables with predicates, or wait-free SPSC rings with \`acquire\`/\`release\` ordering.
3. **Classic Concurrency Hazards:** Deadlock (4 Coffman conditions), livelock, starvation, priority inversion, spurious wakeups, and ABA in lock-free CAS loops.`,
    references: [
      "Remzi & Andrea Arpaci-Dusseau — Operating Systems: Three Easy Pieces (OSTEP)",
      "Anthony Williams — C++ Concurrency in Action (2nd ed.)",
    ],
  },

  "swe-sub-hardware-gpu": {
    id: "swe-sub-hardware-gpu",
    title: "GPU Acceleration & FPGA Hardware Pipelines",
    subtitle: "CUDA warps, memory coalescing, roofline model & deterministic VHDL/RTL FPGA pipelines",
    childLeafIds: [
      "cuda-gpu-architecture-warps-roofline",
      "fpga-hardware-pipelines-vhdl",
    ],
    markdown: `## Synthesis: Heterogeneous Acceleration — Throughput vs Latency

| Accelerator | Strength | Execution Model | Dominant Bottleneck |
| --- | --- | --- | --- |
| **GPU (CUDA)** | Massive FLOPS / throughput (ML training, batch inference) | SIMT 32-thread warps hiding HBM latency | Arithmetic intensity ($I = \\text{FLOP}/\\text{Byte}$) vs Roofline ridge; PCIe transfer; warp divergence |
| **FPGA (VHDL/Verilog)** | Deterministic sub-100ns wire latency (NIC tick-to-trade, packet filter) | Deeply pipelined spatial clock-by-clock logic | Timing closure ($F_{\\max}$), LUT/BRAM/DSP budget, slow development cycle |

Check the **Roofline Model** first: if a kernel is **memory-bound**, fuse kernels and maximize HBM/shared-memory coalescing rather than chasing extra FLOPS!`,
    references: [
      "NVIDIA CUDA C++ Programming Guide & Best Practices",
      "Williams, Waterman & Patterson — Roofline: An Insightful Visual Performance Model",
      "AMD/Xilinx Vivado UltraFast Design Methodology",
    ],
  },

  // =========================================================================
  // SWE BRANCH 3: SYSTEM DESIGN, DISTRIBUTED SYSTEMS, NETWORKS & DATABASES
  // =========================================================================
  "swe-pillar-design-dist-db": {
    id: "swe-pillar-design-dist-db",
    title: "3. System Design, Distributed Systems, Networks & Databases",
    subtitle: "Scalability, sharding/caching, microservices, Raft/Paxos, Kafka/S3, TCP/TLS security & B+/LSM/MVCC databases",
    childLeafIds: [
      "scalable-system-design-caching-sharding",
      "microservices-apis-idempotency-outbox",
      "distributed-consensus-cap-raft-paxos",
      "distributed-storage-gfs-s3-kafka-streams",
      "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
      "network-security-tls-oauth-firewalls",
      "sql-joins-ctes-window-functions",
      "database-internals-btree-lsm-mvcc",
    ],
    markdown: `## Master System Design Blueprint: Back-of-the-Envelope to Storage Internals

Every senior SWE design interview runs cleanly through **6 ordered layers**:
1. **Requirements & Scale Numbers:** QPS (read/write ratio), p99 latency SLA, strong vs eventual consistency, storage growth/year (86,400 s/day $\\approx 10^5$ s; 1M req/day $\\approx 12$ req/s).
2. **API & Edge Security:** REST vs gRPC/Protobuf, TLS 1.3 + mTLS, OAuth2/OIDC/JWT, idempotency keys, token-bucket rate limiting at gateway/CDN.
3. **Stateless Compute & Resilience:** Horizontal autoscaling, circuit breakers, exponential backoff + jitter, load shedding, timeouts on every hop.
4. **Caching & Async Decoupling:** Redis cache-aside vs write-through (watch stampedes & hot keys!), Kafka partitioned logs, **transactional outbox + DLQ** for reliable event delivery.
5. **Consensus & Distributed Storage:** Sharding via consistent hashing + virtual nodes; Raft/Paxos for metadata/locks/coordination; S3/GFS object storage for blobs.
6. **Database Selection & Indexing:** B+ Tree OLTP (MVCC, check write skew!) vs LSM write-heavy/time-series vs analytical columnar warehouses.`,
    references: [
      "Martin Kleppmann — Designing Data-Intensive Applications (DDIA)",
      "Alex Xu — System Design Interview (Vol. 1 & 2)",
      "Alex Petrov — Database Internals",
    ],
  },

  "swe-sub-architecture": {
    id: "swe-sub-architecture",
    title: "Scalable Architecture & Distributed Systems",
    subtitle: "Caching, sharding, idempotent APIs, Raft/Paxos consensus, GFS/S3 storage & Kafka streaming",
    childLeafIds: [
      "scalable-system-design-caching-sharding",
      "microservices-apis-idempotency-outbox",
      "distributed-consensus-cap-raft-paxos",
      "distributed-storage-gfs-s3-kafka-streams",
    ],
    markdown: `## Synthesis: Scaling Reads, Writes & Failure Recovery

- **Dual-Write Trap:** Never write to PostgreSQL *and* publish to Kafka independently — a crash between them corrupts state! Use the **Transactional Outbox** pattern + CDC (Debezium) + idempotent consumers.
- **Hot-Key / Celebrity Problem:** Consistent hashing spreads uniform keys; skewed hot keys require local in-process caches, read replicas, or key salting/sharding.
- **Delivery Semantics:** Real networks are **at-least-once** or **at-most-once**; effective "exactly-once" combines idempotent producers, transactional offsets, and deduplicating sinks.`,
    references: [
      "Martin Kleppmann — DDIA (Ch. 5, 6, 8, 9, 11)",
      "AWS Builders' Library — Timeouts, Retries & Backoff with Jitter",
    ],
  },

  "swe-nested-scale-apis": {
    id: "swe-nested-scale-apis",
    title: "High-Scale Caching, Sharding & API Idempotency",
    subtitle: "Consistent hashing, Redis cache strategies, CDNs, rate limiters, gRPC & transactional outbox",
    childLeafIds: [
      "scalable-system-design-caching-sharding",
      "microservices-apis-idempotency-outbox",
    ],
    markdown: `## Synthesis: High-Throughput Web Service Patterns

- **Cache Failures:** Guard against *cache stampede* (singleflight/mutex or probabilistic early refresh), *cache penetration* (cache negative results / Bloom filter), and *avalanche* (jittered TTLs).
- **Rate Limiting:** Token bucket (allows bursts), leaky bucket (smooth output), sliding-window counter (Redis Lua atomic script for cluster accuracy).
- **API Safety:** Mandatory \`Idempotency-Key\` header persisted atomically with domain write inside the same DB transaction for payments/orders/mutations.`,
    references: [
      "Alex Xu — System Design Interview",
      "Stripe Engineering Blog — Designing Robust and Predictable APIs with Idempotency",
    ],
  },

  "swe-nested-consensus-storage": {
    id: "swe-nested-consensus-storage",
    title: "Consensus (Raft/Paxos) & Distributed Storage (Kafka/S3)",
    subtitle: "CAP/PACELC, leader election, fencing tokens, append-only logs, ISR & chunk masters",
    childLeafIds: [
      "distributed-consensus-cap-raft-paxos",
      "distributed-storage-gfs-s3-kafka-streams",
    ],
    markdown: `## Synthesis: Metadata Consensus vs High-Throughput Data Planes

Key architectural insight across GFS, HDFS, Kafka (KRaft), and S3:
- **Keep the consensus group small** (3–5 Raft/Paxos nodes) storing only metadata, partition leadership, and ISR membership.
- **Stream payload bytes directly** between clients and storage brokers/chunkservers using sequential disk appends, OS page cache, and zero-copy \`sendfile()\`.
- **Consumer Group Scaling Rule:** Max active Kafka consumers in one group $\\le$ partition count!`,
    references: [
      "Ongaro & Ousterhout — Raft Paper",
      "Kreps et al. — Kafka: A Distributed Messaging System for Log Processing",
      "Ghemawat et al. — The Google File System",
    ],
  },

  "swe-sub-net-db": {
    id: "swe-sub-net-db",
    title: "Networking, Security & Databases",
    subtitle: "TCP/UDP/epoll, TLS 1.3/OAuth2/mTLS, analytical SQL & B+ Tree/LSM/MVCC internals",
    childLeafIds: [
      "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
      "network-security-tls-oauth-firewalls",
      "sql-joins-ctes-window-functions",
      "database-internals-btree-lsm-mvcc",
    ],
    markdown: `## Synthesis: Secure Transport Meets Persistent Storage

- **Transport & Security:** TCP 3-way handshake + **TLS 1.3 1-RTT** (0-RTT replay caution!), certificate validation, **OAuth2 Authorization Code + PKCE** for SPAs (never store long-lived secrets in browser JS!), short-lived JWT + rotating HttpOnly refresh cookies, and **mTLS** for zero-trust service-to-service traffic.
- **Data Access & Storage:** Pair composite B+ Tree indexes (**leftmost prefix rule** + covering index) with safe parameterized queries, window-function analytics, and explicit isolation levels (\`SERIALIZABLE\` / \`FOR UPDATE\` when invariants span multiple rows).`,
    references: [
      "RFC 8446 (TLS 1.3) & RFC 9700 (OAuth 2.0 Security Best Current Practice)",
      "Markus Winand — Use The Index, Luke",
    ],
  },

  // =========================================================================
  // SWE BRANCH 4: FULL-STACK, DATA MODELING & APPLIED AI/RL
  // =========================================================================
  "swe-pillar-fullstack-ai": {
    id: "swe-pillar-fullstack-ai",
    title: "4. Full-Stack, Data Modeling & Applied AI/RL",
    subtitle: "React/Next.js performance, Python/Polars, R/statsmodels, ML/CUPED, Transformers & RL",
    childLeafIds: [
      "frontend-react-nextjs-web-performance",
      "python-internals-gil-asyncio-numpy-polars",
      "r-statsmodels-empirical-modeling",
      "machine-learning-boosting-causal-cuped",
      "deep-learning-rnn-lstm-transformers",
      "reinforcement-learning-mdp-ppo-trading",
    ],
    markdown: `## Master Map: Modern Full-Stack Product & Applied AI Engineering

| Domain | Core Concepts | Production Metrics |
| --- | --- | --- |
| Frontend (React/Next.js) | Fiber reconciliation, RSC vs CSR/SSR/SSG, hydration, memoization | **LCP $\\le 2.5$s, INP $\\le 200$ms, CLS $\\le 0.1$** |
| Python / Data Engines | GIL, \`asyncio\`, NumPy strides, Polars Arrow lazy plans | Throughput, peak RSS, p95 API latency |
| Empirical Stats (R) | OLS/GLM, Newey-West HAC, fixed-effects panel models | Robust SE, $R^2$, multicollinearity (VIF) |
| ML & Experimentation | GBDT, CV hygiene, DiD/propensity, **CUPED** ($1 - \\rho^2$) | AUC/LogLoss, MDE, sample-size reduction |
| Deep Learning & LLMs | Backprop, LSTM, self-attention, RoPE, GQA, KV cache, DDP | Tokens/s, TTFT, GPU MFU & VRAM footprint |
| Reinforcement Learning | MDP, Bellman, Double DQN, GAE, **PPO** clipped objective | Cumulative reward, variance, sim-to-real gap |`,
    references: [
      "Next.js / React 19 Official Architecture Docs & web.dev Core Web Vitals",
      "Chip Huyen — Designing Machine Learning Systems & AI Engineering",
      "Sutton & Barto — Reinforcement Learning: An Introduction (2nd ed.)",
    ],
  },

  "swe-sub-web-py": {
    id: "swe-sub-web-py",
    title: "Frontend Performance, Python & R Statistical Modeling",
    subtitle: "React/Next.js rendering modes, Web Vitals, CPython/asyncio/NumPy/Polars & R/statsmodels panels",
    childLeafIds: [
      "frontend-react-nextjs-web-performance",
      "python-internals-gil-asyncio-numpy-polars",
      "r-statsmodels-empirical-modeling",
    ],
    markdown: `## Synthesis: End-to-End Client & Analytical Backend Craft

- **Frontend:** Ship minimal client JS via **React Server Components / static export** where possible, eliminate request waterfalls (\`Promise.all\`, streaming Suspense), virtualize large lists, and never block the main thread during interactions (**INP**).
- **Python Backend:** Never run CPU-heavy parsing inside an \`asyncio\` loop (blocks every coroutine!). Offload to process pools, Polars/NumPy vectorized C/Rust kernels, or async non-blocking I/O.
- **Empirical Econometrics (R/statsmodels):** Account for heteroskedasticity & autocorrelation (**Newey-West HAC**) and unobserved entity heterogeneity (**fixed effects + clustered SEs**) so p-values aren't artificially inflated.`,
    references: [
      "web.dev — Optimize LCP, INP & CLS",
      "Luciano Ramalho — Fluent Python (2nd ed.)",
      "Wooldridge — Econometric Analysis of Cross Section and Panel Data",
    ],
  },

  "swe-sub-ai-ml": {
    id: "swe-sub-ai-ml",
    title: "Applied ML, Deep Learning & Reinforcement Learning",
    subtitle: "Boosting, causal inference, CUPED A/B tests, Transformer inference scaling & PPO",
    childLeafIds: [
      "machine-learning-boosting-causal-cuped",
      "deep-learning-rnn-lstm-transformers",
      "reinforcement-learning-mdp-ppo-trading",
    ],
    markdown: `## Synthesis: From Feature Engineering to Serving Modern Models

1. **Classical ML & Experimentation:** Use GBDTs for tabular data, check **calibration** not just ROC-AUC, prevent temporal leakage, and accelerate A/B experiments with **CUPED** pre-experiment covariates ($\\theta^* = \\text{Cov}(Y, X)/\\text{Var}(X)$).
2. **LLM / Transformer Inference Math:** Remember KV cache VRAM = $2 \\cdot L \\cdot n_{kv} \\cdot d_h \\cdot s \\cdot \\text{bytes}$ (halved/slashed by GQA/MQA, paged with vLLM/PagedAttention), prefill is compute-bound, decode is memory-bandwidth-bound!
3. **RL Stability:** Double-Q curbs overestimation bias; **PPO** clips policy ratios $[1-\\epsilon, 1+\\epsilon]$ for safe monotonic updates; always separate offline simulator reward from real-world safety/slippage constraints.`,
    references: [
      "Deng et al. (2013) — Improving the Sensitivity of Online Controlled Experiments (CUPED)",
      "Vaswani et al. — Attention Is All You Need",
      "Schulman et al. (2017) — Proximal Policy Optimization Algorithms",
    ],
  },

  // =========================================================================
  // SWE BRANCH 5: ENGINEERING CRAFT, DOMAIN SYSTEMS & BEHAVIORAL
  // =========================================================================
  "swe-pillar-craft": {
    id: "swe-pillar-craft",
    title: "5. Engineering Craft, Domain Systems & Behavioral",
    subtitle: "Testing pyramids, CI/CD, OpenTelemetry SLOs, blameless postmortems & fixed-income domain systems",
    childLeafIds: [
      "testing-cicd-opentelemetry-observability",
      "behavioral-postmortems-tradeoffs",
      "fixed-income-bonds-duration-swaps-rates",
    ],
    markdown: `## Master Map: Shipping Reliable Software & Leading Cross-Functional Trade-Offs

Senior SWE loops separate strong coders from **staff-level owners** using three lenses:
1. **Operational Excellence (Testing, CI/CD & SLOs):** Fast unit tests, API contract tests, canary deployments gated by automated error-budget burn-rate alerts, and OpenTelemetry trace-ID propagation across microservices.
2. **Leadership & Communication (Behavioral):** Structured **STAR** narratives highlighting measurable impact, crisp trade-offs rejected, blameless postmortems (systemic fixes over human blame!), and resolving disagreements with data.
3. **Domain Fluency (FinTech / Fixed Income):** Understanding bonds, bootstrapping zero curves, DV01/duration/convexity, interest-rate swaps, and short-rate models (Vasicek/CIR/Hull-White) enables clean ledger, risk, and pricing backend engineering.`,
    references: [
      "Beyer et al. — Site Reliability Engineering (Google SRE Book)",
      "Will Larson — Staff Engineer",
      "John Hull — Options, Futures, and Other Derivatives (Fixed Income)",
    ],
  },

  "swe-sub-ops-behavioral": {
    id: "swe-sub-ops-behavioral",
    title: "Reliability & Leadership",
    subtitle: "Testing, canary rollouts, OpenTelemetry SLOs, error budgets, postmortems & conflict resolution",
    childLeafIds: [
      "testing-cicd-opentelemetry-observability",
      "behavioral-postmortems-tradeoffs",
    ],
    markdown: `## Synthesis: Observability-Driven Shipping & Blameless Engineering Culture

- **Three Pillars + Cardinality:** Metrics (RED/USE — keep label cardinality low!), structured Logs (correlated by \`trace_id\`), and distributed Traces (head vs tail sampling in OpenTelemetry).
- **SLIs $\\to$ SLOs $\\to$ Error Budgets:** If 99.9% availability gives ~43 min/month error budget, high burn rates freeze risky launches until reliability work recovers margin.
- **Behavioral Signal:** Always articulate *why* option A beat option B, what broke (own mistakes cleanly!), what systemic guardrail prevented recurrence, and quantify the outcome.`,
    references: [
      "Google SRE Workbook — Alerting on SLOs & Postmortem Culture",
      "OpenTelemetry Specification (opentelemetry.io)",
    ],
  },

  "swe-sub-fintech-domain": {
    id: "swe-sub-fintech-domain",
    title: "Financial & Fixed Income Systems",
    subtitle: "Zero-coupon bootstrapping, DV01/duration/convexity, swaps & Vasicek/CIR/Hull-White short rates",
    childLeafIds: ["fixed-income-bonds-duration-swaps-rates"],
    markdown: `## Synthesis: Core Fixed-Income Engineering Primitives

- **Curve Precision & Day-Count Conventions:** Always use exact decimal/rational arithmetic for cash coupons, respect **ACT/360, ACT/365, 30/360** day counts and modified-following holiday calendars!
- **Sensitivity Approximation:** $\\frac{\\Delta P}{P} \\approx -D_{\\text{mod}} \\Delta y + \\frac{1}{2} C (\\Delta y)^2$ (with $\\text{DV01} = -\\frac{\\partial P}{\\partial y} \\cdot 10^{-4}$).
- **Short-Rate Models:** Vasicek allows negative rates (Gaussian, tractable); CIR keeps rates $\\ge 0$ under Feller condition $2\\kappa\\theta \\ge \\sigma^2$; Hull-White adds time-dependent drift $\\theta(t)$ to match the market's initial term structure exactly.`,
    references: [
      "Bruce Tuckman & Angel Serrat — Fixed Income Securities",
      "John Hull — Options, Futures, and Other Derivatives (Ch. 4, 7, 31)",
    ],
  },
};
