import type { TopicGuide } from "./types";

export const LEAVES_NET_DIST_DB_GUIDES: Record<string, TopicGuide> = {
  "osi-tcp-ip-udp-nonblocking-epoll-kqueue": {
    id: "osi-tcp-ip-udp-nonblocking-epoll-kqueue",
    title: "TCP/IP, UDP Multicast & Epoll/Kqueue Non-Blocking I/O",
    subtitle: "TCP handshake/congestion, Nagle/TCP_NODELAY, UDP multicast recovery & epoll ET vs LT",
    markdown: `### 1. OSI / TCP-IP Layers & Packet Encapsulation
- **L2 (Data Link):** Ethernet frame (14B header + 4B FCS, **MTU = 1500B**, Jumbo frames 9000B), MAC addresses, ARP resolution, VLAN tags (802.1Q).
- **L3 (Network):** IPv4/IPv6 routing, TTL, IP fragmentation (avoid via Path MTU Discovery — losing 1 fragment drops entire datagram!), CIDR, ICMP.
- **L4 (Transport):** TCP (reliable byte stream, ordered, congestion/flow control) vs UDP (unreliable datagram, message boundaries preserved, 8B header vs TCP's 20B+).
- **MSS (Maximum Segment Size):** $\\text{MTU} - 20\\text{B IP} - 20\\text{B TCP} = 1460\\text{B}$ (minus 12B if TCP timestamps enabled).

### 2. TCP Internals & Low-Latency Tuning
- **3-Way Handshake (1 RTT):** \`SYN -> SYN-ACK -> ACK\`. Listen queue splits into **SYN queue** (incomplete) and **accept queue** (\`SOMAXCONN\`).
- **4-Way Teardown & \`TIME_WAIT\`:** Active closer enters \`TIME_WAIT\` for $2\\times\\text{MSL}$ (60s Linux) to drain stray delayed packets and ensure final \`ACK\` delivery; **port exhaustion fix:** reuse connections, increase ephemeral port range, \`SO_REUSEADDR\` (avoid reckless \`SO_REUSEPORT\` / \`tw_recycle\`).
- **Nagle's Algorithm vs Delayed ACK Deadlock (40–200 ms stall!):**
  - *Nagle:* Buffers tiny writes until prior unACKed data is ACKed.
  - *Delayed ACK:* Receiver waits ~40 ms (Linux) hoping to piggyback ACK on a reply.
  - Together: catastrophic 40 ms stall per small message! **Always set \`TCP_NODELAY\`** on interactive RPCs and order entry! (\`TCP_QUICKACK\` disables delayed ACK on receive.)
- **Flow Control vs Congestion Control:**
  - *Flow Control (\`rwnd\`):* Protects **receiver** buffer.
  - *Congestion Control (\`cwnd\`):* Protects **network** fabric — Slow Start (exponential), Congestion Avoidance (AIMD / CUBIC), Fast Retransmit (3 dup ACKs), Fast Recovery, or **BBR** (estimates bottleneck BW & min RTT instead of reacting solely to packet loss!).
- **Head-of-Line (HoL) Blocking:** In TCP, losing packet #5 stalls delivery of #6, #7, #8 even if they already arrived cleanly (why QUIC runs streams over UDP and market feeds use UDP!).

### 3. UDP Multicast (Exchange Market Data)
- **Why Multicast:** One exchange send reaches 100s of subscribers simultaneously via switch replication (IGMP join/leave, PIM routing) with fair wire timing and **zero HoL blocking**.
- **Packet Loss & Recovery:** Sequence-numbered UDP messages + **A/B redundant feeds** (arbitrate first arrival per \`seqNum\`!) + TCP retransmission/snapshot replay server on gap detection (buffer out-of-order packets while requesting missing range!).
- **Buffer Drops:** Undersized \`SO_RCVBUF\` (\`rmem_max\`) silently drops UDP bursts -> check \`netstat -su\` / \`nstat\`!

### 4. Multiplexed Non-Blocking I/O: \`select\` / \`poll\` / \`epoll\` / \`kqueue\`
| API | Complexity / Ready Set | Max FDs | Trigger Modes | Key Trait |
|---|---|---|---|---|
| **\`select\`** | $O(N)$ scan + copies bitset | 1024 (\`FD_SETSIZE\`) | Level only | Legacy portable |
| **\`poll\`** | $O(N)$ scan + copies array | Unlimited | Level only | No 1024 cap |
| **\`epoll\` (Linux)** | **$O(k)$ ready events** (RB-tree + ready list) | Millions | **LT & ET** | Scales for C10K/C1M |
| **\`kqueue\` (BSD/macOS)** | **$O(k)$ ready events** | Millions | LT / \`EV_CLEAR\` | Unified fd/timer/signal/vnode |

- **Level-Triggered (LT) vs Edge-Triggered (ET) in \`epoll\`:**
  - *LT (default):* Keeps reporting fd while buffer remains non-empty (forgiving, extra wakeups).
  - *ET (\`EPOLLET\`):* Fires **once** on state transition! **Mandatory Rule:** Use \`O_NONBLOCK\` sockets and loop \`read()\`/\`write()\`/\`accept()\` until returning **\`EAGAIN\`/\`EWOULDBLOCK\`**, otherwise remaining bytes hang silently forever!
- **\`EPOLLONESHOT\`:** Prevents two worker threads in a pool from concurrently servicing the same socket; must re-arm via \`epoll_ctl(MOD)\`.
- **Thundering Herd:** Multiple threads blocking on one listening socket -> solve with \`SO_REUSEPORT\` (kernel distributes accepts across per-thread epoll loops) or \`EPOLLEXCLUSIVE\`.
- **Write Backpressure:** Never assume \`write()\` sends all bytes — queue unsent remainder and register \`EPOLLOUT\` (unregister immediately once queue drains, otherwise LT spins 100% CPU!).`,
    references: [
      "W. Richard Stevens — TCP/IP Illustrated, Vol. 1",
      "man 7 tcp / man 7 epoll / man 7 udp",
      "Neal Cardwell et al. — BBR: Congestion-Based Congestion Control (ACM Queue 2016)",
    ],
  },
  "network-security-tls-oauth-firewalls": {
    id: "network-security-tls-oauth-firewalls",
    title: "Network Security, TLS/SSL, NAT & OAuth",
    subtitle: "TLS 1.3 1-RTT/0-RTT handshake, mTLS, NAT traversal, OAuth2/PKCE/JWT & zero-trust",
    markdown: `### 1. Symmetric vs Asymmetric Cryptography & Integrity
- **Symmetric (Bulk Traffic):** AES-256-GCM or ChaCha20-Poly1305 (**AEAD**: Authenticated Encryption with Associated Data — provides confidentiality + integrity + replay nonce!). Fast via AES-NI hardware instructions.
- **Asymmetric (Key Exchange & Identity):** RSA (legacy key wrap/sign), **ECDSA / Ed25519** (compact signatures), **ECDHE (X25519)** (ephemeral Diffie-Hellman -> provides **Forward Secrecy**: compromising server's long-term private key later cannot decrypt past traffic!).
- **Cryptographic Hashing & HMAC:** SHA-256 / BLAKE3; HMAC prevents length-extension attacks; password/PIN hashing uses slow memory-hard **Argon2id** / scrypt / PBKDF2 with unique per-user salt (never raw SHA-256!).

### 2. TLS 1.3 Handshake (RFC 8446) — 1 RTT vs TLS 1.2's 2 RTT
1. **ClientHello:** TLS version, cipher suites, supported groups, client **ECDHE key_share** guess, SNI.
2. **ServerHello + EncryptedExtensions + Certificate + CertificateVerify + Finished:** Server selects X25519 share, computes shared secret, **encrypts certificates & auth immediately** (unlike TLS 1.2!).
3. **Client Finished + Application Data:** 1-RTT handshake complete!
- **0-RTT (Early Data) Resumption:** Uses pre-shared key (PSK) ticket to send data on the very first flight — **REPLAY VULNERABILITY**! Only permit strictly idempotent requests (e.g., GET reads), never mutations/orders!
- **Chain of Trust:** Leaf cert signed by Intermediate CA signed by Root CA pinned in OS/browser trust store; verify hostname SAN, expiry, and OCSP stapling (don't block on revocation checks).
- **mTLS (Mutual TLS):** Server *also* demands and verifies a client certificate — gold standard for zero-trust service-to-service identity!

### 3. NAT, Firewalls & Reverse Proxies
- **NAT (Network Address Translation / PAT):** Rewrites private RFC1918 IP:port <-> public IP:port via conntrack table; breaks unsolicited inbound connections -> NAT traversal uses STUN (discover public mapping), TURN (relay fallback), ICE.
- **Stateless vs Stateful Firewalls:** Stateless inspects 5-tuple packets individually; stateful tracks TCP/UDP connection table; L7 WAF inspects HTTP payloads (SQLi/XSS/rate limits).
- **DDoS Mitigation:** SYN cookies (stateless handshake defense against SYN floods), BGP Anycast absorption, rate limiting at edge/CDN.

### 4. OAuth 2.0, OIDC & JWT Best Practices
- **OAuth 2.0 = Authorization (delegated access); OIDC (OpenID Connect) = Authentication (adds \`id_token\` + \`/userinfo\`).**
- **Authorization Code + PKCE (RFC 7636):** Mandatory standard for SPAs, mobile, and native apps (prevents auth-code interception via \`code_verifier\` -> SHA-256 \`code_challenge\`; Implicit flow is deprecated!).
- **JWT (\`header.payload.signature\`):**
  - *Pros:* Stateless verification without DB lookup (scale across microservices).
  - *Cons:* Cannot revoke individual JWTs before expiry without a revocation list/Redis! Keep access tokens short-lived (**5–15 min**) + rotate opaque **Refresh Tokens** in \`HttpOnly; Secure; SameSite=Lax/Strict\` cookies!
  - **Classic JWT Bugs:** Accepting \`alg: "none"\`, HS256/RS256 key-confusion attack (always explicitly pin expected \`alg\`!), storing sensitive secrets inside base64-encoded (NOT encrypted!) payload, putting JWTs in \`localStorage\` (XSS exfiltration!).
- **CSRF vs XSS:**
  - *XSS:* Unsanitized input executes attacker JS (mitigate with auto-escaping, strict CSP, \`HttpOnly\` cookies).
  - *CSRF:* Browser auto-attaches cookies on cross-site POST (mitigate with \`SameSite=Lax/Strict\`, anti-CSRF tokens, checking \`Origin\` header).`,
    references: [
      "RFC 8446 — The Transport Layer Security (TLS) Protocol Version 1.3",
      "RFC 7636 (PKCE) & RFC 9700 (OAuth 2.0 Security Best Current Practice)",
      "OWASP Cheat Sheet Series (Authentication, JWT, CSRF, TLS)",
    ],
  },
  "market-data-feeds-fix-itch-ptp-sync": {
    id: "market-data-feeds-fix-itch-ptp-sync",
    title: "Market Data Feeds (FIX/ITCH/FAST), ZeroMQ & PTP Sync",
    subtitle: "FIX vs binary ITCH/OUCH/SBE, A/B feed arbitration, gaps & PTP IEEE-1588 clock sync",
    markdown: `### 1. Exchange Wire Protocols Comparison
| Protocol | Format | Parsing Cost | Typical Use |
|---|---|---|---|
| **FIX (4.2 / 4.4 / 5.0)** | ASCII \`tag=value\\x01\` | High (~1–5 $\\mu$s, string/atoi scans) | Institutional order routing, drop-copy, broker APIs |
| **FAST** | Field-encoded deltas + stop bits | Medium (stateful template dict) | Compressed legacy multicast feeds |
| **NASDAQ ITCH / OUCH** | Fixed-offset binary (big-endian!) | **~20–100 ns** (struct overlay) | Ultra-low-latency equity feeds & order entry |
| **SBE (Simple Binary Encoding)** | Fixed-layout little-endian binary | **~20–80 ns** (zero-copy cast) | CME MDP 3.0, Binance SBE, modern FX/crypto venues |
| **Protobuf / JSON (WebSocket)** | Varint / UTF-8 text | Slow (allocs, string escapes) | Crypto retail/REST APIs, internal control planes |

- **Endianness & Fixed-Point Prices:** Exchange binary feeds (ITCH) send **big-endian** integers (\`be64toh\` / \`__builtin_bswap64\`) with implied decimal scaling (e.g., \`uint32_t\` price scaled by $10^4$ -> **never use \`double\` for exact tick equality**!).

### 2. FIX Protocol Operational Essentials
- **Session vs Application Layer:** Session messages manage sequence numbers & liveness (\`Logon 35=A\`, \`Heartbeat 35=0\`, \`TestRequest 35=1\`, \`ResendRequest 35=2\`, \`SequenceReset 35=4\`, \`Logout 35=5\`). App messages: \`NewOrderSingle (35=D)\`, \`OrderCancelReplace (35=G)\`, \`OrderCancel (35=F)\`, \`ExecutionReport (35=8)\`, \`OrderCancelReject (35=9)\`.
- **Idempotency & Recovery:** \`ClOrdID (11)\` uniquely identifies client orders; on disconnect, replay via \`MsgSeqNum (34)\` + \`PossDupFlag (43=Y)\`! Handle **partial fills, out-of-order Cancel/Fill races**, and Cancel-Pending states strictly via an explicit state machine.
- **Zero-Allocation FIX Parsing:** Scan directly inside \`string_view\` / ring-buffer byte slice using unrolled digit parse loops and SIMD delimiter search (\`0x01\` SOH); pre-format static header bytes into template TX buffers.

### 3. Feed Handler Architecture & A/B Line Arbitration
\`\`\`
Exchange A (UDP Multicast) --\\
                              --> [Arbitrator: track maxSeq] --> [Decoder] --> [OrderBook] --> [Strategy]
Exchange B (UDP Multicast) --/            | (gap detected)
                                          v
                               [TCP Replay / Snapshot]
\`\`\`
- **A/B Arbitration:** Both physical lines carry identical messages with identical sequence numbers over physically diverse fiber paths. Keep \`expectedSeq\`; whichever line delivers \`seq == expectedSeq\` first wins, and the duplicate from the slower line is dropped in $O(1)$!
- **Snapshot + Incremental Sync (Classic Race!):**
  1. Start buffering incremental multicast packets into a ring **before** requesting the snapshot.
  2. Receive full book snapshot tagged with \`lastSeq = S\`.
  3. Discard buffered incrementals with \`seq <= S\`; apply all buffered incrementals with \`seq > S\` strictly in order; check continuity! (If buffer overflowed or gap exists before \`S+1\`, restart!)
- **Stale Feed / Crossed Book Circuit Breakers:** Halt quoting immediately if sequence gap persists, heartbeat expires, book locks/crosses (outside auction), or timestamp skew exceeds threshold.

### 4. Time Synchronization: NTP vs PTP (IEEE-1588) & Colocation
- **NTP:** Software UDP polling -> accuracy **~1–10 ms** (WAN) / ~100 $\\mu$s (LAN). Good for web servers, useless for microsecond arbitrage / MiFID II RTS 25 compliance (100 $\\mu$s HFT clock requirement!).
- **PTP (IEEE-1588v2):** Uses **NIC hardware timestamping** + GPS/GNSS Grandmaster clock + Boundary/Transparent switches:
  - Messages: \`Sync\`, \`Follow_Up\` (two-step accurate $t_1$), \`Delay_Req\` ($t_3$), \`Delay_Resp\` ($t_4$).
  - Assuming symmetric path delay:
    $$\\text{delay} = \\frac{(t_2 - t_1) + (t_4 - t_3)}{2}, \\qquad \\text{offset} = \\frac{(t_2 - t_1) - (t_4 - t_3)}{2}$$
  - Achieves **sub-100 ns** synchronization inside colocation racks! (\`linuxptp\`: \`ptp4l\` disciplines NIC PHC; \`phc2sys\` syncs system \`CLOCK_REALTIME\`.)
- **ZeroMQ / Aeron:** ZeroMQ offers brokerless lock-free IPC/PUB-SUB framing (convenient for research/control, *not* deterministic enough for HFT hot path due to background I/O threads & allocations); **Aeron** provides zero-allocation UDP/IPC ring messaging tailored for low-latency financial clusters.`,
    references: [
      "NASDAQ TotalView-ITCH 5.0 & OUCH 5.0 Specifications",
      "FIX Trading Community — FIX 4.4 / SBE 2.0 Standards",
      "IEEE 1588-2019 Precision Time Protocol (PTP) & linuxptp Docs",
    ],
  },
  "distributed-consensus-cap-raft-paxos": {
    id: "distributed-consensus-cap-raft-paxos",
    title: "Distributed Systems, CAP, Consensus (Raft/Paxos)",
    subtitle: "CAP/PACELC, FLP, Raft safety/ReadIndex/LeaseRead, Paxos, clocks & fencing tokens",
    markdown: `### 1. Fundamental Impossibility Theorems
- **CAP Theorem (Brewer / Gilbert & Lynch):** Under a **network partition (P)** (which *will* happen in real networks!), a distributed read/write store must choose between **Linearizable Consistency (C)** (reject/block minority requests) and **Total Availability (A)** (serve potentially stale/divergent data).
- **PACELC (Abadi):** Even with *no* partition (**E**lse), systems trade off **L**atency vs **C**onsistency (e.g., Dynamo/Cassandra = PA/EL; Spanner/Raft = PC/EC; MongoDB tunable).
- **FLP Impossibility (1985):** No *deterministic* consensus protocol can guarantee both safety and liveness in a fully asynchronous network if even **1 node can crash** -> real protocols (Raft/Paxos) guarantee **safety always** and use **randomized timeouts / partial synchrony** for liveness!
- **Byzantine vs Crash Faults:** Crash-fault-tolerant (Raft/Paxos) requires **$2f + 1$** nodes to tolerate $f$ crashes; Byzantine-fault-tolerant (PBFT/HotStuff) requires **$3f + 1$**.

### 2. Time, Ordering & Clocks
- **Why Physical Clocks Fail:** NTP jumps backwards, quartz crystals drift (~10–50 ppm), VM pauses freeze threads. Never order distributed events using wall-clock \`Date.now()\` alone!
- **Lamport Logical Clocks:** $C(b) = \\max(C(a), C(b)) + 1$ on receive. Satisfies $a \\to b \\implies C(a) < C(b)$ (converse FALSE!).
- **Vector Clocks:** Array of size $N$ — captures **exact causal partial order** AND detects **concurrent conflicts** (Dynamo/CRDTs).
- **TrueTime (Google Spanner):** GPS + atomic clocks return bounded interval $[t_{\\text{earliest}}, t_{\\text{latest}}]$ with uncertainty $\\epsilon$ (~1–7 ms); **Commit Wait** sleeps until \`after(latest)\` guarantees real-time **external consistency**!

### 3. Raft Consensus (Ongaro & Ousterhout, 2014)
- **Roles:** *Leader* (handles writes), *Follower*, *Candidate*. Monotonic **Terms** act as logical epochs.
- **Core Safety Properties:**
  1. **Election Safety:** At most 1 leader per term (strict quorum $\\lfloor N/2 \\rfloor + 1$; each node votes once per term; randomized election timeout prevents split votes!).
  2. **Log Matching:** If two logs share \`(index, term)\`, all preceding entries are identical (inductive check via \`prevLogIndex\`, \`prevLogTerm\` in \`AppendEntries\`).
  3. **Leader Completeness:** Candidate wins only if its log is **at least as up-to-date** as the voting quorum (\`lastTerm\` higher, or equal term and \`lastIndex >= mine\`).
  4. **Never Commit Entries From Previous Term Directly by Counting Replicas!** (Figure 8 bug in Raft paper!) Only commit current-term entries by quorum count; earlier entries commit *indirectly* via Log Matching!
- **Linearizable Reads Without Log Writes:**
  - *Naive Leader Local Read:* **UNSAFE** (partitioned stale leader!).
  - ***ReadIndex:*** Record \`commitIndex\`, exchange lightweight heartbeat ACK with quorum to prove leadership, wait until \`lastApplied >= ReadIndex\`, read locally (no disk write, 1 RTT!).
  - ***LeaseRead:*** Skip RTT while leader lease (bounded by clock drift + election timeout) holds — faster, **unsafe if physical clock drifts severely!**
- **Log Compaction (Snapshots) & Joint Consensus:** Truncate prefix by installing snapshots (\`InstallSnapshot\`); membership changes use single-server or two-phase joint consensus ($C_{\\text{old,new}}$) to avoid dual disjoint majorities!

### 4. Paxos vs Raft & Multi-Paxos / EPaxos
- **Single-Decree Paxos:** Phase 1 (*Prepare / Promise* with highest ballot $n$) + Phase 2 (*Accept / Accepted*). Classic Multi-Paxos elects a stable leader to skip Phase 1 -> identical steady-state 1-RTT cost as Raft! Raft restricts leader log completeness purely for understandability and simpler recovery.

### 5. Split-Brain, GC Pauses & Fencing Tokens
- Even with distributed locks (ZooKeeper/etcd), a lease holder can suffer a **stop-the-world GC pause** and wake up believing it still owns the lock!
- **Solution — Fencing Tokens:** Lock service attaches a strictly monotonic integer token on every acquisition; the **storage server itself** rejects writes carrying any token smaller than the highest token already seen!`,
    references: [
      "Diego Ongaro & John Ousterhout — In Search of an Understandable Consensus Algorithm (Raft, 2014)",
      "Martin Kleppmann — Designing Data-Intensive Applications (Ch. 8–9)",
      "Leslie Lamport — Paxos Made Simple (2001) & Time, Clocks, and the Ordering of Events (1978)",
    ],
  },
  "distributed-storage-gfs-s3-kafka-streams": {
    id: "distributed-storage-gfs-s3-kafka-streams",
    title: "Distributed Storage (GFS/S3) & Streaming (Kafka)",
    subtitle: "GFS/HDFS chunk masters, S3 object semantics, Kafka partitions/ISR & exactly-once",
    markdown: `### 1. GFS / HDFS Chunk-Based Architecture
- **Control vs Data Plane Split:** Single Master stores namespace + \`file -> chunk_handles\` metadata *in RAM* (backed by edit log + checkpoint). Clients talk to **Master once for metadata**, then stream **64–128 MiB chunks directly** from Chunkservers/DataNodes!
- **Large Chunk Size Trade-Off:** Tiny Master RAM footprint + persistent TCP reuse for big sequential scans; terrible for millions of tiny files (*small-file problem* starves Master RAM!).
- **Write Pipeline & Consistency:** Primary replica serializes concurrent appends into a chain (\`Client -> S1 -> S2 -> S3\`), achieving pipelined bandwidth. **Record Append** is *at-least-once* -> clients handle duplicates/padding with record checksums & unique IDs.
- **Replication:** Typically 3 replicas placed across racks (1 local rack, 2 remote rack) balancing durability against cross-rack bandwidth.

### 2. Cloud Object Storage (Amazon S3 / R2 / GCS)
- **Key-Value Immutable Blobs:** Flat namespace (\`bucket/prefix/key\`), **strong read-after-write consistency** (S3 since Dec 2020!), conditional writes (\`If-Match\` ETag / \`If-None-Match: *\` for lock-free single-writer coordination!).
- **No In-Place Random Writes:** Mutating 1 byte rewrites the whole object; multipart upload enables parallel GB+ uploads.
- **Quant / Data Lake Usage:** Store historical tick data / features in **Parquet** (columnar compression, predicate pushdown, row-group min/max stats) managed by **Apache Iceberg / Delta Lake** (ACID snapshots & schema evolution over S3!).

### 3. Apache Kafka Architecture (Partitioned Append-Only Log)
- **Core Concepts:** Topic split into $P$ ordered **Partitions** (parallelism unit = partition count!). Each message has a monotonic **Offset**. Retention is time/size-based (consumers pull at their own pace — **smart client, dumb broker**!).
- **Zero-Copy Delivery:** Broker stores sequential disk segments + sparse offset index and uses Linux **\`sendfile()\`** (page cache -> NIC DMA, zero user-space copy!).
- **Replication & ISR (In-Sync Replicas):**
  - Partition has 1 **Leader** + Followers; **ISR** = followers caught up within \`replica.lag.time.max.ms\`.
  - **HW (High Watermark):** Highest offset replicated to *all* ISR members — consumers only read up to HW (never uncommitted writes lost on failover!).
  - **Durability Tuning:**
    - \`acks=0\`: fire-and-forget (data loss possible).
    - \`acks=1\`: leader ack only (lost if leader dies pre-replication).
    - \`acks=all\` + \`min.insync.replicas=2\` (with RF=3): **strong durability**! (Disables unclean leader election!)
- **KRaft (No ZooKeeper):** Kafka uses internal Raft metadata quorum for faster controller failover and millions of partitions.

### 4. Consumer Groups, Ordering & Rebalancing
- Each partition is assigned to **at most 1 consumer** within a Consumer Group (scaling beyond $P$ leaves idle consumers!).
- **Ordering Guarantee:** Strictly **per-partition only** (key-hash routing puts all events for \`userId\`/\`symbol\` in the same partition — watch for **hot-key skew**!).
- **Rebalancing:** Eager (stop-the-world) vs **Cooperative Sticky** assignor (minimizes partition movement). Long message processing exceeding \`max.poll.interval.ms\` triggers spurious rebalance -> duplicate processing!

### 5. Delivery Semantics & Exactly-Once (EOS)
- **At-Most-Once:** Commit offset *before* processing (may lose on crash).
- **At-Least-Once:** Process, *then* commit offset (may duplicate on crash -> **make consumers idempotent**!).
- **Kafka Exactly-Once (EOS):** Combines **Idempotent Producer** (\`PID + sequence number\` deduplicates broker retries) + **Transactional API** (atomic multi-partition produce + consumer offset commit, with consumer \`isolation.level=read_committed\`). Note: EOS ends at the Kafka boundary — external DB sinks still need **idempotent upserts / transactional outbox**!`,
    references: [
      "Ghemawat, Gobioff & Leung — The Google File System (SOSP 2003)",
      "Kreps, Narkhede & Rao — Kafka: A Distributed Messaging System for Log Processing (2011)",
      "Apache Kafka Documentation — Exactly-Once Semantics & KRaft",
    ],
  },
  "scalable-system-design-caching-sharding": {
    id: "scalable-system-design-caching-sharding",
    title: "Scalable System Design, Caching, CDN & Sharding",
    subtitle: "Consistent hashing, Redis caching patterns, stampedes, CDNs & rate limiters",
    markdown: `### 1. Load Balancing, Horizontal Scaling & Stateless Tiers
- **Stateless App Servers** behind L4 (NLB/IPVS/Maglev — ultra fast, TCP pass-through) or L7 (Envoy/NGINX/ALB — TLS termination, path routing, gRPC load balancing, health checks).
- **Back-of-the-Envelope Anchor Numbers:**
  - $1\\text{M}$ req/day $\\approx 12$ QPS (peak $\\approx 3\\times$–$5\\times$).
  - $1\\text{B}$ rows $\\times 1\\text{ KB} = 1\\text{ TB}$.
  - Single PostgreSQL: ~5k–20k simple writes/s; Redis: ~100k ops/s per core; NVMe seq read: ~3–7 GB/s.

### 2. Consistent Hashing & Data Sharding
- **Why \`hash(key) % N\` Fails:** Adding/removing 1 node remaps **$(N-1)/N$ keys** -> catastrophic cache flush / data storm!
- **Consistent Hashing Ring:** Hash both nodes and keys onto $[0, 2^{32}-1]$. Adding 1 node moves only **$1/N$** keys!
  - **Virtual Nodes (vnodes, e.g. 100–200/node):** Prevents uneven load distribution & allows weighting heterogeneous hardware.
- **Sharding Strategies:**
  - *Range Sharding:* Great for range queries, suffers **hotspots** on monotonic IDs/timestamps!
  - *Hash Sharding:* Even spread, breaks cross-shard range scans & JOINs.
  - *Directory/Lookup Table:* Flexible tenant placement (celebrity/whale isolation), extra hop/SPOF.
  - *Cross-Shard Joins/Transactions:* Avoid via denormalization, co-location by shard key, or async Saga/eventual consistency (2PC hurts availability & latency).

### 3. Caching Patterns & Failure Modes
| Pattern | Read Flow | Write Flow | Trade-Off |
|---|---|---|---|
| **Cache-Aside (Lazy)** | Read cache; on miss load DB + populate | Write DB + **invalidate** cache (delete, not update!) | Resilient to cache failure; race window on miss |
| **Write-Through** | Read cache | Write cache + DB synchronously | Always warm & consistent; slower writes |
| **Write-Back (Behind)** | Read cache | Write cache, flush DB async in batches | Fastest writes; **data loss risk** on crash! |
| **Read-Through** | Cache library itself loads DB | Paired with write-through | Cleaner app code |

- **3 Classic Cache Disasters & Fixes:**
  1. **Cache Stampede / Thundering Herd:** Popular key expires -> 10k reqs hit DB at once. *Fix:* singleflight/request coalescing, mutex lease, or **probabilistic early expiration (XFetch)** + jittered TTLs!
  2. **Cache Penetration:** Queries for non-existent keys miss cache every time. *Fix:* cache short-TTL \`NULL\` sentinels + **Bloom Filter** in front!
  3. **Cache Avalanche:** Thousands of keys expire simultaneously or Redis restarts. *Fix:* random TTL jitter ($\\pm 15\\%$), HA replicas/Sentinel/Cluster, circuit breakers + stale-while-revalidate.
- **Why Delete Instead of Update on Write:** Two concurrent writers can update DB in order \`(A, B)\` but cache in order \`(B, A)\` leaving stale data forever; deleting forces clean reload!

### 4. CDNs, Anycast & Edge Caching
- **CDN Edge PoPs:** Serve static bundles, images, and cacheable API responses (\`Cache-Control: public, max-age=..., s-maxage=..., stale-while-revalidate\`) within tens of ms globally via BGP Anycast + Origin Shielding.
- **Cache Busting:** Content-hashed filenames (\`app.a1b2c3.js\`) for immutable 1-year caching; avoid caching personalized auth responses without \`Vary\` / \`private\`.

### 5. Rate Limiting Algorithms (Distributed)
| Algorithm | Burst Handling | Memory | Accuracy / Edge Case |
|---|---|---|---|
| **Token Bucket** | Allows controlled bursts (up to capacity) | $O(1)$ per key | Best default (API gateways, Stripe, AWS) |
| **Leaky Bucket** | Smooth constant drain rate | $O(1)$ / queue | Traffic shaping; adds queueing latency |
| **Fixed Window Counter** | **2× boundary spike bug!** | $O(1)$ | Simplest |
| **Sliding Window Log** | Exact | $O(N)$ timestamps | High RAM at high RPS |
| **Sliding Window Counter** | Smooth approx (weighted prev + cur) | $O(1)$ | Sweet spot for Redis Lua atomic counters |`,
    references: [
      "Alex Xu — System Design Interview Vol. 1 & 2",
      "Karger et al. — Consistent Hashing and Random Trees (STOC 1997)",
      "Martin Kleppmann — Designing Data-Intensive Applications (Ch. 6: Partitioning)",
    ],
  },
  "microservices-apis-idempotency-outbox": {
    id: "microservices-apis-idempotency-outbox",
    title: "APIs (REST/gRPC), Idempotency & Outbox Pattern",
    subtitle: "REST vs gRPC/Protobuf, idempotency keys, transactional outbox, CDC, sagas & resilience",
    markdown: `### 1. API Protocols Compared
| Protocol | Transport & Encoding | Schema / Contract | Streaming | Best Fit |
|---|---|---|---|---|
| **REST (JSON/HTTP)** | HTTP/1.1–3, text JSON | OpenAPI / JSON Schema | No (needs SSE/WS) | Public APIs, browsers, broad tooling |
| **gRPC (Protobuf)** | **HTTP/2** multiplexed, compact binary | Strict \`.proto\` (codegen!) | Client/Server/BiDi | Low-latency internal microservices |
| **GraphQL** | HTTP POST, JSON | Typed graph schema | Subscriptions | Complex client-driven aggregation (watch **N+1** -> DataLoader!) |

- **REST Pagination:** Never use deep \`OFFSET 100000\` (DB scans & discards 100k rows!) -> use **cursor/keyset pagination** (\`WHERE (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT 50\`)!
- **Protobuf Forward/Backward Compatibility:** Never reuse or renumber field tags; never change wire type; reserve deleted tag numbers with \`reserved\`.

### 2. Idempotency & Safe Retries
- **Why Retries Happen:** Network timeout leaves client unsure whether server committed! Retrying a payment/order without idempotency double-charges!
- **Idempotency Key Pattern:**
  1. Client generates UUID \`Idempotency-Key\` per logical intent and sends it in header.
  2. Server checks \`idempotency_keys\` table inside the **same ACID DB transaction** as the mutation (\`INSERT ... ON CONFLICT DO NOTHING\` / unique constraint!).
  3. Store status (\`in_progress\` / \`completed\` + serialized response + request payload hash!).
  4. Duplicate retry returns **stored exact response** (or \`409/422\` if same key reused with a *different* request body!).
- **HTTP Semantics:** \`GET\`, \`HEAD\`, \`PUT\`, \`DELETE\` are idempotent by RFC; \`POST\` requires explicit Idempotency-Key.

### 3. The Dual-Write Problem & Transactional Outbox Pattern
- **Broken Dual-Write:** Writing to Postgres *then* publishing to Kafka. If the app crashes between the two (or Kafka times out), DB committed while downstream never receives the event! (Publishing *before* DB commit fails in reverse!)
- **Transactional Outbox (Atomic Guaranteed Publish):**
  1. Begin **local DB transaction**.
  2. Update domain row (\`orders\`) **AND** insert event row into \`outbox\` table (\`id, aggregate_id, topic, payload, created_at\`).
  3. Commit transaction (both succeed or both roll back!).
  4. Relay publishes \`outbox\` rows to Kafka via either **polling publisher** (\`FOR UPDATE SKIP LOCKED\`) or **Debezium CDC** (tails Postgres WAL with near-zero DB query load!).
  5. Guarantees **at-least-once** delivery -> downstream consumers deduplicate by \`event.id\`!

### 4. Distributed Transactions: 2PC vs Saga Pattern
- **2PC (Two-Phase Commit):** Blocking protocol (coordinator crash leaves participants locked holding row locks!). Avoid across loosely coupled microservices.
- **Saga Pattern:** Sequence of local transactions with **compensating actions** on failure:
  - *Choreography* (events — simple for 2–3 steps, hard to trace at scale).
  - *Orchestration* (explicit state-machine coordinator — easy observability, retries, timeouts).
  - *No Isolation (ACD without I):* Guard against dirty reads using **semantic locks** (\`status = 'PENDING'\`) and commutative/idempotent compensations!

### 5. Resilience Patterns (Preventing Cascading Failures)
- **Timeouts + Jittered Exponential Backoff:** Always bound every downstream call; cap retries with **retry budgets** (otherwise retries amplify outages 10× -> *retry storm*!).
- **Circuit Breaker:** States \`Closed -> Open -> Half-Open\` — fail fast when downstream error rate spikes so caller threads/pools don't saturate.
- **Bulkheads & Load Shedding:** Separate thread/connection pools per dependency; shed excess low-priority traffic early with \`429\`/\`503\` + \`Retry-After\` (tail-latency protection, LIFO/CoDel queue dropping when overloaded!).
- **Dead-Letter Queue (DLQ):** Quarantine poison messages after max retries with full error metadata so partitions don't stall forever.`,
    references: [
      "Chris Richardson — Microservices Patterns (Transactional Outbox & Saga)",
      "Stripe Engineering — Designing Robust and Predictable APIs with Idempotency",
      "Marc Brooker — Exponential Backoff And Jitter (AWS Architecture Blog)",
    ],
  },
  "sql-joins-ctes-window-functions": {
    id: "sql-joins-ctes-window-functions",
    title: "SQL Joins, CTEs, Window Functions & Pivoting",
    subtitle: "Execution order, joins, NULL traps, recursive CTEs, window frames & as-of joins",
    markdown: `### 1. Logical Query Execution Order
Knowing logical order solves almost every SQL bug:
1. \`FROM\` & \`JOIN\` (+ \`ON\`)
2. \`WHERE\` (filters **rows** — cannot reference SELECT aliases or aggregates!)
3. \`GROUP BY\`
4. \`HAVING\` (filters **groups** after aggregation)
5. \`SELECT\` (expressions, window functions run here!)
6. \`DISTINCT\`
7. \`UNION / INTERSECT / EXCEPT\`
8. \`ORDER BY\` (can use SELECT aliases)
9. \`LIMIT / OFFSET\` (or \`FETCH FIRST\`)

### 2. Joins, Physical Join Algorithms & \`NULL\` Traps
- **Types:** \`INNER\`, \`LEFT/RIGHT OUTER\`, \`FULL OUTER\`, \`CROSS\`, **Self Join**.
- **Classic \`LEFT JOIN\` Trap:** Putting a filter on the *right* table inside \`WHERE r.status = 'open'\` **silently turns it into an \`INNER JOIN\`** (eliminating unmatched \`NULL\` rows!). Put right-table predicates in the **\`ON\`** clause!
- **Three-Valued Logic (\`TRUE\`, \`FALSE\`, \`UNKNOWN\`):**
  - \`x = NULL\` is always \`UNKNOWN\` (use \`IS NULL\` / \`IS DISTINCT FROM\`).
  - **\`NOT IN (subquery)\` Disaster:** If the subquery returns **even one \`NULL\`**, \`NOT IN\` evaluates to \`UNKNOWN\` for *every row* and returns **0 rows**! Always use **\`NOT EXISTS\`** (or filter \`IS NOT NULL\`)!
- **Physical Join Algorithms:**
  - *Nested Loop Join:* $O(N \\cdot M)$ (or $O(N \\log M)$ with index on inner table — best for small outer + indexed inner!).
  - *Hash Join:* $O(N + M)$ build hash table on smaller side, probe larger side — best for large unsorted equi-joins (watch memory spill to disk!).
  - *Sort-Merge Join:* $O(N \\log N + M \\log M)$ (or $O(N+M)$ if pre-sorted via index!) — supports inequality/range & **as-of** joins!

### 3. CTEs, Recursive CTEs & Grouping Extensions
- **CTEs (\`WITH\`):** Improve readability; check whether optimizer **materializes** vs **inlines** (Postgres 12+ inlines non-recursive single-ref CTEs unless \`AS MATERIALIZED\`).
- **Recursive CTE:** Anchor query \`UNION ALL\` recursive step referencing itself (trees, org charts, graph reachability — always add cycle guard / max depth!).
- **\`GROUPING SETS\`, \`ROLLUP\`, \`CUBE\`:** Compute subtotals + grand totals in a single scan (replaces multiple \`UNION ALL\` scans).
- **Conditional Aggregation / Pivoting:** \`SUM(CASE WHEN side = 'B' THEN qty ELSE 0 END) AS buy_qty\` or Postgres \`FILTER (WHERE ...)\`.

### 4. Window Functions & Frame Clauses
- **Ranking:**
  - \`ROW_NUMBER()\`: unique sequential \`1, 2, 3, 4\`.
  - \`RANK()\`: ties share rank with gaps \`1, 1, 3, 4\`.
  - \`DENSE_RANK()\`: ties share rank, no gaps \`1, 1, 2, 3\`.
  - \`NTILE(4)\`, \`PERCENT_RANK()\`, \`CUME_DIST()\`.
- **Navigation / Value:** \`LAG(col, k, default)\`, \`LEAD(col, k, default)\`, \`FIRST_VALUE\`, \`LAST_VALUE\`.
- **CRITICAL FRAME DEFAULT GOTCHA:**
  Whenever \`ORDER BY\` is present inside \`OVER (...)\`, the default frame is:
  **\`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\`**!
  1. **\`LAST_VALUE(x)\` Trap:** Returns the *current row* (or peer tie group) instead of partition's final row unless you specify \`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING\`!
  2. **\`RANGE\` vs \`ROWS\`:** \`RANGE\` groups *peer ties* on the ORDER BY column (and supports time intervals like \`INTERVAL '5 minutes' PRECEDING\`); \`ROWS\` counts physical rows!
  3. **Rolling VWAP / Moving Avg:** \`SUM(px * qty) OVER w / NULLIF(SUM(qty) OVER w, 0)\` with \`WINDOW w AS (PARTITION BY sym ORDER BY ts ROWS BETWEEN 19 PRECEDING AND CURRENT ROW)\`.

### 5. Quant Time-Series Patterns: Gaps-and-Islands & As-Of Joins
- **Gaps & Islands (consecutive streaks):** Compute \`grp = row_num - seq_num\` (or \`date - ROW_NUMBER() * INTERVAL '1 day'\`) -> identical \`grp\` marks each contiguous streak!
- **Top-N Per Group:** \`ROW_NUMBER() OVER (PARTITION BY grp ORDER BY val DESC) AS rn\` then filter \`WHERE rn <= k\`.
- **As-Of Join (match each trade to latest prior quote \`quote.ts <= trade.ts\`):**
  - Native \`ASOF JOIN\` in DuckDB / ClickHouse / kdb+ (\`aj\`) / Polars \`join_asof\`!
  - In PostgreSQL: \`LEFT JOIN LATERAL (SELECT q.* FROM quotes q WHERE q.sym = t.sym AND q.ts <= t.ts ORDER BY q.ts DESC LIMIT 1) q ON TRUE\` backed by composite index \`(sym, ts DESC)\`!`,
    references: [
      "PostgreSQL Official Docs — Window Functions, CTEs & Query Planning",
      "Markus Winand — SQL Performance Explained (use-the-index-luke.com)",
      "DuckDB / Polars Documentation — ASOF Joins & Vectorized SQL Execution",
    ],
  },
  "database-internals-btree-lsm-mvcc": {
    id: "database-internals-btree-lsm-mvcc",
    title: "Database Internals (B+ Trees, LSM, MVCC & Tuning)",
    subtitle: "B+ Trees vs LSM-Trees/Bloom filters, WAL/ARIES, MVCC isolation anomalies & write skew",
    markdown: `### 1. Storage Engines: B+ Tree vs LSM-Tree (RUM Conjecture)
| Dimension | **B+ Tree** (Postgres, InnoDB, SQLite) | **LSM-Tree** (RocksDB, Cassandra, LevelDB) |
|---|---|---|
| **Updates** | In-place 8–16 KiB page overwrite + WAL | Append-only sequential **MemTable -> SSTables** + compaction |
| **Write Throughput** | Lower (random page I/O + split locks) | **Very High** (sequential appends!) |
| **Read Latency** | **Predictable** ($O(\\log_B N)$, 3–4 hops; range scans fast!) | Needs checking MemTable + multiple SSTable levels (Bloom filters!) |
| **Space Amplification** | Higher (fragmentation ~30–50% fill factor) | Lower after compaction (tombstones consume temporarily) |
| **Write Amplification** | Moderate (full-page writes after ckpt) | High (repeated compaction rewrites unless tiered) |

- **B+ Tree Specifics:** Only **leaf nodes** store data/row pointers and are linked doubly for fast range scans; internal nodes hold pure separator keys (high fanout $B \\approx 500\\text{–}1000 \\implies$ 1B rows fit in **3–4 levels**!). **Clustered Index (InnoDB)** embeds full rows in PK leaves (secondary indexes store PK -> extra lookup!); **Heap + Index (Postgres)** stores physical \`ctid\` tuple pointers in all indexes (secondary update churn mitigated by HOT updates).
- **LSM-Tree Specifics:**
  - *Write path:* Append to **WAL** -> insert into sorted in-memory **MemTable** (skip list/RB-tree) -> when full, flush immutable **SSTable** sorted file with block index + **Bloom Filter** (rejects absent keys with ~1% FP rate, avoiding disk reads!).
  - *Delete:* Writes a **tombstone** marker (space only reclaimed at bottommost compaction!).
  - *Compaction:* **Size-Tiered** (lower write amp, high space amp & read amp — Cassandra) vs **Leveled** (bounded 10× size ratios per level, lower space/read amp, higher write amp — RocksDB).

### 2. Durability, WAL & Crash Recovery (ARIES)
- **Write-Ahead Logging (WAL):** Log record *must* be \`fsync()\`'d to durable storage **before** dirty buffer-pool pages overwrite disk (*STEAL / NO-FORCE* policy!).
- **ARIES 3 Recovery Phases:** (1) **Analysis** (find active txns + dirty pages since last checkpoint), (2) **Redo** (repeat history forward from \`RedoLSN\`), (3) **Undo** (roll back uncommitted txns in reverse LSN order writing CLRs).
- **Group Commit:** Batch multiple concurrent transactions' WAL records into a single \`fsync()\` call!

### 3. MVCC (Multi-Version Concurrency Control) & Isolation Levels
- **Core Idea:** Writers never block readers; readers never block writers! Each row carries version metadata (\`xmin\`/\`xmax\` in Postgres, undo log chain in InnoDB).
- **Vacuum / GC Cost:** Postgres stores old versions in the heap (requires \`VACUUM\` to prevent table bloat & **32-bit XID wraparound**!).
- **ANSI SQL Isolation Levels & Real Anomalies:**
| Isolation Level | Dirty Read | Non-Repeatable Read | Phantom Read | **Write Skew** | Lost Update |
|---|---|---|---|---|---|
| **Read Uncommitted** | Possible | Possible | Possible | Possible | Possible |
| **Read Committed** | No | Possible | Possible | Possible | Possible |
| **Repeatable Read / Snapshot** | No | No | Prevented in PG MVCC! | **POSSIBLE!** | Prevented in PG! |
| **Serializable (SSI / 2PL)** | No | No | No | **No** | **No** |

- **Classic Interview Question — Write Skew (under Snapshot Isolation):**
  Two doctors are on-call (invariant: $\\ge 1$ must stay on-call). T1 reads count=2 and sets Alice off-call; concurrently T2 reads count=2 and sets Bob off-call. Disjoint rows -> **no write-write conflict**, BOTH commit, leaving **0 doctors on call**!
  - *Fixes:* (1) **\`SELECT ... FOR UPDATE\`** (pessimistic row lock on the checked rows), (2) **Materializing conflicts** (lock a parent shift row), or (3) **Serializable Snapshot Isolation (SSI)** (tracks rw-antidependency cycles, aborts & retries on conflict!).

### 4. Indexing & Query Tuning Rules
- **Composite Index Leftmost Prefix Rule:** Index on \`(a, b, c)\` accelerates \`a\`, \`(a,b)\`, \`(a,b,c)\` — **not** \`b\` or \`c\` alone! Put **equality** predicates before **range** predicates (\`a = 1 AND b > 5\`!).
- **Covering Index (\`INCLUDE\`):** Index-only scan satisfies query straight from B+ leaf without heap lookup (watch Postgres Visibility Map!).
- **Sargability:** Wrapping an indexed column in a function (\`WHERE LOWER(email) = ...\`, \`WHERE DATE(ts) = ...\`) **disables B+ index lookup** — rewrite as range or create functional index!
- **Cardinality & \`EXPLAIN ANALYZE\`:** Always verify actual vs estimated rows, Seq Scan vs Index Scan, Buffers hit/read, and temp disk spills (\`work_mem\`).`,
    references: [
      "Alex Petrov — Database Internals (O'Reilly, 2019)",
      "Martin Kleppmann — Designing Data-Intensive Applications (Ch. 3 & Ch. 7)",
      "Mohan et al. — ARIES: A Transaction Recovery Method (TODS 1992)",
    ],
  },
};
