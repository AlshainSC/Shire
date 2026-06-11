import { Router } from 'express';
import db from '../db.js';

const r = Router();

const dayStr = (d) => d.toISOString().slice(0, 10);

function eachDay(start, end) {
  const days = [];
  const cur = new Date(start + 'T00:00:00Z');
  const last = new Date(end + 'T00:00:00Z');
  while (cur <= last) {
    days.push(dayStr(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

r.get('/:id/charts/burndown', (req, res) => {
  const sprint = db
    .prepare('SELECT * FROM sprints WHERE id = ? AND project_id = ?')
    .get(req.query.sprint, req.params.id);
  if (!sprint) return res.status(404).json({ error: 'sprint not found' });
  if (!sprint.start_date || !sprint.end_date)
    return res.status(400).json({ error: 'sprint has no dates' });

  const tasks = db
    .prepare('SELECT completed_at FROM tasks WHERE sprint_id = ?')
    .all(sprint.id);
  const total = tasks.length;
  const today = dayStr(new Date());
  const points = eachDay(sprint.start_date, sprint.end_date).map((day) => {
    const done = tasks.filter(
      (t) => t.completed_at && t.completed_at.slice(0, 10) <= day
    ).length;
    return { day, remaining: day <= today ? total - done : null, ideal: null };
  });
  // ideal line: total -> 0
  points.forEach((p, i) => {
    p.ideal =
      points.length > 1
        ? Math.round((total - (total * i) / (points.length - 1)) * 100) / 100
        : 0;
  });
  res.json({ sprint, total, points });
});

r.get('/:id/charts/cfd', (req, res) => {
  const columns = db
    .prepare('SELECT * FROM columns WHERE project_id = ? ORDER BY position')
    .all(req.params.id);
  const events = db
    .prepare(
      `SELECT e.task_id, e.column_id, e.occurred_at FROM task_events e
       JOIN tasks t ON t.id = e.task_id
       WHERE t.project_id = ? ORDER BY e.occurred_at, e.id`
    )
    .all(req.params.id);
  if (!events.length) return res.json({ columns, points: [] });

  const first = events[0].occurred_at.slice(0, 10);
  const today = dayStr(new Date());
  // cap range at 90 days back
  const cap = dayStr(new Date(Date.now() - 90 * 86400000));
  const start = first > cap ? first : cap;

  const points = eachDay(start, today).map((day) => {
    const colOfTask = new Map();
    for (const e of events) {
      if (e.occurred_at.slice(0, 10) > day) break;
      colOfTask.set(e.task_id, e.column_id);
    }
    const counts = {};
    for (const c of columns) counts[c.name] = 0;
    for (const colId of colOfTask.values()) {
      const c = columns.find((c) => c.id === colId);
      if (c) counts[c.name]++;
    }
    return { day, ...counts };
  });
  res.json({ columns, points });
});

export default r;
