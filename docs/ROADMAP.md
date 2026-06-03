# port-sentinel Development Roadmap

**Project:** port-sentinel  
**Version:** 1.0 MVP  
**Start Date:** 2026-06-03  
**Target Launch:** 2026-07-15  
**Status:** Active Planning

---

## Overview

This roadmap translates the PRD into a 5-sprint implementation plan with detailed file structures, module designs, database schemas, and technical rationale. The goal is to ship a reliable, user-friendly CLI tool for port conflict detection and management.

**Core Stack:**
- **Runtime:** Node.js 22+
- **Language:** TypeScript 5.x
- **CLI Framework:** Commander.js 11.x
- **Database:** better-sqlite3 9.x
- **UI:** chalk 5.x + cli-table3 0.6.x

---

## Directory Structure

```
port-sentinel/
├── src/
│   ├── index.ts                    # CLI entry point, Commander app initialization
│   ├── commands/
│   │   ├── ports.ts                # Command: ps ports (list all bound ports)
│   │   ├── kill.ts                 # Command: ps kill <port> (terminate process)
│   │   ├── check.ts                # Command: ps check <port> (check if in use)
│   │   ├── watch.ts                # Command: ps watch [range] (real-time monitoring)
│   │   ├── alias/
│   │   │   ├── set.ts              # Command: ps alias set <port> <name>
│   │   │   ├── delete.ts           # Command: ps alias delete <port>
│   │   │   └── list.ts             # Command: ps alias list
│   │   └── export.ts               # Command: ps export [json|csv]
│   ├── services/
│   │   ├── portDetector.ts         # Core: Detect bound ports via lsof/netstat
│   │   ├── aliasManager.ts         # Core: CRUD for SQLite alias storage
│   │   ├── processKiller.ts        # Core: Terminate process by port
│   │   ├── formatter.ts            # Core: Format output (tables, JSON, CSV)
│   │   └── cache.ts                # Utility: In-memory caching for aliases
│   ├── types/
│   │   └── index.ts                # TypeScript interfaces & enums
│   ├── utils/
│   │   ├── logger.ts               # Logging: Info, warn, error with colors
│   │   ├── db.ts                   # Database: SQLite initialization & connection
│   │   └── constants.ts            # Constants: Presets, colors, DB paths
│   └── middleware/
│       └── errorHandler.ts         # Global error handling & formatting
├── tests/
│   ├── unit/
│   │   ├── portDetector.test.ts
│   │   ├── aliasManager.test.ts
│   │   ├── processKiller.test.ts
│   │   ├── formatter.test.ts
│   │   └── cache.test.ts
│   ├── integration/
│   │   ├── commands.test.ts        # End-to-end command tests
│   │   └── workflow.test.ts        # Real-world scenario tests
│   └── fixtures/
│       ├── mock-ports.json         # Mock lsof output
│       └── test-aliases.db         # Test database snapshot
├── docs/
│   ├── PRD.md                      # Product requirements (provided)
│   ├── ROADMAP.md                  # This file
│   ├── ARCHITECTURE.md             # Technical deep-dive
│   ├── DEVELOPMENT.md              # Developer setup & contribution guide
│   └── TROUBLESHOOTING.md          # Common issues & solutions
├── .github/
│   └── workflows/
│       ├── test.yml                # CI: Run tests on push/PR
│       ├── release.yml             # CI: Build & publish to npm
│       └── lint.yml                # CI: ESLint + Prettier checks
├── package.json
├── tsconfig.json
├── .eslintrc.js
├── .prettierrc.json
├── jest.config.js
├── .gitignore
└── README.md                       # User-facing documentation

```

---

## Database Schema

### SQLite Database: `~/.port-sentinel/aliases.db`

```sql
-- Main table for port aliases
CREATE TABLE aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  port INTEGER UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast lookups by port
CREATE UNIQUE INDEX idx_aliases_port ON aliases(port);

-- Metadata table for schema versioning
CREATE TABLE metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Sample data: INSERT INTO metadata VALUES ('schema_version', '1.0.0', datetime('now'));
```

