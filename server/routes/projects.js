import { Router } from 'express';
import db, { seedDefaultColumns, parseTask } from '../db.js';

const r = Router();

// ---- projects ----
r.get('/', (_req, res) => {
  const projects = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.parent_id IS NULL) AS task_count
       FROM projects p ORDER BY p.id`
    )
    .all();
  res.json(projects);
});

r.post('/', (req, res) => {
  const { name, key } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const k = (key || name.slice(0, 3)).toUpperCase().replace(/\s/g, '');
  const info = db
    .prepare('INSERT INTO projects (name, key) VALUES (?, ?)')
    .run(name.trim(), k);
  seedDefaultColumns(info.lastInsertRowid);
  res
    .status(201)
    .json(db.prepare('SELECT * FROM projects WHERE id = ?').get(info.lastInsertRowid));
});

r.patch('/:id', (req, res) => {
  const { name, key } = req.body;
  db.prepare(
    'UPDATE projects SET name = COALESCE(?, name), key = COALESCE(?, key) WHERE id = ?'
  ).run(name, key, req.params.id);
  res.json(db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id));
});

r.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ---- full project payload (board data in one round trip) ----
r.get('/:id/full', (req, res) => {
  const id = req.params.id;
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!project) return res.status(404).json({ error: 'not found' });
  const columns = db
    .prepare('SELECT * FROM columns WHERE project_id = ? ORDER BY position')
    .all(id);
  const sprints = db
    .prepare('SELECT * FROM sprints WHERE project_id = ? ORDER BY id')
    .all(id);
  const epics = db.prepare('SELECT * FROM epics WHERE project_id = ? ORDER BY id').all(id);
  const tasks = db
    .prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY position, id')
    .all(id)
    .map(parseTask);
  const links = db
    .prepare(
      `SELECT l.* FROM task_links l
       JOIN tasks t ON t.id = l.task_id WHERE t.project_id = ?`
    )
    .all(id);
  res.json({ project, columns, sprints, epics, tasks, links });
});

// ---- columns ----
r.post('/:id/columns', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const max = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS m FROM columns WHERE project_id = ?')
    .get(req.params.id).m;
  const info = db
    .prepare('INSERT INTO columns (project_id, name, position) VALUES (?, ?, ?)')
    .run(req.params.id, name.trim(), max + 1);
  res
    .status(201)
    .json(db.prepare('SELECT * FROM columns WHERE id = ?').get(info.lastInsertRowid));
});

r.patch('/:id/columns/:colId', (req, res) => {
  const { name, is_done } = req.body;
  if (is_done === 1 || is_done === true) {
    db.prepare('UPDATE columns SET is_done = 0 WHERE project_id = ?').run(req.params.id);
  }
  db.prepare(
    'UPDATE columns SET name = COALESCE(?, name), is_done = COALESCE(?, is_done) WHERE id = ?'
  ).run(name, is_done === undefined ? undefined : is_done ? 1 : 0, req.params.colId);
  res.json(db.prepare('SELECT * FROM columns WHERE id = ?').get(req.params.colId));
});

r.post('/:id/columns/reorder', (req, res) => {
  const { order } = req.body; // array of column ids
  const upd = db.prepare('UPDATE columns SET position = ? WHERE id = ? AND project_id = ?');
  db.transaction(() => {
    order.forEach((colId, i) => upd.run(i, colId, req.params.id));
  })();
  res.json({ ok: true });
});

r.delete('/:id/columns/:colId', (req, res) => {
  const cols = db
    .prepare('SELECT * FROM columns WHERE project_id = ? ORDER BY position')
    .all(req.params.id);
  if (cols.length <= 1)
    return res.status(400).json({ error: 'cannot delete the last column' });
  const fallback = cols.find((c) => c.id !== Number(req.params.colId));
  db.transaction(() => {
    db.prepare('UPDATE tasks SET column_id = ? WHERE column_id = ?').run(
      fallback.id,
      req.params.colId
    );
    db.prepare('DELETE FROM columns WHERE id = ?').run(req.params.colId);
  })();
  res.status(204).end();
});

// ---- sprints ----
r.post('/:id/sprints', (req, res) => {
  const { name, start_date, end_date } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const info = db
    .prepare('INSERT INTO sprints (project_id, name, start_date, end_date) VALUES (?, ?, ?, ?)')
    .run(req.params.id, name.trim(), start_date || null, end_date || null);
  res
    .status(201)
    .json(db.prepare('SELECT * FROM sprints WHERE id = ?').get(info.lastInsertRowid));
});

r.patch('/:id/sprints/:sprintId', (req, res) => {
  const { name, start_date, end_date } = req.body;
  db.prepare(
    `UPDATE sprints SET name = COALESCE(?, name),
     start_date = COALESCE(?, start_date), end_date = COALESCE(?, end_date) WHERE id = ?`
  ).run(name, start_date, end_date, req.params.sprintId);
  res.json(db.prepare('SELECT * FROM sprints WHERE id = ?').get(req.params.sprintId));
});

r.post('/:id/sprints/:sprintId/start', (req, res) => {
  const s = db.prepare('SELECT * FROM sprints WHERE id = ?').get(req.params.sprintId);
  if (!s) return res.status(404).json({ error: 'not found' });
  if (!s.start_date || !s.end_date)
    return res.status(400).json({ error: 'sprint needs start and end dates' });
  const active = db
    .prepare("SELECT id FROM sprints WHERE project_id = ? AND status = 'active'")
    .get(req.params.id);
  if (active) return res.status(400).json({ error: 'another sprint is already active' });
  db.prepare("UPDATE sprints SET status = 'active' WHERE id = ?").run(req.params.sprintId);
  res.json(db.prepare('SELECT * FROM sprints WHERE id = ?').get(req.params.sprintId));
});

r.post('/:id/sprints/:sprintId/complete', (req, res) => {
  db.transaction(() => {
    // incomplete tasks (not in done column) return to backlog
    db.prepare(
      `UPDATE tasks SET sprint_id = NULL WHERE sprint_id = ? AND completed_at IS NULL`
    ).run(req.params.sprintId);
    db.prepare("UPDATE sprints SET status = 'completed' WHERE id = ?").run(
      req.params.sprintId
    );
  })();
  res.json(db.prepare('SELECT * FROM sprints WHERE id = ?').get(req.params.sprintId));
});

r.delete('/:id/sprints/:sprintId', (req, res) => {
  db.transaction(() => {
    db.prepare('UPDATE tasks SET sprint_id = NULL WHERE sprint_id = ?').run(
      req.params.sprintId
    );
    db.prepare('DELETE FROM sprints WHERE id = ?').run(req.params.sprintId);
  })();
  res.status(204).end();
});

// ---- epics ----
r.post('/:id/epics', (req, res) => {
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const info = db
    .prepare('INSERT INTO epics (project_id, name, color) VALUES (?, ?, ?)')
    .run(req.params.id, name.trim(), color || 'blue');
  res
    .status(201)
    .json(db.prepare('SELECT * FROM epics WHERE id = ?').get(info.lastInsertRowid));
});

r.delete('/:id/epics/:epicId', (req, res) => {
  db.prepare('DELETE FROM epics WHERE id = ?').run(req.params.epicId);
  res.status(204).end();
});

export default r;
