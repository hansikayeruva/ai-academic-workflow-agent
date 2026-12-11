# AI Academic Workflow Agent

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