**Operations:**
- **Create (Set Alias):** INSERT OR REPLACE
- **Read (List Aliases):** SELECT * (cached in memory)
- **Update (Modify Alias):** UPDATE aliases SET name=?, updated_at=CURRENT_TIMESTAMP
- **Delete (Remove Alias):** DELETE FROM aliases WHERE port=?

**Initialization:**
- Database created on first run if missing
- Located at: `${HOME}/.port-sentinel/aliases.db`
- Permissions: User-only (0o600)

---

## Core Module Design

### 1. PortDetector (`src/services/portDetector.ts`)

**Responsibility:** Discover all bound ports and associated processes.

**Key Functions:**
```typescript
interface BoundPort {
  port: number;
  pid: number;
  processName: string;
  type: 'tcp' | 'udp';
  user: string;
  createdAt: number; // timestamp for watch mode delta detection
}

// Main function: Get all bound ports
async function detectBoundPorts(): Promise<BoundPort[]>

// Filtered detection
async function detectPortsByRange(min: number, max: number): Promise<BoundPort[]>

// Check specific port
async function isPortInUse(port: number): Promise<BoundPort | null>
```

**Implementation Strategy:**
- Use `lsof -i -P -n` on macOS/Linux (native binary, no dependencies)
- Parse output regex: `^(\w+)\s+(\d+)\s+(\w+)\s+\d+u\s+IPv[46]\s+\d+\.\d+\.\d+\.\d+:(\d+)`
- Cache results for 1 second (debounce syscalls)
- Graceful fallback if lsof unavailable (show error, suggest install)
- Exclude system ports (<1024) unless explicitly requested

**Error Handling:**
- EACCES: "Permission denied; some ports hidden. Try: sudo ps ports"
- ENOENT (lsof not found): "lsof not installed. Install: brew install lsof"
- Malformed output: Log to stderr, return partial results

**Performance:**
- Target: <200ms for typical developer machine
- Cache: 1-second TTL for repeated calls
- Concurrency: Avoid multiple lsof calls in flight

---

### 2. AliasManager (`src/services/aliasManager.ts`)

**Responsibility:** CRUD operations for port aliases with SQLite persistence.

**Key Functions:**
```typescript
interface Alias {
  port: number;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Initialization
async function initialize(): Promise<void>

// CRUD operations
async function setAlias(port: number, name: string): Promise<void>
async function deleteAlias(port: number): Promise<void>
async function getAllAliases(): Promise<Map<number, string>>
async function getAlias(port: number): Promise<string | null>
```

**Implementation Strategy:**
- Use `better-sqlite3` for synchronous operations (no connection pooling needed)
- Initialize database in `~/.port-sentinel/` on first run
- Load all aliases into memory cache on startup (small dataset, <10KB typical)
- Invalidate cache on every mutation
- Use transactions for atomic updates

**Error Handling:**
- DB corruption: Rename corrupted file, reinitialize from scratch
- Permission errors: Log error, suggest chmod
- Disk full: Show error "Cannot write to ~/.port-sentinel"

**Performance:**
- Memory: <1MB for 1000s of aliases
- Startup: <50ms to load aliases
- Write: <100ms per operation

---

### 3. ProcessKiller (`src/services/processKiller.ts`)

**Responsibility:** Safely terminate process using a specific port.

**Key Functions:**
```typescript
interface KillResult {
  success: boolean;
  pid: number;
  processName: string;
  message: string;
  error?: string;
}

// Kill process on port
async function killPortProcess(
  port: number,
  options?: { force?: boolean; timeout?: number }
): Promise<KillResult>

// Verify port freed
async function isPortFreed(port: number, timeout?: number): Promise<boolean>
```

**Implementation Strategy:**
1. Detect process on port (call PortDetector)
2. Attempt graceful kill: `kill -TERM <pid>`, wait 2s
3. If still running: `kill -KILL <pid>` (force)
4. Poll PortDetector in 100ms intervals to verify port freed
5. Timeout after 5 seconds, return error if still bound

