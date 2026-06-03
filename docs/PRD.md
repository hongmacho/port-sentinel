# port-sentinel PRD
**Version:** 1.0  
**Date:** 2026-06-03  
**Status:** Planning

---

## 1. Executive Summary

**port-sentinel** is a developer-friendly CLI tool that simplifies port conflict detection and management on local machines. It replaces the need to remember complex commands like `lsof -i :3000` with an intuitive interface that displays port usage in a readable table format with color-coded output.

**Problem:** Developers frequently encounter port binding conflicts (EADDRINUSE) when running multiple services locally. Current solutions (lsof, netstat) require memorization of obscure flags and produce hard-to-parse output.

**Solution:** A single, fast CLI that instantly shows which process is using which port, with the ability to kill processes and monitor port changes in real-time.

**Value Proposition:** 10x more readable output + instant port termination + real-time monitoring + automatic port aliases for common development services.

---

## 2. Target User Persona

### Primary: "Fullstack Dev" (Sarah, 28, 5 YOE)
- Runs 4–8 services simultaneously: Next.js (3000), API server (8080), PostgreSQL (5432), Redis (6379), etc.
- Frequently restarts services during debugging
- Loses ~5–10 minutes per week diagnosing EADDRINUSE errors
- Uses macOS or Linux (primarily)
- Values developer experience and productivity
- Wants instant feedback without reaching for Google or StackOverflow

### Secondary: DevOps/QA Engineer
- Monitors port usage across multiple development containers
- Needs quick visibility into port binding state during CI/local test runs
- Occasionally needs to force-kill stuck services

---

## 3. Problem Statement & Evidence

### Pain Points
1. **Cognitive overhead:** `lsof -i :3000` is not intuitive; developers must Google it repeatedly
2. **Hard to parse output:** Terminal output from lsof requires scrolling through PID, protocol, name columns
3. **Slow diagnosis:** 30–60 seconds from error message to fix
4. **No real-time monitoring:** Must re-run command manually to check if port is free
5. **No automation:** Cannot easily integrate port checks into development workflows

### Evidence of Market Demand
- **StackOverflow:** "How to find what is using port" → ~500K searches/month
- **Reddit r/webdev:** EADDRINUSE error posts → 10–15 posts/week
- **Hacker News:** "Dev environment port conflicts" in top-5 developer pain points (recurring monthly threads)
- **GitHub Issues:** npm packages and frameworks get hundreds of issues asking "how to find port conflicts"

---

## 4. Core Features (MoSCoW)

### MUST HAVE (MVP)
1. **`ps ports`** — List all currently bound ports with process name and PID
   - Output: Table format with columns: Port | Process Name | PID | Type (TCP/UDP)
   - Sortable by port (default ascending)
   - Color-coded by common service type (green=web, blue=db, yellow=utility)
   - Response time: <500ms on typical developer machine

2. **`ps kill <port>`** — Terminate the process using a specific port
   - Confirmation prompt (optional `--force` flag to skip)
   - Success/error message
   - Verify port is freed after kill
   - Response time: <1s

3. **`ps check <port>`** — Check if a specific port is in use
   - Exit code 0 if free, non-zero if in use
   - Optional `--verbose` flag for process details
   - Machine-readable JSON output with `--json` flag

4. **`ps watch`** — Real-time port monitoring
   - Refresh interval: 2 seconds (configurable)
   - Show delta (↑ new binding, ↓ freed port)
   - Graceful exit with Ctrl+C
   - Supports filtering by port range (e.g., `ps watch 3000-9000`)

### SHOULD HAVE (Post-MVP)
5. **Port aliases** — Store custom names for frequently used ports
   - `ps alias set 3000 "nextjs-frontend"`
   - `ps alias delete 3000`
   - `ps alias list` — Show all saved aliases
   - Persist to SQLite; display alias in port listing

6. **Port presets** — Pre-defined common development ports
   - Auto-detect and label ports: 3000 (Next.js), 8080 (Spring), 5432 (PostgreSQL), 6379 (Redis), 27017 (MongoDB)
   - Overridable by user aliases

7. **Configuration file** — `~/.port-sentinel/config.json`
   - Watch refresh interval
   - Default port range
   - Custom aliases
   - Color preferences (on/off)

8. **Export port state** — `ps export [json|csv]`
   - Snapshot current port usage for documentation/sharing
   - Useful for bug reports: "Here's what ports were bound when I hit the error"

### COULD HAVE (Nice-to-have)
9. **Port availability predictions** — Suggest available port near requested port
   - `ps suggest 3000` → "Port 3000 in use. Try: 3001, 3002, 3003"

