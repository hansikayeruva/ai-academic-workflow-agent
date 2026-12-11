"""A deterministic, deadline-aware academic planning agent."""
from __future__ import annotations

import argparse
import json
import os
from dataclasses import asdict, dataclass
from datetime import date, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile

BLOCK_MINUTES = 30


@dataclass(frozen=True)
class Task:
    id: str
    title: str
    due: str
    minutes: int
    importance: int = 3

    def __post_init__(self):
        if not self.id.strip() or not self.title.strip():
            raise ValueError("Task ID and title cannot be empty")
        date.fromisoformat(self.due)
        if type(self.minutes) is not int or self.minutes <= 0:
            raise ValueError("Minutes must be a positive integer")
        if type(self.importance) is not int or not 1 <= self.importance <= 5:
            raise ValueError("Importance must be an integer from 1 through 5")


@dataclass(frozen=True)
class Block:
    date: str
    task_id: str
    title: str
    minutes: int


def load_tasks(path: Path) -> list[Task]:
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError("Task file must contain a JSON array")
    tasks = [Task(**item) for item in data]
    if len({t.id for t in tasks}) != len(tasks):
        raise ValueError("Task IDs must be unique")
    return tasks


def save_tasks(path: Path, tasks: list[Task]) -> None:
    """Replace the data file atomically to avoid partial JSON writes."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = None
    try:
        with NamedTemporaryFile("w", encoding="utf-8", dir=path.parent,
                                delete=False) as handle:
            tmp = Path(handle.name)
            json.dump([asdict(t) for t in tasks], handle, indent=2)
            handle.write("\n")
        os.replace(tmp, path)
    finally:
        if tmp is not None and tmp.exists():
            tmp.unlink()


def priority(task: Task, remaining: int, today: date,
             remaining_capacity: int) -> tuple:
    """Sort by deadline slack, then importance, then deadline and ID."""
    days = (date.fromisoformat(task.due) - today).days
    slack = remaining_capacity - remaining
    return (slack, -task.importance, days, task.id)


def make_plan(tasks: list[Task], start: date, availability: dict[str, int],
              days: int = 7) -> dict:
    """Plan in 30-minute chunks; never schedule after a task's due date.

    Overdue work is surfaced separately, rather than silently discarded.
    Availability maps ISO dates to minutes. Absent days have zero capacity.
    """
    if not 1 <= days <= 31:
        raise ValueError("Planning horizon must be between 1 and 31 days")
    if len({t.id for t in tasks}) != len(tasks):
        raise ValueError("Task IDs must be unique")
    for day, mins in availability.items():
        date.fromisoformat(day)
        if type(mins) is not int or mins < 0:
            raise ValueError("Availability must be nonnegative whole minutes")
    remaining = {t.id: t.minutes for t in tasks}
    blocks: list[Block] = []
    horizon = [start + timedelta(days=i) for i in range(days)]
    for i, today in enumerate(horizon):
        capacity = availability.get(today.isoformat(), 0)
        while capacity:
            eligible = [t for t in tasks if remaining[t.id] and date.fromisoformat(t.due) >= today]
            if not eligible:
                break

            def capacity_before_due(t: Task) -> int:
                due = date.fromisoformat(t.due)
                return capacity + sum(availability.get(d.isoformat(), 0)
                                      for d in horizon[i + 1:] if d <= due)

            chosen = min(eligible, key=lambda t: priority(
                t, remaining[t.id], today, capacity_before_due(t)))
            duration = min(BLOCK_MINUTES, remaining[chosen.id], capacity)
            blocks.append(Block(today.isoformat(), chosen.id, chosen.title, duration))
            remaining[chosen.id] -= duration
            capacity -= duration

    unscheduled = []
    end = horizon[-1]
    for task in tasks:
        gap = remaining[task.id]
        if gap:
            due = date.fromisoformat(task.due)
            status = "overdue" if due < start else "deadline risk" if due <= end else "beyond horizon"
            unscheduled.append({"task_id": task.id, "title": task.title,
                                "minutes": gap, "status": status})
    return {"start": start.isoformat(), "end": end.isoformat(),
            "scheduled_minutes": sum(b.minutes for b in blocks),
            "blocks": [asdict(b) for b in blocks], "unscheduled": unscheduled}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", type=Path, default=Path("tasks.json"))
    sub = parser.add_subparsers(dest="command", required=True)
    add = sub.add_parser("add", help="Save a new task")
    add.add_argument("id")
    add.add_argument("title")
    add.add_argument("--due", required=True)
    add.add_argument("--minutes", type=int, required=True)
    add.add_argument("--importance", type=int, default=3)
    sub.add_parser("list")
    done = sub.add_parser("done", help="Remove a completed task")
    done.add_argument("id")
    plan = sub.add_parser("plan")
    plan.add_argument("--start", type=date.fromisoformat, default=date.today())
    plan.add_argument("--days", type=int, default=7)
    plan.add_argument("--daily-minutes", type=int, default=120)
    plan.add_argument("--availability", type=Path, help="JSON date-to-minutes map")
    try:
        args = parser.parse_args()
        tasks = load_tasks(args.file)
        if args.command == "add":
            if any(t.id == args.id for t in tasks):
                raise ValueError("Task ID already exists")
            tasks.append(Task(args.id, args.title, args.due, args.minutes, args.importance))
            save_tasks(args.file, tasks)
            print("Task added.")
        elif args.command == "done":
            updated = [t for t in tasks if t.id != args.id]
            if len(updated) == len(tasks):
                raise ValueError("Task ID not found")
            save_tasks(args.file, updated)
            print("Task completed.")
        elif args.command == "list":
            print(json.dumps([asdict(t) for t in tasks], indent=2))
        else:
            if not 1 <= args.days <= 31:
                raise ValueError("Planning horizon must be 1–31 days")
            capacity = (json.loads(args.availability.read_text()) if args.availability
                        else {(args.start + timedelta(days=i)).isoformat(): args.daily_minutes
                              for i in range(args.days)})
            if not isinstance(capacity, dict):
                raise ValueError("Availability must be a JSON object")
            print(json.dumps(make_plan(tasks, args.start, capacity, args.days), indent=2))
    except (ValueError, TypeError, OSError, KeyError) as exc:
        parser.exit(2, f"Error: {exc}\n")


if __name__ == "__main__":
    main()