**Error Handling:**
- ESRCH (Process not found): "Port process already exited"
- EACCES (Permission denied): "Cannot kill process; try: sudo ps kill <port>"
- Process already dead: Return success
- Timeout: Return error "Process refused to terminate"

**Safety Measures:**
- Require confirmation prompt unless `--force` flag
- Show process details (PID, name) before kill
- Verify port freed after kill (avoid orphaned processes)
- Never allow killing system processes (PID < 100)

**Performance:**
- Kill latency: <1s typical
- Verification: <500ms with polling

---

### 4. Formatter (`src/services/formatter.ts`)

**Responsibility:** Convert port data into human-readable tables, JSON, and CSV.

**Key Functions:**
```typescript
interface FormattedOutput {
  table?: string;      // ASCII table with colors
  json?: Record;       // Machine-readable
  csv?: string;        // CSV data
  raw?: BoundPort[];   // Raw data
}

// Format port listing as table
function formatPortsTable(ports: BoundPort[], aliases: Map<number, string>): string

// Format as JSON
function formatPortsJSON(ports: BoundPort[], aliases: Map<number, string>): string

// Format as CSV
function formatPortsCSV(ports: BoundPort[], aliases: Map<number, string>): string

// Color-code by service type (preset detection)
function getServiceColor(port: number, processName: string): string
```

**Implementation Strategy:**
- Use `cli-table3` for ASCII tables with borders
- Use `chalk` for ANSI color codes
- Auto-detect TTY: disable colors if piped (`isatty(1)`)
- Presets: Recognize common ports (3000=Next.js, 5432=PostgreSQL, etc.)
- Color scheme:
  - Green: Web services (3000, 8000, 8080)
  - Blue: Databases (5432, 27017, 6379)
  - Yellow: Utility (9000, 9001, 9999)
  - Gray: Unknown
- Support `--no-color` flag to force disable colors

**Output Examples:**

**Table Format:**
```
┌──────┬─────────────────┬───────┬──────┬──────────────────────────┐
│ Port │ Process Name    │ PID   │ Type │ Alias / Preset           │
├──────┼─────────────────┼───────┼──────┼──────────────────────────┤
│ 3000 │ node            │ 12345 │ TCP  │ nextjs-frontend (alias)  │
│ 5432 │ postgres        │ 567   │ TCP  │ PostgreSQL (preset)      │
│ 6379 │ redis-server    │ 890   │ TCP  │ Redis (preset)           │
│ 8080 │ java            │ 2345  │ TCP  │ Spring Boot              │
└──────┴─────────────────┴───────┴──────┴──────────────────────────┘
```

**Performance:**
- Table generation: <50ms for 50+ ports
- JSON serialization: <20ms
- CSV generation: <20ms

---

### 5. Cache (`src/services/cache.ts`)

**Responsibility:** In-memory caching with TTL for frequently accessed data.

**Key Functions:**
```typescript
class Cache<T> {
  constructor(ttl: number = 1000) // TTL in milliseconds
  get(key: string): T | null
  set(key: string, value: T): void
  invalidate(key?: string): void  // Invalidate all or specific key
  isExpired(key: string): boolean
}
```

**Usage:**
- Cache lsof results for 1 second (debounce syscalls)
- Cache alias lookups for 5 minutes
- Invalidate on mutation

---

## Command Implementations

### Sprint 2: Core Commands

#### `ps ports` (`src/commands/ports.ts`)
```typescript
async function execute(options: {
  sort?: 'port' | 'name';    // Default: port
  type?: 'tcp' | 'udp';
  json?: boolean;
  limit?: number;
  noColor?: boolean;
}): Promise<void>
```

**Flow:**
1. Detect all bound ports (PortDetector)
2. Load aliases (AliasManager)
3. Sort by option
4. Filter by type if specified
5. Limit if specified
6. Format & output

**Exit Codes:**
- 0: Success
- 1: Error (lsof failed, etc.)

---

#### `ps kill <port>` (`src/commands/kill.ts`)
```typescript
async function execute(
  port: number,
  options: {
    force?: boolean;      // Skip confirmation
    verbose?: boolean;    // Show process details
  }
): Promise<void>
```