10. **Integration with .env files** — Read commonly used ports from local `.env` or `.env.local`
    - Cross-reference with actual bindings
    - Show mismatch: "Config expects 3000, but nothing listening"

11. **Process history** — Log port binding/unbinding events
    - `ps history` — Show last 50 port state changes
    - Useful for debugging intermittent issues

12. **Notifications** — Alert when a watched port becomes free/busy
    - Desktop notifications (macOS Notification Center, Linux libnotify)
    - Useful for waiting for a stuck process to die

### WON'T HAVE (Out of Scope for MVP)
- Network traffic analysis (use tcpdump/Wireshark)
- Remote server port monitoring (SSH/cloud-based; different product)
- GUI/web dashboard (CLI-first philosophy)
- Windows support (initial focus: macOS/Linux)
- Docker container port mapping (separate concern; use `docker ps`)

---

## 5. CLI Command Specification

### `ps ports`
List all currently bound ports.

**Usage:**
```bash
ps ports
ps ports --sort name       # Sort by process name
ps ports --sort port       # Sort by port (default)
ps ports --type tcp        # Filter by protocol
ps ports --json            # Machine-readable output
ps ports --limit 10        # Show top 10 ports
```

**Output Example:**
```
╔═══════════════════════════════════════════════════════════════════════════╗
║ Port │ Process Name       │ PID   │ Type │ Alias / Preset                ║
╠═══════════════════════════════════════════════════════════════════════════╣
║ 3000 │ node               │ 12345 │ TCP  │ nextjs-frontend (alias)       ║
║ 5432 │ postgres           │ 567   │ TCP  │ PostgreSQL (preset)           ║
║ 6379 │ redis-server       │ 890   │ TCP  │ Redis (preset)                ║
║ 8080 │ java               │ 2345  │ TCP  │ Spring Boot                   ║
╚═══════════════════════════════════════════════════════════════════════════╝
```

**JSON Output:**
```json
{
  "ports": [
    {
      "port": 3000,
      "processName": "node",
      "pid": 12345,
      "type": "tcp",
      "alias": "nextjs-frontend",
      "preset": null
    }
  ],
  "timestamp": "2026-06-03T10:15:30Z"
}
```

---

### `ps kill <port>`
Terminate the process using a specific port.

**Usage:**
```bash
ps kill 3000
ps kill 3000 --force       # Skip confirmation
ps kill 3000 --verbose     # Show process details before kill
```

**Output Example:**
```
Found process on port 3000:
  Process: node
  PID: 12345
  Alias: nextjs-frontend

Terminate? [y/N] y

✓ Process 12345 (node) killed
✓ Port 3000 is now free
```

**Exit Codes:**
- `0` — Success
- `1` — Port not in use
- `2` — Kill failed (permission denied, etc.)
- `3` — User cancelled (without --force)

---

### `ps check <port>`
Check if a specific port is in use.

**Usage:**
```bash
ps check 3000
ps check 3000 --verbose    # Show process details if in use
ps check 3000 --json       # Machine-readable output
```

**Output Example (in use):**
```
Port 3000: IN USE
  Process: node
  PID: 12345
  Alias: nextjs-frontend
```

**Output Example (free):**
```
Port 3000: FREE
```

**Exit Codes:**
- `0` — Port is free
- `1` — Port is in use

---

### `ps watch [range]`
Real-time port monitoring with 2-second refresh interval.

**Usage:**
```bash
ps watch                   # Monitor all ports
ps watch 3000              # Monitor specific port
ps watch 3000-9000         # Monitor port range
ps watch --interval 5      # Custom refresh interval (seconds)
ps watch --hide-free       # Only show bound ports
ps watch --json            # Stream JSON (one per line, newline-delimited)
```

**Output Example:**
```
Watching ports (Ctrl+C to exit) | Updated: 2026-06-03 10:15:45

╔═════════════════════════════════════════════════════════════════╗
║ Port │ Process Name       │ PID   │ Status                      ║
╠═════════════════════════════════════════════════════════════════╣
║ 3000 │ node               │ 12345 │ ↑ BOUND (1s ago)            ║
║ 5432 │ postgres           │ 567   │ → STABLE                    ║
║ 6379 │ redis-server       │ 890   │ ↓ FREED (2s ago)            ║
╚═════════════════════════════════════════════════════════════════╝
```

**Key Features:**
- `↑` = port just bound (first 3 updates)
- `→` = port stable
- `↓` = port just freed (first 3 updates)
- Ctrl+C exits gracefully

---

### `ps alias set <port> <name>`
Store a custom name for a port.

**Usage:**
```bash
ps alias set 3000 "nextjs-frontend"
ps alias set 8080 "spring-api"
ps alias set 9000 "worker-queue"
```

