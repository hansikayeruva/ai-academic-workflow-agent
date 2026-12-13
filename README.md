# StudyFlow — Academic Workflow Agent

**An explainable, deadline-aware study planning application.**

[Live Demo](https://hansikayeruva.github.io/studyflow/) · [Web App Source](./web-app) · [Verification](./web-app/VERIFIED.md)

StudyFlow helps students turn assignments, estimated effort, deadlines, and daily availability into a workable schedule. Instead of maintaining a static calendar, it recomputes priorities whenever the user changes a constraint.

The GitHub Pages demo runs the scheduling engine locally in the browser; the source repository retains the full-stack API implementation.

## What the demo does

- Add, edit, complete, and remove assignments.
- Generate a weekly plan using the least-slack scheduling engine.
- Adjust daily study capacity and identify deadline risks.
- View focus sessions, completion metrics, and upcoming work.
- Save browser-local state, export JSON, and reset synthetic demo data.

## Full-stack architecture

```mermaid
flowchart LR
  UI[React + TypeScript dashboard] --> API[POST /api/plan]
  API --> V[Input validation]
  V --> P[Least-slack scheduling engine]
  P --> UI
  UI <--> S[Browser localStorage]
```

| Layer | Technology |
| --- | --- |
| Interface | React, TypeScript, responsive CSS |
| API | Next.js-compatible route handler |
| Scheduling | Deterministic least-slack greedy heuristic |
| Persistence | Browser localStorage |
| Tests | Node test runner and Python unittest |

The engine allocates study time in up to 30-minute blocks, prioritizing tasks with the least remaining slack and using importance to break ties. It flags work that cannot fit before deadlines. It is an explainable heuristic, not an LLM or an optimality guarantee.

## Run the full-stack web app

Requires Node.js 22.13+.

```sh
cd web-app
npm install
npm run dev
```

Open http://localhost:3000. For production, run `npm run build` then `npm start`.

```sh
npm test
npm run build
npm run typecheck
```

**Verified:** 16/16 scheduling tests passed; TypeScript and production build passed. The deployed server API was also confirmed in a browser. See the [verification report](web-app/VERIFIED.md) for scope and limits.

## Repository structure

```text
web-app/
  app/                 React dashboard and API route
  lib/planner.ts       Scheduling and validation logic
  tests/               Scheduling engine unit tests
  public/              Favicon
  README.md            Architecture, API examples, and local setup
planner.py             Original Python command-line implementation
sample_tasks.json      Synthetic CLI demo data
test_planner.py        Original Python tests
```

The GitHub Pages demo calculates plans and saves assignments locally in your browser. The full-stack source uses a server API for plan calculation; assignment records are saved in the browser, not in a central database. Please use synthetic data.

## Original Python version

A Python task-planning agent that converts deadlines, estimated effort, and daily availability into a prioritized study schedule. This is an AI-assisted 2026 reconstruction of the original academic workflow project; the planning engine uses deterministic heuristics, not an LLM.

## Quick start

Requires Python 3.10+; no external dependencies.

```sh
python3 planner.py --file sample_tasks.json plan --start 2027-01-04 --days 5 --daily-minutes 90
python3 -m unittest -v
```

To create your own tasks:

```sh
python3 planner.py add math "Calculus practice" --due 2027-01-08 --minutes 90 --importance 4
python3 planner.py list
python3 planner.py plan --start 2027-01-04 --days 5
python3 planner.py done math
```

The default `tasks.json` is stored locally and excluded from version control. Use `--availability` with a JSON object such as `{"2027-01-04":90,"2027-01-05":30}` to vary the study time per date.

## How it works

1. Validate and read task records from JSON.
2. Compute remaining study capacity up to each task's deadline.
3. Pick the task with the least available slack, tie-break using importance and due date, and allocate a block of up to 30 minutes.
4. Repeat until daily capacity is used, reporting any work that remains unscheduled.
5. Re-run the planner when deadlines or availability change.

The algorithm is deterministic and explainable. It is a greedy heuristic, not a guarantee of an optimal schedule. With T tasks, B allocated blocks and D days in the horizon, the implementation uses O(B × T × D) worst-case time and O(T + B + D) space.

## What to explore
- Change a deadline or the availability file and compare schedules.
- Add priorities, incomplete work, and overdue tasks.
- Extend the planner with progress tracking or a small web interface.

## Project structure
- `planner.py`: validated task model, persistence, scheduling and command line
- `sample_tasks.json`: synthetic demonstration data
- `test_planner.py`: unit tests for scheduling, validation and persistence


---

This portfolio version is an AI-assisted reconstruction and expansion from December 2026. The source and tests are provided for study, review, and further development.