**Flow:**
1. Validate port number (1-65535)
2. Detect process on port
3. Show process details
4. Prompt confirmation (unless --force)
5. Call ProcessKiller
6. Verify port freed
7. Output success/error

**Exit Codes:**
- 0: Success
- 1: Port not in use
- 2: Kill failed (permission, timeout)
- 3: User cancelled

---

#### `ps check <port>` (`src/commands/check.ts`)
```typescript
async function execute(
  port: number,
  options: {
    verbose?: boolean;    // Show process details
    json?: boolean;
    noColor?: boolean;
  }
): Promise<void>
```

**Flow:**
1. Validate port number
2. Detect if port in use
3. Format output
4. Exit with code 0 (free) or 1 (in use)

---

#### `ps watch [range]` (`src/commands/watch.ts`)
```typescript
async function execute(
  range?: string,         // e.g., "3000", "3000-9000"
  options: {
    interval?: number;    // Refresh interval (seconds, default: 2)
    hideFree?: boolean;   // Only show bound ports
    json?: boolean;
  }
): Promise<void>
```

**Flow:**
1. Parse range (handle "3000", "3000-9000", undefined=all)
2. Enter event loop:
   a. Detect ports
   b. Compare with previous state
   c. Mark new (↑), stable (→), freed (↓)
   d. Format & display
   e. Sleep `interval` seconds
3. Handle Ctrl+C gracefully

**Watch Mode Indicators:**
- ↑ = NEW (appeared in last 3 updates)
- → = STABLE (unchanged)
- ↓ = FREED (disappeared in last 3 updates)

---

### Sprint 3: Alias Commands

#### `ps alias set <port> <name>` (`src/commands/alias/set.ts`)
```typescript
async function execute(port: number, name: string): Promise<void>
```

**Flow:**
1. Validate port (1-65535) and name (non-empty)
2. Call AliasManager.setAlias()
3. Output success message

**Validation:**
- Port must be 1-65535
- Name must be 1-100 characters, alphanumeric + hyphens/underscores

---

#### `ps alias delete <port>` (`src/commands/alias/delete.ts`)
```typescript
async function execute(port: number): Promise<void>
```

**Flow:**
1. Call AliasManager.deleteAlias()
2. Output success or "Alias not found"

---

#### `ps alias list` (`src/commands/alias/list.ts`)
```typescript
async function execute(options: { json?: boolean }): Promise<void>
```

**Flow:**
1. Load all aliases (AliasManager)
2. Format as table or JSON
3. Output

---

### Sprint 3: Export Command

#### `ps export [format]` (`src/commands/export.ts`)
```typescript
async function execute(format: 'json' | 'csv'): Promise<void>
```

**Flow:**
1. Detect all ports
2. Load aliases
3. Format to JSON or CSV
4. Output to stdout (user redirects to file)

---

## Sprint Breakdown

### Sprint 0: Project Setup (Week 1)
**Goal:** Establish project foundation, tooling, and build pipeline.

**Tasks:**
- [ ] Create Git repository (initialize .gitignore, README template)
- [ ] Set up package.json with dependencies:
  ```json
  {
    "name": "port-sentinel",
    "version": "0.1.0",
    "type": "module",
    "main": "dist/index.js",
    "bin": { "ps": "dist/index.js" },
    "dependencies": {
      "commander": "^11.0.0",
      "better-sqlite3": "^9.0.0",
      "chalk": "^5.0.0",
      "cli-table3": "^0.6.0"
    },
    "devDependencies": {
      "typescript": "^5.1.0",
      "jest": "^29.0.0",
      "@types/jest": "^29.0.0",
      "@types/node": "^20.0.0",
      "@types/better-sqlite3": "^7.6.0",
      "eslint": "^8.0.0",
      "prettier": "^3.0.0",
      "ts-node": "^10.0.0",
      "tsc-watch": "^6.0.0"
    },
    "scripts": {
      "build": "tsc",
      "dev": "tsc-watch --onSuccess 'npm run test:unit'",
      "test": "jest",
      "test:unit": "jest --testPathPattern=unit",
      "test:integration": "jest --testPathPattern=integration",
      "lint": "eslint src",
      "format": "prettier --write src tests",
      "start": "node dist/index.js"
    }
  }
  ```
