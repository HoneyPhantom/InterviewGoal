import type { TopicGuide } from "./types";

export const QUANT_GROUP_GUIDES: Record<string, TopicGuide> = {
  // =========================================================================
  // QUANT BRANCH 1: LOW-LATENCY C++, ARCHITECTURE, OS & HPC
  // =========================================================================
  "pillar-cpp-os-hpc": {
    id: "pillar-cpp-os-hpc",
    title: "1. Low-Latency C++, Architecture, OS & HPC",
    subtitle: "End-to-end tick-to-trade systems engineering: Modern C++, memory hierarchy, Linux kernel tuning, lock-free queues & kernel bypass",
    childLeafIds: [
      "cpp-core-raii-smart-pointers",
      "cpp-move-semantics-value-categories",
      "cpp-templates-crtp-concepts",
      "cpp-stl-container-internals",
      "cpu-cache-false-sharing-alignment",
      "custom-memory-allocators-arenas",
      "compiler-optimization-branchless-simd",
      "linux-virtual-memory-syscalls-scheduling",
      "ipc-shared-memory-mmap-zerocopy",
      "multithreading-mutexes-thread-pools",
      "lock-free-ring-buffers-atomics-memory-order",
      "kernel-bypass-dpdk-rdma-efvi",
      "parallel-computing-openmp-mpi-work-span",
    ],
    markdown: `## Master Architecture: The Nanosecond Tick-to-Trade Pipeline

Low-latency quantitative engineering eliminates **variance (tail latency, p99.9 / p99.99)** rather than optimizing only mean throughput. Every hop along the market-data-to-order path adds deterministic or stochastic delay:

| Pipeline Stage | Naive Userspace Cost | Optimized HFT / QD Cost | Dominant Technique |
| --- | --- | --- | --- |
| NIC RX to userspace | 5–20 $\\mu$s (IRQ + kernel TCP/UDP) | 400–900 ns | \`ef_vi\` / DPDK busy-poll / Onload |
| Inter-thread / IPC handoff | 1–10 $\\mu$s (mutex / pipe / futex) | 20–80 ns (same NUMA) | Cache-line padded SPSC ring + \`acquire\`/\`release\` |
| Order-book lookup & update | 100–500 ns (\`std::map\`, heap alloc) | 15–60 ns | Flat hash / intrusive pool + SoA + arena |
| Pricing / signal evaluation | 50–300 ns (virtual dispatch, branches) | 5–30 ns | CRTP / concepts, branchless \`cmov\`, AVX2/512 |
| OS jitter / preemption | 50 $\\mu$s–5 ms (CFS, page faults, SMI) | < 1 $\\mu$s | \`isolcpus\`, \`nohz_full\`, \`mlockall\`, 2MB/1GB hugepages |
| Order TX wire submission | 5–15 $\\mu$s (\`send()\` syscall) | 300–700 ns | Pre-serialized OUCH template + PIO/WARP TX |

### End-to-End Deterministic Rules for Hot Paths
1. **Zero dynamic allocation after startup:** Pre-touch every page via \`mlockall(MCL_CURRENT | MCL_FUTURE)\` and serve order/message nodes from fixed-size slab pools or monotonic arenas.
2. **One thread per isolated core, zero blocking syscalls:** Pin critical threads with \`pthread_setaffinity_np\` inside the **same NUMA node** attached to the trading NIC's PCIe root complex.
3. **Explicit hardware sympathy:** Align hot structs and producer/consumer indices to \`alignas(64)\` (or \`std::hardware_destructive_interference_size\`), pack cold metadata separately (hot/cold splitting), and eliminate pointer chasing.
4. **Compile-time binding:** Replace runtime \`virtual\` tables and \`std::function\` with CRTP, C++20 concepts, \`constexpr\` lookup tables, and PGO/LTO.
5. **Measure cycles correctly:** Use serialized \`rdtscp\` / \`lfence\` or hardware NIC timestamps (never wall-clock \`gettimeofday\`); report p50, p99, p99.9, p99.99, and max histograms rather than averages.

### Cross-Cutting Memory & Concurrency Invariants
- **Latency Ladder (approximate Skylake/Sapphire Rapids):** L1d ~1 ns (4 cycles), L2 ~4 ns (14 cycles), L3 ~12–20 ns, cross-core L2/L3 cache-line bounce ~35–70 ns, local DRAM ~60–100 ns, remote NUMA DRAM ~120–180 ns, syscall ~50–150 ns (plus L1/L2 pollution).
- **Amdahl vs Tail Effect:** If 1% of packets trigger a 50 $\\mu$s kernel page fault or \`futex\` sleep, your mean stays near 1 $\\mu$s while your **p99 explodes 50x**.

### High-Frequency Cross-Topic Interview Scenarios
- *"Design a single-threaded vs multi-threaded tick-to-trade engine on Linux."* Justify pinning MD feed handler, strategy, and OE gateway on one core vs separate cores linked by SPSC rings (trade-off: avoiding ~50 ns core-to-core coherency bounce vs parallelizing heavy alpha math).
- *"Your C++ service shows sudden 40 $\\mu$s spikes every few minutes under low load."* Check in order: transparent hugepage compaction / minor page faults, timer ticks (\`nohz_full\`), IRQ migration (\`irqbalance\`), CPU C-state wakeups, Intel SMI/hyperthread sibling contention, and \`std::shared_ptr\` / allocator lock contention.
- *"Explain how \`std::atomic<size_t>\` interacts with MESI and false sharing."* A producer writing \`head_\` on the same 64-byte line as consumer's \`tail_\` forces constant \`Modified -> Shared -> Invalidated\` ownership transfers even when they never touch the same variable.

### Quant Dev Scope Note
- **Out of Quant Dev core loop (kept in SWE track):** GPU CUDA warps and RTL/FPGA VHDL hardware pipelines are specialist tracks; pure model-implementation Quant Developers prioritize C++, CPU caches, Linux OS, lock-free queues, kernel bypass, and CPU parallel reductions.`,
    references: [
      "C++20 / C++23 ISO Standard (cppreference.com)",
      "Ulrich Drepper — What Every Programmer Should Know About Memory",
      "Fedorenko / Bilardi / Gross — Low-Latency Programming & CppCon HFT Talks (Carl Cook, Timur Doumler, Fedor Pikus)",
      "Brendan Gregg — Systems Performance (2nd ed.)",
      "Anthony Williams — C++ Concurrency in Action (2nd ed.)",
    ],
  },

  "subtopic-modern-cpp": {
    id: "subtopic-modern-cpp",
    title: "Modern C++ Engineering",
    subtitle: "Ownership lifetime safety, value categories, compile-time polymorphism & allocator-aware containers",
    childLeafIds: [
      "cpp-core-raii-smart-pointers",
      "cpp-move-semantics-value-categories",
      "cpp-templates-crtp-concepts",
      "cpp-stl-container-internals",
    ],
    markdown: `## Synthesis: Zero-Overhead Abstractions Without Footguns

Modern C++ (17/20/23) separates **expressive ownership invariants** from **zero-cost machine code**. The goal in quant systems is deterministic object lifetime, zero hidden copies, zero unexpected heap allocations, and compile-time dispatch.

| Concern | Safe Default | Low-Latency / Hot-Path Upgrade |
| --- | --- | --- |
| Resource ownership | \`std::unique_ptr\` (Rule of 0) | Stack / arena handle + explicit non-owning pointer or \`std::span\` |
| Shared ownership | \`std::shared_ptr\` via \`make_shared\` | Avoid atomic refcount bouncing in hot path; use epoch reclamation or explicit owner |
| Transferring objects | Move constructor marked \`noexcept\` | Pass trivially copyable structs ($\\le 16$ B) by value; in-place \`emplace\` |
| Polymorphism | \`virtual\` interface | CRTP / C++20 \`concept\` template parameter / \`std::variant\` |
| Associative lookup | \`std::unordered_map\` | Open-addressed \`flat_hash_map\` / \`std::flat_map\` / fixed-capacity array |
| Error propagation | Exceptions | \`std::expected<T, E>\` (C++23) or status enum on hot path |

### Interconnected Rules Every Interview Tests
1. **Why \`noexcept\` on move constructors matters for STL:** \`std::vector::push_back\` reallocation uses \`std::move_if_noexcept\` to preserve the **strong exception guarantee**. Missing \`noexcept\` silently downgrades moves into deep copies!
2. **Slicing & virtual destructors:** Always declare base destructors \`virtual\` (or \`protected\` non-virtual for CRTP bases so deleting via base pointer won't compile).
3. **Rule of 0 vs 5:** If you declare a custom destructor, copy, or move, explicitly \`= default\` or \`= delete\` the remaining special member functions; declaring a destructor suppresses implicit move generation.
4. **ABI & container invalidation:** Know exact invalidation rules for \`vector\` (capacity change invalidates all; erase invalidates from erase point onward), \`deque\` (middle insert invalidates iterators, end push preserves references), and node-based vs flat containers (flat containers move keys/values on rehash, invalidating pointers).

### Key Trade-Off Questions
- *When is \`virtual\` actually better than CRTP/templates?* Cold control paths, plugin boundaries, reducing instruction-cache bloat when dozens of strategy types exist, or dynamic runtime configuration loaded after startup.
- *What hidden costs does \`std::shared_ptr\` incur?* Two-word pointer (16B), separate control block allocation (unless \`make_shared\`), atomic \`lock xadd\` on every copy/destruction, and holding weak refs keeps the combined \`make_shared\` memory block alive until \`weak_count == 0\`.`,
    references: [
      "Scott Meyers — Effective Modern C++",
      "Nicolai Josuttis — C++ Move Semantics & C++20",
      "C++ Core Guidelines (isocpp.github.io)",
    ],
  },

  "nested-cpp-ownership": {
    id: "nested-cpp-ownership",
    title: "Core C++, Ownership & Move Semantics",
    subtitle: "RAII, smart-pointer control blocks, vtables, value categories & perfect forwarding",
    childLeafIds: [
      "cpp-core-raii-smart-pointers",
      "cpp-move-semantics-value-categories",
    ],
    markdown: `## Core Synthesis: Object Lifetime & Value Transfer

Every C++ object has a clear **owner** (RAII) and **value category** (expression taxonomy: *glvalue* = \`lvalue\` | \`xvalue\`; *rvalue* = \`xvalue\` | \`prvalue\`).

### Crucial Combined Mental Model
- **Ownership hierarchy:** Value on stack $\\to$ \`std::unique_ptr<T>\` (0 overhead vs raw ptr when default deleter) $\\to$ \`std::shared_ptr<T>\` (atomic refcount + control block) $\\to$ non-owning observers (\`T*\`, \`T&\`, \`std::string_view\`, \`std::span\`).
- **Guaranteed Copy Elision (C++17):** Returning a \`prvalue\` constructs directly into the caller's target slot — no move/copy constructor even needs to exist. Do **not** write \`return std::move(local);\` on local variables: it turns an eligible NRVO candidate into an xvalue and *blocks* copy elision!
- **Forwarding reference trap:** \`template <typename T> void f(T&& x)\` binds both lvalues (\`T = Foo&\`) and rvalues (\`T = Foo\`) via reference collapsing (\`& + && -> &\`). Inside \`f\`, the named variable \`x\` is ALWAYS an **lvalue**, so you must pass \`std::forward<T>(x)\` to preserve its original value category. Writing \`const T&&\` is **not** a forwarding reference.
- **\`std::unique_ptr\` + \`incomplete type\` (Pimpl):** Destructor must be defined out-of-line in the \`.cpp\` file where the impl type is complete, otherwise \`default_delete<Impl>\` fails \`sizeof(Impl) > 0\`.`,
    references: [
      "Scott Meyers — Effective Modern C++ (Items 17–25)",
      "cppreference.com — Value Categories & Smart Pointers",
    ],
  },

  "nested-cpp-metaprogramming": {
    id: "nested-cpp-metaprogramming",
    title: "Templates, CRTP & STL Internals",
    subtitle: "Compile-time dispatch, C++20 concepts, allocator-aware containers & cache-friendly layouts",
    childLeafIds: [
      "cpp-templates-crtp-concepts",
      "cpp-stl-container-internals",
    ],
    markdown: `## Core Synthesis: Compile-Time Dispatch Meets Data Layout

Templates decide **what code runs** at compile time; STL internals decide **where bytes live** in memory. Combining both determines both I-cache and D-cache performance.

### High-Signal Connections
- **CRTP vs C++23 Deducing \`this\`:** Static polymorphism resolves calls directly without a vptr (saves 8 bytes per object and allows full inlining across the call boundary). C++23 explicit object parameters (\`this auto&& self\`) simplify CRTP without awkward \`static_cast<Derived*>(this)\` boilerplate.
- **SFINAE $\\to$ Concepts:** Replace unreadable \`std::enable_if_t\` overload sets with readable C++20 \`requires\` constraints; concept subsumption gives clean partial ordering and far better compiler diagnostics.
- **STL Memory Traps:**
  - \`std::unordered_map\` requires pointer stability by standard, forcing separate heap nodes per element and destroying cache locality — prefer open-addressing flat maps (\`absl::flat_hash_map\`, \`ankerl::unordered_dense\`, or \`std::flat_map\` for small sorted sets).
  - \`std::pmr::monotonic_buffer_resource\` lets standard containers allocate straight out of a pre-allocated stack buffer or arena without modifying container template signatures (watch out for virtual dispatch in \`memory_resource\` on ultra-hot paths).
  - Watch **SBO/SSO** sizes: \`std::string\` typically stores 15–22 bytes inline; \`std::function\` stores ~16–32 bytes inline before heap-allocating captures.`,
    references: [
      "David Vandevoorde et al. — C++ Templates: The Complete Guide (2nd ed.)",
      "Arthur O'Dwyer — Mastering the C++17 STL & PMR Talks",
    ],
  },

  "subtopic-arch-memory": {
    id: "subtopic-arch-memory",
    title: "Computer Architecture & Ultra-Low-Latency Memory",
    subtitle: "Cache lines, MESI coherency, NUMA, bump/slab allocators, branchless code & SIMD intrinsics",
    childLeafIds: [
      "cpu-cache-false-sharing-alignment",
      "custom-memory-allocators-arenas",
      "compiler-optimization-branchless-simd",
    ],
    markdown: `## Synthesis: Mechanical Sympathy From DRAM to Execution Ports

On modern out-of-order CPUs, **compute is nearly free and data movement dominates**. A single L3 miss costs ~40–100+ execution cycles — enough to run hundreds of ALU instructions.

| Optimization Layer | Problem Solved | Concrete Pattern |
| --- | --- | --- |
| Cache Line & Alignment | False sharing, cache-line splits | \`alignas(64)\` separating producer/consumer fields; pack hot fields first |
| AoS $\\to$ SoA | Unused fields pollute L1 cache | Store \`prices[]\`, \`qtys[]\` contiguously for scanning & SIMD loads |
| NUMA Locality | Remote socket QPI/UPI hop (~2x DRAM) | \`numactl\` / \`mbind\` + allocate memory on the thread's own socket |
| Allocator / Pool | \`malloc\` locks, fragmentation, syscall spikes | Fixed-size freelist slab pool ($O(1)$ alloc/free) & frame/bump arena |
| Branchless & SIMD | ~15–20 cycle branch mispredict penalty | \`cmov\` / arithmetic masks / \`[[likely]]\` + AVX2/AVX-512 \`fma\` |
| Compiler Pipeline | Missed inlining / aliasing reloads | \`restrict\` (\`__restrict__\`), LTO, PGO, inspect \`objdump\` / Compiler Explorer |

### Unified Checklist for Profiling a Hot Loop
1. **Check IPC & backend stalls** (\`perf stat -e cycles,instructions,cache-misses,branch-misses,dTLB-load-misses\`).
2. **Eliminate allocations & pointer chasing** before micro-tweaking instructions.
3. **Measure branch predictability:** Data-dependent branches (e.g., \`if (price > threshold)\` on noisy market ticks) suffer ~50% mispredicts; rewrite via branchless select (\`cond ? a : b\` or mask ops) only after verifying the compiler didn't emit a branch.
4. **Vectorize contiguous SoA arrays:** Respect strict aliasing, alignment (\`__m256d\`), and watch AVX-512 frequency downclocking tradeoffs on older Intel microarchitectures.`,
    references: [
      "Agner Fog — Optimizing Software in C++ & Microarchitecture Manuals",
      "Ulrich Drepper — What Every Programmer Should Know About Memory",
      "Denis Bakhvalov — Performance Analysis and Tuning on Modern CPUs",
    ],
  },

  "subtopic-os-concurrency": {
    id: "subtopic-os-concurrency",
    title: "Operating Systems & Concurrency",
    subtitle: "Linux virtual memory, syscalls, zero-copy IPC, mutexes, atomics & lock-free ring buffers",
    childLeafIds: [
      "linux-virtual-memory-syscalls-scheduling",
      "ipc-shared-memory-mmap-zerocopy",
      "multithreading-mutexes-thread-pools",
      "lock-free-ring-buffers-atomics-memory-order",
    ],
    markdown: `## Synthesis: OS Boundaries & Lock-Free Coordination

Every thread either **stays in userspace on its pinned core** or pays the OS scheduler/kernel-crossing tax. Understanding both virtual memory mechanics and C++ memory-model guarantees prevents subtle data races and tail-latency cliffs.

### Two Core Axes
1. **Crossing the Kernel Boundary (I/O & VM):**
   - Syscalls switch privilege rings, save registers, risk Spectre/Meltdown mitigation overhead (KPTI/retpoline), and pollute L1/iTLB.
   - Use **vDSO** (\`clock_gettime\`), **\`MAP_POPULATE\` + \`mlockall\` + hugepages** (eliminates page faults & shrinks TLB misses from 512x 4KB pages to 1x 2MB/1GB entry), and **shared-memory (\`shm_open\` + \`mmap\`)** or **\`io_uring\`** for zero-copy IPC.
2. **Coordinating Threads (Locks vs Lock-Free):**
   - On cold/medium paths: \`std::mutex\` (Linux \`futex\`), condition variables (always wait inside a predicate loop against spurious wakeups), and work-stealing pools.
   - On ultra-hot paths: single-producer/single-consumer (**SPSC**) ring buffers using cached shadow indices, \`alignas(64)\`, power-of-2 bitmasking, and **\`std::memory_order_acquire\` / \`release\`** — avoiding full \`seq_cst\` \`mfence\` stalls.

### Classic Production Bug Gallery
- **ABA Problem in lock-free stacks/queues:** Pointer \`A\` popped, freed, reallocated, pushed back as \`A\` tricks \`CAS\`. Fix with tagged pointers (128-bit \`cmpxchg16b\`), Hazard Pointers, or Epoch-Based Reclamation (EBR).
- **Priority Inversion:** Low-priority thread holds a lock needed by \`SCHED_FIFO\` trading thread while medium-priority work preempts it. Fix with priority inheritance (\`PTHREAD_PRIO_INHERIT\`) or removing locks entirely.
- **TLB Shootdown:** Calling \`munmap\`/\`mprotect\` on one thread sends IPIs to interrupt all other threads sharing the page table!`,
    references: [
      "Michael Kerrisk — The Linux Programming Interface",
      "Anthony Williams — C++ Concurrency in Action (2nd ed.)",
      "Paul E. McKenney — Is Parallel Programming Hard, And, If So, What Can You Do About It?",
    ],
  },

  "nested-linux-kernel-io": {
    id: "nested-linux-kernel-io",
    title: "Linux Virtual Memory, Syscalls & Zero-Copy IPC",
    subtitle: "Page tables, TLB, CFS vs SCHED_FIFO, vDSO, POSIX shm, mmap & io_uring",
    childLeafIds: [
      "linux-virtual-memory-syscalls-scheduling",
      "ipc-shared-memory-mmap-zerocopy",
    ],
    markdown: `## Synthesis: Virtual Memory & Zero-Copy Process Communication

Linux maps virtual addresses to physical frames through a 4-level (or 5-level) radix page table accelerated by the **TLB**. For IPC across co-located processes (e.g., feed handler $\\to$ strategy $\\to$ logger/risk):

- **Slowest $\\to$ Fastest IPC:** TCP loopback $\\to$ Unix Domain Socket $\\to$ Pipe (\`splice\`) $\\to$ \`mmap\` / POSIX \`shm_open\` lock-free ring (zero kernel copy, ~40–100 ns cache-to-cache).
- **Always pre-fault shared memory:** Pass \`MAP_POPULATE\` (or manually touch one byte per 4KB/2MB page during init) + \`mlockall\` so the first live market tick never hits a minor page fault!
- **Real-time Linux tuning trio:** \`isolcpus\` + \`nohz_full\` + \`rcu_nocbs\` keep scheduler ticks and RCU callbacks off trading cores; disable turbo jitter/C-states (\`intel_idle.max_cstate=0\`).
- **\`io_uring\`** replaces syscall-per-I/O with shared submission/completion ring buffers (SQ/CQ), even offering kernel-side \`SQPOLL\` for near-zero-syscall disk logging and async networking.`,
    references: [
      "Michael Kerrisk — TLPI (Virtual Memory & IPC Chapters)",
      "Jens Axboe — Efficient IO with io_uring",
    ],
  },

  "nested-lockfree-atomics": {
    id: "nested-lockfree-atomics",
    title: "Multithreading, Mutexes & Lock-Free Ring Buffers",
    subtitle: "Futex contention, condition variables, acquire-release semantics, SPSC/MPSC rings & ABA",
    childLeafIds: [
      "multithreading-mutexes-thread-pools",
      "lock-free-ring-buffers-atomics-memory-order",
    ],
    markdown: `## Synthesis: Choosing the Right Synchronization Primitive

| Primitive | Progress Guarantee | Contended Cost | Best Use Case |
| --- | --- | --- | --- |
| \`std::mutex\` / \`shared_mutex\` | Blocking (futex) | $\\mu$s sleep/wakeup | Cold config updates, rare writes |
| Spinlock (\`test_and_set\` + \`pause\`) | Blocking (burns CPU) | 10s–100s ns if pinned | Ultra-short critical sections on isolated cores |
| SPSC Ring Buffer | **Wait-free** | ~20–60 ns | 1 feed thread $\\to$ 1 strategy thread |
| MPSC Ring (sequence slots / Vyukov) | Lock-free | ~40–120 ns | Multiple order/strategy threads $\\to$ 1 logger/gateway |
| Seqlock | Wait-free reader / Lock-free writer | ~10–20 ns read | Broadcasting latest snapshot (top-of-book, FX mid) |

### Memory Ordering Golden Rules (C++11+ & x86-64 vs ARM64)
- **\`relaxed\`:** Atomicity only — safe for independent stats counters.
- **\`release\` (store) + \`acquire\` (load) pair:** Establishes *happens-before* visibility for all prior payload writes without emitting expensive \`mfence\` on x86-64 (compiles to plain \`mov\` on x86 TSO, \`stlr\`/\`ldar\` on ARM64!).
- **\`seq_cst\`:** Adds total global order; on x86-64 stores emit \`xchg\` or \`mfence\`, stalling the store buffer.
- **SPSC shadow caching:** Consumer caches producer's last observed \`write_idx\` locally and only reloads the atomic when the ring looks empty, slashing inter-core cache-line traffic!`,
    references: [
      "Anthony Williams — C++ Concurrency in Action (Ch. 5 & 7)",
      "Jeff Preshing — Memory Barriers Are Like Source Control Operations",
      "Dmitry Vyukov — Bounded MPMC Queue",
    ],
  },

  "subtopic-hpc-hardware": {
    id: "subtopic-hpc-hardware",
    title: "High Performance Computing & Kernel Bypass",
    subtitle: "DPDK, Solarflare ef_vi/Onload, InfiniBand RDMA & OpenMP/MPI parallel work-span scaling",
    childLeafIds: [
      "kernel-bypass-dpdk-rdma-efvi",
      "parallel-computing-openmp-mpi-work-span",
    ],
    markdown: `## Synthesis: Scaling Both Latency (Wire-to-Wire) and Throughput (Research Compute)

Quantitative firms run two distinct HPC workloads:
1. **Ultra-Low-Latency Trading (Single-Packet Delay):** Kernel-bypass stacks (**\`ef_vi\`**, **OpenOnload**, **DPDK**, **RDMA** verbs) map NIC RX/TX descriptor rings directly into userspace hugepages so pinned threads busy-poll DMA packets straight out of L3 cache (Intel DDIO / AMD equivalent), dropping wire-to-userspace latency from ~10 $\\mu$s to **sub-microsecond**.
2. **Parallel Research / Risk / Pricing Grids (Aggregate Throughput):** Backtests, Monte Carlo VaR grids, and PDE sweeps scale across cores/nodes using **OpenMP** (shared memory) and **MPI** (distributed clusters). Analyze efficiency using **Work-Span DAGs** ($T_1$ total work, $T_\\infty$ critical path span, Brent's theorem $T_p \\le \\frac{T_1 - T_\\infty}{p} + T_\\infty$), **Amdahl's Law** (fixed problem size), and **Gustafson's Law** (scaled problem size).

### Key Comparison
- **TCP kernel bypass (OpenOnload):** Drop-in \`LD_PRELOAD\` POSIX socket compatibility; fast (~1–2 $\\mu$s).
- **Raw Layer-2/UDP bypass (\`ef_vi\`, DPDK PMD):** Manual frame parsing, zero stack overhead, deterministic (~400–800 ns).
- **RDMA (RoCEv2 / InfiniBand):** Zero-CPU-copy remote memory reads/writes across colocated racks (~1–2 $\\mu$s RTT) — beware PFC/ECN congestion tuning on Ethernet.`,
    references: [
      "DPDK Programmer's Guide & Solarflare/Xilinx ef_vi Reference",
      "Cormen et al. (CLRS) — Multithreaded Algorithms (Work/Span & Brent's Theorem)",
    ],
  },

  // =========================================================================
  // QUANT BRANCH 2: NETWORKING, MARKET FEEDS, DISTRIBUTED CONSENSUS & SQL
  // =========================================================================
  "pillar-networking-distributed-db": {
    id: "pillar-networking-distributed-db",
    title: "2. Networking, Market Feeds, Distributed Consensus & SQL",
    subtitle: "Wire protocols, exchange feed handlers, PTP sync, fault-tolerant consensus & analytical/storage DB engines",
    childLeafIds: [
      "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
      "market-data-feeds-fix-itch-ptp-sync",
      "distributed-consensus-cap-raft-paxos",
      "sql-joins-ctes-window-functions",
      "database-internals-btree-lsm-mvcc",
    ],
    markdown: `## Master Architecture: Exchange Connectivity, State Replication & Tick Databases

A trading infrastructure bridges **external exchange wires** (lossy UDP multicast feeds + deterministic TCP order entry), **internal consensus** (replicated risk/position ledgers), and **historical storage** (time-series SQL & tick engines).

| Layer | Protocol / Engine | Latency / Consistency Goal | Critical Failure Mode |
| --- | --- | --- | --- |
| Market Data Wire | UDP Multicast (ITCH / FAST / SBE) | Sub-$\\mu$s, loss-tolerant with A/B arbitration | Sequence gaps $\\to$ stale/crossed book |
| Order Entry Wire | Binary OUCH / iLink3 / FIX 4.4–5.0 | Deterministic TCP (\`TCP_NODELAY\`, quickack) | Nagle + delayed ACK 40 ms stall |
| Clock Sync | PTP (IEEE 1588v2) + NIC hardware TS | < 50–100 ns offset | NTP jumps breaking latency audit logs |
| Replicated State | Raft / Paxos + fencing tokens | Linearizable control/risk state | Split-brain dual leader placing duplicate orders |
| Tick & SQL Analytics | Columnar / LSM + Window SQL | Fast point-in-time & as-of joins | Lookahead leakage in naive time joins |

### Quant-Specific Design Principles
- **Always separate Data Plane from Control/Consensus Plane:** Never run Raft disk fsync on the tick-to-trade hot path; use replicated state machines for leader failover, reference data, risk limits, and position snapshots.
- **Feed Arbitration & Deterministic Recovery:** Consume dual multicast feeds (A/B) with sequence dedup; on gap, buffer subsequent incremental messages, request TCP MoldUDP64/SoupBinTCP retransmission or snapshot replay, and apply only strictly contiguous sequence numbers.
- **Point-in-Time Correctness:** Historical SQL queries must join trades with the **latest quote strictly before** (\`as-of join\` / \`LAG\`), never future quotes.`,
    references: [
      "W. Richard Stevens — TCP/IP Illustrated, Vol. 1",
      "Nasdaq TotalView-ITCH 5.0 & OUCH 5.0 Specifications",
      "Martin Kleppmann — Designing Data-Intensive Applications (DDIA)",
    ],
  },

  "subtopic-networks-feeds": {
    id: "subtopic-networks-feeds",
    title: "Low-Latency Networking & Market Feeds",
    subtitle: "TCP/UDP tuning, epoll/kqueue event loops, FIX/ITCH/SBE binary feeds & IEEE-1588 PTP clock sync",
    childLeafIds: [
      "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
      "market-data-feeds-fix-itch-ptp-sync",
    ],
    markdown: `## Synthesis: Sockets to Normalized Order-Book Events

1. **TCP Pitfalls in Order Entry:** Disable Nagle (\`TCP_NODELAY\`), understand delayed ACK interaction (40–200 ms stalls), pre-allocate socket buffers (\`SO_RCVBUF\`/\`SO_SNDBUF\`), tune \`TCP_QUICKACK\`, and beware head-of-line blocking when one lost segment stalls newer cancels.
2. **Event Demultiplexing:** \`epoll\` edge-triggered (\`EPOLLET\`) requires draining \`read()\`/\`write()\` until \`EAGAIN\`. Use busy-polling (\`SO_BUSY_POLL\` or kernel bypass) when microsecond wakeup latency beats CPU efficiency.
3. **Wire Formats Comparison:**
   - **FIX (ASCII tag=value):** Human-readable, slow parsing (\`atoi\`, delimiter scanning), standard for drop-copy & institutional routing.
   - **FAST:** Template compression; lower bandwidth, branchy decode.
   - **ITCH / SBE / OUCH:** Fixed-offset little/big-endian binary structs; zero-allocation pointer cast decode (mind strict aliasing & alignment — use \`std::memcpy\` or \`__builtin_memcpy\`, which optimizes to a single load!).
4. **PTP (IEEE 1588v2):** Sync / Follow_Up / Delay_Req / Delay_Resp messages with NIC hardware timestamps measure propagation delay $\\delta = \\frac{(t_2 - t_1) + (t_4 - t_3)}{2}$ and clock offset $\\theta = \\frac{(t_2 - t_1) - (t_4 - t_3)}{2}$ assuming symmetric path delay.`,
    references: [
      "W. Richard Stevens — UNIX Network Programming & TCP/IP Illustrated",
      "FIX Protocol / SBE (Simple Binary Encoding) Specification",
      "IEEE 1588-2019 PTP Standard",
    ],
  },

  "subtopic-distributed-core": {
    id: "subtopic-distributed-core",
    title: "Distributed Consensus & Fault Tolerance",
    subtitle: "CAP/PACELC, Raft/Paxos replication, linearizability, clocks & split-brain fencing",
    childLeafIds: ["distributed-consensus-cap-raft-paxos"],
    markdown: `## Synthesis: Safe Replication Under Partitions & GC/Network Pauses

Consensus ensures $N = 2f + 1$ nodes agree on a single append-only log despite up to $f$ crash failures (**FLP impossibility** shows no deterministic protocol guarantees liveness + safety asynchronously, so Raft/Paxos use randomized election timeouts).

### Essential Trading & Systems Guarantees
- **Quorum Intersection:** Any read quorum + write quorum $> N$ guarantees overlap containing the latest committed entry.
- **Linearizable Reads in Raft:** Serving directly from leader memory is *unsafe* during a partition! Always use **ReadIndex** (heartbeat quorum confirmation) or **LeaseRead** (bounded clock-drift assumption — dangerous under VM pauses).
- **Fencing Tokens:** A paused old leader waking up must be rejected by storage/exchange gateways using monotonically increasing epoch/term numbers.`,
    references: [
      "Ongaro & Ousterhout — In Search of an Understandable Consensus Algorithm (Raft)",
      "Martin Kleppmann — Designing Data-Intensive Applications (Ch. 8–9)",
    ],
  },

  "subtopic-databases-sql": {
    id: "subtopic-databases-sql",
    title: "Databases & SQL Engineering",
    subtitle: "Analytical SQL window/as-of queries plus B+ Tree, LSM, WAL & MVCC storage engine internals",
    childLeafIds: [
      "sql-joins-ctes-window-functions",
      "database-internals-btree-lsm-mvcc",
    ],
    markdown: `## Synthesis: Writing Fast Queries Because You Know the Storage Engine

Great database answers link **logical SQL semantics** directly to **physical disk/page layouts**:

- **Query Execution:** Knowing logical order (\`FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> DISTINCT -> ORDER BY -> LIMIT\`) prevents filtering bugs (e.g., filtering window outputs requires a CTE/subquery).
- **Engine Choice:**
  - **B+ Tree (OLTP, PostgreSQL/InnoDB):** Fixed 4–16 KB pages, balanced $O(\\log_B N)$ height (3–4 levels for billions of rows), predictable read latency, in-place page updates + random write amplification.
  - **LSM Tree (Write-Heavy / Time-Series, RocksDB/Cassandra):** Sequential WAL + MemTable $\\to$ immutable SSTables + Bloom filters + compaction; blazing writes, read amplification mitigated by bloom filters & leveled compaction.
  - **Columnar / Tick Stores (kdb+/ClickHouse/Parquet):** Contiguous column arrays enable SIMD scans & run-length/delta compression — ideal for quant alpha research.
- **Concurrency:** MVCC Snapshot Isolation prevents dirty/fuzzy reads without blocking readers, **but** suffers **write skew** (fix with \`SERIALIZABLE\` SSI or \`SELECT ... FOR UPDATE\`).`,
    references: [
      "Alex Petrov — Database Internals",
      "Markus Winand — SQL Performance Explained",
      "Martin Kleppmann — DDIA (Ch. 3 & 7)",
    ],
  },

  "nested-sql-analytics": {
    id: "nested-sql-analytics",
    title: "SQL Joins, Window Functions & Pivoting",
    subtitle: "CTEs, window frames, gaps-and-islands, rankings & point-in-time as-of joins",
    childLeafIds: ["sql-joins-ctes-window-functions"],
    markdown: `## Synthesis: Analytical SQL Patterns Used Daily in Quant Research

Master the 5 highest-yield SQL motifs:
1. **Window Frame Precision:** Default frame with \`ORDER BY\` is \`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\` (groups ties!). Rolling time/row windows require explicit \`ROWS BETWEEN k PRECEDING AND CURRENT ROW\` or \`RANGE BETWEEN INTERVAL ...\`.
2. **Top-N Per Group:** \`DENSE_RANK()\` / \`ROW_NUMBER()\` over \`PARTITION BY symbol ORDER BY ts DESC\`.
3. **Gaps-and-Islands:** Subtract \`ROW_NUMBER()\` from an ordered sequence (or take cumulative sum of state-change flags).
4. **As-Of / Time-Series Joins:** Match each trade to the latest quote with \`quote.ts <= trade.ts\` without lookahead bias.
5. **Conditional Pivoting & \`GROUPING SETS\`:** \`SUM(CASE WHEN side = 'B' THEN qty ELSE 0 END)\` / PostgreSQL \`FILTER (WHERE ...)\`. Watch \`NULL\` traps inside \`NOT IN (...)\` (always prefer \`NOT EXISTS\`).`,
    references: [
      "PostgreSQL Window Functions & SQL Standard Documentation",
      "Itzik Ben-Gan — T-SQL Window Functions",
    ],
  },

  "nested-storage-engines": {
    id: "nested-storage-engines",
    title: "Storage Engines (B+ Trees, LSM & MVCC)",
    subtitle: "Page splits, compaction, bloom filters, WAL ARIES recovery & isolation anomalies",
    childLeafIds: ["database-internals-btree-lsm-mvcc"],
    markdown: `## Synthesis: Durability, Read/Write/Space Amplification & Isolation

Evaluate every storage engine via the **RUM Conjecture** (Read overhead vs Update/Write overhead vs Memory/Space overhead):
- **B+ Tree:** Lowest read overhead, higher random write/fragmentation overhead.
- **LSM Tree:** Lowest write overhead (sequential append), higher compaction/space/read amplification (bounded by Bloom filters $\\approx -\\frac{m}{n} (\\ln 2)^2$).
- **ARIES Crash Recovery:** Write-Ahead Logging enforces redo-history + undo uncommitted transactions (*Steal / No-Force*).
- **Isolation Ladder:** Read Uncommitted $\\to$ Read Committed $\\to$ Repeatable Read / Snapshot Isolation (still vulnerable to *Write Skew*) $\\to$ Serializable (2PL or SSI).`,
    references: [
      "Alex Petrov — Database Internals (Part I)",
      "O'Neil et al. — The Log-Structured Merge-Tree (LSM-Tree)",
    ],
  },

  // =========================================================================
  // QUANT BRANCH 3: QUANTITATIVE MATHEMATICS & PUZZLES
  // =========================================================================
  "pillar-quant-math-puzzles": {
    id: "pillar-quant-math-puzzles",
    title: "3. Quantitative Mathematics & Puzzles",
    subtitle: "Probability, Markov chains, Bayesian/MLE stats, brainteasers, linear algebra, convex optimization, Ito calculus & Monte Carlo",
    childLeafIds: [
      "probability-theory-limit-theorems-markov",
      "applied-statistics-mle-bayesian-testing",
      "quant-brainteasers-expected-value-games",
      "linear-algebra-eigen-svd-cholesky-pca",
      "calculus-taylor-odes-pdes",
      "convex-optimization-qp-lagrange-duality",
      "stochastic-calculus-brownian-ito-girsanov",
      "numerical-methods-monte-carlo-variance",
      "graph-theory-game-theory-info-theory",
    ],
    markdown: `## Master Map: The Mathematical Core of Quantitative Finance & Interviews

Quant math interviews test **speed of rigorous intuition** alongside **exact derivations**:

| Pillar | Flagship Formula / Theorem | Quant Production Application |
| --- | --- | --- |
| Probability & Markov | Tower law $\\mathbb{E}[\\mathbb{E}[X\\mid Y]] = \\mathbb{E}[X]$; $\\pi P = \\pi$ | Queue waiting times, order-flow regime chains |
| Statistics & MLE | Cramér-Rao $\\text{Var}(\\hat{\\theta}) \\ge \\mathcal{I}(\\theta)^{-1}$ | Estimating volatility, jump intensities, A/B power |
| BrainTeasers | Optional Stopping $\\mathbb{E}[M_\\tau] = \\mathbb{E}[M_0]$; Kelly $f^* = \\frac{p b - q}{b}$ | Live desk betting, adverse-selection market games |
| Linear Algebra | $A = Q \\Lambda Q^T$, $\\Sigma = L L^T$, SVD $U\\Sigma V^T$ | Correlated Monte Carlo, PCA yield curves, shrinkage |
| Calculus & PDEs | Heat equation $u_t = \\frac{1}{2} u_{xx}$; Crank-Nicolson | Finite-difference American option solvers |
| Convex Optimization | KKT conditions: stationarity, primal/dual feas., comp. slackness | Mean-variance QP, LASSO, risk parity |
| Stochastic Calculus | $d f = (f_t + \\mu f_x + \\frac{1}{2}\\sigma^2 f_{xx})dt + \\sigma f_x dW_t$ | Risk-neutral pricing, Girsanov change of measure |
| Numerical / MC | Control variates, Sobol QMC $O((\\log N)^d / N)$ | Path-dependent exotic pricing & XVA |
| Info / Game / Graph | KL $D_{KL}(P\\|Q) \\ge 0$; Nash minimax; Max-flow = Min-cut | Arb cycles (Bellman-Ford), Kelly/entropy, auctions |

### Three Cross-Cutting Proof Instincts
1. **Condition on the first step** for Markov/waiting-time puzzles rather than summing infinite series by brute force.
2. **Switch measures ($\\mathbb{P} \\leftrightarrow \\mathbb{Q}$) or spot a martingale** — turning PDE/expectation questions into two-line derivations.
3. **Check numerical stability & conditioning** ($\\kappa(A) = \\sigma_{\\max}/\\sigma_{\\min}$): never invert $X^T X$ explicitly; prefer QR/SVD or Cholesky with Ledoit-Wolf shrinkage for noisy covariance matrices.`,
    references: [
      "Mark Joshi — Quant Job Interview Questions and Answers",
      "Xinfeng Zhou — A Practical Guide to Quantitative Finance Interviews (Green Book)",
      "Steven Shreve — Stochastic Calculus for Finance II",
      "Boyd & Vandenberghe — Convex Optimization",
    ],
  },

  "subtopic-prob-stats-puzzles": {
    id: "subtopic-prob-stats-puzzles",
    title: "Probability, Statistics & Puzzles",
    subtitle: "Limit theorems, Markov chains, MLE/Bayesian inference, hypothesis testing & trading brainteasers",
    childLeafIds: [
      "probability-theory-limit-theorems-markov",
      "applied-statistics-mle-bayesian-testing",
      "quant-brainteasers-expected-value-games",
    ],
    markdown: `## Synthesis: Probabilistic Reasoning & Statistical Estimation

- **Probability $\\to$ Markov Chains:** Linearity of expectation works *without independence*; variance requires covariance terms. First-step conditioning turns hitting probabilities and expected absorption times into small linear systems $(I - Q)t = \\mathbf{1}$.
- **Statistics:** Know the exact trade-off between **MLE** (asymptotically unbiased & efficient, overfits small $n$), **MAP / Bayesian** (conjugate updates encode shrinkage priors), and **multiple-testing corrections** (Bonferroni / Benjamini-Hochberg FDR — mandatory when screening thousands of alpha signals!).
- **Trading Puzzles:** Always verify **integrability/boundedness** before invoking Optional Stopping Theorem (otherwise St. Petersburg / doubling martingale tricks appear to give "free money"!).`,
    references: [
      "Sheldon Ross — A First Course in Probability",
      "Casella & Berger — Statistical Inference",
      "Heard on the Street (Timothy Crack)",
    ],
  },

  "nested-prob-markov": {
    id: "nested-prob-markov",
    title: "Probability, Limit Theorems, Markov & Statistics",
    subtitle: "Bayes, LLN/CLT, ergodicity, Fisher information, conjugate priors & power analysis",
    childLeafIds: [
      "probability-theory-limit-theorems-markov",
      "applied-statistics-mle-bayesian-testing",
    ],
    markdown: `## Synthesis: Convergence Modes & Estimator Optimality

- **Convergence Hierarchy:** Almost sure ($\\xrightarrow{a.s.}$) & $L^p$ imply convergence in probability ($\\xrightarrow{P}$), which implies convergence in distribution ($\\xrightarrow{d}$). Slutsky's theorem handles sums/products with constants.
- **Ergodic Markov Theorem:** Irreducible + aperiodic + positive recurrent $\\implies \\lim_{n\\to\\infty} P^n_{ij} = \\pi_j$ uniquely satisfying $\\pi P = \\pi$.
- **Estimator Check:** Bias-Variance $\\text{MSE} = \\text{Bias}^2 + \\text{Var}$; Fisher info $\\mathcal{I}(\\theta) = -\\mathbb{E}[\\partial^2_\\theta \\ell(\\theta)]$; Wald/Likelihood-Ratio/Score trinity for testing; remember **p-value is NOT $P(H_0 \\mid \\text{data})$**.`,
    references: [
      "Joseph Blitzstein & Jessica Hwang — Introduction to Probability",
      "Larry Wasserman — All of Statistics",
    ],
  },

  "nested-brainteasers": {
    id: "nested-brainteasers",
    title: "BrainTeasers & Market-Making Games",
    subtitle: "Stopping times, pattern-matching coins, symmetry, Kelly sizing & auctions",
    childLeafIds: ["quant-brainteasers-expected-value-games"],
    markdown: `## Synthesis: Desk Interview Game-Playbook

1. **Coin-sequence waiting times:** Use Conway's leading-number rule / martingale betting (e.g., $\\mathbb{E}[T_{HH}]=6$, $\\mathbb{E}[T_{HT}]=4$, and \`HTH\` vs \`HTT\` asymmetry).
2. **Symmetry & Indicators:** Express totals as $\\sum I_k$ (e.g., fixed points in permutations = $1$, runs, coupon collector $n H_n$).
3. **Market-Making Games:** Always quote width proportional to **uncertainty + adverse selection**, widen on asymmetric info, skew inventory toward reducing variance, and avoid Winner's Curse in common-value auctions.`,
    references: [
      "Xinfeng Zhou — Green Book (Probability & Brainteasers)",
      "Edward O. Thorp — The Kelly Criterion in Blackjack, Sports Betting, and the Stock Market",
    ],
  },

  "subtopic-continuous-stochastic": {
    id: "subtopic-continuous-stochastic",
    title: "Linear Algebra, Stochastic Calculus & Numerical Methods",
    subtitle: "Matrix factorizations, PDEs, convex QP/KKT, Ito/Girsanov & variance-reduced Monte Carlo",
    childLeafIds: [
      "linear-algebra-eigen-svd-cholesky-pca",
      "calculus-taylor-odes-pdes",
      "convex-optimization-qp-lagrange-duality",
      "stochastic-calculus-brownian-ito-girsanov",
      "numerical-methods-monte-carlo-variance",
    ],
    markdown: `## Synthesis: From Linear Algebra & Calculus to Live Option Pricing

This subtopic forms the **complete numerical pricing & optimization stack**:
1. **Model State & Correlation (Linear Algebra):** Shrink noisy correlation matrices so they stay PSD, factor $\\Sigma = LL^T$ via Cholesky (or SVD/eigen-clipping if singular) to generate correlated Brownian shocks.
2. **Continuous Dynamics (Stochastic Calculus):** Specify SDEs ($dS_t = r S_t dt + \\sigma S_t dW_t^\\mathbb{Q}$), transform to pricing PDEs via **Feynman-Kac**, or discount payoffs directly under risk-neutral measure $\\mathbb{Q}$ (**Girsanov**).
3. **Solve Numerically (PDEs & Monte Carlo):** Low-dimensional ($d \\le 3$) $\\to$ **Crank-Nicolson finite differences** (handles American early exercise cleanly via PSOR/penalty). High-dimensional ($d > 3$) $\\to$ **Monte Carlo** with antithetic/control variates, Sobol QMC, and importance sampling.
4. **Calibrate & Allocate (Convex Optimization):** Fit vol surfaces, solve Markowitz QP, or enforce leverage/turnover constraints via KKT duality and interior-point solvers.`,
    references: [
      "Steven Shreve — Stochastic Calculus for Finance II",
      "Paul Glasserman — Monte Carlo Methods in Financial Engineering",
      "Trefethen & Bau — Numerical Linear Algebra",
    ],
  },

  "nested-linalg-calc-opt": {
    id: "nested-linalg-calc-opt",
    title: "Linear Algebra, Calculus/PDEs & Convex Optimization",
    subtitle: "Spectral/SVD/Cholesky decompositions, Taylor/PDE discretization & KKT duality",
    childLeafIds: [
      "linear-algebra-eigen-svd-cholesky-pca",
      "calculus-taylor-odes-pdes",
      "convex-optimization-qp-lagrange-duality",
    ],
    markdown: `## Synthesis: Conditioning, Discretization & Optimality

- **Decompositions:** Symmetric PSD $\\to$ Cholesky ($\\frac{1}{3}n^3$, fastest for simulation & linear solves); general/ill-conditioned least squares $\\to$ QR or SVD (never form $(X^TX)^{-1}$).
- **PDE Stability:** Explicit Euler FTCS requires CFL ratio $\\frac{\\Delta t}{\\Delta x^2} \\le \\frac{1}{2}$; Crank-Nicolson is unconditionally stable and $O(\\Delta t^2, \\Delta x^2)$ accurate (watch oscillations near payoff kinks — use Rannacher damping).
- **Convexity Guarantee:** Under Slater's condition, **strong duality** holds and **KKT conditions are both necessary and sufficient** for global optimality.`,
    references: [
      "Gilbert Strang — Linear Algebra and Learning from Data",
      "Boyd & Vandenberghe — Convex Optimization",
      "Daniel Duffy — Finite Difference Methods in Financial Engineering",
    ],
  },

  "nested-stochastic-mc": {
    id: "nested-stochastic-mc",
    title: "Stochastic Calculus (Ito) & Monte Carlo Simulation",
    subtitle: "Brownian motion, quadratic variation, Ito's Lemma, Feynman-Kac, Girsanov & variance reduction",
    childLeafIds: [
      "stochastic-calculus-brownian-ito-girsanov",
      "numerical-methods-monte-carlo-variance",
    ],
    markdown: `## Synthesis: Bridging Continuous SDEs and Discrete Simulation

- **Exact vs Discrete Time:** Geometric Brownian Motion integrates *exactly* in log space ($\\ln S_{t+\\Delta t} = \\ln S_t + (\\mu - \\frac{1}{2}\\sigma^2)\\Delta t + \\sigma\\sqrt{\\Delta t} Z$). For general SDEs ($dX_t = a dt + b dW_t$), **Euler-Maruyama** has strong order $0.5$ / weak order $1.0$; adding the Ito correction term $\\frac{1}{2} b b_x ((\\Delta W)^2 - \\Delta t)$ (**Milstein**) lifts strong order to $1.0$.
- **Girsanov vs Importance Sampling:** Changing drift under $\\mathbb{Q}$ removes arbitrage analytically; changing drift in MC (**Importance Sampling**) pushes rare tail events into the high-density region and reweights by the **Radon-Nikodym likelihood ratio**, slashing variance on deep OTM/barrier options!`,
    references: [
      "Steven Shreve — Stochastic Calculus for Finance II",
      "Paul Glasserman — Monte Carlo Methods in Financial Engineering",
    ],
  },

  "subtopic-discrete-info-game": {
    id: "subtopic-discrete-info-game",
    title: "Information, Graph & Game Theory",
    subtitle: "Shannon entropy, KL divergence, Nash equilibria, auctions & max-flow/arbitrage graphs",
    childLeafIds: ["graph-theory-game-theory-info-theory"],
    markdown: `## Synthesis: Discrete Optimization, Beliefs & Strategic Interaction

- **Information Theory:** Entropy $H(X) = -\\sum p \\log p$; KL divergence $D_{KL}(P\\|Q) = H(P,Q) - H(P) \\ge 0$ (asymmetric!); Kelly optimal log-growth connects directly to mutual information / entropy rate of outcomes.
- **Game Theory:** Dominated strategies, pure & mixed **Nash equilibria** (indifference principle!), minimax theorem for zero-sum games, and Bayesian-Nash equilibrium in first-price vs Vickrey second-price auctions.
- **Graph Theory:** Negative-log exchange rates turn FX **currency arbitrage** into **negative-cycle detection (Bellman-Ford)**; max-flow = min-cut models matching/allocation constraints.`,
    references: [
      "Cover & Thomas — Elements of Information Theory",
      "Nisan et al. — Algorithmic Game Theory",
    ],
  },

  // =========================================================================
  // QUANT BRANCH 4: FINANCIAL THEORY, MICROSTRUCTURE, ECONOMETRICS & RISK
  // =========================================================================
  "pillar-finance-microstructure-risk": {
    id: "pillar-finance-microstructure-risk",
    title: "4. Financial Theory, Microstructure, Econometrics & Risk",
    subtitle: "LOB matching engines, Almgren-Chriss execution, Black-Scholes/Greeks, factor portfolios, ARIMA/GARCH & FRTB/VaR",
    childLeafIds: [
      "market-microstructure-limit-order-books",
      "optimal-execution-almgren-chriss-making",
      "derivatives-options-black-scholes-greeks",
      "portfolio-theory-markowitz-capm-factors",
      "econometrics-time-series-arima-garch",
      "risk-management-var-cvar-credit-basel",
    ],
    markdown: `## Master Architecture: From Order-Book Ticks to Portfolio P&L and Capital Risk

| Horizon | Domain | Core Object / Equation | Key Metric / Risk |
| --- | --- | --- | --- |
| ns–ms | Microstructure & LOB | FIFO price-time queue + order-flow imbalance | Queue pos, fill prob, VPIN toxicity |
| sec–hours | Optimal Execution & MM | Almgren-Chriss $\\frac{\\sinh(\\kappa(T-t))}{\\sinh(\\kappa T)}$; Avellaneda-Stoikov | Implementation shortfall, adverse selection |
| Instant–months | Derivatives & Vol | Black-Scholes PDE, Dupire local vol, Greeks | Delta/Gamma/Vega/Vanna/Volga hedging error |
| Days–quarters | Portfolio & Factors | Markowitz QP, CAPM, Fama-French, Shrinkage | Net Sharpe, IR, turnover, capacity |
| Daily–multi-year | Econometrics | ARIMA, GARCH(1,1), ADF, Johansen cointegration | Stationarity, t-stat (Newey-West), half-life |
| Regulatory / Firm | Risk & Basel III FRTB | VaR$_\\alpha$, Expected Shortfall $\\text{ES}_{97.5\\%}$, Merton credit | Subadditivity, Kupiec exceptions, liquidity horizon |

### Quant Dev Scope Note
- **Out of Quant Dev core loop (kept in SWE track):** Classic Fixed Income bootstrapping/swaps/Vasicek-CIR curves are housed in the SWE FinTech Domain track; Quant Dev loops focus primarily on LOBs, execution, options/volatility, factor portfolios, econometrics, and VaR/ES risk.`,
    references: [
      "John Hull — Options, Futures, and Other Derivatives",
      "Larry Harris — Trading and Exchanges",
      "Ruey Tsay — Analysis of Financial Time Series",
      "McNeil, Frey & Embrechts — Quantitative Risk Management",
    ],
  },

  "subtopic-microstructure-execution": {
    id: "subtopic-microstructure-execution",
    title: "Market Microstructure & Optimal Execution",
    subtitle: "Limit order book data structures, spread decomposition, Almgren-Chriss & Avellaneda-Stoikov market making",
    childLeafIds: [
      "market-microstructure-limit-order-books",
      "optimal-execution-almgren-chriss-making",
    ],
    markdown: `## Synthesis: How Trades Move Prices & How Engines Match Orders

1. **Matching Engine Engineering:** $O(1)$ cancel/modify/execute via hash map \`order_id -> node*\`, intrusive doubly linked lists per price level, and flat price-indexed array/sorted map for best bid/ask — pre-allocated from an object pool!
2. **Adverse Selection & Spread Economics:** Glosten-Milgrom & Kyle's $\\lambda$ decompose the spread into order-processing costs, inventory risk, and **adverse selection** (informed order flow moves price against resting makers right after a fill).
3. **Optimal Execution (Almgren-Chriss):** Balances **expected market impact** (permanent $\\gamma x$ + temporary $\\eta \\dot{x}$) against **variance risk** ($\\lambda \\sigma^2 x^2$). Higher risk aversion $\\lambda$ front-loads trading ($\\kappa = \\sqrt{\\lambda \\sigma^2 / \\eta}$); $\\lambda \\to 0$ recovers TWAP.
4. **Avellaneda-Stoikov Market Making:** Shifts quotes around the indifference reservation price $r = s - q \\gamma \\sigma^2 (T - t)$ with optimal half-spread driven by order-arrival decay $k$ and risk aversion $\\gamma$.`,
    references: [
      "Almgren & Chriss (2000) — Optimal Execution of Portfolio Transactions",
      "Avellaneda & Stoikov (2008) — High-Frequency Trading in a Limit Order Book",
      "Cartea, Jaimungal & Penalva — Algorithmic and High-Frequency Trading",
    ],
  },

  "subtopic-pricing-econometrics": {
    id: "subtopic-pricing-econometrics",
    title: "Asset Pricing, Portfolios & Time Series Econometrics",
    subtitle: "Options/Greeks/volatility surfaces, Markowitz/factor models & ARIMA/GARCH/cointegration",
    childLeafIds: [
      "derivatives-options-black-scholes-greeks",
      "portfolio-theory-markowitz-capm-factors",
      "econometrics-time-series-arima-garch",
    ],
    markdown: `## Synthesis: Cross-Sectional Alpha, Time-Series Dynamics & Implied Volatility

Two complementary lenses describe asset returns:
- **No-Arbitrage / Risk-Neutral Pricing ($\\mathbb{Q}$):** Prices derivatives consistently with underlying spot + implied volatility smile (Black-Scholes $\\to$ Dupire local vol $\\to$ Heston/SABR stochastic vol) via dynamic **delta-gamma hedging**.
- **Real-World Statistical Modeling ($\\mathbb{P}$):** Forecasts return/volatility distributions to allocate capital (Markowitz $\\to$ Black-Litterman $\\to$ Risk Parity $\\to$ Fama-French factor neutralization) and test stationary/cointegrated alpha signals (ADF, GARCH(1,1), Engle-Granger/Johansen) without spurious regressions.`,
    references: [
      "John Hull — Options, Futures, and Other Derivatives",
      "Jim Gatheral — The Volatility Surface",
      "Grinold & Kahn — Active Portfolio Management",
    ],
  },

  "nested-derivatives-rates": {
    id: "nested-derivatives-rates",
    title: "Derivatives, Options, Volatility & Greeks",
    subtitle: "Put-call parity, BSM hedging & gamma scalping, Dupire local vol, Heston & exotics",
    childLeafIds: ["derivatives-options-black-scholes-greeks"],
    markdown: `## Synthesis: Practical Volatility & Hedging Mastery

- **Always anchor on model-free arbitrage first:** Put-call parity $C - P = S e^{-qT} - K e^{-rT}$, monotonicity, convexity (butterfly $\\ge 0$), and calendar-spread bounds.
- **Discrete Hedging & Gamma/Theta:** Delta-hedged option P&L is driven by realized vs implied variance: $\\text{P\\&L} \\approx \\frac{1}{2} \\Gamma S^2 (\\sigma_{\\text{real}}^2 - \\sigma_{\\text{imp}}^2) dt$.
- **Smile Dynamics:** **Dupire local vol** matches vanilla prices statically but yields sticky-strike/poor forward smile dynamics; **Heston/SABR** captures stochastic vol correlation ($\\rho < 0$ equity skew) and vol-of-vol (kurtosis/wings).`,
    references: [
      "Nassim Taleb — Dynamic Hedging",
      "Jim Gatheral — The Volatility Surface",
    ],
  },

  "nested-portfolio-econometrics": {
    id: "nested-portfolio-econometrics",
    title: "Portfolio Factor Models & ARIMA/GARCH Econometrics",
    subtitle: "Mean-variance QP, Ledoit-Wolf shrinkage, Fundamental Law (IR = IC*sqrt(BR)), GARCH & cointegration",
    childLeafIds: [
      "portfolio-theory-markowitz-capm-factors",
      "econometrics-time-series-arima-garch",
    ],
    markdown: `## Synthesis: Building Signals That Survive Out-of-Sample

- **Garbage-in Covariance Trap:** Unregularized Markowitz $\\Sigma^{-1}\\mu$ maximizes estimation error. Apply **Ledoit-Wolf shrinkage**, PCA factor covariance models, and turnover/box constraints.
- **Fundamental Law of Active Management:** $\\text{IR} = \\text{IC} \\cdot \\sqrt{\\text{BR}} \\cdot \\text{TC}$ (with effective breadth adjusted for cross-asset correlation and signal autocorrelation).
- **Spurious Regression Guard:** Never regress two $I(1)$ price levels directly! Difference to returns unless an **ADF/Johansen test** proves a stationary linear combination $y_t - \\beta x_t \\sim I(0)$ (cointegration $\\neq$ correlation!).`,
    references: [
      "Grinold & Kahn — Active Portfolio Management",
      "Ruey Tsay — Analysis of Financial Time Series",
    ],
  },

  "subtopic-risk-mgmt": {
    id: "subtopic-risk-mgmt",
    title: "Risk Management & Regulatory Models",
    subtitle: "VaR vs Expected Shortfall coherence, Kupiec backtesting, Copulas, Merton credit & Basel III FRTB",
    childLeafIds: ["risk-management-var-cvar-credit-basel"],
    markdown: `## Synthesis: Tail Risk, Coherence & Capital Standards

- **Why FRTB Replaced VaR with ES:** VaR fails **subadditivity** ($\\rho(X+Y) \\le \\rho(X) + \\rho(Y)$) on skewed/jump portfolios and ignores tail severity beyond the quantile. **Expected Shortfall (97.5% under FRTB)** is coherent across Artzner's 4 axioms and applies liquidity-horizon scaling across **10, 20, 40, 60, and 120 days**.
- **Dependence Beyond Correlation:** Gaussian copulas have **zero tail dependence** (failing catastrophically in 2008 CDO correlations); $t$-copulas capture joint extreme crashes.
- **Credit Structural Models:** Merton frames equity as a European call on firm assets ($E = C(V, D, T)$) with debt face value $D$ as the strike.`,
    references: [
      "McNeil, Frey & Embrechts — Quantitative Risk Management",
      "Basel Committee — Minimum Capital Requirements for Market Risk (FRTB)",
    ],
  },

  // =========================================================================
  // QUANT BRANCH 5: DSA, PYTHON TOOLING, SIGNALS & QUANT AI
  // =========================================================================
  "pillar-dsa-python-quant-ai": {
    id: "pillar-dsa-python-quant-ai",
    title: "5. DSA, Python Tooling, Signals & Quant AI",
    subtitle: "Core/streaming algorithms, Python/NumPy/Polars performance, Kalman/FFT signals & financial ML/Transformers",
    childLeafIds: [
      "core-dsa-arrays-trees-graphs-dp",
      "streaming-sliding-windows-heaps-tries",
      "python-internals-gil-asyncio-numpy-polars",
      "signal-processing-fourier-kalman-filter",
      "machine-learning-boosting-causal-cuped",
      "deep-learning-rnn-lstm-transformers",
    ],
    markdown: `## Master Architecture: Research-to-Production Quantitative Pipeline

| Stage | Primary Stack | Core Algorithms & Concepts | Key Pitfall |
| --- | --- | --- | --- |
| Live Coding Screens | C++ / Python | DP, Graphs, Sliding Windows, Heaps, Tries, BIT | Ignoring integer overflow / floating precision / $O(N \\log N)$ |
| Feature & Signal Research | NumPy / Polars / Cython | Vectorized Arrow scans, FFT spectral filtering, Kalman state-space | Python object loops, GIL contention, causal lookahead |
| Tabular Alpha / ML | GBDT (XGB/LGBM) + Causal | Purged K-Fold + Embargo, CUPED variance reduction | Leaking overlapping labels across CV folds |
| Sequence / Deep Models | PyTorch Transformers / LSTM | Attention scaling, KV cache, FlashAttention, mixed precision | Overfitting low-SNR financial series ($R^2 \\sim 10^{-3}$) |

### Quant Dev Scope Note
- **Out of Quant Dev core loop (kept in SWE track):** Randomized bit-tricks, R/statsmodels, and raw RL (MDP/PPO) are housed in the SWE track; Quant Dev emphasizes streaming windows, graphs/DP, NumPy/Polars/Python runtime, Kalman/FFT, boosting/causal validation, and sequence DL architectures.`,
    references: [
      "Marcos López de Prado — Advances in Financial Machine Learning",
      "Cormen et al. — Introduction to Algorithms (CLRS)",
      "Wes McKinney / Polars User Guide / PyTorch Internals",
    ],
  },

  "subtopic-dsa-quant": {
    id: "subtopic-dsa-quant",
    title: "Data Structures & Streaming Algorithms",
    subtitle: "Shortest paths, DP, monotonic deques, dual-heap medians, Fenwick trees & real-time VWAP/TWAP",
    childLeafIds: [
      "core-dsa-arrays-trees-graphs-dp",
      "streaming-sliding-windows-heaps-tries",
    ],
    markdown: `## Synthesis: Algorithmic Thinking Tailored to Market Streams

In quant coding rounds, classic DSA problems are dressed in **trading semantics**:
- **Monotonic Deque ($O(1)$ amortized):** Sliding-window max/min volatility, bid/ask highs over the last $W$ ms.
- **Dual Heaps (Max-Heap + Min-Heap):** Running median fill price / order size (watch lazy deletion for sliding windows!).
- **Fenwick (BIT) / Segment Tree:** Online range volume queries, cumulative order-size distribution, interval updates.
- **Topological Sort / Dijkstra / Bellman-Ford:** DAG execution dependencies and FX negative-log arbitrage cycles.
- **State-Compression DP:** Optimal execution policies, inventory-constrained trading with discrete actions & transaction costs.`,
    references: [
      "CLRS — Introduction to Algorithms",
      "Steven Halim — Competitive Programming 4",
    ],
  },

  "subtopic-python-r-signals": {
    id: "subtopic-python-r-signals",
    title: "Python/NumPy/Polars & Signal Processing",
    subtitle: "GIL/asyncio/Arrow memory views, pybind11 bridges, FFT spectral analysis & Kalman filtering",
    childLeafIds: [
      "python-internals-gil-asyncio-numpy-polars",
      "signal-processing-fourier-kalman-filter",
    ],
    markdown: `## Synthesis: Fast Research Pipelines & Denoising Financial Series

1. **Python Escape Hatches:** Understand CPython refcounting + cyclic GC + GIL (CPU threads serialize; I/O releases GIL; \`asyncio\` single-thread event loop excels for I/O). Push hot loops into **vectorized NumPy strides** (zero-copy slices/broadcasting), **Polars lazy Arrow plans** (predicate/projection pushdown, Rust multithreading without GIL), or **Cython / \`pybind11\` / \`nanobind\`** wrappers over C++.
2. **Causal Signal Extraction:**
   - **FFT:** Fast $O(N \\log N)$ frequency spectrum — **never** run global FFT smoothing on historical series for backtesting (uses future data = lookahead leak!). Respect **Nyquist** ($f_s > 2 f_{\\max}$) to prevent aliasing.
   - **Kalman Filter:** Strictly **causal** recursive MMSE estimator for linear-Gaussian state-space models (e.g., time-varying hedge ratio $\\beta_t$ in pairs trading, latent fair price). Use the **Joseph form** covariance update for numerical PSD stability!`,
    references: [
      "CPython Internals & Polars / Apache Arrow Docs",
      "Oppenheim & Schafer — Discrete-Time Signal Processing",
      "Simon — Optimal State Estimation (Kalman Filtering)",
    ],
  },

  "subtopic-quant-ai-ml": {
    id: "subtopic-quant-ai-ml",
    title: "Machine Learning, Boosting & Deep Learning",
    subtitle: "GBDTs, purged CV, causal inference/CUPED, LSTM vs Transformers & low-SNR finance guardrails",
    childLeafIds: [
      "machine-learning-boosting-causal-cuped",
      "deep-learning-rnn-lstm-transformers",
    ],
    markdown: `## Synthesis: Surviving Low Signal-to-Noise Ratio in Quantitative ML

Financial ML differs fundamentally from vision/NLP: SNR is tiny, regimes shift non-stationarily, and labels overlap in time.

1. **Validation Hygiene (AFML):** Standard K-Fold leaks future returns and overlapping label intervals. Always apply **Purged Group K-Fold + Embargo**, **triple-barrier labeling**, **fractional differentiation** (preserve memory while achieving stationarity), and track **Deflated Sharpe Ratio** to penalize hyperparameter search overfitting.
2. **Tabular Dominance:** **GBDTs (XGBoost / LightGBM / CatBoost)** handle heterogeneous cross-sectional features, missing values, and monotonic constraints better than unconstrained MLPs on small/noisy panels.
3. **Deep Sequence Models:** **Transformers** replace sequential RNN recurrence with parallel self-attention ($O(L^2 d)$ training; $O(L)$ KV-cache decoding) using **FlashAttention**, **RMSNorm**, **RoPE**, and mixed-precision training — carefully regularized with dropout/weight decay and walk-forward retraining.`,
    references: [
      "Marcos López de Prado — Advances in Financial Machine Learning",
      "Vaswani et al. — Attention Is All You Need",
      "Hastie, Tibshirani & Friedman — Elements of Statistical Learning",
    ],
  },
};
