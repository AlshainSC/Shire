# Shire

Minimal Jira-style task tracking for software teams. No auth, no integrations, no bloat — one SQLite file holds everything.

## Features

- **Projects** — multiple boards, each with its own columns, sprints, and backlog
- **Board** — kanban with fully customizable columns (add/rename/reorder/delete, mark one as the Done column), drag & drop cards
- **Backlog & sprint planning** — drag tasks between backlog and sprints, start/complete sprints (incomplete tasks return to backlog)
- **Tasks** — description, priority, tags, epic, subtasks, blocks/relates links, start/due dates
- **Timeline** — Gantt (sprints + dated tasks), per-sprint burndown, cumulative flow diagram

## Run

```bash
npm install            # root tooling (concurrently)
npm run install:all    # server + client deps
npm run seed           # optional: sample project with chart-ready data
npm run dev            # API on :3001, app on http://localhost:5173
```

## Stack

React + Vite + Chakra UI v3 (`client/`), Express + better-sqlite3 (`server/`).
Database lives at `server/shire.db` — back it up by copying the file.

## Keyboard

- `n` on the Board — quick-add a task to the first column
