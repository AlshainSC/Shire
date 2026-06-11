import { Router } from 'express';
import db, { logEvent, parseTask } from '../db.js';

const r = Router();

const getTask = (id) =>
  parseTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));

r.post('/', (req, res) => {
  const {
    project_id,
    title,
    description = '',
    priority = 'medium',
    column_id = null,
    sprint_id = null,
    epic_id = null,
    parent_id = null,
    tags = [],
    start_date = null,
    due_date = null,
  } = req.body;
  if (!project_id || !title)
    return res.status(400).json({ error: 'project_id and title required' });
  const col =
    column_id ||
    db
      .prepare('SELECT id FROM columns WHERE project_id = ? ORDER BY position LIMIT 1')
      .get(project_id)?.id;
  const max = db
    .prepare(
      'SELECT COALESCE(MAX(position), -1) AS m FROM tasks WHERE project_id = ? AND column_id = ?'
    )
    .get(project_id, col).m;
  const info = db
    .prepare(
      `INSERT INTO tasks (project_id, column_id, sprint_id, epic_id, parent_id, title,
        description, priority, tags, position, start_date, due_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      project_id,
      col,
      sprint_id,
      epic_id,
      parent_id,
      title.trim(),
      description,
      priority,
      JSON.stringify(tags),
      max + 1,
      start_date,
      due_date
    );
  logEvent(info.lastInsertRowid, col);
  res.status(201).json(getTask(info.lastInsertRowid));
});

r.patch('/:id', (req, res) => {
  const t = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!t) return res.status(404).json({ error: 'not found' });
  const allowed = [
    'title',
    'description',
    'priority',
    'sprint_id',
    'epic_id',
    'parent_id',
    'start_date',
    'due_date',
  ];
  const updates = [];
  const values = [];
  for (const key of allowed) {
    if (key in req.body) {
      updates.push(`${key} = ?`);
      values.push(req.body[key]);
    }
  }
  if ('tags' in req.body) {
    updates.push('tags = ?');
    values.push(JSON.stringify(req.body.tags));
  }
  if (updates.length) {
    db.prepare(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`).run(
      ...values,
      req.params.id
    );
  }
  res.json(getTask(req.params.id));
});

// move between/within columns (and optionally sprint), with ordered ids per column
r.post('/:id/move', (req, res) => {
  const { column_id, order, sprint_id } = req.body; // order: task ids in target column
  const t = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!t) return res.status(404).json({ error: 'not found' });
  db.transaction(() => {
    if (column_id !== undefined && column_id !== t.column_id) {
      const col = db.prepare('SELECT * FROM columns WHERE id = ?').get(column_id);
      db.prepare('UPDATE tasks SET column_id = ?, completed_at = ? WHERE id = ?').run(
        column_id,
        col?.is_done ? new Date().toISOString() : null,
        req.params.id
      );
      logEvent(t.id, column_id);
    }
    if (sprint_id !== undefined) {
      db.prepare('UPDATE tasks SET sprint_id = ? WHERE id = ?').run(
        sprint_id,
        req.params.id
      );
    }
    if (Array.isArray(order)) {
      const upd = db.prepare('UPDATE tasks SET position = ? WHERE id = ?');
      order.forEach((taskId, i) => upd.run(i, taskId));
    }
  })();
  res.json(getTask(req.params.id));
});

r.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

// ---- links ----
r.post('/:id/links', (req, res) => {
  const { linked_task_id, type = 'relates' } = req.body;
  if (!linked_task_id) return res.status(400).json({ error: 'linked_task_id required' });
  try {
    const info = db
      .prepare('INSERT INTO task_links (task_id, linked_task_id, type) VALUES (?, ?, ?)')
      .run(req.params.id, linked_task_id, type);
    res
      .status(201)
      .json(db.prepare('SELECT * FROM task_links WHERE id = ?').get(info.lastInsertRowid));
  } catch {
    res.status(409).json({ error: 'link already exists' });
  }
});

r.delete('/:id/links/:linkId', (req, res) => {
  db.prepare('DELETE FROM task_links WHERE id = ?').run(req.params.linkId);
  res.status(204).end();
});

export default r;
