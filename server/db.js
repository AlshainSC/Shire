import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const dir = dirname(fileURLToPath(import.meta.url));
const db = new Database(join(dir, 'shire.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(readFileSync(join(dir, 'schema.sql'), 'utf8'));

export default db;

export function seedDefaultColumns(projectId) {
  const insert = db.prepare(
    'INSERT INTO columns (project_id, name, position, is_done) VALUES (?, ?, ?, ?)'
  );
  insert.run(projectId, 'To Do', 0, 0);
  insert.run(projectId, 'In Progress', 1, 0);
  insert.run(projectId, 'Done', 2, 1);
}

export function logEvent(taskId, columnId) {
  db.prepare('INSERT INTO task_events (task_id, column_id) VALUES (?, ?)').run(
    taskId,
    columnId
  );
}

export function parseTask(row) {
  return row ? { ...row, tags: JSON.parse(row.tags || '[]') } : row;
}
