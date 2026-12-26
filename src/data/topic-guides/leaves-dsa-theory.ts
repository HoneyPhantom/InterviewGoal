import type { TopicGuide } from "./types";

export const LEAVES_DSA_THEORY_GUIDES: Record<string, TopicGuide> = {
  "core-dsa-arrays-trees-graphs-dp": {
    id: "core-dsa-arrays-trees-graphs-dp",
    title: "Core DSA (Arrays, Trees, Shortest Paths & DP)",
    subtitle: "Two pointers, trees/segment trees, BFS/DFS/Dijkstra/Bellman-Ford, DSU & DP patterns",
    markdown: `### 1. Array, Binary Search & Linear Patterns
- **Two Pointers / Sliding Window:** Maintain invariant window \`[l, r]\` where shrinking \`l\` monotonically restores validity — **$O(N)$ time, $O(1)$ space**. (Trap: sliding window with negative numbers breaks monotonicity -> switch to **Prefix Sum + HashMap**!)
- **Binary Search on Answer:** Whenever predicate \`feasible(x)\` is monotonic (\`FFFFTTTT\`), find minimum valid \`x\` in $O(N \\log(\\text{range}))$. **Overflow-safe mid:** \`l + (r - l) / 2\`. Always verify closed \`[l, r]\` vs half-open \`[l, r)\` invariant to prevent infinite loops!
- **Quickselect / Dutch National Flag:** $k$-th element in expected $O(N)$ time (randomized pivot!), worst-case $O(N^2)$ (or Introselect/BFPRT $O(N)$ worst-case).
- **Intervals:** Sort by start (merge/insert) or **end time** (max non-overlapping greedy intervals!). Sweep-line event sorting (\`+1\` start, \`-1\` end) computes max overlap cleanly.

### 2. Trees, Segment Trees & DSU
- **Tree Traversals & Properties:** Pre/In/Post-order (iterative stack avoids recursion stack overflow on skewed depth-$10^5$ trees!). Lowest Common Ancestor (**Binary Lifting:** $O(N \\log N)$ preprocess, $O(\\log N)$ query). Tree diameter = 2 BFS/DFS runs.
- **Segment Tree vs Fenwick (BIT):**
  - *Fenwick (BIT):* Invertible prefix ops (sum/XOR), 10 lines, low constant factor, $O(\\log N)$ point update & prefix query.
  - *Segment Tree (+ Lazy Prop):* Arbitrary associative monoid (**min, max, gcd, range sum/assign**), $O(\\log N)$ point/range update & query, $4N$ memory (or iterative $2N$!).
- **Disjoint Set Union (Union-Find):** Path compression + Union by rank/size -> **$O(\\alpha(N)) \\approx O(1)$** amortized per op! Ideal for Kruskal MST, dynamic connectivity, cycle detection in undirected graphs.

### 3. Graph Algorithms & Shortest Paths Matrix
| Algorithm | Weights Allowed | Complexity | Best Use Case |
|---|---|---|---|
| **BFS** | Unweighted (0/1 via **0-1 Deque BFS**) | $O(V + E)$ | Shortest hop count, grid distance |
| **DFS** | N/A | $O(V + E)$ | Cycles (3-color), SCC (Tarjan/Kosaraju), bridges/articulation pts |
| **Topological Sort (Kahn / DFS)** | DAG only | $O(V + E)$ | Task scheduling, DP on DAGs |
| **Dijkstra (Binary Heap)** | **Non-negative ($w \\ge 0$) only!** | $O((V + E) \\log V)$ | Fast SSSP (lazy stale-pop check \`if (d > dist[u]) continue;\`!) |
| **Bellman-Ford / SPFA** | Negative weights OK | $O(VE)$ | **Negative cycle / FX arbitrage detection** ($\\ln$ rate -> negative cycle!) |
| **Floyd-Warshall** | Negative weights (no neg cycle) | $O(V^3)$ | All-pairs shortest path ($V \\le 400$) |
| **A*** | Non-negative + admissible heuristic | Best-first | Spatial/state-space search |
| **Kruskal / Prim** | Undirected | $O(E \\log E)$ / $O(E \\log V)$ | Minimum Spanning Tree |

- **Quant Classic:** Detecting currency arbitrage converts multiplicative rates $\\prod r_i > 1$ into additive negative cycle $\\sum (-\\ln r_i) < 0$ via Bellman-Ford!

### 4. Dynamic Programming Archetypes
Define **State**, **Transition**, **Base Case**, **Iteration Order**, and **Space Optimization**:
1. **1D / Linear DP:** House robber, jump, LIS (**Patience Sorting binary search in $O(N \\log N)$!**).
2. **Knapsack (0/1 vs Unbounded):**
   - *0/1:* Iterate capacity **backwards** (\`w = W .. wt[i]\`) so each item used once!
   - *Unbounded:* Iterate capacity **forwards** (\`w = wt[i] .. W\`); loop items outer for *combinations*, capacity outer for *permutations*!
3. **2D / String DP:** LCS, Edit Distance ($O(MN)$ time, $O(\\min(M,N))$ rolling array space).
4. **Interval DP:** Matrix chain, burst balloons (\`dp[l][r]\` iterating increasing length!).
5. **Tree DP / Rerooting:** Compute subtree metric bottom-up, reroot top-down in $O(N)$.
6. **Bitmask DP:** Subset TSP / assignment ($O(N^2 2^N)$, viable for $N \\le 20$).
7. **Digit DP & DP with Monotonic Queue / Convex Hull Trick:** Optimize $O(N^2)$ transitions down to $O(N)$ or $O(N \\log N)$.`,
    references: [
      "Cormen, Leiserson, Rivest & Stein — Introduction to Algorithms (CLRS, 4th Ed.)",
      "CP-Algorithms (cp-algorithms.com) — Segment Trees, DSU, Dijkstra & DP Optimizations",
      "Steven Halim — Competitive Programming 4",
    ],
  },
  "randomized-bit-amortized-algorithms": {
    id: "randomized-bit-amortized-algorithms",
    title: "Randomized Algorithms, Bit Manipulation & Amortized Bounds",
    subtitle: "Reservoir sampling, Bloom/Count-Min/HLL sketches, skip lists, bitmasks & potential method",
    markdown: `### 1. Randomized Algorithms & Sampling
- **Fisher-Yates (Knuth) Shuffle:** Iterate \`i = n-1\` down to \`1\`, swap with uniform \`j in [0, i]\` -> **exact uniform $1/n!$ permutation** in $O(N)$ time, $O(1)$ space! (Naive \`j in [0, n-1]\` is BIASED because $n^n$ isn't divisible by $n!$ for $n \\ge 3$!)
- **Reservoir Sampling (Algorithm R):** Sample $k$ items uniformly from a stream of *unknown* length $N$ in **$O(k)$ memory**: keep first $k$; for item $i > k$ (1-indexed), pick random $j \\in [1, i]$, if $j \\le k$ replace \`reservoir[j-1]\`. Proof by induction: $\\Pr(\\text{survive}) = \\frac{k}{i} \\cdot \\frac{i}{i+1} \\cdots \\frac{N-1}{N} = \\frac{k}{N}$!
- **Las Vegas vs Monte Carlo:**
  - *Las Vegas:* Always correct, **random runtime** (Randomized QuickSort, QuickSelect).
  - *Monte Carlo:* Bounded runtime, **small bounded error probability** (Miller-Rabin primality, Freivalds matrix check $O(N^2)$!).
- **Rejection Sampling:** Generate uniform \`[0, k)\` from biased or smaller PRNG (e.g., \`rand7()\` from \`rand5()\`: compute \`5*(r1-1)+(r2-1) in [0..24]\`, reject \`>= 21\`, return \`% 7\`!).
- **Skip Lists:** Layered linked lists promoting nodes with coin-flip prob $p = 1/2$ (or $1/4$) -> expected $O(\\log N)$ search/insert/delete; simpler concurrent lock-free implementation than RB-trees (used in Redis ZSET, RocksDB MemTable!).

### 2. Probabilistic Streaming Sketches (Sub-Linear Memory)
| Sketch | Question Answered | Error Type | Space |
|---|---|---|---|
| **Bloom Filter** | Set membership ($x \\in S$?) | **False Positives only (never FN!)** | $m = -\\frac{n \\ln p}{(\\ln 2)^2}$, $k = \\frac{m}{n} \\ln 2$ |
| **Count-Min Sketch** | Point frequency estimate | **Overestimates only!** | $O(\\frac{1}{\\epsilon} \\ln \\frac{1}{\\delta})$ |
| **HyperLogLog (HLL)** | Distinct cardinality count | $\\pm 1.04 / \\sqrt{m}$ relative error | **~12 KiB** for billions of IDs! |
| **t-digest / GK Quantiles** | Approximate percentiles (p99) | Tight accuracy at extreme tails | Tiny fixed centroids |

- **Bloom Filter Deletion:** Standard Bloom filter **cannot delete** (clearing a bit breaks overlapping items!). Use **Counting Bloom Filter** (counters instead of 1-bit) or **Cuckoo Filter** (supports deletes + better space at low $p$!).

### 3. Bit Manipulation Idioms (O(1) Hardware Instructions)
- \`x & (x - 1)\`: clears lowest set bit (Brian Kernighan popcount loop, power-of-2 check: \`x > 0 && (x & (x - 1)) == 0\`).
- \`x & -x\`: isolates lowest set bit (**Fenwick tree step!**).
- \`a ^ b ^ b == a\`: self-inverse (single unique number among pairs; swap without temp only if distinct addresses).
- **Submask Enumeration:** \`for (int s = mask; s; s = (s - 1) & mask)\` iterates **all $3^N$ (submask, mask) pairs** in $O(3^N)$ total!
- **C++20 \`<bit>\` Header:** \`std::popcount\`, \`std::countl_zero\`, \`std::bit_ceil\`, \`std::has_single_bit\` (compile to single \`POPCNT\` / \`LZCNT\`!).
- **Undefined Behavior Trap:** Shifting by $\\ge$ bit-width or negative shift count, or shifting negative signed integers left -> **always use unsigned integers** (\`uint32_t\` / \`uint64_t\`)!

### 4. Amortized Analysis Methods
1. **Aggregate Method:** Total cost of $n$ ops divided by $n$ (e.g., \`vector::push_back\` copies $1+2+4+\\dots+n < 2n \\implies O(1)$ avg).
2. **Accounting (Banker's) Method:** Overcharge cheap ops storing credits on elements to pay for rare expensive ops (e.g., 2-stack queue: charge 3 credits per push -> 1 push + 1 move + 1 pop!).
3. **Potential Method (Tarjan):** Define $\\Phi(D_i) \\ge 0$ with $\\Phi(D_0) = 0$; amortized cost $\\hat{c}_i = c_i + \\Phi(D_i) - \\Phi(D_{i-1})$.
   - Dynamic array doubling: $\\Phi = 2 \\cdot \\text{size} - \\text{cap} \\implies \\hat{c}_i \\le 3 = O(1)$!
   - **Critical Distinction:** Amortized $O(1)$ is **NOT** worst-case $O(1)$ per op — a single doubling realloc stalls tail latency in HFT/real-time systems!`,
    references: [
      "Mitzenmacher & Upfal — Probability and Computing (2nd Ed.)",
      "CLRS — Amortized Analysis (Ch. 16) & Probabilistic Data Structures",
      "Flajolet et al. — HyperLogLog: The Analysis of a Near-Optimal Cardinality Estimation Algorithm",
    ],
  },
  "streaming-sliding-windows-heaps-tries": {
    id: "streaming-sliding-windows-heaps-tries",
    title: "Streaming Sliding Windows, Heaps, Tries & Order Trees",
    subtitle: "Monotonic deques, dual-heap median, radix tries, Fenwick/BIT & rolling VWAP/metrics",
    markdown: `### 1. Monotonic Deque & Monotonic Stack ($O(N)$ Amortized)
- **Sliding Window Max / Min:** Maintain deque of indices in strictly *decreasing* value order:
  1. Evict front if index $\\le i - W$ (expired outside window!).
  2. Pop back while \`val[back] <= val[i]\` (dominated forever!).
  3. Push \`i\`; front holds window maximum in **$O(1)$ amortized per tick!**
- **Monotonic Stack:** Next greater/smaller element, largest rectangle in histogram, stock span, trapping rainwater! Each element is pushed once and popped at most once -> **$O(N)$ total**.
- **Sliding Window VWAP / Mean / Variance:**
  - *Rolling Sum/VWAP:* Ring buffer of size $W$ (or event-time deque for time-based windows!) updating \`sumPV += p*v - oldPV\`, \`sumV += v - oldV\`.
  - **Floating-Point Drift Trap (Quant Critical!):** Subtracting old values over millions of ticks accumulates catastrophic cancellation error (\`var\` can even turn **negative**)! *Fix:* periodic exact recompute, **fixed-point \`int64_t\`**, or **Welford's online algorithm** (plus invertible sliding chunking / pair of stacks for exact window variance!).

### 2. Heaps, Priority Queues & Dual-Heap Running Median
- **Binary Heap:** Array-backed complete tree (\`left = 2i+1, right = 2i+2, parent = (i-1)/2\`). Push/Pop $O(\\log N)$, Top $O(1)$, **Floyd's bottom-up Heapify = $O(N)$** (NOT $O(N \\log N)$!).
- **Dual-Heap Running Median:**
  - **Max-heap \`low\`** holds smaller half; **Min-heap \`high\`** holds larger half.
  - *Invariant:* \`low.size() == high.size()\` or \`low.size() == high.size() + 1\`, and \`low.top() <= high.top()\`.
  - Add: $O(\\log N)$; Median query: $O(1)$!
- **Sliding-Window Median (with Deletions!):**
  - *Approach 1 (C++ \`std::multiset\` / Order-Statistic RB-Tree):* Exact $O(\\log W)$ erase/insert.
  - *Approach 2 (Dual-Heap + Lazy Deletion HashMap):* Store pending-delete counts, track *logical* sizes separately from heap raw sizes, prune expired elements **only when they surface at \`top()\`**! Much better cache behavior than \`multiset\`!

### 3. Order-Statistic Trees & Top-K Streams
- **Top-K Heavy Hitters:** Fixed min-heap of size $K$ -> $O(N \\log K)$ time, $O(K)$ memory (or **Misra-Gries / Space-Saving** algorithm for streaming frequency!).
- **Order-Statistic Tree (Policy-Based \`tree\` / Treap / Augmented RB-Tree):** Stores \`subtreeSize\` in every node -> supports **\`find_by_order(k)\`** ($k$-th quantile!) AND **\`order_of_key(x)\`** (rank!) in **$O(\\log N)$**!

### 4. Tries, Compressed Radix Tries & Aho-Corasick
- **Standard Trie:** Lookup/prefix $O(L)$ independent of dictionary size $N$; **huge pointer/memory overhead** for sparse alphabets (26–256 pointers/node).
- **Compressed Radix / Patricia Trie:** Collapses single-child chains into edge strings — huge memory & cache win (used in IP LPM routing tables, symbol lookup, Redis Rax).
- **Ternary Search Tree (TST) / Double-Array Trie:** Compact memory alternatives.
- **Aho-Corasick:** Trie + KMP failure links -> matches **all $K$ patterns simultaneously** in $O(N + \\sum |P_i| + \\text{matches})$!

### 5. Two-Stack Queue (Exact Invertible-Free Sliding Aggregation)
- Need sliding-window **max, min, GCD, or exact matrix/covariance aggregate** in **$O(1)$ worst-case/amortized without subtraction**?
- Maintain two augmented stacks: \`inStack\` (stores running aggregate suffix) and \`outStack\` (stores running aggregate prefix). Combine \`agg(inStack) ⊕ agg(outStack)\` in $O(1)$! Works for **any associative monoid** (even non-invertible!) with zero float drift!`,
    references: [
      "CLRS — Heapsort, Augmenting Data Structures & Amortized Queues",
      "Donald Knuth — The Art of Computer Programming Vol. 3 (Searching & Sorting)",
      "Tangwongsan et al. — General Incremental Sliding-Window Aggregation (SWAG / Two-Stack)",
    ],
  },
  "graph-theory-game-theory-info-theory": {
    id: "graph-theory-game-theory-info-theory",
    title: "Information Theory, Game Theory & Graph Theory",
    subtitle: "Entropy, KL/cross-entropy, mutual info, Nash equilibria, auctions & max-flow min-cut",
    markdown: `### 1. Information Theory Essentials
- **Shannon Entropy ($H$):** Average surprise / minimum bits to encode symbol from $P$:
  $$H(X) = -\\sum_x P(x) \\log_2 P(x) \\quad \\text{(nats with } \\ln \\text{)}$$
  Uniform over $K$ outcomes maximizes entropy at $\\log_2 K$.
- **Conditional Entropy & Chain Rule:** $H(X, Y) = H(X) + H(Y \\mid X) \\le H(X) + H(Y)$.
- **KL Divergence (Relative Entropy):** Extra bits wasted coding true $P$ with model $Q$:
  $$D_{\\text{KL}}(P \\parallel Q) = \\sum_x P(x) \\log \\frac{P(x)}{Q(x)} \\ge 0 \\quad (\\text{Gibbs' ineq: } =0 \\iff P=Q)$$
  **Asymmetric!** ($D_{\\text{KL}}(P \\parallel Q) \\ne D_{\\text{KL}}(Q \\parallel P)$):
  - *Forward KL ($P \\parallel Q$):* **Mean-seeking / zero-avoiding** (MLE / Cross-Entropy!).
  - *Reverse KL ($Q \\parallel P$):* **Mode-seeking / zero-forcing** (Variational Inference!).
- **Cross-Entropy:** $H(P, Q) = -\\sum_x P(x) \\log Q(x) = H(P) + D_{\\text{KL}}(P \\parallel Q)$. Minimizing cross-entropy = minimizing KL = maximizing log-likelihood!
- **Mutual Information ($I$):** $I(X; Y) = H(X) - H(X \\mid Y) = D_{\\text{KL}}(P_{XY} \\parallel P_X P_Y) \\ge 0$ (captures *non-linear* dependence, unlike Pearson $\\rho$!).
- **Data Processing Inequality:** Processing $X \\to Y \\to Z$ can never *increase* information: $I(X; Z) \\le I(X; Y)$.
- **Quant Link (Kelly Criterion):** Maximizing expected log wealth rate = betting fraction maximizing growth rate relative to edge/odds; information rate caps Sharpe/growth!

### 2. Game Theory & Auctions (Core Quant Interview Topic)
- **Nash Equilibrium (NE):** Strategy profile $(s_1^*, \\dots, s_n^*)$ where **no player gains by unilaterally deviating**. Always exists in *mixed strategies* for finite games (Nash 1950).
- **Finding Mixed NE (Indifference Principle):** Each player picks probabilities making the **opponent indifferent** between all pure strategies in their support!
- **Prisoner's Dilemma & Iterated Games:** Defect strictly dominates in 1-shot; cooperation emerges in infinitely repeated games (discount $\\delta$ high enough) via Grim Trigger / Tit-for-Tat (**Folk Theorem**).
- **Zero-Sum Games & Minimax Theorem (von Neumann):** $\\max_p \\min_q p^T A q = \\min_q \\max_p p^T A q$ (solvable by Linear Programming!).
- **Auction Theory & Winner's Curse:**
  - *First-Price Sealed-Bid (uniform $[0,1]$ values, $N$ bidders):* Symmetric BNE shades bid to **$b(v) = \\frac{N - 1}{N} v$**!
  - *Second-Price (Vickrey):* **Truthful bidding $b(v) = v$** is a weakly dominant strategy!
  - *Revenue Equivalence Theorem:* All standard auctions yield identical expected seller revenue under independent private values & risk neutrality!
  - **Winner's Curse (Common Value):** Winning implies you had the *most optimistic* noisy signal — condition expected value on **$E[V \\mid \\text{my signal AND mine is max}]$**! (Direct analog to **adverse selection** in market making!)

### 3. Advanced Graph Theory: Flows, Cuts & Matching
- **Max-Flow Min-Cut Theorem (Ford-Fulkerson):** Maximum $s$-$t$ flow equals minimum $s$-$t$ cut capacity!
  - *Edmonds-Karp (BFS augmenting paths):* $O(VE^2)$.
  - *Dinic's Algorithm (Level Graph + Blocking Flows):* $O(V^2 E)$ general, **$O(E\\sqrt{V})$** for unit-capacity **Bipartite Matching**!
- **Hopcroft-Karp:** Maximum bipartite matching in $O(E\\sqrt{V})$.
- **Kőnig's Theorem:** In bipartite graphs, $\\text{max matching} = \\text{min vertex cover}$.
- **Hall's Marriage Theorem:** Perfect matching for $L$ exists iff $\\forall S \\subseteq L,\\; |N(S)| \\ge |S|$.
- **Eulerian vs Hamiltonian:**
  - *Eulerian path/circuit (visit every **edge** once):* $O(V+E)$ check (degree parity: 0 or 2 odd vertices!).
  - *Hamiltonian cycle (visit every **vertex** once):* NP-complete (bitmask DP $O(N^2 2^N)$).
- **Planarity / Coloring / Handshaking:** $\\sum \\deg(v) = 2|E|$; Euler formula $V - E + F = 2$ (planar); Four-Color Theorem.`,
    references: [
      "Thomas Cover & Joy Thomas — Elements of Information Theory (2nd Ed.)",
      "Nisan, Roughgarden, Tardos & Vazirani — Algorithmic Game Theory",
      "Douglas West — Introduction to Graph Theory & Jon Kleinberg / Éva Tardos — Algorithm Design",
    ],
  },
};