- [ ] Create tsconfig.json:
  ```json
  {
    "compilerOptions": {
      "target": "ES2020",
      "module": "ESNext",
      "lib": ["ES2020"],
      "outDir": "./dist",
      "rootDir": "./src",
      "strict": true,
      "esModuleInterop": true,
      "skipLibCheck": true,
      "forceConsistentCasingInFileNames": true,
      "resolveJsonModule": true,
      "declaration": true,
      "declarationMap": true,
      "sourceMap": true,
      "noImplicitAny": true,
      "strictNullChecks": true,
      "strictFunctionTypes": true
    },
    "include": ["src"],
    "exclude": ["node_modules", "dist", "tests"]
  }
  ```
- [ ] Create jest.config.js for test configuration
- [ ] Create .eslintrc.js and .prettierrc.json
- [ ] Create .github/workflows (test.yml, lint.yml)
- [ ] Initialize TypeScript entry point: `src/index.ts` (empty Commander app)
- [ ] Create directory structure (all directories)
- [ ] Create DEVELOPMENT.md (developer onboarding)

**Files Created:**
- package.json
- tsconfig.json
- .eslintrc.js
- .prettierrc.json
- jest.config.js
- .github/workflows/test.yml
- .github/workflows/lint.yml
- src/index.ts (scaffolding)
- docs/DEVELOPMENT.md

**Verification:**
- `npm install` succeeds
- `npm run build` produces dist/
- `npm run lint` passes
- `npm test` runs (no tests yet)

---

### Sprint 1: Database & Core Services (Week 2)
**Goal:** Implement data persistence and core port detection.

**Tasks:**
- [ ] Create `src/utils/db.ts`:
  - SQLite initialization
  - Schema migration
  - Connection management
- [ ] Create `src/types/index.ts`:
  - BoundPort interface
  - Alias interface
  - Command option interfaces
- [ ] Create `src/utils/constants.ts`:
  - Preset port mappings (3000=Next.js, 5432=PostgreSQL, etc.)
  - Color schemes
  - Database paths
- [ ] Create `src/utils/logger.ts`:
  - info, warn, error functions with chalk colors
- [ ] Create `src/services/cache.ts`:
  - Generic cache class with TTL
  - Unit tests (cache.test.ts)
- [ ] Create `src/services/portDetector.ts`:
  - Implement lsof parsing
  - Add caching (1s TTL)
  - Unit tests (portDetector.test.ts)
- [ ] Create `src/services/aliasManager.ts`:
  - CRUD for SQLite aliases
  - In-memory cache loading
  - Unit tests (aliasManager.test.ts)

**Files Created:**
- src/utils/db.ts
- src/utils/logger.ts
- src/utils/constants.ts
- src/types/index.ts
- src/services/cache.ts
- src/services/portDetector.ts
- src/services/aliasManager.ts
- tests/unit/cache.test.ts
- tests/unit/portDetector.test.ts
- tests/unit/aliasManager.test.ts
- tests/fixtures/mock-ports.json

**Verification:**
- All unit tests pass
- Database initializes correctly
- Port detection works (test with known bound ports)
- Aliases persist and reload

---

### Sprint 2: Core Commands (Week 3)
**Goal:** Implement the 4 must-have commands.

**Tasks:**
- [ ] Create `src/services/processKiller.ts`:
  - Kill by port logic
  - Graceful/force kill
  - Port verification
  - Unit tests (processKiller.test.ts)
- [ ] Create `src/services/formatter.ts`:
  - Table formatting (cli-table3)
  - JSON formatting
  - CSV formatting
  - Color coding
  - Unit tests (formatter.test.ts)
- [ ] Create `src/commands/ports.ts`:
  - List all ports with sorting/filtering
  - Integration test (commands.test.ts)
