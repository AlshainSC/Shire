import { HStack, Input } from '@chakra-ui/react';
import AppSelect from './AppSelect.jsx';
import { PRIORITIES } from '../api.js';

export const emptyFilter = { text: '', priority: '', epic: '', tag: '' };

export function applyFilter(tasks, filter) {
  return tasks.filter((t) => {
    if (filter.text && !t.title.toLowerCase().includes(filter.text.toLowerCase()))
      return false;
    if (filter.priority && t.priority !== filter.priority) return false;
    if (filter.epic && String(t.epic_id) !== filter.epic) return false;
    if (filter.tag && !t.tags.includes(filter.tag)) return false;
    return true;
  });
}

export default function FilterBar({ filter, setFilter, ctx }) {
  const { epics, tasks } = ctx;
  const tags = [...new Set(tasks.flatMap((t) => t.tags))].sort();
  const select = (key, label, options) => (
    <AppSelect
      width="10rem"
      value={filter[key]}
      onChange={(v) => setFilter({ ...filter, [key]: v })}
      options={[{ label, value: '' }, ...options]}
    />
  );

  return (
    <HStack mb="4" gap="2">
      <Input
        size="sm"
        width="64"
        placeholder="Search tasks…"
        value={filter.text}
        onChange={(e) => setFilter({ ...filter, text: e.target.value })}
      />
      {select('priority', 'All priorities', PRIORITIES.map((p) => ({ label: p, value: p })))}
      {select('epic', 'All epics', epics.map((e) => ({ label: e.name, value: String(e.id) })))}
      {select('tag', 'All tags', tags.map((t) => ({ label: t, value: t })))}
    </HStack>
  );
}