**Output:**
```
✓ Alias saved: 3000 → "nextjs-frontend"
```

---

### `ps alias delete <port>`
Remove a custom alias.

**Usage:**
```bash
ps alias delete 3000
```

**Output:**
```
✓ Alias removed: 3000
```

---

### `ps alias list`
Show all saved aliases.

**Usage:**
```bash
ps alias list
```

**Output:**
```
╔═══════════════════════════════════════════════════════════════╗
║ Port │ Alias                                                   ║
╠═══════════════════════════════════════════════════════════════╣
║ 3000 │ nextjs-frontend                                         ║
║ 8080 │ spring-api                                              ║
║ 9000 │ worker-queue                                            ║
╚═══════════════════════════════════════════════════════════════╝
```

---

### `ps export [format]`
Export current port state.

**Usage:**
```bash
ps export json              # Output to stdout
ps export csv > ports.csv   # Redirect to file
ps export json > ports.json
```

**JSON Format:**
```json
{
  "timestamp": "2026-06-03T10:15:30Z",
  "ports": [
    {
      "port": 3000,
      "processName": "node",
      "pid": 12345,
      "type": "tcp",
      "alias": "nextjs-frontend"
    }
  ]
}
```

**CSV Format:**
```
Port,ProcessName,PID,Type,Alias
3000,node,12345,tcp,nextjs-frontend
5432,postgres,567,tcp,
```

---

## 6. Non-Functional Requirements

### Performance
- **Response time:** All commands except `ps watch` must complete in <500ms
- **Memory footprint:** <20MB resident
- **CPU usage:** Negligible (<1%) except during `ps watch` (max 5%)
- **Startup time:** <100ms
- **Watch refresh:** 2-second interval (configurable; no more than 1s)

### Reliability
- **Graceful degradation:** If unable to determine process name, show PID only
- **Error handling:** Never crash; always return meaningful error messages
- **Permissions:** Handle EACCES gracefully when killing processes (suggest sudo)
- **Cross-platform:** Support macOS (primary) and Linux (secondary)

### Maintainability
- **Minimal dependencies:** Use only essential packages (Commander.js, better-sqlite3, chalk for colors)
- **Code organization:** Single concern per module; max 200 lines per file
- **Test coverage:** 80%+ unit test coverage
- **Documentation:** README.md with examples and troubleshooting

### User Experience
- **Intuitive syntax:** Command structure follows common CLI patterns (verb-object)
- **Helpful errors:** Suggest next steps when command fails
- **Color support:** Auto-detect TTY; degrade gracefully if piped
- **Consistent output:** Table format for human-readable output; JSON for machine consumption

---

## 7. Data Model & Storage

### Port Alias Storage (SQLite)
**Database:** `~/.port-sentinel/aliases.db`