- [ ] Create `src/commands/check.ts`:
  - Check if port in use
  - Integration test
- [ ] Create `src/commands/kill.ts`:
  - Kill process on port
  - Confirmation logic
  - Integration test
- [ ] Create `src/commands/watch.ts`:
  - Real-time monitoring
  - Delta detection (↑ ↓ →)
  - Graceful Ctrl+C
  - Integration test
- [ ] Update `src/index.ts`:
  - Wire up all 4 commands in Commander
  - Add --version, --help

**Files Created:**
- src/services/processKiller.ts
- src/services/formatter.ts
- src/commands/ports.ts
- src/commands/check.ts
- src/commands/kill.ts
- src/commands/watch.ts
- tests/unit/processKiller.test.ts
- tests/unit/formatter.test.ts
- tests/integration/commands.test.ts

**Verification:**
- `ps ports` outputs table with colors
- `ps check 3000` returns correct exit code
- `ps kill 3000 --force` kills process
- `ps watch` streams updates (test with timeout)
- All commands have <500ms response time
- 80%+ test coverage

---

### Sprint 3: Alias & Export Commands (Week 4)
**Goal:** Complete CLI command set with alias management.

**Tasks:**
- [ ] Create `src/commands/alias/set.ts`:
  - Store alias in database
  - Validation & error handling
- [ ] Create `src/commands/alias/delete.ts`:
  - Delete alias from database
- [ ] Create `src/commands/alias/list.ts`:
  - List all aliases (table + JSON)
- [ ] Create `src/commands/export.ts`:
  - Export to JSON
  - Export to CSV
  - Append aliases to output
- [ ] Update `src/index.ts`:
  - Wire up alias subcommands
  - Wire up export command
- [ ] Integration tests:
  - Test alias CRUD workflow
  - Test export output format
  - Test alias display in `ps ports` output

**Files Created:**
- src/commands/alias/set.ts
- src/commands/alias/delete.ts
- src/commands/alias/list.ts
- src/commands/export.ts
- tests/integration/workflow.test.ts (end-to-end tests)

**Verification:**
- `ps alias set 3000 "my-app"` persists
- `ps alias list` shows all aliases
- `ps ports` displays alias in output
- `ps export json` includes aliases
- All commands documented in --help

---

### Sprint 4: Testing & Polish (Week 5)
**Goal:** Achieve 80%+ test coverage, handle edge cases, prepare for release.

**Tasks:**
- [ ] Increase test coverage:
  - [ ] Add tests for error paths (permissions, missing lsof, etc.)
  - [ ] Add tests for edge cases (empty port list, invalid port number, etc.)
  - [ ] Add tests for watch mode (graceful exit, delta detection)
  - [ ] Coverage report: target 85%+
- [ ] Create error handling middleware:
  - [ ] Create `src/middleware/errorHandler.ts`
  - [ ] Wrap all commands to catch and format errors
  - [ ] Add helpful error messages & suggestions
- [ ] Create ARCHITECTURE.md:
  - Deep-dive on module design
  - Data flow diagrams
  - Performance considerations
- [ ] Create TROUBLESHOOTING.md:
  - Common issues & solutions
  - FAQ
- [ ] Create comprehensive README.md:
  - Quick start
  - Command examples
  - Configuration
  - Contributing guidelines
- [ ] Set up npm publish:
  - [ ] Create .npmignore
  - [ ] Set up npm credentials (store token)
  - [ ] Test package locally: `npm pack`
- [ ] Performance testing:
  - [ ] Test with 50+ bound ports
  - [ ] Verify <500ms response time
  - [ ] Verify watch mode sustainable for 1+ hours

**Files Created:**
- src/middleware/errorHandler.ts
- docs/ARCHITECTURE.md
- docs/TROUBLESHOOTING.md
- README.md
- .npmignore

**Verification:**
- `npm test` shows 85%+ coverage
- All error paths tested
- npm package builds: `npm pack`
- README examples all work
- Help text is clear & actionable

---

### Sprint 5: Release & GitHub (Week 6)
**Goal:** Publish to npm and GitHub, gather initial feedback.

