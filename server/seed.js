import db, { seedDefaultColumns, logEvent } from './db.js';

const existing = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
if (existing > 0) {
  console.log('Database already has data; skipping seed.');
  process.exit(0);
}

const dayOffset = (n) => {
  const d = new Date(Date.now() + n * 86400000);
  return d.toISOString().slice(0, 10);
};

const proj = db
  .prepare('INSERT INTO projects (name, key) VALUES (?, ?)')
  .run('Shire', 'SHR');
const pid = proj.lastInsertRowid;
seedDefaultColumns(pid);
const cols = db
  .prepare('SELECT * FROM columns WHERE project_id = ? ORDER BY position')
  .all(pid);
const [todo, inProgress, done] = cols;

const epic = db
  .prepare('INSERT INTO epics (project_id, name, color) VALUES (?, ?, ?)')
  .run(pid, 'MVP', 'purple');

const sprint = db
  .prepare(
    "INSERT INTO sprints (project_id, name, start_date, end_date, status) VALUES (?, ?, ?, ?, 'active')"
  )
  .run(pid, 'Sprint 1', dayOffset(-5), dayOffset(9));

const insertTask = db.prepare(
  `INSERT INTO tasks (project_id, column_id, sprint_id, epic_id, title, description,
    priority, tags, position, start_date, due_date, completed_at, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`
);

const seedTasks = [
  // [col, sprint, title, priority, tags, start, due, completedDaysAgo, createdDaysAgo]
  [done, sprint, 'Set up project scaffolding', 'high', ['infra'], -5, -4, 4, 6],
  [done, sprint, 'Design database schema', 'high', ['backend'], -5, -3, 3, 6],
  [inProgress, sprint, 'Build kanban board view', 'urgent', ['frontend'], -3, 2, null, 5],
  [inProgress, sprint, 'Task detail dialog', 'medium', ['frontend'], -2, 3, null, 5],
  [todo, sprint, 'Sprint burndown chart', 'medium', ['frontend', 'charts'], 0, 5, null, 4],
  [todo, sprint, 'Cumulative flow diagram', 'low', ['charts'], 2, 7, null, 4],
  [todo, null, 'Keyboard shortcuts', 'low', ['ux'], null, null, null, 3],
  [todo, null, 'Export data as JSON', 'medium', ['backend'], null, null, null, 3],
  [todo, null, 'Dark mode toggle', 'low', ['ux'], null, null, null, 2],
];

let pos = 0;
for (const [col, spr, title, priority, tags, start, due, doneAgo, createdAgo] of seedTasks) {
  const info = insertTask.run(
    pid,
    col.id,
    spr ? spr.lastInsertRowid : null,
    epic.lastInsertRowid,
    title,
    `Part of the initial build-out of Shire.`,
    priority,
    JSON.stringify(tags),
    pos++,
    start === null ? null : dayOffset(start),
    due === null ? null : dayOffset(due),
    doneAgo === null ? null : new Date(Date.now() - doneAgo * 86400000).toISOString(),
    `-${createdAgo} days`
  );
  const tid = info.lastInsertRowid;
  // backdated event trail for CFD
  db.prepare(
    "INSERT INTO task_events (task_id, column_id, occurred_at) VALUES (?, ?, datetime('now', ?))"
  ).run(tid, todo.id, `-${createdAgo} days`);
  if (col.id !== todo.id) {
    db.prepare(
      "INSERT INTO task_events (task_id, column_id, occurred_at) VALUES (?, ?, datetime('now', ?))"
    ).run(tid, col.id, `-${doneAgo ?? 1} days`);
  }
}

// task links: CFD blocked by burndown example
const ids = db.prepare('SELECT id, title FROM tasks WHERE project_id = ?').all(pid);
const byTitle = (t) => ids.find((x) => x.title === t).id;
db.prepare('INSERT INTO task_links (task_id, linked_task_id, type) VALUES (?, ?, ?)').run(
  byTitle('Sprint burndown chart'),
  byTitle('Cumulative flow diagram'),
  'blocks'
);

// subtask example
db.prepare(
  `INSERT INTO tasks (project_id, column_id, parent_id, title, priority, position)
   VALUES (?, ?, ?, ?, 'medium', 0)`
).run(pid, todo.id, byTitle('Build kanban board view'), 'Card drag & drop');

console.log('Seeded sample project.');