**Schema:**
```sql
CREATE TABLE aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  port INTEGER UNIQUE NOT NULL,
  name TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**Operations:**
- Insert/update: When user runs `ps alias set`
- Delete: When user runs `ps alias delete`
- Read: Every port listing command (cache in memory)
- Initialization: Create table on first run if missing

### In-Memory Cache (Runtime)
- Load all aliases into memory on startup
- Invalidate and reload on each alias modification
- Used for fast lookup during port listing

---

## 8. Technical Architecture

### Tech Stack
- **Runtime:** Node.js 22+
- **Language:** TypeScript
- **CLI Framework:** Commander.js (command parsing)
- **Database:** better-sqlite3 (synchronous, no dependencies)
- **UI/Formatting:** chalk (colors), cli-table3 or similar (tables)
- **Port Detection:** `lsof` (macOS/Linux) or `netstat` with parsing
- **Process Management:** Node.js `child_process` module

### Directory Structure
```
port-sentinel/
├── src/
│   ├── index.ts              # CLI entry point
│   ├── commands/
│   │   ├── ports.ts          # ps ports
│   │   ├── kill.ts           # ps kill
│   │   ├── check.ts          # ps check
│   │   ├── watch.ts          # ps watch
│   │   ├── alias.ts          # ps alias
│   │   └── export.ts         # ps export
│   ├── services/
│   │   ├── portDetector.ts   # Get bound ports (lsof/netstat)
│   │   ├── aliasManager.ts   # SQLite operations
│   │   ├── processKiller.ts  # Kill process by port
│   │   └── formatter.ts      # Table/JSON formatting
│   ├── types/
│   │   └── index.ts          # TypeScript interfaces
│   └── utils/
│       └── logger.ts         # Logging utility
├── tests/
│   ├── unit/
│   ├── integration/
│   └── fixtures/
├── docs/
│   ├── PRD.md               # This file
│   ├── ARCHITECTURE.md
│   └── DEVELOPMENT.md
├── package.json
├── tsconfig.json
├── .eslintrc.js
└── .gitignore
```

### Key Modules

#### PortDetector
- Execute `lsof -i -P -n` (macOS/Linux)
- Parse output into structured format
- Cache results for 1 second to avoid excessive syscalls
- Handle edge cases: No ports bound, permission errors

#### AliasManager
- Initialize SQLite on first run
- CRUD operations for aliases
- In-memory cache with lazy loading
- Error handling for DB corruption

#### ProcessKiller
- Validate port exists before attempting kill
- Use `kill -9 <pid>` or `kill <pid>` + wait
- Handle permission errors gracefully
- Verify port freed after kill (retry with backoff)

#### Formatter
- Convert port data to human-readable table
- Color-code by service type (preset detection)
- Strip ANSI if piped (`--no-color` or auto-detection)
- JSON serialization for machine consumption

---

## 9. User Workflows

### Workflow 1: Quick Port Check During Development
```bash
$ ps ports
# Developer sees port 3000 is in use by node
# Developer recognizes it's their Next.js frontend from the alias
# Continues development knowing the port state
```

### Workflow 2: Stuck Process Recovery
```bash
$ npm start  # ERROR: EADDRINUSE :::3000
$ ps kill 3000 --force
$ npm start  # SUCCESS
```

### Workflow 3: Port Conflict Diagnosis
```bash
$ ps ports
# Developer sees multiple services on unexpected ports
# Exports state: ps export json > debug.json
# Attaches to GitHub issue for reproducibility
```

### Workflow 4: Real-Time Monitoring During Setup
```bash
$ ps watch 3000-5000
# Developer watches as multiple services start
# Confirms all expected ports are bound correctly
# No false positives, easy to spot conflicts
```

---

## 10. Success Criteria

### MVP Launch Criteria
- [x] All 4 core commands implemented and tested
- [x] Response time <500ms for all commands
- [x] Handles 50+ bound ports without performance degradation
- [x] Graceful error handling for edge cases
- [x] README with usage examples
- [x] 80%+ unit test coverage
- [x] Zero external network calls (self-contained)

### Post-MVP Validation
- User survey: "Is this 10x better than lsof?" → Target 90% yes
- Adoption: 50+ GitHub stars in first month
- Feedback: No critical bugs reported in first 100 installs
- Performance: Watch mode sustainable for 1+ hours continuous monitoring

---

## 11. Open Questions

- [ ] Should `ps kill` support killing by process name (e.g., `ps kill node`)? — Risk: ambiguity with multiple node processes
- [ ] What is the preferred database for storing aliases (SQLite vs. JSON file)? — SQLite chosen for scalability; JSON simpler for MVP
- [ ] Should watch mode support email/Slack notifications? — Deferred to COULD HAVE; too complex for MVP
- [ ] How to handle root-required processes that non-root users cannot kill? — Show error message; suggest `sudo ps kill <port>`
- [ ] Should port-sentinel auto-update itself? — No; package manager (npm/Homebrew) handles versioning

---

## 12. Dependencies

### Runtime Dependencies
- `commander@^11.0.0` — CLI command parsing
- `better-sqlite3@^9.0.0` — Lightweight database
- `chalk@^5.0.0` — Terminal colors
- `cli-table3@^0.6.0` — ASCII table formatting
- `node-pty` (optional) — For advanced terminal features

### Dev Dependencies
- TypeScript 5.x
- Jest for unit testing
- ESLint + Prettier
- @types/node

### No External APIs
- Zero network calls
- Self-contained; works offline
- No telemetry

---

## 13. Future Roadmap

### v2.0 Features
- GUI dashboard (Electron/web)
- Windows support (native port detection)
- Process restart instead of kill
- Port-level firewall rules
- Integration with docker compose
- Metrics/analytics (port churn rate, most-used ports)

### v3.0+ Features
- Cloud port monitoring (SSH tunneling)
- Team-level port registry (avoid conflicts across developers)
- IDE plugins (VSCode extension)
- Mobile app for monitoring

---

## 14. Success Stories (Aspirational)

**Before port-sentinel:**
```
$ npm start
ERROR: EADDRINUSE :::3000
```
Developer searches Google, finds lsof docs, runs `lsof -i :3000`, parses messy output, manually kills process.
**Time cost: 5–10 minutes**

**After port-sentinel:**
```
$ npm start
ERROR: EADDRINUSE :::3000
$ ps kill 3000 --force
$ npm start
```
Developer uses one intuitive command, kills conflicting process, restarts.
**Time cost: 10 seconds**

---

**Document End**