**Tasks:**
- [ ] Final code review:
  - [ ] Check for hardcoded values
  - [ ] Verify no debug console.log statements
  - [ ] Ensure consistent error handling
- [ ] Final testing:
  - [ ] Manual smoke test on macOS
  - [ ] Manual smoke test on Linux (if available)
  - [ ] Test all 8 commands
- [ ] Create GitHub repository:
  - [ ] Push to GitHub
  - [ ] Add GitHub topics: port, cli, node, typescript, developer-tools
  - [ ] Create GitHub releases (v0.1.0)
- [ ] Publish to npm:
  - [ ] Bump version to 0.1.0
  - [ ] Verify no sensitive data in package
  - [ ] Run `npm publish`
- [ ] Create GitHub issues templates:
  - [ ] Bug report
  - [ ] Feature request
- [ ] Set up GitHub discussions (for feedback)
- [ ] Create initial GitHub Actions CI:
  - [ ] Test on push/PR
  - [ ] Auto-publish on release

**Files Created/Updated:**
- .npmignore
- package.json (version, repository, bugs, homepage)
- .github/workflows/release.yml
- CONTRIBUTING.md
- LICENSE (MIT)

**Verification:**
- `npm install -g port-sentinel` works
- `ps --version` shows 0.1.0
- `ps --help` works
- All 8 commands functional in installed version
- GitHub repo public with README visible

---

## Technical Rationale

### Why Node.js 22 + TypeScript?
- **Node.js 22:** Latest stable version with ES2020+ features, excellent CLI support
- **TypeScript:** Type safety prevents edge-case bugs; improves maintainability
- **Value:** Catch 30% of bugs at compile time; better IDE support

### Why Commander.js?
- **Maturity:** 11.x stable, battle-tested in thousands of CLI projects
- **Simplicity:** Minimal boilerplate for command parsing, subcommands, options
- **Alternative considered:** yargs (more powerful but more complex; YAGNI)
- **Value:** 50 lines of setup vs. 300+ for manual parsing

### Why better-sqlite3?
- **Synchronous:** Perfect for CLI; no async callback complexity
- **No dependencies:** Single C extension; fast builds
- **Size:** <500KB vs. sequelize (2MB+)
- **Alternative considered:** JSON file (simpler but not scalable; harder to query)
- **Value:** ACID guarantees for alias persistence; future-proof for 1000s of aliases

### Why chalk + cli-table3?
- **Minimal footprint:** chalk 5.x is 5KB, cli-table3 is 10KB
- **Wide adoption:** 200M+ weekly npm downloads for chalk
- **Composability:** Easy to add/remove colors based on TTY detection
- **Alternative considered:** colors.js (deprecated); colorette (fewer colors)
- **Value:** User experience significantly improves with color-coded tables

### No External APIs
- **Offline-first:** Zero network calls; works on isolated machines
- **Privacy:** No telemetry; no user tracking
- **Reliability:** No dependency on external services
- **Value:** Users can trust the tool with corporate environments

---

## Performance Targets

| Command | Target | Rationale |
|---------|--------|-----------|
| `ps ports` | <200ms | lsof syscall + parsing |
| `ps check` | <200ms | single port lookup |
| `ps kill` | <1s | kill + verify freed (polling) |
| `ps watch` | <2s interval | sustainable for hours |
| `ps alias *` | <100ms | SQLite operations |
| `ps export` | <200ms | format generation |

**Memory:** <20MB resident (target), <50MB peak

---

## Testing Strategy

### Unit Tests (60%)
- **Module isolation:** Each service tested independently
- **Mock lsof output:** Use fixture JSON for reproducibility
- **Cache behavior:** TTL expiration, invalidation
- **Database operations:** Create, read, update, delete (with temp DB)
- **Formatters:** Verify table/JSON/CSV correctness

### Integration Tests (20%)
- **Full command workflows:** `ps ports` → `ps kill` → verify
- **Alias persistence:** `ps alias set` → `ps ports` → alias shown
- **Error scenarios:** Missing lsof, permission denied, corrupted DB
- **Watch mode:** 3-update test with delta detection

