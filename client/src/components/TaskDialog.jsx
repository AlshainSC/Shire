import { useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  CloseButton,
  Dialog,
  Flex,
  Heading,
  HStack,
  Input,
  Portal,
  Text,
  Textarea,
} from '@chakra-ui/react';
import AppSelect from './AppSelect.jsx';
import { useDialogs } from './dialogs.jsx';
import { api, PRIORITIES, PRIORITY_COLOR } from '../api.js';

function Field({ label, children }) {
  return (
    <Box>
      <Text fontSize="xs" fontWeight="semibold" color="fg.muted" mb="1">
        {label}
      </Text>
      {children}
    </Box>
  );
}

// in-dialog selects must not portal, so the popup stays inside the dialog's
// focus trap and stacking context
function Select(props) {
  return <AppSelect portalled={false} {...props} />;
}

export default function TaskDialog({ taskId, ctx, onClose }) {
  const { tasks, sprints, epics, columns, links, project, refresh, openTask } = ctx;
  const dialogs = useDialogs();
  const task = tasks.find((t) => t.id === taskId);
  const [draft, setDraft] = useState(task);
  const [newSubtask, setNewSubtask] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [linkType, setLinkType] = useState('relates');

  useEffect(() => setDraft(tasks.find((t) => t.id === taskId)), [taskId, tasks]);
  if (!task || !draft) return null;

  const subtasks = tasks.filter((t) => t.parent_id === task.id);
  const taskLinks = links.filter(
    (l) => l.task_id === task.id || l.linked_task_id === task.id
  );
  const doneColumn = columns.find((c) => c.is_done);
  const firstColumn = columns[0];

  const save = async (patch) => {
    await api.patch(`/api/tasks/${task.id}`, patch);
    refresh();
  };

  const numeric = (v) => (v === '' ? null : Number(v));

  const addSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    await api.post('/api/tasks', {
      project_id: project.id,
      parent_id: task.id,
      column_id: task.column_id,
      title: newSubtask,
    });
    setNewSubtask('');
    refresh();
  };

  const toggleSubtask = async (st) => {
    await api.post(`/api/tasks/${st.id}/move`, {
      column_id: st.completed_at ? firstColumn.id : (doneColumn?.id ?? st.column_id),
    });
    refresh();
  };

  const addLink = async (e) => {
    e.preventDefault();
    if (!linkTarget) return;
    await api.post(`/api/tasks/${task.id}/links`, {
      linked_task_id: Number(linkTarget),
      type: linkType,
    });
    setLinkTarget('');
    refresh();
  };

  const removeTask = async () => {
    const ok = await dialogs.confirm({
      title: 'Delete task',
      message: `Delete "${task.title}" and its subtasks?`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await api.del(`/api/tasks/${task.id}`);
    onClose();
  };

  const linkLabel = (l) => {
    const otherId = l.task_id === task.id ? l.linked_task_id : l.task_id;
    const other = tasks.find((t) => t.id === otherId);
    const verb =
      l.type === 'relates' ? 'relates to' : l.task_id === task.id ? 'blocks' : 'blocked by';
    return { other, verb, otherId };
  };

  const linkableTasks = tasks.filter(
    (t) => t.id !== task.id && t.parent_id === null
  );

  return (
    <Dialog.Root open onOpenChange={(e) => !e.open && onClose()} size="lg">
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Box flex="1">
                <Text fontSize="xs" color="fg.muted">
                  {project.key}-{task.id}
                </Text>
                <Input
                  variant="flushed"
                  fontWeight="semibold"
                  fontSize="lg"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  onBlur={() => draft.title.trim() && save({ title: draft.title })}
                />
              </Box>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" />
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Dialog.Body>
              <Flex gap="6" direction={{ base: 'column', md: 'row' }}>
                <Box flex="2">
                  <Field label="Description">
                    <Textarea
                      rows={5}
                      value={draft.description}
                      onChange={(e) =>
                        setDraft({ ...draft, description: e.target.value })
                      }
                      onBlur={() => save({ description: draft.description })}
                      placeholder="What needs to be done, and why?"
                    />
                  </Field>

                  <Box mt="5">
                    <Heading size="xs" mb="2">
                      Subtasks {subtasks.length > 0 && `(${subtasks.filter((s) => s.completed_at).length}/${subtasks.length})`}
                    </Heading>
                    {subtasks.map((st) => (
                      <HStack key={st.id} mb="1">
                        <Checkbox.Root
                          size="sm"
                          checked={!!st.completed_at}
                          onCheckedChange={() => toggleSubtask(st)}
                        >
                          <Checkbox.HiddenInput />
                          <Checkbox.Control />
                          <Checkbox.Label
                            textDecoration={st.completed_at ? 'line-through' : 'none'}
                          >
                            {st.title}
                          </Checkbox.Label>
                        </Checkbox.Root>
                      </HStack>
                    ))}
                    <form onSubmit={addSubtask}>
                      <Input
                        size="sm"
                        mt="1"
                        placeholder="Add subtask — Enter to save"
                        value={newSubtask}
                        onChange={(e) => setNewSubtask(e.target.value)}
                      />
                    </form>
                  </Box>

                  <Box mt="5">
                    <Heading size="xs" mb="2">
                      Links
                    </Heading>
                    {taskLinks.map((l) => {
                      const { other, verb } = linkLabel(l);
                      if (!other) return null;
                      return (
                        <HStack key={l.id} mb="1" fontSize="sm">
                          <Badge
                            colorPalette={l.type === 'blocks' ? 'red' : 'gray'}
                            size="sm"
                          >
                            {verb}
                          </Badge>
                          <Text
                            cursor="pointer"
                            _hover={{ textDecoration: 'underline' }}
                            onClick={() => openTask(other.id)}
                          >
                            {project.key}-{other.id} {other.title}
                          </Text>
                          <CloseButton
                            size="2xs"
                            onClick={async () => {
                              await api.del(`/api/tasks/${task.id}/links/${l.id}`);
                              refresh();
                            }}
                          />
                        </HStack>
                      );
                    })}
                    <form onSubmit={addLink}>
                      <HStack mt="1">
                        <Select
                          width="9rem"
                          value={linkType}
                          onChange={setLinkType}
                          options={[
                            { label: 'relates to', value: 'relates' },
                            { label: 'blocks', value: 'blocks' },
                          ]}
                        />
                        <Select
                          value={linkTarget}
                          onChange={setLinkTarget}
                          placeholder="Choose task…"
                          options={linkableTasks.map((t) => ({
                            label: `${project.key}-${t.id} ${t.title}`,
                            value: String(t.id),
                          }))}
                        />
                        <Button size="sm" type="submit" variant="outline">
                          Link
                        </Button>
                      </HStack>
                    </form>
                  </Box>
                </Box>

                <Box flex="1" minW="48">
                  <Flex direction="column" gap="3">
                    <Field label="Priority">
                      <Select
                        value={draft.priority}
                        onChange={(v) => save({ priority: v })}
                        options={PRIORITIES.map((p) => ({ label: p, value: p }))}
                      />
                    </Field>
                    <Field label="Status">
                      <Select
                        value={draft.column_id ?? ''}
                        onChange={async (v) => {
                          await api.post(`/api/tasks/${task.id}/move`, {
                            column_id: Number(v),
                          });
                          refresh();
                        }}
                        options={columns.map((c) => ({
                          label: c.name,
                          value: String(c.id),
                        }))}
                      />
                    </Field>
                    <Field label="Sprint">
                      <Select
                        value={draft.sprint_id ?? ''}
                        onChange={(v) => save({ sprint_id: numeric(v) })}
                        options={[
                          { label: 'Backlog', value: '' },
                          ...sprints
                            .filter((s) => s.status !== 'completed')
                            .map((s) => ({ label: s.name, value: String(s.id) })),
                        ]}
                      />
                    </Field>
                    <Field label="Epic">
                      <Select
                        value={draft.epic_id ?? ''}
                        onChange={(v) => save({ epic_id: numeric(v) })}
                        options={[
                          { label: 'None', value: '' },
                          ...epics.map((ep) => ({
                            label: ep.name,
                            value: String(ep.id),
                          })),
                        ]}
                      />
                    </Field>
                    <Field label="Tags (comma-separated)">
                      <Input
                        size="sm"
                        value={draft.tags.join(', ')}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            tags: e.target.value.split(',').map((t) => t.trim()),
                          })
                        }
                        onBlur={() =>
                          save({ tags: draft.tags.filter(Boolean) })
                        }
                      />
                    </Field>
                    <Field label="Start date">
                      <Input
                        size="sm"
                        type="date"
                        value={draft.start_date ?? ''}
                        onChange={(e) => save({ start_date: e.target.value || null })}
                      />
                    </Field>
                    <Field label="Due date">
                      <Input
                        size="sm"
                        type="date"
                        value={draft.due_date ?? ''}
                        onChange={(e) => save({ due_date: e.target.value || null })}
                      />
                    </Field>
                    <Badge
                      colorPalette={PRIORITY_COLOR[draft.priority]}
                      alignSelf="flex-start"
                    >
                      {task.completed_at ? `completed ${task.completed_at.slice(0, 10)}` : `created ${task.created_at.slice(0, 10)}`}
                    </Badge>
                  </Flex>
                </Box>
              </Flex>
            </Dialog.Body>
            <Dialog.Footer>
              <Button variant="ghost" colorPalette="red" size="sm" onClick={removeTask}>
                Delete task
              </Button>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
