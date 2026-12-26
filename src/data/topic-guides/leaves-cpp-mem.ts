import type { TopicGuide } from "./types";

export const LEAVES_CPP_MEM_GUIDES: Record<string, TopicGuide> = {
  "cpp-core-raii-smart-pointers": {
    id: "cpp-core-raii-smart-pointers",
    title: "C++ Core, RAII, Smart Pointers & OOP",
    subtitle: "Object lifetime, Rule of 0/3/5, smart pointers, vtables & const correctness",
    markdown: `### 1. RAII (Resource Acquisition Is Initialization) & Lifetime
- **Core Invariant:** Bind every resource (heap memory, file descriptor, socket, mutex lock, mmap region) to a stack object's lifetime. Acquire in constructor; release unconditionally in destructor (\`noexcept\`).
- **Exception Safety Guarantees:**
  - *No-throw:* Never throws (destructors, \`swap\`, move operations).
  - *Strong:* Commit-or-rollback semantics (copy-and-swap idiom).
  - *Basic:* No leaks, objects remain in valid (though unspecified) state.
- **Stack Unwinding Trap:** Throwing an exception out of a destructor while another exception is active calls \`std::terminate()\`. Since C++11, destructors are implicitly \`noexcept(true)\`.

### 2. Rule of Zero, Three & Five
| Rule | When to Apply | Special Members |
|---|---|---|
| **Rule of Zero** | Default goal: compose RAII wrappers (\`unique_ptr\`, \`vector\`, \`string\`) | Declare **none** of dtor, copy/move ctor/assign |
| **Rule of Three** | Pre-C++11 manual resource owner | Dtor, copy ctor, copy assign |
| **Rule of Five** | Custom resource owner (e.g., POSIX \`fd\`, custom arena) | Dtor, copy ctor, copy assign, move ctor, move assign |

- **Gotcha:** Declaring a custom destructor suppresses *implicit move* generation (falling back to copies). Declaring a move ctor/assign **deletes** copy ctor/assign.
- **Copy-and-Swap Idiom:** Implement \`operator=(T rhs)\` taking by value and swapping pointers — automatically handles self-assignment and gives strong exception safety (at the cost of one extra move/copy on assignment).

### 3. Smart Pointers & Control Block Internals
- **\`std::unique_ptr<T, D>\`**: Exclusive ownership, **zero overhead** with stateless deleter (Empty Base Optimization, \`sizeof == sizeof(void*)\`). Stateful deleters enlarge the pointer. Cannot be copied; move-only. Incomplete types allowed in header only if dtor is defined in \`.cpp\` where \`T\` is complete.
- **\`std::shared_ptr<T>\`**: Two pointers: raw \`T*\` (for aliasing constructor support) + \`ControlBlock*\` containing:
  1. Strong ref count (\`std::atomic<long>\` — **atomic inc/dec overhead on every copy/destroy!**)
  2. Weak ref count (\`std::atomic<long>\`)
  3. Type-erased deleter & allocator
- **\`std::make_shared<T>(...)\` vs \`shared_ptr<T>(new T(...))\`:**
  - \`make_shared\` performs **1 contiguous allocation** (object + control block together) -> better cache locality and exception safety (no leak if another argument throws before C++17 evaluation-order fixes).
  - **Hidden Memory Leak Pitfall:** With \`make_shared\`, the object's **memory** is NOT freed until *weak_count == 0* too (destructor runs at \`strong == 0\`, but slab stays allocated while any \`weak_ptr\` survives). If \`T\` is multi-MB and weak_ptrs outlive it, allocate separately!
- **\`std::weak_ptr<T>\`**: Breaks reference cycles. Must call \`.lock()\` (atomic compare-exchange increment if \`strong > 0\`) returning \`shared_ptr<T>\` — never check \`.expired()\` then dereference (TOCTOU race).
- **\`std::enable_shared_from_this<T>\`**: Safely obtains a \`shared_ptr\` to \`this\`; never construct a second \`shared_ptr(this)\` (double-free UB). Never call \`shared_from_this()\` inside the constructor.
- **Thread Safety:** Control-block ref-count updates are atomic, **NOT** the pointee \`T\` AND **NOT** concurrent read/write of the *same* \`shared_ptr\` variable (use \`std::atomic<std::shared_ptr<T>>\` in C++20).

### 4. OOP, Virtual Tables (vtable) & Object Layout
- **vptr / vtable:** Each polymorphic object holds a hidden \`vptr\` (8 bytes on x64) pointing to its class's static \`vtable\` of function pointers (+ RTTI pointer + offset-to-top for multiple inheritance).
- **Virtual Call Cost:** One extra pointer dereference (often cache-missed), **prevents inlining** unless devirtualized (by \`final\`, LTO, or known concrete type).
- **Virtual Destructor:** Always declare \`virtual ~Base() = default;\` (or protected non-virtual dtor if deletion through base pointer is disallowed).
- **Object Slicing:** Passing/storing derived class by value as \`Base\` strips derived members and overwrites \`vptr\` with \`Base\`'s.
- **Diamond Inheritance & \`virtual\` Inheritance:** Duplicates base subobject unless inherited virtually; virtual base adds vbtable/offset lookup indirection.
- **Calls in Ctor/Dtor:** Virtual dispatch inside constructors/destructors resolves strictly to the *currently constructing/destructing* class, **never** derived overrides.

### 5. \`const\`, \`volatile\`, Casting, Inline & Modern C++20/23 Vocabulary
- **\`const\` & \`mutable\`:** \`const\` methods take \`const T* this\`; \`mutable\` marks members (like a \`std::mutex\` or cache) modifiable in \`const\` methods. **\`volatile\` is NOT atomic and NOT a memory barrier** — only for MMIO / signal handlers / preventing compiler dead-load elimination.
- **4 Named Casts:**
  - \`static_cast\`: compile-time related conversions (no runtime check).
  - \`dynamic_cast\`: RTTI-checked downcast (returns \`nullptr\` for pointers, throws \`std::bad_cast\` for refs).
  - \`const_cast\`: add/remove cv-qualifiers (writing to truly \`const\` object is UB).
  - \`reinterpret_cast\`: raw bit reinterpretation (subject to **strict aliasing** — prefer \`std::bit_cast\` in C++20 / \`std::memcpy\`).
- **One Definition Rule (ODR) & Linkage:** \`inline\` variables/functions (C++17) permit definitions across multiple TUs; unnamed namespaces give internal linkage (preferred over \`static\` for types/helpers).
- **C++23 Vocabulary Types:** \`std::expected<T, E>\` (value-or-error without exceptions, monadic \`.and_then()\`/\`.or_else()\`), \`std::optional<T>\`, \`std::variant<Ts...>\` (closed-set sum type, stack-allocated, no heap), \`std::span<T>\`, \`std::string_view\` (non-owning — beware dangling views!).
- **Deducing \`this\` (C++23):** Explicit object parameter \`void foo(this Self&& self)\` removes duplicate \`const\` / non-\`const\` / ref-qualified overloads and enables direct recursive lambdas.

### 6. High-Frequency Pitfalls & Edge Cases
- **Static Initialization Order Fiasco:** Cross-TU non-local static order is unspecified -> use **Meyers' Singleton** (function-local \`static\`, thread-safe since C++11) or \`constinit\`.
- **Self-assignment & Aliasing:** Check \`if (this == &other)\` or use copy-and-swap.
- **Undefined Behavior Triggers:** Signed integer overflow, null/dangling deref, out-of-bounds, uninitialized reads, strict aliasing violations, data races.`,
    references: [
      "Bjarne Stroustrup & Herb Sutter — C++ Core Guidelines (isocpp.github.io/CppCoreGuidelines)",
      "Scott Meyers — Effective Modern C++ (Items 17–22: Special Members & Smart Pointers)",
      "ISO/IEC 14882 C++20 / C++23 Standard & cppreference.com",
    ],
  },
  "cpp-move-semantics-value-categories": {
    id: "cpp-move-semantics-value-categories",
    title: "Move Semantics, Rvalue References & Perfect Forwarding",
    subtitle: "Value categories, std::move, std::forward, NRVO/RVO & noexcept moves",
    markdown: `### 1. The Five C++ Value Categories
Every expression has both a **type** and a **value category** classified by two orthogonal properties: *has identity* and *can be moved from*:
\`\`\`
            expression
           /          \\
       glvalue       rvalue
       /     \\      /     \\
    lvalue    xvalue     prvalue
\`\`\`
- **lvalue:** Has identity, cannot be implicitly moved (named variables, \`*p\`, \`++i\`, string literals, \`arr[i]\`).
- **xvalue (expiring value):** Has identity, *can* be moved from (\`std::move(x)\`, \`static_cast<T&&>(x)\`, member access on rvalue \`getObj().field\`).
- **prvalue (pure rvalue):** No identity, initializes an object directly (literals like \`42\`, \`a + b\`, \`i++\`, temporaries returned by value). Since C++17, prvalues are **materialized lazily** (temporary materialization conversion when bound to a reference).
- **Critical Rule:** **A named rvalue reference variable is an lvalue!** Inside \`void f(T&& x)\`, the expression \`x\` has identity, so calling \`g(x)\` invokes the *lvalue* overload unless you write \`g(std::move(x))\`.

### 2. \`std::move\` vs \`std::forward\`
- **\`std::move(x)\` moves NOTHING at runtime.** It is purely an unconditional cast:
  \`\`\`cpp
  template <class T>
  constexpr std::remove_reference_t<T>&& move(T&& t) noexcept {
    return static_cast<std::remove_reference_t<T>&&>(t);
  }
  \`\`\`
- **\`std::forward<T>(x)\` is a *conditional* cast** used only with **forwarding (universal) references** \`T&&\` where \`T\` is deduced:
  - Caller passes lvalue \`U&\` -> \`T\` deduces to \`U&\`, reference collapsing yields \`U& && -> U&\`, returns lvalue ref.
  - Caller passes rvalue \`U\` -> \`T\` deduces to \`U\`, reference collapsing yields \`U&&\`, returns rvalue ref.
- **Reference Collapsing Table (C++11+):**
  - \`T& &\` -> \`T&\`
  - \`T& &&\` -> \`T&\`
  - \`T&& &\` -> \`T&\`
  - \`T&& &&\` -> \`T&&\` (only \`&& + &&\` stays \`&&\`).
- **Not Every \`T&&\` Is a Forwarding Reference!** \`std::vector<T>&&\` or \`const T&&\` or a non-deduced class template parameter \`void push_back(T&&)\` inside \`vector<T>\` are plain **rvalue references**.

### 3. Moved-From State & \`noexcept\` Moves
- **Moved-From Contract:** Standard library types leave moved-from objects in a **"valid but unspecified state"** (safe to destroy or reassign, do not assume empty unless documented like \`unique_ptr == nullptr\`).
- **Why \`noexcept\` on Move Constructors Is Crucial:**
  \`std::vector::push_back\` gives the **strong exception guarantee**. On reallocation, it calls \`std::move_if_noexcept\`:
  - If move ctor is \`noexcept\` (or type is not copyable) -> **moves** elements in $O(1)$ per element.
  - If move ctor is NOT \`noexcept\` and type is copyable -> **silently falls back to copying** every element ($O(N)$ heap allocations)!
  - Always mark custom move ctors and move assignment operators \`noexcept\`.

### 4. Return Value Optimization (RVO / NRVO) & Copy Elision
- **Mandatory Copy Elision (C++17+):** Returning a **prvalue** (\`return Widget(1, 2);\`) constructs the object directly in the caller's slot — move/copy ctors don't even need to exist!
- **NRVO (Named RVO, optional but universal):** Returning a single local named variable (\`Widget w; ... return w;\`) is elided in Release builds.
- **Anti-Pattern — \`return std::move(local);\`:** **Pessimizes performance!** It turns \`local\` into an xvalue, **inhibiting NRVO** and forcing a move constructor call instead of zero-copy in-place construction. Also **never** return \`const T\` by value (blocks moves!).
- **Exception:** Returning a function parameter or member or conditionally choosing between two locals cannot use NRVO; for local variables, C++ automatically performs an *implicit move* (first phase of overload resolution treats eligible local as rvalue).

### 5. Forwarding Pitfalls & \`decltype(auto)\`
- **Overloading on \`T&&\` (Universal Reference):** Greedy match beats \`const T&\` and even exact-match converting constructors (e.g., \`short\` passed where \`int\` ctor exists!). Prefer tag dispatch, \`requires (!std::same_as<...>)\` constraints, or pass-by-value + \`std::move\` for sink constructors.
- **Braced-init-list \`{1, 2}\`:** Fails template type deduction for forwarding refs in \`emplace_back\` / \`make_unique\`.
- **\`decltype(x)\` vs \`decltype((x))\`:** For a local \`int x\`, \`decltype(x)\` is \`int\`, while \`decltype((x))\` is \`int&\` (parentheses make it an lvalue expression -> dangling reference trap with \`decltype(auto)\`!).
- **\`const\` + \`std::move\` Silent Copy:** Calling \`std::move(constObj)\` yields \`const T&&\`, which cannot bind to \`T&&\` and silently binds to \`const T&\` copy constructor!`,
    references: [
      "Scott Meyers — Effective Modern C++ (Items 23–30: Move Semantics & Forwarding)",
      "ISO C++ Standard [basic.lval] & [class.copy.elision]",
      "Arthur O'Dwyer — Mastering the C++17 Value Categories",
    ],
  },
  "cpp-templates-crtp-concepts": {
    id: "cpp-templates-crtp-concepts",
    title: "Templates, SFINAE, Concepts & CRTP",
    subtitle: "Compile-time polymorphism, C++20 concepts, variadics, constexpr & type erasure",
    markdown: `### 1. Template Instantiation, Deduction & Two-Phase Lookup
- **Implicit Instantiation:** Templates live in headers (compiled on demand per distinct template argument tuple -> code bloat risk). Use \`extern template\` to suppress duplicate instantiations across TUs.
- **Two-Phase Lookup:**
  1. Phase 1 (definition): checks non-dependent syntax/names.
  2. Phase 2 (instantiation): checks dependent names (requires \`typename T::value_type\` and \`template\` disambiguator \`obj.template get<U>()\`).
- **CTAD (C++17):** Class template argument deduction lets \`std::pair p{1, 2.0};\` infer types via deduction guides.
- **Template Specialization:** Full specialization (\`template<>\`), partial specialization (classes & variable templates ONLY — **functions cannot be partially specialized**, use overloading or \`if constexpr\`).

### 2. SFINAE vs \`if constexpr\` vs C++20 Concepts
| Mechanism | Era | Readability / Error Quality | Typical Use |
|---|---|---|---|
| **SFINAE (\`enable_if\`, \`void_t\`)** | C++11–17 | Poor (walls of errors) | Legacy constraint gating |
| **\`if constexpr\`** | C++17 | High | Compile-time branching inside a single function (discards untaken branch!) |
| **C++20 Concepts & \`requires\`** | C++20 | Best (subsumption ordering!) | Constraining templates, clean diagnostics, replacing overload ambiguity |

- **Subsumption Rule:** Concept \`DerivedConcept = BaseConcept<T> && Extra<T>\` is strictly *more constrained* than \`BaseConcept<T>\`, so overload resolution picks it unambiguously without \`enable_if\` negation hacks.
- **Requires-Expression:** \`template<typename T> concept Hashable = requires(T a) { { std::hash<T>{}(a) } -> std::convertible_to<std::size_t>; };\`.

### 3. CRTP (Curiously Recurring Template Pattern) & Static Polymorphism
\`\`\`cpp
template <typename Derived>
struct OrderHandler {
  void onTick(const Tick& t) noexcept {
    static_cast<Derived*>(this)->onTickImpl(t); // Zero vtable, fully inlined!
  }
};
struct MarketMaker : OrderHandler<MarketMaker> {
  void onTickImpl(const Tick& t) noexcept { /* hot path */ }
};
\`\`\`
- **CRTP vs Virtual Dispatch:**
  - *CRTP:* Resolved at compile time, zero \`vptr\` (8B saved), full inlining/auto-vectorization, no heterogeneous container storage directly (needs \`std::variant\` or type erasure).
  - *Virtual:* Runtime dispatch for plugin/heterogeneous collections; costs indirect branch + prevents inlining across boundary.
- **C++23 Deducing \`this\`:** Replaces most CRTP boilerplate directly without passing \`Derived\` as a template parameter.

### 4. Variadic Templates, Fold Expressions & Parameter Packs
- **Fold Expressions (C++17):**
  - Unary right: \`(args + ...)\`, left: \`(... + args)\`.
  - Binary fold (handles empty packs safely): \`(0 + ... + args)\`, comma fold: \`((process(args)), ...)\`.
- **\`std::integer_sequence\` / Index Sequence:** Unpack \`std::tuple\` elements at compile time cleanly (used in struct-of-arrays serializers and FIX/ITCH binary decoders).

### 5. \`constexpr\`, \`consteval\`, \`constinit\`
- **\`constexpr\`:** *May* run at compile time (usable in constant expressions OR runtime).
- **\`consteval\` (C++20):** *Immediate function* — **must** evaluate at compile time (great for compile-time lookup tables, crc32, regex validation).
- **\`constinit\` (C++20):** Guarantees constant initialization for static/thread-local variables (eliminates Static Init Order Fiasco) while allowing mutation afterwards (unlike \`constexpr\`).

### 6. Type Erasure Patterns
- **\`std::function<Sig>\`:** Runtime callable wrapper; may **heap-allocate** if callable exceeds Small Buffer Optimization (~16–32B), plus indirect call overhead. Never use in ultra-low-latency hot paths -> prefer templated callbacks or \`function_ref\` (non-owning pointer + trampoline thunk, C++26 / custom 16B).
- **\`std::variant<Ts...>\` + \`std::visit\`:** Closed-set runtime polymorphism on stack, jump-table dispatch, zero heap allocation.
- **Manual Concept/Model Type Erasure (Sean Parent):** Value-semantic wrapper holding \`unique_ptr<Concept>\` and templated \`Model<T>\` — avoids forcing callers into inheritance hierarchies.

### 7. Low-Latency HFT Gotchas
- **Header Bloat / Compile Time:** Deep recursive instantiations explode build times; prefer fold expressions and \`std::type_identity\`.
- **Instruction Cache (I-cache) Thrashing:** Over-templating cold logic creates massive duplicate machine code evicting hot loops from the 32 KiB L1i cache!`,
    references: [
      "David Vandevoorde, Nicolai Josuttis & Douglas Gregor — C++ Templates: The Complete Guide (2nd Ed.)",
      "Sean Parent — Inheritance Is The Base Class of Evil (Type Erasure)",
      "cppreference.com — Constraints and Concepts (C++20)",
    ],
  },
  "cpp-stl-container-internals": {
    id: "cpp-stl-container-internals",
    title: "STL Internals & Allocator-Aware Containers",
    subtitle: "vector, deque, map, unordered_map, flat_map, string SSO, PMR & invalidation",
    markdown: `### 1. Memory Layout & Asymptotic Complexity Matrix
| Container | Layout | Lookup | Insert (End / Mid) | Cache Locality | Iterator Invalidation |
|---|---|---|---|---|---|
| **\`std::vector<T>\`** | Single contiguous buffer (cap grows ~1.5×–2×) | $O(1)$ idx | Amort $O(1)$ / $O(N)$ | **Excellent** | Realloc invalidates *all*; insert/erase invalidates at/after pos |
| **\`std::deque<T>\`** | Map array of fixed-size chunks (~512B–4KiB) | $O(1)$ (2 indirections) | $O(1)$ front/back / $O(N)$ | Good per chunk | Insert front/back invalidates iterators, **keeps refs/ptrs valid** |
| **\`std::list<T>\`** | Doubly-linked heap nodes | $O(N)$ | $O(1)$ | Terrible (pointer chasing) | Erase only invalidates erased element |
| **\`std::map<K,V>\`** | Red-Black Tree (node-based) | $O(\\log N)$ | $O(\\log N)$ | Poor | Never invalidated except erased node |
| **\`std::unordered_map\`** | Chained buckets (**node-based** per C++ standard!) | Avg $O(1)$ / Worst $O(N)$ | Avg $O(1)$ | Poor (1–2 misses/lookup) | Rehash invalidates iterators, **keeps refs/ptrs valid** |
| **\`std::flat_map\` (C++23)** | Two sorted contiguous \`vector\`s (keys + vals) | $O(\\log N)$ binary search | $O(N)$ shift | **Excellent** | Insert/erase invalidates all |
| **\`absl::flat_hash_map\`** | Open addressing + SwissTable 1B SIMD metadata | Avg $O(1)$ | Avg $O(1)$ | **Excellent** | Rehash invalidates *all* iterators & pointers |

### 2. Why \`std::unordered_map\` Is Slow in Low-Latency Systems
- Standard mandates **pointer stability** across rehashes, forcing **separate chaining** with a heap-allocated node per entry (every lookup chases \`bucket[h] -> node -> next\`, blowing L1/L2 cache!).
- In production quant/HFT systems, prefer **open-addressing flat hash maps** (SwissTable / Robin Hood / linear probing with power-of-2 mask \`hash & (cap - 1)\`) with tombstone/backward-shift deletion, pre-sized at startup.
- **Hash Flooding / Poor Hash:** \`std::hash<int>\` is often identity — modulo power-of-2 causes catastrophic clustering on aligned keys (e.g., pointers/order IDs). Mix with SplitMix64/wyhash or prime multiply.

### 3. \`std::vector\` Deep Details
- **Growth Factor:** $2\\times$ (libstdc++/libc++) vs $1.5\\times$ (MSVC). Mathematically, $2\\times$ prevents previously freed blocks from ever summing to cover the next request; $\\le \\phi \\approx 1.618$ allows arena reuse!
- **\`reserve(n)\` vs \`resize(n)\`:** \`reserve\` allocates raw capacity (no construction, \`size()\` unchanged); \`resize\` default-constructs elements and updates \`size()\`.
- **\`shrink_to_fit()\`:** Non-binding request; \`clear()\` does NOT free heap capacity. Classic leak idiom fix: \`vector<T>().swap(v);\`.
- **\`std::vector<bool>\` Specialization:** Bit-packed proxy container (\`reference\` is not \`bool&\`), breaks generic algorithms and prevents taking \`&v[0]\`. Use \`vector<uint8_t>\` or \`deque<bool>\` instead.
- **\`emplace_back\` vs \`push_back\`:** \`emplace_back\` constructs in-place avoiding a temporary move; beware exceptions/realloc when calling \`emplace_back(v[0])\` (aliasing!).

### 4. \`std::string\` SSO & \`std::string_view\`
- **Small String Optimization (SSO):** Strings $\\le 15$ bytes (libstdc++), $22$ bytes (libc++), or $15$ bytes (MSVC) live **inline on the stack** with **zero heap allocation**. Copy-on-write (COW) was banned in C++11 due to thread-safety contention.
- **\`std::string_view\` (C++17):** \`{ const char* ptr, size_t len }\` (16 bytes). **Not guaranteed null-terminated!** Passing \`.data()\` to C APIs expecting \`\\0\` is UB. Never return a \`string_view\` to a local \`std::string\`.

### 5. \`std::span\` (C++20), \`std::mdspan\` (C++23) & PMR Allocators
- **\`std::span<T>\`:** Non-owning contiguous slice (static or dynamic extent) replacing \`(T*, size_t)\` pairs.
- **\`std::mdspan\` (C++23):** Zero-overhead multidimensional non-owning view with configurable layouts (\`layout_right\` row-major C, \`layout_left\` col-major Fortran/BLAS, \`layout_stride\`).
- **PMR (\`<memory_resource>\`, C++17):** Runtime-polymorphic allocators (\`std::pmr::monotonic_buffer_resource\`, \`unsynchronized_pool_resource\`, \`synchronized_pool_resource\`) backed by a stack buffer (\`std::byte buf[4096]\`) enabling **zero-malloc containers** without changing container types!
  - **PMR Gotcha:** \`std::pmr\` container type carries no allocator template param; moving between containers with *different* memory resources degrades from $O(1)$ pointer steal to $O(N)$ element copy/move! Also destroying the upstream buffer before the container = dangling memory.`,
    references: [
      "Nicolai M. Josuttis — The C++ Standard Library (2nd Ed.)",
      "Google Abseil — SwissTable Design Notes (abseil.io/about/design/swisstables)",
      "Pablo Halpern — Polymorphic Allocators (P0220 / <memory_resource>)",
    ],
  },
  "cpu-cache-false-sharing-alignment": {
    id: "cpu-cache-false-sharing-alignment",
    title: "CPU Cache, False Sharing, NUMA & Data Alignment",
    subtitle: "64B cache lines, MESI coherency, alignas(64), AoS vs SoA, NUMA & hugepages",
    markdown: `### 1. Memory Hierarchy Latency Numbers (Order of Magnitude)
| Level | Typical Size | Latency (Cycles / ns) | Scope |
|---|---|---|---|
| **Registers** | ~1 KiB | ~0.3 ns (0–1 cycle) | Core |
| **L1d / L1i Cache** | 32–48 KiB each | ~1 ns (4–5 cycles) | Core |
| **L2 Cache** | 256 KiB – 1 MiB | ~3–5 ns (12–15 cycles) | Core |
| **L3 (LLC) Cache** | 16–64 MiB | ~12–25 ns (40–70 cycles) | Socket |
| **Local DRAM** | 64–512 GiB | ~60–90 ns | NUMA Node |
| **Remote NUMA DRAM** | Cross-QPI/UPI | ~110–180 ns | Cross-Socket |
| **NVMe SSD** | TiB | ~10–100 $\\mu$s | PCIe |

- **Cache Line Size:** **64 bytes** on x86-64 (128 bytes effective prefetch pair on Apple Silicon / Intel spatial prefetcher). **Every memory read/write transfers an entire 64B line**, never a single byte.
- **Set-Associative Mapping:** Address bits = \`[Tag | Set Index | Line Offset (6 bits)]\`. Power-of-2 stride accesses (e.g., 4096B column stride) hit the **same cache set**, causing **conflict misses / cache thrashing** even when cache is mostly empty!

### 2. MESI / MOESI Cache Coherency & False Sharing
- **States:** **M**odified (dirty, exclusive), **E**xclusive (clean, sole owner), **S**hared (clean, multiple cores), **I**nvalid. (MESIF adds *Forward*; MOESI adds *Owned* to avoid DRAM write-backs on sharing.)
- **False Sharing:** Two threads write to *independent* variables (\`producerIdx\` and \`consumerIdx\`) that happen to sit on the **same 64B cache line**. Every write triggers an RFO (Read-For-Ownership) invalidate bounce across the interconnect, degrading throughput by **10×–50×**!
- **Fix:** Align and pad hot shared atomics separately:
  \`\`\`cpp
  #include <new>
  constexpr size_t kCacheLine =
  #ifdef __cpp_lib_hardware_interference_size
    std::hardware_destructive_interference_size; // usually 64 (ABI note: compiler flag warning!)
  #else
    64;
  #endif
  struct alignas(kCacheLine) PaddedIndex { std::atomic<size_t> value{0}; };
  \`\`\`
- **Constructive vs Destructive Interference:** Keep fields *always read together by one thread* on the same line (constructive); separate fields *written by different threads* (destructive).

### 3. Struct Padding, Alignment & AoS vs SoA
- **Natural Alignment:** Each primitive aligns to \`sizeof(T)\`; struct size rounds up to a multiple of its largest member alignment. Order fields **largest-to-smallest** (or hottest-first!) to minimize internal padding waste.
- **AoS (Array of Structs) vs SoA (Struct of Arrays):**
  - *AoS:* \`struct Order { double px; int qty; char side; ... }\` — great when accessing *all* fields of *one* order by ID.
  - *SoA:* \`struct Orders { vector<double> px; vector<int> qty; vector<char> side; }\` — **massive win** for scans/aggregations/SIMD (e.g., summing prices loads 8 \`double\`s per 64B line with zero wasted bytes!).
- **\`#pragma pack(1)\` Warning:** Eliminates padding for wire protocols (FIX/ITCH), **but** causes unaligned loads (split-line stalls across 64B boundaries or bus/UB traps). Prefer \`memcpy\` into aligned local structs for parsing.

### 4. NUMA, Thread Pinning & HugePages / TLB
- **NUMA (Non-Uniform Memory Access):** Dual-socket servers split memory controllers per socket. Linux uses **first-touch policy**: physical pages are allocated on the NUMA node of the thread that *first writes* to them (not \`malloc\`!).
- **Best Practice in HFT:** Pin worker threads to isolated cores (\`pthread_setaffinity_np\`, kernel boot params \`isolcpus\`, \`nohz_full\`, \`rcu_nocbs\`) + bind memory (\`numactl --membind=0\`, \`mbind\`) + **pre-touch / \`mlockall(MCL_CURRENT | MCL_FUTURE)\`** at startup to eliminate runtime minor page faults!
- **HugePages (2 MiB / 1 GiB):** A standard 4 KiB page requires 256k TLB entries for 1 GiB (L1 dTLB holds only ~64 entries -> constant page-table walks!). 2 MiB HugePages shrink page-table footprint 512×; disable **Transparent Huge Pages (THP)** \`defrag\` in latency-sensitive trading loops to avoid unpredictable kernel compaction stalls (prefer explicit \`hugetlbfs\` or \`MAP_HUGETLB\`).

### 5. Hardware Prefetching & Store Buffers
- **Sequential/Strided Prefetchers:** Love contiguous arrays and small fixed strides; completely blind to linked-list / tree pointer chasing.
- **Software Prefetch (\`__builtin_prefetch\`):** Only helps when distance is tuned (prefetching too early evicts live data; too late still stalls).
- **Store Buffer & Write-Combining:** Cores buffer outgoing stores asynchronously; \`mfence\`/full barriers drain the store buffer (costing ~20–40 cycles). Non-temporal stores (\`_mm256_stream_si256\`) bypass caches for write-only bulk logging.`,
    references: [
      "Ulrich Drepper — What Every Programmer Should Know About Memory (2007)",
      "Agner Fog — The Microarchitecture of Intel, AMD, and VIA CPUs",
      "Scott Meyers — CPU Caches and Why You Care (code::dive)",
    ],
  },
  "custom-memory-allocators-arenas": {
    id: "custom-memory-allocators-arenas",
    title: "Custom Memory Allocators, Arenas & Object Pools",
    subtitle: "Bump arenas, fixed-size slab pools, jemalloc/tcmalloc & zero-malloc hot paths",
    markdown: `### 1. Why \`malloc\` / \`new\` Fails in Low-Latency Hot Paths
- **Syscall / Lock Risk:** General-purpose allocators (\`glibc ptmalloc\`) maintain arena locks, free-list splitting/coalescing, and can call \`brk\`/\`mmap\`/\`munmap\` (kernel locks + TLB shootdowns -> **microsecond to millisecond tail spikes!**).
- **Fragmentation & Locality:** Scattered allocations degrade L1/L2 hit rates and blow up RSS over long trading days.
- **Design Goal:** Pre-allocate hugepage-backed regions at startup; **zero heap allocations** on the tick-to-trade critical path.

### 2. Allocator Archetypes & Trade-Offs
| Allocator | Alloc | Free | Fragmentation | Best Use Case |
|---|---|---|---|---|
| **Linear / Bump Arena** | $O(1)$ pointer add | $O(1)$ bulk reset only | Zero internal (alignment only) | Per-request / per-message scratch memory |
| **Stack Allocator** | $O(1)$ | $O(1)$ LIFO marker unwind | Zero | Scoped nested parsing/backtesting frames |
| **Fixed-Size Pool / Free-List** | $O(1)$ pop intrusive node | $O(1)$ push intrusive node | Zero external; fixed slot size | \`Order\` nodes, price levels, network packets |
| **Slab / Size-Class Allocator** | $O(1)$ | $O(1)$ | Low (per-class slabs) | Variable-size message objects (like \`tcmalloc\`/\`jemalloc\`) |
| **Buddy Allocator** | $O(\\log N)$ | $O(\\log N)$ coalescing | Power-of-2 internal | Page-frame / hugepage carving |

### 3. Linear Bump Arena Implementation Invariant
\`\`\`cpp
struct Arena {
  std::byte* base;
  size_t capacity, offset = 0;
  void* allocate(size_t bytes, size_t align = alignof(std::max_align_t)) noexcept {
    size_t mask = align - 1;
    size_t aligned = (offset + mask) & ~mask;
    if (aligned + bytes > capacity) return nullptr;
    offset = aligned + bytes;
    return base + aligned;
  }
  void reset() noexcept { offset = 0; } // Call destructors separately if non-trivial!
};
\`\`\`
- **Critical Edge Cases:** Alignment must be a power of 2; non-trivially-destructible objects require explicit destructor tracking or restriction to trivially destructible types; overflow check (\`aligned + bytes\` vs \`capacity - aligned\`).

### 4. Fixed-Size Object Pool (Intrusive Free-List)
- Store the \`next\` free pointer **inside the unallocated slot itself** (zero extra memory per slot; slot size $\\ge \\max(\\text{sizeof}(T), \\text{sizeof}(void^*))$ and aligned to $\\max(\\text{alignof}(T), \\text{alignof}(void^*))$).
- **In Order Books / Matching Engines:** Pool pre-allocated \`Order\` structs by index (\`uint32_t handle\`, NOT raw 64-bit pointers!) -> cuts pointer size in half, improves cache density, avoids dangling-pointer confusion via **generation counters** (\`{ index, gen }\` slot maps!).
- **Multi-Threaded Variant:** Thread-local caches (magazine / slab per thread) with lock-free batched MPSC return list for cross-thread deallocations (how \`mimalloc\` / \`tcmalloc\` / \`jemalloc\` eliminate global contention).

### 5. Modern Production Allocators Compared
- **glibc \`ptmalloc\`:** Great baseline, suffers contention & arena explosion (8× cores default) with cross-thread free overhead.
- **\`tcmalloc\` (Google):** Thread-caching per size class + central freelist + page heap; strong for small C++ objects and low tail latency.
- **\`jemalloc\` (Meta/FreeBSD):** Size-class slabs + low fragmentation via dirty page decay + strong profiling (\`MALLOC_CONF=prof:true\`).
- **\`mimalloc\` (Microsoft):** Free-list sharding per page (minimal lock-free overhead, very fast small allocs).

### 6. C++ Lifetime & UB Rules for Custom Storage
- Constructing objects inside raw byte buffers requires **placement \`new\`** (\`new (slot) T(args...)\`) and explicit \`ptr->~T()\`.
- Since C++20, implicit object creation (\`std::start_lifetime_as\` in C++23) clarifies aliasing rules for trivially copyable types; use \`std::launder(ptr)\` when reusing storage with \`const\` or reference members or polymorphic objects.
- **Double-Free & ABA in Lock-Free Pools:** Guard lock-free Treiber free-lists with tagged pointers (128-bit CAS) or generation indices to prevent ABA corruption.`,
    references: [
      "Ginger Bill — Memory Allocation Strategies Series",
      "Daan Leijen et al. — Mimalloc: Free List Sharding in Action (Microsoft Research)",
      "Jason Evans — Scalable Memory Allocation Using jemalloc",
    ],
  },
  "compiler-optimization-branchless-simd": {
    id: "compiler-optimization-branchless-simd",
    title: "Compiler Optimizations, Branchless Code & SIMD",
    subtitle: "Branch prediction, cmov, AVX2/AVX-512 intrinsics, strict aliasing, LTO & PGO",
    markdown: `### 1. Branch Prediction & Branchless Transformations
- **Branch Mispredict Cost:** Deep out-of-order pipelines (14–20 stages on modern x86) flush and restart -> **~15–20 cycles (~5 ns)** penalty per unpredictable branch!
- **Predictable vs Unpredictable:**
  - *99.9% predictable* (e.g., error check, rare reconnect): **Keep the branch** with \`[[unlikely]]\` / \`__builtin_expect\` so the compiler moves the cold block out-of-line (saving I-cache!).
  - *~50/50 random* (e.g., partition, conditional accumulation on noisy ticks): **Go branchless** via \`cmov\`, arithmetic masks, or lookup tables:
    \`\`\`cpp
    // Branchless conditional max / select (compiles to cmov or blend)
    int best = (a > b) ? a : b;
    // Branchless clamp/abs or sign-free indexing:
    size_t idx = static_cast<size_t>(side == Side::Ask); // 0 or 1 -> bid/ask array!
    \`\`\`
- **Trade-Off Warning:** Branchless code evaluates *both* paths and lengthens data-dependency chains. When a branch is >95% predictable, a predicted branch is often **faster** than \`cmov\`! Always benchmark with realistic input distributions (\`perf stat -e branch-misses\`).

### 2. SIMD Vectorization (SSE / AVX2 / AVX-512)
- **Register Widths:** SSE (128-bit: 4 floats / 2 doubles), AVX2 (256-bit: 8 floats / 4 doubles), AVX-512 (512-bit: 16 floats / 8 doubles + opmask predicates \`__mmask8\`).
- **Auto-Vectorization Blockers:**
  1. Pointer aliasing (fix with \`__restrict\` / non-overlapping slices).
  2. Loop-carried dependencies (fix with unrolled independent accumulators, e.g., 4 partial sums to hide FMA latency!).
  3. Non-contiguous / AoS strides (fix with SoA layout).
  4. Runtime-unknown trip counts or early \`break\`s.
  5. Floating-point reassociation: IEEE-754 addition is **not associative** -> compiler refuses to reorder reductions unless \`-ffast-math\` (or explicit SIMD / pairwise sum) is permitted!
- **AVX2 Example (Dot Product):** Use \`_mm256_fmadd_pd\` (FMA: \`a * b + c\` in 1 instruction with single rounding!) and horizontal sum at loop exit.
- **AVX-512 Frequency Throttling Trap:** Older Intel Skylake-SP downclocked cores during heavy AVX-512 workloads (Ice Lake / Sapphire Rapids / Zen 4–5 drastically mitigated this, but still verify clock behavior!).
- **Denormal (Subnormal) Stalls:** Numbers near $10^{-308}$ trigger microcode traps (100× slowdown!) — enable **FTZ/DAZ** (\`_MM_SET_FLUSH_ZERO_MODE\`) where IEEE subnormals aren't required.

### 3. Strict Aliasing, \`restrict\` & UB Traps
- **Strict Aliasing Rule:** Accessing an object through an incompatible type pointer (e.g., \`*(uint32_t*)&floatVal\`) is **Undefined Behavior** (optimizer assumes pointers to distinct types never overlap and reorders/deletes writes!).
  - Legal exceptions: \`char*\`, \`unsigned char*\`, \`std::byte*\`, and **\`std::memcpy\` / C++20 \`std::bit_cast\`** (both compile to zero-overhead register move!).
- **\`-fno-strict-aliasing\`:** Safety valve used by Linux kernel; costs minor optimization opportunities.
- **Inlining & \`[[gnu::always_inline]]\`:** Eliminates call overhead and exposes cross-function constant propagation, but over-inlining bloats L1i cache.

### 4. Whole-Program Optimizations: LTO, PGO & BOLT
- **LTO (\`-flto\`):** Delays codegen to link time so the compiler inlines/devirtualizes across \`.cpp\` translation units.
- **PGO (Profile-Guided Optimization):** Compile with \`-fprofile-generate\`, run representative replay traffic, recompile with \`-fprofile-use\` -> **10–25% speedups** via accurate hot/cold splitting, block layout, and indirect-call speculation!
- **BOLT:** Post-link binary layout optimizer using hardware \`perf\` LBR samples to maximize I-cache & iTLB density.
- **Key Flags:** \`-O3 -march=native -DNDEBUG\` (careful: \`-ffast-math\` breaks \`isnan\`/\`isinf\`, signed zero, and reproducible pricing rounding — prefer granular \`-fno-math-errno\` instead!).`,
    references: [
      "Agner Fog — Optimizing Software in C++",
      "Intel 64 and IA-32 Architectures Optimization Reference Manual",
      "LLVM / GCC Documentation — PGO, LTO & Vectorization Reports (-Rpass=loop-vectorize)",
    ],
  },
};
