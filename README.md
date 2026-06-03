# Port Sentinel

A fast, readable CLI tool to detect and manage port conflicts — see what's running, kill processes instantly, watch in real-time.

[![npm](https://img.shields.io/npm/v/port-sentinel.svg)](https://www.npmjs.com/package/port-sentinel)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## Why Port Sentinel?

You know the pain: a port you need is already in use. Do you really want to run `lsof -i :3000` and parse cryptic process info? Port Sentinel solves this:

| Feature | `lsof` | Port Sentinel |
|---------|--------|---------------|
| Human-readable table output | ✗ | ✓ |
| Kill process instantly | ✗ | ✓ |
| Real-time monitoring | ✗ | ✓ |
| Exit codes for scripting | ✗ | ✓ |
| JSON/CSV export | ✗ | ✓ |
| Port aliases (Dev=3000) | ✗ | ✓ |

---

## Features

- **`ports`** — List all occupied ports with process name, PID, protocol, and state (table/JSON/CSV)
- **`kill <port>`** — Instantly terminate the process holding a port
- **`check <port>`** — Verify if a port is free (exit code 0 if free, 1 if occupied)
- **`watch`** — Real-time dashboard refreshing every 2 seconds
- **`alias list/set/delete`** — Manage port aliases (12 pre-configured: Next.js=3000, MySQL=3306, etc.)

---

## Installation

```bash
npm install -g port-sentinel
```

Verify installation:
```bash
ps --version
# Port Sentinel — see and control occupied ports
```

---

## Usage

### List Occupied Ports

```bash
ps ports
```

Output:
```
  Occupied Ports (12)

┌───────┬───────┬──────────┬───────┬──────────┬──────────────────┐
│ PORT  │ PID   │ PROCESS  │ PROTO │ STATE    │ ALIAS            │
├───────┼───────┼──────────┼───────┼──────────┼──────────────────┤
│ 3000  │ 8234  │ node     │ TCP   │ (LISTEN) │ Next.js / React  │
├───────┼───────┼──────────┼───────┼──────────┼──────────────────┤
│ 5432  │ 512   │ postgres │ TCP   │ (LISTEN) │ PostgreSQL       │
├───────┼───────┼──────────┼───────┼──────────┼──────────────────┤
│ 6379  │ 1024  │ redis    │ TCP   │ (LISTEN) │ Redis            │
└───────┴───────┴──────────┴───────┴──────────┴──────────────────┘

  Tip: use ps kill <port> to free a port
```

### Filter by Specific Port

```bash
ps ports --port 3000
```

### Export as JSON

```bash
ps ports --format json
```

Output:
```json
[
  {
    "port": 3000,
    "pid": 8234,
    "processName": "node",
    "protocol": "TCP",
    "state": "(LISTEN)",
    "alias": "Next.js / React"
  },
  {
    "port": 5432,
    "pid": 512,
    "processName": "postgres",
    "protocol": "TCP",
    "state": "(LISTEN)",
    "alias": "PostgreSQL"
  }
]
```

### Export as CSV

```bash
ps ports --format csv
```

Output:
```csv
port,pid,process,protocol,state,alias
3000,8234,node,TCP,(LISTEN),Next.js / React
5432,512,postgres,TCP,(LISTEN),PostgreSQL
6379,1024,redis,TCP,(LISTEN),Redis
```

### Check If a Port Is Free

```bash
ps check 8080
```

Output (if free):
```
✓ Port 8080 is free
```

Output (if occupied):
```
⚠ Port 3000 is in use:
┌───────┬───────┬──────────┬───────┬──────────┬──────────────────┐
│ PORT  │ PID   │ PROCESS  │ PROTO │ STATE    │ ALIAS            │
├───────┼───────┼──────────┼───────┼──────────┼──────────────────┤
│ 3000  │ 8234  │ node     │ TCP   │ (LISTEN) │ Next.js / React  │
└───────┴───────┴──────────┴───────┴──────────┴──────────────────┘
```

Check with exit codes for scripts:
```bash
ps check 3000
echo $?  # Prints 1 (occupied)

ps check 9999
echo $?  # Prints 0 (free)
```

Get JSON result:
```bash
ps check 3000 --format json
```

Output:
```json
{
  "port": 3000,
  "occupied": true,
  "info": {
    "port": 3000,
    "pid": 8234,
    "processName": "node",
    "protocol": "TCP",
    "state": "(LISTEN)",
    "alias": "Next.js / React"
  }
}
```

### Kill a Port Instantly

```bash
ps kill 3000
```

Output:
```
  Killing node (PID 8234) on port 3000...
✓ Port 3000 freed (killed PID 8234)
```

### Watch Ports in Real-Time

```bash
ps watch
```

Output:
```
  Port Sentinel — Live Monitor  (14:32:45)  Ctrl+C to exit

┌───────┬───────┬──────────┬───────┬──────────┬──────────────────┐
│ PORT  │ PID   │ PROCESS  │ PROTO │ STATE    │ ALIAS            │
├───────┼───────┼──────────┼───────┼──────────┼──────────────────┤
│ 3000  │ 8234  │ node     │ TCP   │ (LISTEN) │ Next.js / React  │
├───────┼───────┼──────────┼───────┼──────────┼──────────────────┤
│ 5432  │ 512   │ postgres │ TCP   │ (LISTEN) │ PostgreSQL       │
└───────┴───────┴──────────┴───────┴──────────┴──────────────────┘

  Refreshing every 2000ms  •  2 port(s) active
```

Custom refresh interval:
```bash
ps watch --interval 5000  # Refresh every 5 seconds
```

### Manage Port Aliases

List all aliases (12 built-in):
```bash
ps alias list
```

Output:
```
┌───────┬────────────────────┐
│ PORT  │ ALIAS              │
├───────┼────────────────────┤
│ 3000  │ Next.js / React    │
├───────┼────────────────────┤
│ 3001  │ React (alt)        │
├───────┼────────────────────┤
│ 3306  │ MySQL              │
├───────┼────────────────────┤
│ 4000  │ GraphQL / Nuxt     │
├───────┼────────────────────┤
│ 4200  │ Angular            │
├───────┼────────────────────┤
│ 5000  │ Flask / Express    │
├───────┼────────────────────┤
│ 5173  │ Vite               │
├───────┼────────────────────┤
│ 5432  │ PostgreSQL         │
├───────┼────────────────────┤
│ 6379  │ Redis              │
├───────┼────────────────────┤
│ 8000  │ Django / FastAPI   │
├───────┼────────────────────┤
│ 8080  │ Spring Boot / Java │
├───────┼────────────────────┤
│ 27017 │ MongoDB            │
└───────┴────────────────────┘
```

Set a custom alias:
```bash
ps alias set 9000 "My App"
# ✓ Alias set: 9000 → My App
```

Remove an alias:
```bash
ps alias delete 9000
# ✓ Alias removed for port 9000
```

---

## Tech Stack

| Component | Technology |
|-----------|------------|
| **Runtime** | Node.js 22+ |
| **Language** | TypeScript 5.5 |
| **CLI Framework** | Commander.js 12 |
| **Data Format** | Built-in `node:sqlite` |
| **UI Output** | chalk 4, cli-table3 |

---

## Development

Clone and install:
```bash
git clone <repo>
cd port-sentinel
npm install
```

Build TypeScript:
```bash
npm run build
```

Run in development:
```bash
npm run dev ports
npm run dev kill 3000
npm run dev watch
```

Run tests:
```bash
npm test
npm run test:coverage
```

Type check:
```bash
npm run typecheck
```

Lint:
```bash
npm run lint
```

---

## License

MIT © hongpaul