### E2E Tests (Smoke)
- Manual testing on real bound ports
- Verify colors display correctly on TTY
- Verify graceful exit from watch mode

### Coverage: Target 85%+
- Use Jest with coverage reports
- Exclude: middleware/errorHandler.ts (tested in integration)

---

## Development Workflow

### Day-to-Day
```bash
# Watch mode for automatic rebuild & test on change
npm run dev

# Run specific test file
npm test -- portDetector.test.ts

# Build for distribution
npm run build

# Test installed package locally
npm pack
npm install -g ./port-sentinel-0.1.0.tgz
ps ports
npm uninstall -g port-sentinel
```

### Code Quality
```bash
# Lint all code
npm run lint

# Auto-format
npm run format

# Coverage report
npm test -- --coverage
```

---

## Timeline & Milestones

| Sprint | Duration | Milestone | Release |
|--------|----------|-----------|---------|
| 0 | Week 1 (Jun 3–9) | Project setup complete | Internal |
| 1 | Week 2 (Jun 10–16) | Core services done | Internal |
| 2 | Week 3 (Jun 17–23) | 4 core commands done | Beta testing |
| 3 | Week 4 (Jun 24–30) | All 8 commands done | Feature complete |
| 4 | Week 5 (Jul 1–7) | 85% test coverage | QA ready |
| 5 | Week 6 (Jul 8–14) | Published to npm | v0.1.0 Launch |

**Target Launch:** July 15, 2026

---

## Success Metrics

### MVP Launch (v0.1.0)
- [ ] All 8 commands implemented & tested
- [ ] 85%+ test coverage
- [ ] <500ms response time (except watch)
- [ ] Zero hardcoded secrets or debug code
- [ ] README with 10+ examples
- [ ] Published to npm & GitHub

### Post-Launch (First 100 Users)
- [ ] 0 security issues reported
- [ ] 0 critical bugs
- [ ] User survey: "10x better than lsof?" → 80%+ yes
- [ ] GitHub stars: 20+

### 3-Month Goal
- [ ] 100+ GitHub stars
- [ ] 50+ npm downloads/week
- [ ] Feature requests from real users (guide v1.1)

---

## Known Constraints & Risks

| Risk | Impact | Mitigation |
|------|--------|-----------|
| **lsof availability** | HIGH | Detect missing lsof, show clear error + install instructions |
| **Permission denied (kill)** | MEDIUM | Suggest `sudo ps kill <port>`; test with sudo in CI |
| **Database corruption** | LOW | Migrate corrupted DB; fallback to empty aliases |
| **Performance regression** | MEDIUM | Benchmark each sprint; CI performance checks |
| **Cross-platform (Windows)** | OUT OF SCOPE | Document as macOS/Linux only; note Windows support deferred |

---

## Future Roadmap (Post-MVP)

### v1.1 (Aug 2026)
- Configuration file: `~/.port-sentinel/config.json`
- Port presets from common frameworks
- `ps suggest 3000` (recommend free nearby ports)

### v1.5 (Sep 2026)
- Process restart instead of kill
- Port binding history (last 50 events)
- Integration with .env files

### v2.0 (Q4 2026)
- GUI dashboard (web-based)
- Windows support (native port detection)
- Desktop notifications
- Docker compose integration

---

## References

**Related Standards:**
- Node.js CLI best practices: https://nodejs.org/en/docs/guides/
- Commander.js docs: https://github.com/tj/commander.js
- better-sqlite3 docs: https://github.com/WiseLibs/better-sqlite3
- Jest testing: https://jestjs.io/docs/getting-started

**Competitive Analysis:**
- `lsof`: De facto standard; hard to use
- `netstat`: Slow, verbose output
- Specialized tools: `fuser` (POSIX), `ss` (Linux)
- No existing CLI as user-friendly as port-sentinel aims for

---

**Document Version:** 1.0  
**Last Updated:** 2026-06-03  
**Owner:** port-sentinel Team
