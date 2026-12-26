import type { TopicGuide } from "./types";

export const LEAVES_OS_HPC_GUIDES: Record<string, TopicGuide> = {
  "linux-virtual-memory-syscalls-scheduling": {
    id: "linux-virtual-memory-syscalls-scheduling",
    title: "Linux Virtual Memory, Page Tables & Syscalls",
    subtitle: "4-level paging, TLB shootdowns, page faults, CFS vs SCHED_FIFO, isolcpus & vDSO",
    markdown: `### 1. Virtual Memory & Page Table Mechanics
- **x86-64 4-Level Paging (48-bit VA; 5-level LA57 for 57-bit):**
  \`PML4 -> PDPT -> PD -> PT -> 4 KiB Physical Frame\` (CR3 register holds physical base of PML4).
  - **Address Translation:** Virtual address splits \`[9 | 9 | 9 | 9 | 12]\` bits (each table holds 512 × 8B PTEs fitting cleanly in 1 page).
- **TLB (Translation Lookaside Buffer):** Caches recent VA -> PA mappings (L1 dTLB ~64 entries, L2 STLB ~1536–2048). **TLB miss** triggers a hardware page-table walk (1–4 memory lookups, tens of ns).
- **TLB Shootdown:** When one thread calls \`munmap\`, \`mprotect\`, or page shrink/swap on a shared address space, the kernel sends **IPIs (Inter-Processor Interrupts)** to *every CPU core* running threads of that process to invalidate stale TLB entries — **multi-microsecond jitter!**
- **PCID / ASID:** Process-Context IDs prevent flushing the entire TLB on every process context switch.

### 2. Demand Paging, Page Faults & Copy-on-Write (CoW)
- **Minor (Soft) Page Fault:** Page exists in RAM (or zero-page pool) but lacks PTE mapping (first write after \`malloc\`/\`mmap\`). Takes ~1–3 $\\mu$s.
- **Major (Hard) Page Fault:** Page must be loaded from disk/swap -> **milliseconds!** Completely fatal to real-time trading paths.
- **CoW on \`fork()\`:** Parent and child share read-only PTEs until either writes, triggering a fault that duplicates only the modified 4 KiB page. (Never call \`fork()\` inside a multi-GB hot process -> page-table copy stalls!)
- **Mitigation:** Pre-fault all heaps/buffers at startup + \`mlockall(MCL_CURRENT | MCL_FUTURE)\` + explicit \`MAP_POPULATE\`.

### 3. System Calls, Context Switches & vDSO
- **Syscall Cost:** \`syscall\` instruction saves user regs, switches Ring 3 -> Ring 0, checks seccomp/audit, runs kernel handler, returns via \`sysret\`. Direct cost ~100–300 ns (**more with Meltdown/KPTI or Spectre mitigations!**), plus *indirect* L1/L2 cache & branch-predictor pollution.
- **Context Switch Cost:** Voluntary (blocking I/O, mutex) or involuntary (timer preemption). Direct ~1–5 $\\mu$s; **indirect working-set eviction** costs tens of microseconds!
- **vDSO (Virtual Dynamic Shared Object):** Kernel maps a read-only code/data page directly into user space so \`clock_gettime(CLOCK_MONOTONIC / CLOCK_REALTIME)\`, \`gettimeofday\`, and \`getcpu\` execute in **~15–25 ns with zero syscall!**
- **\`rdtsc\` / \`rdtscp\`:** Reads CPU timestamp counter directly (~10 cycles); modern Intel/AMD guarantee **invariant TSC** (constant rate across P-states & deep sleep, though verify sync across sockets via \`constant_tsc\` / \`nonstop_tsc\`).

### 4. Linux Scheduling & Real-Time Tuning
| Policy | Mechanism | Use Case |
|---|---|---|
| **\`SCHED_OTHER\` (CFS / EEVDF)** | Fair virtual-runtime red-black tree / earliest eligible virtual deadline | General services |
| **\`SCHED_FIFO\`** | Strict static priority (1–99), runs until blocking/yielding | Dedicated polling engines |
| **\`SCHED_RR\`** | Static priority with round-robin time quantum | Real-time peers |

- **Low-Latency Boot Params:**
  - \`isolcpus=<cores>\` (keep general scheduler off trading cores)
  - \`nohz_full=<cores>\` (tickless kernel — stops 250/1000 Hz scheduler timer interrupts on single-task cores)
  - \`rcu_nocbs=<cores>\` (offload RCU callbacks to housekeeping cores)
  - Disable C-states (\`idle=poll\` or \`/dev/cpu_dma_latency\`) and Turbo/Hyper-Threading variance when deterministic p99.99 matters.

### 5. Page Cache, Dirty Writeback & File I/O Pitfalls
- **Linux Page Cache:** Buffered reads/writes go to kernel RAM; \`fsync()\` blocks until dirty pages hit disk (NVMe flush ~50–500 $\\mu$s).
- **\`O_DIRECT\`:** Bypasses page cache (requires sector-aligned buffers & lengths) for databases managing their own buffer pool.`,
    references: [
      "Michael Kerrisk — The Linux Programming Interface",
      "Brendan Gregg — Systems Performance (2nd Ed.)",
      "Linux Kernel Docs — EEVDF Scheduler, HugeTLB & NO_HZ_FULL",
    ],
  },
  "ipc-shared-memory-mmap-zerocopy": {
    id: "ipc-shared-memory-mmap-zerocopy",
    title: "IPC, Shared Memory (shm), mmap & Zero-Copy",
    subtitle: "POSIX shm_open, mmap flags, io_uring SQPOLL, sendfile, eventfd & cross-process rings",
    markdown: `### 1. IPC Mechanism Latency Comparison
| Mechanism | Typical One-Way Latency | Copies | Notes |
|---|---|---|---|
| **Shared Memory (\`shm_open\` + SPSC ring)** | **~50–150 ns** | **0** | Fastest; requires lock-free protocol + cacheline padding |
| **Pipes / Unix Domain Sockets** | ~2–5 $\\mu$s | 2 (user->kern->user) | Simple, reliable stream/dgram, supports fd passing (\`SCM_RIGHTS\`) |
| **TCP Loopback (\`127.0.0.1\`)** | ~10–25 $\\mu$s | 2+ + TCP stack | Portable across hosts |
| **\`eventfd\` / \`futex\`** | ~1–3 $\\mu$s | 0 payload | Lightweight signaling/wakeup primitive |

### 2. POSIX Shared Memory & \`mmap\` Deep Details
- **Setup:** \`shm_open("/name", O_CREAT | O_RDWR, 0600)\` -> \`ftruncate(fd, size)\` -> \`mmap(nullptr, size, PROT_READ | PROT_WRITE, MAP_SHARED | MAP_POPULATE, fd, 0)\` (lives in \`/dev/shm\` tmpfs!).
- **Key \`mmap\` Flags:**
  - \`MAP_SHARED\`: writes visible across processes (and flushed to backing file).
  - \`MAP_PRIVATE\`: Copy-on-Write isolation.
  - \`MAP_POPULATE\`: eagerly pre-faults page tables at map time (avoids hot-path minor faults!).
  - \`MAP_LOCKED\` / \`mlock\`: pins pages in physical RAM (prevents swap).
  - \`MAP_HUGETLB\`: maps 2 MiB / 1 GiB pages.
- **Process-Shared Synchronization:** Use \`std::atomic\` **lock-free primitives** (remember: **lock-free address-free** only — never store raw process-virtual pointers inside shared memory because ASLR maps each process at a different base VA! Use **offsets** from segment base!).
- **Gotcha — \`SIGBUS\`:** Writing past the actual file size in an \`mmap\` region delivers \`SIGBUS\` (always \`ftruncate\` or \`fallocate\` first!).

### 3. Zero-Copy File & Network Transfers
- **Traditional \`read()\` + \`write()\`:** 4 context switches, 4 copies (2 DMA + 2 CPU: disk->page cache->user buf->socket buf->NIC).
- **\`sendfile(out_fd, in_fd, ...)\`:** Transfers directly page cache -> socket buffer (DMA scatter-gather -> **0 CPU copies**, 2 switches). No user-space inspection/modification possible.
- **\`splice()\`:** Moves data between arbitrary fds via a kernel pipe buffer (zero CPU copies).
- **\`MSG_ZEROCOPY\`:** Pins user pages for NIC DMA transmission; saves CPU copy on large payloads (>10 KiB), requires waiting for completion notification via \`MSG_ERRQUEUE\` before reusing the buffer!

### 4. Linux \`io_uring\` Architecture (Modern Zero-Syscall Async I/O)
- **Two Shared Lock-Free Ring Buffers** mapped between user space and kernel:
  - **SQ (Submission Queue):** user writes SQEs (Submission Queue Entries).
  - **CQ (Completion Queue):** kernel writes CQEs (Completion Queue Entries).
- **\`IORING_SETUP_SQPOLL\`:** Spawns a dedicated kernel polling thread (\`io_uring-sq\`) that continuously consumes new SQEs -> **zero syscalls in steady state** (falls back to \`io_uring_enter\` if thread idles past \`sq_thread_idle\`).
- **\`IORING_SETUP_IOPOLL\`:** Polls NVMe completion queues instead of interrupts (ultra-low storage latency).
- **Registered Buffers & Files:** \`io_uring_register_buffers\` / \`register_files\` pin buffers and fd tables once, avoiding per-op refcount & DMA mapping overhead.
- **\`io_uring\` vs \`epoll\`:** \`epoll\` is *readiness-based* (Linux regular files always report ready -> cannot do true async disk I/O); \`io_uring\` is *completion-based* (unified async API for disk, network, timers, multishot \`accept\`/\`recv\`).

### 5. Operational Edge Cases
- **Cleanup of \`/dev/shm\`:** POSIX shm persists across process exit/crash until \`shm_unlink()\` or reboot.
- **Crash Consistency:** If producer crashes mid-write inside a shared ring, consumer must detect stale heartbeat/sequence magic or enforce **publish-last** \`release\` sequence header + CRC/epoch check.`,
    references: [
      "Jens Axboe — Efficient IO with io_uring (kernel.dk/io_uring.pdf)",
      "man 2 mmap / man 7 shm_overview / man 7 io_uring",
      "Richard Stevens — UNIX Network Programming Vol. 2 (IPC)",
    ],
  },
  "multithreading-mutexes-thread-pools": {
    id: "multithreading-mutexes-thread-pools",
    title: "Multithreading, Mutexes, Condition Variables & Pools",
    subtitle: "mutex vs shared_mutex, futexes, spurious wakeups, work-stealing & deadlocks",
    markdown: `### 1. Threads, Costs & Data Races
- **Thread Stack:** Default Linux pthread stack ~8 MiB virtual (committed lazily).
- **Data Race = Undefined Behavior (C++ memory model):** Two threads access the same non-atomic memory location concurrently, at least one writes, and neither *happens-before* the other. Even a torn 8-byte load or compiler hoisting a variable out of a loop breaks correctness!

### 2. Synchronization Primitives Compared
| Primitive | Contention Mechanism | Best For | Pitfall |
|---|---|---|---|
| **\`std::mutex\` (Linux \`futex\`)** | Uncontended: 1 userspace CAS (no syscall!); contended: sleeps in kernel | General critical sections | Priority inversion, ~1–5 $\\mu$s wakeup |
| **Spinlock (\`atomic_flag\`)** | Busy-wait loop with \`_mm_pause()\` | Sub-$\\mu$s sections, pinned non-oversubscribed cores | **Catastrophic** if holder gets preempted! |
| **\`std::shared_mutex\` (RW Lock)** | Multiple readers OR 1 writer | Very read-heavy (>95% reads), longer holds | Cacheline bouncing on reader counter + writer starvation |
| **\`std::recursive_mutex\`** | Same thread re-locks | Legacy code only | Hides broken lock invariants; slower |
| **\`std::scoped_lock\` (C++17)** | Deadlock-free multi-lock (\`std::lock\`) | Locking $\\ge 2$ mutexes together | Holds both until scope exit |

- **Linux \`futex\` Fast Path:** Fast atomic userspace state (\`0=unlocked, 1=locked, 2=contended\`). Only calls \`futex(FUTEX_WAIT)\` syscall when actually contended!
- **Condition Variables (\`std::condition_variable\`):**
  1. **Always check predicate in a \`while\` loop** (\`cv.wait(lk, [&]{ return ready; });\`) to survive **spurious wakeups** (OS/futex quirk) AND **stolen wakeups**.
  2. **Notify-under-lock vs unlock-then-notify:** Unlocking before \`notify_one()\` avoids the *hurry-up-and-wait* pattern (waking thread immediately blocking on the still-held mutex).
  3. **Lost Wakeup Bug:** Modifying the predicate *without* holding the mutex races between check and sleep -> missed forever!

### 3. Deadlock, Livelock, Starvation & Priority Inversion
- **Coffman's 4 Necessary Conditions for Deadlock:**
  1. Mutual Exclusion
  2. Hold and Wait
  3. No Preemption
  4. Circular Wait
  - **Prevention:** Break circular wait via **strict global lock ordering** (or \`std::scoped_lock(m1, m2)\` / \`try_lock\` backoff). Never invoke unknown user callbacks while holding a mutex!
- **Priority Inversion (Mars Pathfinder bug):** Low-priority thread holds lock needed by high-priority thread while medium-priority thread preempts low-priority thread. **Fix:** Priority Inheritance (\`PTHREAD_PRIO_INHERIT\`) or lock-free queues.
- **Livelock:** Threads keep changing state in response to each other without making progress (fix with randomized exponential backoff).

### 4. Thread Pools & Work-Stealing
- **Sizing Rules:**
  - *CPU-bound:* \`N_cores\` (or \`N_cores - 1\`). Adding more causes cache thrashing and context switches!
  - *I/O-bound:* Higher concurrency or (better) **async event loop / \`io_uring\`** with minimal threads ($N_{\\text{threads}} \\approx N_{\\text{cores}} \\times (1 + \\frac{\\text{Wait}}{\\text{Compute}})$ for blocking I/O).
- **Work-Stealing Deque (Chase-Lev):** Each worker owns a local deque: pushes/pops at **bottom** (LIFO -> warm cache!), idle thieves steal from **top** of a random victim's deque (FIFO -> steals oldest, largest sub-tasks, minimizing steal contention!). Used in Go runtime, Tokio, Intel TBB, Java ForkJoin.
- **Graceful Shutdown & Poison Pill:** Set atomic stop flag, notify all, drain remaining tasks, \`join()\` every thread (or use C++20 **\`std::jthread\`** with \`std::stop_token\` for automatic cooperative cancellation + RAII join!).

### 5. Debugging Concurrency
- **TSan (\`-fsanitize=thread\`):** Dynamic happens-before race detector (~5–15× slowdown, catches real races + lock-order inversions in CI).
- **ASan / UBSan** + deterministic interleaving tests (**Loom** in Rust / Relacy in C++).`,
    references: [
      "Anthony Williams — C++ Concurrency in Action (2nd Ed.)",
      "Ulrich Drepper — Futexes Are Tricky",
      "Chase & Lev — Dynamic Circular Work-Stealing Deque (SPAA 2005)",
    ],
  },
  "lock-free-ring-buffers-atomics-memory-order": {
    id: "lock-free-ring-buffers-atomics-memory-order",
    title: "Lock-Free Ring Buffers, Atomics & Memory Order",
    subtitle: "SPSC/MPSC rings, acquire-release vs seq_cst, CAS, ABA & epoch reclamation",
    markdown: `### 1. Progress Guarantees Hierarchy
- **Wait-Free:** Every thread completes its operation in a *bounded finite number of steps* (strongest — e.g., single-producer/single-consumer ring buffer with no CAS loop!).
- **Lock-Free:** At least one thread makes system-wide progress in finite steps (e.g., CAS retry loop — individual thread may starve).
- **Obstruction-Free:** A thread finishes if run in isolation without contention.

### 2. C++ Memory Model & Ordering Semantics
- **Why Reordering Happens:** (1) Compiler instruction scheduling, (2) CPU out-of-order execution & **store buffer** forwarding (even on **x86-TSO**, *Store-Load* reordering is legal!). ARM/POWER allow *all 4* reorderings (Load-Load, Load-Store, Store-Store, Store-Load)!
- **Memory Orders Matrix:**
  | Order | Guarantees | x86-64 Cost | ARM64 Cost |
  |---|---|---|---|
  | **\`relaxed\`** | Atomicity + coherence order only; **no cross-variable ordering** | Plain \`MOV\` | Plain \`LDR/STR\` |
  | **\`release\`** (store) | Prior reads/writes cannot move *after* this store | Plain \`MOV\` (compiler barrier) | \`STLR\` |
  | **\`acquire\`** (load) | Subsequent reads/writes cannot move *before* this load | Plain \`MOV\` (compiler barrier) | \`LDAR\` |
  | **\`acq_rel\`** (RMW) | Both acquire and release on the RMW | \`LOCK XADD/CMPXCHG\` | \`LDAR/STLR\` |
  | **\`seq_cst\`** | Total global order across *all* threads for all \`seq_cst\` ops | Store emits \`MFENCE\` / \`XCHG\`! | Full barrier |
- **Synchronizes-With / Happens-Before:** An atomic \`release\` store of value \`V\` read by an atomic \`acquire\` load (seeing \`V\`) establishes a *synchronizes-with* edge — guaranteeing **all** non-atomic payload writes before the release are visible after the acquire!
- **\`memory_order_consume\`:** Deprecated/discouraged; compilers promote it to \`acquire\`.

### 3. Wait-Free SPSC Ring Buffer (Gold Standard Design)
\`\`\`cpp
template <typename T, size_t CapPow2>
class SpscRing {
  static_assert((CapPow2 & (CapPow2 - 1)) == 0);
  alignas(64) std::atomic<size_t> head_{0}; // written by producer
  size_t cached_tail_ = 0;                  // producer-local cache!
  alignas(64) std::atomic<size_t> tail_{0}; // written by consumer
  size_t cached_head_ = 0;                  // consumer-local cache!
  alignas(64) T buf_[CapPow2];
public:
  bool try_push(const T& item) noexcept {
    size_t h = head_.load(std::memory_order_relaxed);
    if (h - cached_tail_ == CapPow2) {
      cached_tail_ = tail_.load(std::memory_order_acquire);
      if (h - cached_tail_ == CapPow2) return false;
    }
    buf_[h & (CapPow2 - 1)] = item;
    head_.store(h + 1, std::memory_order_release);
    return true;
  }
  bool try_pop(T& out) noexcept {
    size_t t = tail_.load(std::memory_order_relaxed);
    if (cached_head_ == t) {
      cached_head_ = head_.load(std::memory_order_acquire);
      if (cached_head_ == t) return false;
    }
    out = buf_[t & (CapPow2 - 1)];
    tail_.store(t + 1, std::memory_order_release);
    return true;
  }
};
\`\`\`
- **Every Optimization Explained:**
  1. Power-of-2 capacity -> bitwise \`&\` replaces expensive integer \`%\`.
  2. Free-running monotonic unsigned indices -> uses all \`CapPow2\` slots (no wasted slot!), subtraction wraps safely modulo $2^{64}$.
  3. **Cacheline separation (\`alignas(64)\`)** prevents false sharing between \`head_\` and \`tail_\`.
  4. **Shadow cached indices (\`cached_tail_\`, \`cached_head_\`)** eliminate cross-core cacheline reads unless the ring appears full/empty!
  5. **Strict \`relaxed\` for owner loads, \`release\` on publish, \`acquire\` on observing peer!**

### 4. MPSC / MPMC Rings (Vyukov Bounded Queue)
- Multiple producers/consumers need **per-slot sequence counters** (\`std::atomic<size_t> seq\`), initialized to \`slotIndex\`:
  - Producer claims ticket via CAS on \`head_\` checking \`seq == pos\`, writes data, sets \`seq = pos + 1\` (\`release\`).
  - Consumer checks \`seq == pos + 1\` (\`acquire\`), reads data, sets \`seq = pos + Cap\` (\`release\`).
  - **Trap:** CAS-only without per-slot sequence lets a slow producer get preempted while another laps around!

### 5. CAS Loops, ABA Problem & Safe Memory Reclamation
- **\`compare_exchange_weak\` vs \`strong\`:** \`weak\` may fail spuriously (LL/SC on ARM64) -> faster inside retry loops; use \`strong\` for single checks.
- **ABA Problem:** Thread 1 reads \`head = A\` (pointing to \`B\`), gets preempted. Thread 2 pops \`A\`, pops \`B\`, pushes \`A\` back (now pointing to \`C\`!). Thread 1 wakes up, CAS succeeds because address is still \`A\`, silently corrupting the list!
- **Fixes for ABA & Use-After-Free (since C++ has no GC):**
  1. **Tagged Pointer** (pack version counter in upper 16 bits of 48-bit x64 VA or 128-bit \`cmpxchg16b\`).
  2. **Hazard Pointers** (C++26): threads publish pointers they are reading into TLS slots before dereferencing; reclaimers defer freeing published pointers.
  3. **Epoch-Based Reclamation (EBR / RCU):** Global epoch advances after all active readers leave previous epoch (faster amortized overhead than HP; stalled reader stalls memory reclamation!).`,
    references: [
      "Dmitry Vyukov — Bounded MPMC Queue (1024cores.net)",
      "Jeff Preshing — Memory Ordering at Compile Time & Acquire-Release Semantics",
      "Fedorenko / Erik Rigtorp — SPSCQueue Benchmarks & Design Notes",
      "Michael & Scott — Simple, Fast, and Practical Non-Blocking Queues (PODC 1996)",
    ],
  },
  "kernel-bypass-dpdk-rdma-efvi": {
    id: "kernel-bypass-dpdk-rdma-efvi",
    title: "Kernel Bypass Networking (DPDK, RDMA, ef_vi)",
    subtitle: "OpenOnload/ef_vi, DPDK PMDs, InfiniBand RDMA verbs, busy polling & NIC tuning",
    markdown: `### 1. Why Standard Kernel Networking Adds Microseconds
Traditional packet path: \`NIC DMA -> Hardware IRQ -> SoftIRQ (ksoftirqd) -> sk_buff alloc -> TCP/UDP stack -> Socket queue -> Wakeup blocked thread -> syscall recv() -> memcpy to user buffer\`.
- Total **wire-to-app latency:** ~5–15 $\\mu$s (with p99.9 spikes >50 $\\mu$s from IRQ coalescing, \`sk_buff\` locks, and context switches).
- **Kernel Bypass:** Maps NIC RX/TX DMA descriptor rings **directly into user-space memory**; dedicated pinned thread **busy-polls** descriptors in a tight \`while(true)\` loop -> **wire-to-app latency ~0.8–2.5 $\\mu$s** (sub-microsecond on FPGA/SmartNIC!).

### 2. Kernel Bypass Stacks Compared
| Stack | Abstraction | Typical Latency | Best Use Case |
|---|---|---|---|
| **OpenOnload (AMD/Solarflare)** | Drop-in \`LD_PRELOAD\` POSIX sockets | ~1.5–2.5 $\\mu$s | Zero code changes over existing TCP/UDP apps |
| **\`ef_vi\` (Solarflare/Xilinx)** | Raw Layer-2 Ethernet frames + hardware filter | **~0.8–1.2 $\\mu$s** | HFT ticker plants & ultra-fast order entry |
| **DPDK (Intel / Linux Foundation)** | User-space PMD (Poll Mode Drivers), \`rte_mbuf\` pools | **~1–2 $\\mu$s** (tens of Mpps!) | High-throughput packet processing, custom L2–L4 stacks |
| **XDP / \`AF_XDP\`** | eBPF hook at driver RX ring before \`sk_buff\` | ~2–4 $\\mu$s | Hybrid kernel/user fast path without losing NIC driver |
| **RDMA (RoCEv2 / InfiniBand)** | Zero-CPU remote memory Read/Write/Send verbs | **~1–2 $\\mu$s** | Intra-datacenter cluster/strategy IPC & ML training |

### 3. DPDK Internals
- **Hugepages + UIO/VFIO:** NIC binds to \`vfio-pci\` (with IOMMU isolation); packet buffers live in pre-allocated hugepage \`rte_mempool\` (\`rte_mbuf\`) aligned per NUMA node.
- **EAL & Lcores:** Dedicated cores pinned via Environment Abstraction Layer run lockless poll-mode loops (\`rte_eth_rx_burst()\` -> process -> \`rte_eth_tx_burst()\`).
- **RSS (Receive Side Scaling):** NIC hashes packet 5-tuple to distribute flows across separate hardware RX queues (zero cross-core lock!).
- **Trade-Offs:** Burns **100% CPU core(s)** polling; loses standard kernel tools (\`tcpdump\`, \`iptables\`, \`ss\`, standard congestion control unless paired with a userspace TCP stack like F-Stack/mTCP).

### 4. \`ef_vi\` & Solarflare NIC Tuning
- **CTPIO (Cut-Through Programmed I/O):** CPU streams TX packet bytes straight into NIC SRAM over PCIe rather than waiting for DMA read doorbell -> cuts TX latency by ~200–400 ns!
- **Hardware Timestamping:** NIC stamps ingress packet directly with PTP-synced oscillator before DMA.
- **Multicast Hardware Filtering:** Drops unwanted multicast groups at the NIC silicon before wasting PCIe bandwidth.

### 5. RDMA (Remote Direct Memory Access) Verbs
- **Memory Registration (\`ibv_reg_mr\`):** Pins virtual memory pages and passes translation keys (\`lkey\` / \`rkey\`) to NIC RNIC hardware.
- **Queue Pairs (QP):** Send Queue (SQ), Receive Queue (RQ), Completion Queue (CQ).
- **One-Sided vs Two-Sided:**
  - *Two-sided (\`SEND/RECV\`):* Remote CPU must post Receive WR.
  - *One-sided (\`RDMA WRITE/READ\`):* Reads/writes remote RAM directly via \`rkey\` with **zero remote CPU involvement!**
- **RoCEv2 Gotchas:** Runs RDMA over UDP/Ethernet -> requires **lossless fabric** (PFC Priority Flow Control + ECN/DCQCN) or else packet drops crater throughput via go-back-N retries!

### 6. PCIe, DDIO & NUMA Placement
- Place NIC on the **exact same NUMA socket** as the pinned polling core so **Intel DDIO (Data Direct I/O)** DMAs packets directly into **L3 cache**, completely skipping DRAM!
- Disable IRQ coalescing (\`ethtool -C rx-usecs 0\`), disable LRO/GRO, check BIOS C-states & ASPM.`,
    references: [
      "DPDK Programmer's Guide (doc.dpdk.org)",
      "AMD Solarflare OpenOnload & ef_vi User Guide",
      "InfiniBand / RDMA Aware Networks Programming Manual (NVIDIA/Mellanox)",
    ],
  },
  "cuda-gpu-architecture-warps-roofline": {
    id: "cuda-gpu-architecture-warps-roofline",
    title: "CUDA, GPU Warps, Memory Coalescing & Roofline",
    subtitle: "SM warps, SIMT divergence, shared memory bank conflicts, coalescing & roofline model",
    markdown: `### 1. GPU Architecture & Execution Hierarchy
- **Hardware:** GPU contains **SMs (Streaming Multiprocessors)**; each SM runs dozens of resident **warps** (32 threads executing in **SIMT** lockstep).
- **Software Grid:** \`Grid -> Thread Blocks (CTAs) -> Warps (32 threads) -> Threads\`.
  - All threads in a **Block** execute on the *same SM*, share fast **Shared Memory** (~20–30 cycles), and synchronize via \`__syncthreads()\`.
  - Grid launch: \`kernel<<<gridDim, blockDim, sharedBytes, stream>>>(...)\`.
- **Latency Hiding (Zero-Cost Warp Switching):** CPUs hide latency with giant caches + OoO execution; GPUs keep **many warps resident** per SM and switch warps in **1 cycle** whenever a warp stalls on a 400-cycle HBM global load!

### 2. Memory Hierarchy & Performance Rules
| Memory Space | Location / Scope | Latency | Bandwidth | Key Rule |
|---|---|---|---|---|
| **Registers** | Per-thread | ~1 cycle | Highest | Spilling to local memory destroys perf! |
| **Shared Memory / L1** | Per-SM (48–228 KiB) | ~20–30 cycles | ~10s TB/s | Split into **32 banks (4B wide)** — avoid bank conflicts! |
| **L2 Cache** | GPU-wide (40–50+ MiB) | ~200 cycles | Multi-TB/s | Persistent caches / cooperative reuse |
| **Global Memory (HBM)** | Off-chip (24–80+ GiB) | ~400–600 cycles | ~1–4.8 TB/s | **Must coalesce 32-thread accesses!** |

- **Memory Coalescing:** Threads \`0..31\` in a warp accessing *consecutive* 4B words combine into a single 128B cache-line transaction (full efficiency). Strided/random accesses multiply memory transactions by up to **32×**!
- **Shared Memory Bank Conflicts:** 32 banks of 4B each (\`bank = (addr / 4) % 32\`). Two threads reading *different* addresses in the same bank **serialize** (exception: **broadcast** when all threads read the *exact same* address!). Matrix transpose fix: pad row width \`tile[32][33]\`!
- **Warp Divergence:** Inside an \`if/else\`, if some threads in the 32-thread warp take \`if\` and others take \`else\`, the SM executes **both branches sequentially** with masked-off inactive lanes (throughput halves!). Fix via branchless math, warp shuffles (\`__shfl_down_sync\`), or sorting inputs.

### 3. Roofline Model & Arithmetic Intensity
$$\\text{Arithmetic Intensity } I = \\frac{\\text{FLOPs}}{\\text{Bytes transferred from HBM}}$$
$$\\text{Attainable Perf} = \\min\\left(\\text{Peak FLOP/s},\\; \\text{Peak BW} \\times I\\right)$$
- **Ridge Point:** $I^* = \\frac{\\text{Peak FLOP/s}}{\\text{Peak HBM BW}}$.
  - Example: H100 ~989 TFLOPs FP16 Tensor / 3.35 TB/s BW $\\implies I^* \\approx 295$ FLOPs/byte!
  - **Memory-Bound ($I < I^*$):** Elementwise ops, LayerNorm, softmax, vector add -> **kernel fusion** dramatically speeds them up by keeping intermediates in registers/SRAM (e.g., FlashAttention)!
  - **Compute-Bound ($I > I^*$):** Large dense GEMMs, Tensor Cores (\`wmma\`/\`mma\`, cuBLAS) -> optimize tiling & occupancy.

### 4. Streams, Async Transfers & Occupancy
- **CUDA Streams:** Independent FIFO queues allowing overlap of **H2D copy**, **kernel execution**, and **D2H copy** (requires **pinned/page-locked host memory** via \`cudaMallocHost\`!).
- **PCIe Overhead Trap:** Copying small arrays CPU<->GPU over PCIe Gen4 (~32 GB/s, several $\\mu$s launch overhead) dwarfs compute — batch inputs or keep data resident!
- **Occupancy:** Ratio of active warps to max warps per SM. Higher occupancy hides latency, **but** extreme register/shared-mem usage drops occupancy; conversely 50% occupancy with ILP/tiling can beat 100%!
- **CUDA Graphs:** Capture repeated launch sequences to slash host CPU launch overhead (~3–5 $\\mu$s per kernel -> single graph launch).`,
    references: [
      "NVIDIA CUDA C++ Programming Guide & Best Practices Guide",
      "Williams, Waterman & Patterson — Roofline: An Insightful Visual Performance Model (CACM 2009)",
      "Kirk, Hwu & El Hajj — Programming Massively Parallel Processors (4th Ed.)",
    ],
  },
  "parallel-computing-openmp-mpi-work-span": {
    id: "parallel-computing-openmp-mpi-work-span",
    title: "Parallel Computing (OpenMP, MPI, Work/Span)",
    subtitle: "Work/Span DAGs, Brent's theorem, Amdahl vs Gustafson, parallel scan & OpenMP/MPI",
    markdown: `### 1. Theoretical Parallel Complexity: Work, Span & Brent's Theorem
Model parallel computation as a DAG of unit-time operations:
- **Work ($T_1$):** Total operations on 1 processor.
- **Span / Depth ($T_\\infty$):** Length of the longest critical dependency path (lower bound even with $\\infty$ processors!).
- **Parallelism:** $\\frac{T_1}{T_\\infty}$ (maximum useful speedup!).
- **Fundamental Bounds & Brent's Theorem:**
  $$T_P \\ge \\max\\left(\\frac{T_1}{P},\\; T_\\infty\\right), \\qquad T_P \\le \\frac{T_1}{P} + T_\\infty$$
  A greedy scheduler achieves runtime within a factor of **2** of optimal!

### 2. Amdahl's Law vs Gustafson's Law
- **Amdahl's Law (Fixed Problem Size — Strong Scaling):** Let $s$ be the serial fraction:
  $$S(P) = \\frac{1}{s + \\frac{1 - s}{P}} \\xrightarrow{P \\to \\infty} \\frac{1}{s}$$
  Even 5% serial code caps speedup at **20×** on 1,000 cores!
- **Gustafson's Law (Fixed Runtime, Growing Problem — Weak Scaling):**
  $$S_{\\text{scaled}}(P) = P - s(P - 1) = s + P(1 - s)$$
  When datasets scale with cluster size (e.g., Monte Carlo paths, grid resolution), speedup stays nearly linear if communication grows sub-linearly.

### 3. Fundamental Parallel Primitives
- **Parallel Reduction (Sum/Min/Max):** Tree reduction in $T_1 = O(N)$, $T_\\infty = O(\\log N)$ for any associative operator. (Watch floating-point non-associativity for exact reproducibility!)
- **Parallel Prefix Scan (Blelloch Scan):** Computes all prefix sums in **two passes** (up-sweep reduce + down-sweep distribute) with **Work $O(N)$** and **Span $O(\\log N)$** — foundational for stream compaction, radix sort, and parallel filtering!
- **Parallel Merge Sort:** Divide $O(\\log N)$ + parallel merge = $T_1 = O(N \\log N)$, $T_\\infty = O(\\log^2 N)$ (or $O(\\log N)$ with Cole's).

### 4. OpenMP (Shared-Memory Parallelism)
- **\`#pragma omp parallel for schedule(static | dynamic | guided)\`:**
  - \`static\`: equal contiguous chunks at compile/start time — best cache locality & minimal overhead for uniform loops.
  - \`dynamic, k\`: work-queue chunking — handles load imbalance (irregular workloads) at higher atomic overhead.
  - \`guided\`: shrinking chunk sizes balancing low overhead with tail smoothing.
- **\`reduction(+:sum)\`:** Thread-private accumulator merged at exit (avoids false sharing / atomics inside loop!).
- **\`#pragma omp simd\`:** Hints auto-vectorization within a single core.
- **Common Bugs:** False sharing across adjacent array elements, accidental shared loop temporaries (always verify \`default(none)\`), nested parallelism oversubscription.

### 5. MPI (Distributed-Memory Message Passing)
- **SPMD Model:** Separate processes/ranks communicate over network/InfiniBand without shared RAM (\`MPI_Comm_rank\`, \`MPI_Comm_size\`).
- **Point-to-Point:** Blocking (\`MPI_Send\`/\`MPI_Recv\` — **deadlock trap** if both sides send large eager-threshold-exceeding msgs first -> use \`MPI_Sendrecv\` or non-blocking \`MPI_Isend\`/\`MPI_Irecv\` + \`MPI_Waitall\`!).
- **Collectives:** \`MPI_Bcast\`, \`MPI_Scatter\`, \`MPI_Gather\`, \`MPI_Allgather\`, \`MPI_Reduce\`, **\`MPI_Allreduce\`** (ring/tree allreduce in $O(\\alpha \\log P + \\beta N)$ — backbone of DDP ML training!).
- **Performance Rule:** Overlap communication with interior-tile computation (*halo exchange* for PDE grids); minimize small latency-bound messages (aggregate into contiguous derived datatypes or buffers).`,
    references: [
      "Cormen, Leiserson, Rivest, Stein (CLRS) — Multithreaded Algorithms (Ch. 27)",
      "Guy Blelloch — Prefix Sums and Their Applications (1990)",
      "William Gropp et al. — Using MPI & OpenMP Specification 5.2",
    ],
  },
  "fpga-hardware-pipelines-vhdl": {
    id: "fpga-hardware-pipelines-vhdl",
    title: "FPGA Low-Latency Hardware Pipelines & VHDL",
    subtitle: "RTL tick-to-trade pipelines, BRAM/LUT/FF, timing closure, AXI-Stream & determinism",
    markdown: `### 1. Why FPGAs Beat CPUs for Ultra-Low-Latency Determinism
- **CPU:** Fetch-decode-execute instructions, caches, branch predictors, OS jitter -> ~1–3 $\\mu$s median, unpredictable tails.
- **FPGA (Field-Programmable Gate Array):** Compiles logic directly into parallel spatial hardware circuits with **cycle-accurate deterministic latency** (~50–400 ns **wire-to-wire tick-to-trade**!) and zero cache/interrupt jitter!
- **Trade-Off:** 5–10× longer development/verification cycle, rigid hardware capacity, lower clock speeds (~250–600 MHz vs CPU 4 GHz), harder dynamic strategy logic (often hybrid **FPGA + CPU**!).

### 2. Core Silicon Building Blocks
- **LUT (Look-Up Table):** Usually 6-input SRAM storing any Boolean truth table (combinational logic).
- **FF (Flip-Flop / Register):** Sequential state element capturing data on clock rising edge.
- **BRAM (Block RAM) & URAM (UltraRAM):** On-chip deterministic SRAM tiles (~18–36 Kb BRAM, 288 Kb URAM) storing order books, lookup tables, symbol maps with 1–2 cycle latency.
- **DSP Slices:** Dedicated hardware multiply-accumulate (MAC) units (e.g., DSP48E2) for risk/pricing/EWMA math.
- **Hard IP:** PCIe Gen4/5 DMA, 10G/25G/100G Ethernet MAC/PCS transceivers (**partial cut-through parsing** before the full Ethernet frame finishes arriving!).

### 3. Pipelining, Throughput vs Latency & Timing Closure
- **Pipelining:** Break a long combinational critical path across $K$ register stages:
  - *Clock period* shrinks to $\\max(\\text{stage delay}) + t_{\\text{clk-to-q}} + t_{\\text{setup}}$.
  - **Initiation Interval (II = 1):** Accepts 1 new beat/message every single clock cycle (e.g., 322 MHz $\\implies$ ~3.1 ns/cycle).
  - *Total latency* = $K \\times T_{\\text{clk}}$.
- **Timing Closure:** Every flip-flop-to-flip-flop path must satisfy:
  - **Setup:** $t_{\\text{clk-to-q}} + t_{\\text{comb}} + t_{\\text{route}} + t_{\\text{setup}} \\le T_{\\text{clk}} - t_{\\text{skew}}$ (negative slack = fail!).
  - **Hold:** $t_{\\text{clk-to-q}} + t_{\\text{comb}} \\ge t_{\\text{hold}} + t_{\\text{skew}}$.
  - *Note:* On modern FPGAs, **routing delay** often dominates logic delay -> floorplanning, pipelining BRAM outputs, and avoiding high-fanout resets are essential.

### 4. Streaming Interfaces & Clock Domain Crossing (CDC)
- **AXI4-Stream Protocol:** Standard streaming bus (\`tdata\`, \`tvalid\`, \`tready\`, \`tlast\`, \`tkeep\`). Handshake occurs **only when \`tvalid && tready\` on rising clock edge**. (HFT hot paths often strip backpressure \`tready\` where downstream is guaranteed II=1!)
- **CDC (Clock Domain Crossing):** Moving signals between asynchronous clocks (e.g., 322 MHz MAC RX vs 250 MHz PCIe) causes **metastability**!
  - *Single bit:* 2–3 flip-flop synchronizer.
  - *Multi-bit bus:* **Async FIFO** with **Gray-coded pointers** (only 1 bit transitions per increment!) + strict timing constraints.

### 5. VHDL / SystemVerilog Essentials & Verification
- **Combinational vs Sequential:** Assign every output in every combinational branch to avoid **inferred latches**; use synchronous resets (active-high on Xilinx/AMD) to save routing/LUTs.
- **Fixed-Point Arithmetic:** Avoid expensive multi-cycle IEEE-754 floating-point IP in the hot path; scale prices/sizes to fixed-point integers (\`int64_t\` ticks!).
- **Cut-Through Order Entry:** Check pre-trade risk limits (position, fat-finger price band, notional cap, kill switch) **inline in hardware** while bytes stream out.
- **Verification:** Cycle-accurate simulation (Verilator / Questa / Riviera-PRO), formal assertions (SVA), packet-capture replay testbenches, and hardware regression against software golden model.`,
    references: [
      "Pong P. Chu — FPGA Prototyping by VHDL Examples",
      "Clifford E. Cummings — Simulation and Synthesis Techniques for Asynchronous FIFO Design (CDC)",
      "AMD/Xilinx UltraScale+ Architecture Libraries & Vivado Design Suite Timing Closure Guide",
    ],
  },
};
