import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

from planner import Task, load_tasks, make_plan, save_tasks


class PlannerTests(unittest.TestCase):
    def setUp(self):
        self.start = date(2027, 1, 4)
        self.avail = {"2027-01-04": 60, "2027-01-05": 30}

    def test_urgent_task_first(self):
        tasks = [Task("later", "Later", "2027-01-05", 30),
                 Task("urgent", "Urgent", "2027-01-04", 60)]
        result = make_plan(tasks, self.start, self.avail, 2)
        self.assertEqual(result["blocks"][0]["task_id"], "urgent")
        self.assertEqual(result["scheduled_minutes"], 90)
        self.assertFalse(result["unscheduled"])

    def test_never_misses_capacity_or_deadline_silently(self):
        result = make_plan([Task("t", "Test", "2027-01-04", 90)],
                           self.start, self.avail, 2)
        self.assertEqual(result["scheduled_minutes"], 60)
        self.assertEqual(result["unscheduled"][0]["minutes"], 30)
        self.assertEqual(result["unscheduled"][0]["status"], "deadline risk")

    def test_partial_blocks(self):
        result = make_plan([Task("t", "Test", "2027-01-04", 17)],
                           self.start, self.avail, 1)
        self.assertEqual(result["blocks"][0]["minutes"], 17)

    def test_overdue(self):
        result = make_plan([Task("t", "Test", "2027-01-01", 20)], self.start, self.avail)
        self.assertEqual(result["unscheduled"][0]["status"], "overdue")
        self.assertFalse(result["blocks"])

    def test_availability_replan(self):
        task = Task("t", "Test", "2027-01-05", 60)
        first = make_plan([task], self.start, self.avail, 2)
        second = make_plan([task], self.start, {"2027-01-05": 60}, 2)
        self.assertEqual(first["blocks"][0]["date"], "2027-01-04")
        self.assertEqual(second["blocks"][0]["date"], "2027-01-05")

    def test_persistence(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "tasks.json"
            tasks = [Task("t", "Test", "2027-01-05", 60)]
            self.assertEqual(load_tasks(path), [])
            save_tasks(path, tasks)
            self.assertEqual(load_tasks(path), tasks)

    def test_invalid_task(self):
        with self.assertRaises(ValueError):
            Task("t", "Test", "2027-01-05", -5)
        with self.assertRaises(ValueError):
            Task("t", "Test", "bad date", 5)

    def test_invalid_capacity(self):
        with self.assertRaises(ValueError):
            make_plan([], self.start, {"2027-01-04": -1})

    def test_duplicate_ids(self):
        task = Task("t", "Test", "2027-01-05", 60)
        with self.assertRaises(ValueError):
            make_plan([task, task], self.start, self.avail)

    def test_beyond_horizon(self):
        result = make_plan([Task("t", "Test", "2027-02-01", 60)],
                           self.start, {}, 2)
        self.assertEqual(result["unscheduled"][0]["status"], "beyond horizon")


if __name__ == "__main__":
    unittest.main()
