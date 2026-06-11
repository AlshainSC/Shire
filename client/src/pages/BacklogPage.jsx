import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Badge,
  Box,
  Button,
  Card,
  Flex,
  Heading,
  HStack,
  Input,
  Text,
} from '@chakra-ui/react';
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core';
import FilterBar, { applyFilter, emptyFilter } from '../components/FilterBar.jsx';
import { useDialogs } from '../components/dialogs.jsx';
import { api, PRIORITY_COLOR, EPIC_COLORS } from '../api.js';

function Row({ task, ctx }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `task-${task.id}`,
    data: { task },
  });
  const { project, epics, openTask } = ctx;
  const epic = epics.find((e) => e.id === task.epic_id);
  return (
    <Flex
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{
        transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined,
        opacity: isDragging ? 0.6 : 1,
        position: 'relative',
        zIndex: isDragging ? 10 : undefined,
      }}
      align="center"
      gap="3"
      px="3"
      py="2"
      bg="bg"
      borderBottomWidth="1px"
      cursor="grab"
      _hover={{ bg: 'bg.subtle' }}
      onClick={() => openTask(task.id)}
    >
      <Text fontSize="xs" color="fg.muted" w="14" flexShrink={0}>
        {project.key}-{task.id}
      </Text>
      <Text fontSize="sm" flex="1" truncate>
        {task.title}
      </Text>
      {epic && (
        <Badge colorPalette={epic.color} size="sm" variant="subtle">
          {epic.name}
        </Badge>
      )}
      <Badge colorPalette={PRIORITY_COLOR[task.priority]} size="sm" w="16" justifyContent="center">
        {task.priority}
      </Badge>
    </Flex>
  );
}

function DropList({ id, children, isEmptyText }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <Box
      ref={setNodeRef}
      bg={isOver ? 'brand.subtle' : 'transparent'}
      borderRadius="md"
      minH="10"
    >
      {children}
      {isEmptyText && (
        <Text fontSize="sm" color="fg.muted" p="3">
          {isEmptyText}
        </Text>
      )}
    </Box>
  );
}

function SprintPanel({ sprint, tasks, ctx }) {
  const { project, refresh } = ctx;
  const done = tasks.filter((t) => t.completed_at).length;
  const dialogs = useDialogs();

  const act = async (action) => {
    try {
      await api.post(`/api/projects/${project.id}/sprints/${sprint.id}/${action}`);
      refresh();
    } catch (e) {
      dialogs.alert({ title: 'Sprint action failed', message: e.message });
    }
  };

  const setDates = async () => {
    const res = await dialogs.prompt({
      title: `${sprint.name} dates`,
      fields: [
        {
          name: 'start_date',
          label: 'Start date',
          type: 'date',
          defaultValue: sprint.start_date || '',
        },
        {
          name: 'end_date',
          label: 'End date',
          type: 'date',
          defaultValue: sprint.end_date || '',
        },
      ],
    });
    if (!res) return;
    await api.patch(`/api/projects/${project.id}/sprints/${sprint.id}`, {
      start_date: res.start_date || null,
      end_date: res.end_date || null,
    });
    refresh();
  };

  const remove = async () => {
    const ok = await dialogs.confirm({
      title: 'Delete sprint',
      message: `Delete ${sprint.name}? Its tasks return to the backlog.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await api.del(`/api/projects/${project.id}/sprints/${sprint.id}`);
    refresh();
  };

  return (
    <Card.Root mb="4">
      <Card.Body p="0">
        <Flex px="3" py="2" align="center" gap="3" bg="bg.muted" borderTopRadius="md">
          <Heading size="sm">{sprint.name}</Heading>
          {sprint.status === 'active' && (
            <Badge colorPalette="green" size="sm">
              active
            </Badge>
          )}
          <Text fontSize="xs" color="fg.muted" flex="1">
            {sprint.start_date && sprint.end_date
              ? `${sprint.start_date} → ${sprint.end_date}`
              : 'no dates set'}{' '}
            · {done}/{tasks.length} done
          </Text>
          <Button size="xs" variant="ghost" onClick={setDates}>
            Dates
          </Button>
          {sprint.status === 'planned' && (
            <Button size="xs" colorPalette="brand" onClick={() => act('start')}>
              Start sprint
            </Button>
          )}
          {sprint.status === 'active' && (
            <Button size="xs" colorPalette="green" variant="outline" onClick={() => act('complete')}>
              Complete sprint
            </Button>
          )}
          <Button size="xs" variant="ghost" colorPalette="red" onClick={remove}>
            ✕
          </Button>
        </Flex>
        <DropList
          id={`sprint-${sprint.id}`}
          isEmptyText={tasks.length === 0 ? 'Drag tasks here from the backlog.' : null}
        >
          {tasks.map((t) => (
            <Row key={t.id} task={t} ctx={ctx} />
          ))}
        </DropList>
      </Card.Body>
    </Card.Root>
  );
}

function EpicManager({ ctx }) {
  const { epics, project, refresh } = ctx;
  const [name, setName] = useState('');
  const dialogs = useDialogs();

  const add = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const color = EPIC_COLORS[epics.length % EPIC_COLORS.length];
    await api.post(`/api/projects/${project.id}/epics`, { name, color });
    setName('');
    refresh();
  };

  return (
    <Box mb="4">
      <Heading size="xs" mb="2" color="fg.muted">
        EPICS
      </Heading>
      <HStack flexWrap="wrap" gap="2">
        {epics.map((ep) => (
          <Badge key={ep.id} colorPalette={ep.color} size="md">
            {ep.name}
            <Box
              as="span"
              cursor="pointer"
              ml="1"
              onClick={async () => {
                const ok = await dialogs.confirm({
                  title: 'Delete epic',
                  message: `Delete epic "${ep.name}"? Tasks keep their other fields.`,
                  confirmLabel: 'Delete',
                  danger: true,
                });
                if (!ok) return;
                await api.del(`/api/projects/${project.id}/epics/${ep.id}`);
                refresh();
              }}
            >
              ✕
            </Box>
          </Badge>
        ))}
        <form onSubmit={add}>
          <Input
            size="xs"
            w="40"
            placeholder="New epic — Enter"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </form>
      </HStack>
    </Box>
  );
}

export default function BacklogPage() {
  const ctx = useOutletContext();
  const { tasks, sprints, project, refresh } = ctx;
  const [filter, setFilter] = useState(emptyFilter);
  const [sprintName, setSprintName] = useState('');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const topLevel = applyFilter(
    tasks.filter((t) => t.parent_id === null),
    filter
  );
  const backlog = topLevel
    .filter((t) => t.sprint_id === null)
    .sort((a, b) => a.position - b.position);
  const openSprints = sprints.filter((s) => s.status !== 'completed');

  const onDragEnd = async ({ active, over }) => {
    if (!over) return;
    const task = active.data.current.task;
    const overId = String(over.id);
    if (overId === 'backlog') {
      await api.post(`/api/tasks/${task.id}/move`, { sprint_id: null });
    } else if (overId.startsWith('sprint-')) {
      await api.post(`/api/tasks/${task.id}/move`, {
        sprint_id: Number(overId.slice(7)),
      });
    } else if (overId.startsWith('task-')) {
      // dropped on a row: adopt that row's list; if backlog, reorder above it
      const overTask = tasks.find((t) => t.id === Number(overId.slice(5)));
      if (!overTask || overTask.id === task.id) return;
      if (overTask.sprint_id === null) {
        const order = backlog.filter((t) => t.id !== task.id).map((t) => t.id);
        const idx = order.indexOf(overTask.id);
        order.splice(idx === -1 ? order.length : idx, 0, task.id);
        await api.post(`/api/tasks/${task.id}/move`, { sprint_id: null, order });
      } else {
        await api.post(`/api/tasks/${task.id}/move`, { sprint_id: overTask.sprint_id });
      }
    }
    refresh();
  };

  const createSprint = async (e) => {
    e.preventDefault();
    if (!sprintName.trim()) return;
    await api.post(`/api/projects/${project.id}/sprints`, { name: sprintName });
    setSprintName('');
    refresh();
  };

  return (
    <Box p="6" maxW="5xl" mx="auto">
      <FilterBar filter={filter} setFilter={setFilter} ctx={ctx} />
      <EpicManager ctx={ctx} />

      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        {openSprints.map((s) => (
          <SprintPanel
            key={s.id}
            sprint={s}
            tasks={topLevel.filter((t) => t.sprint_id === s.id)}
            ctx={ctx}
          />
        ))}

        <form onSubmit={createSprint}>
          <HStack mb="6">
            <Input
              size="sm"
              w="64"
              placeholder="New sprint name"
              value={sprintName}
              onChange={(e) => setSprintName(e.target.value)}
            />
            <Button size="sm" type="submit" variant="outline">
              Create sprint
            </Button>
          </HStack>
        </form>

        <Card.Root>
          <Card.Body p="0">
            <Flex px="3" py="2" bg="bg.muted" borderTopRadius="md" align="center">
              <Heading size="sm" flex="1">
                Backlog
              </Heading>
              <Text fontSize="xs" color="fg.muted">
                {backlog.length} task{backlog.length === 1 ? '' : 's'} — drag to reorder
                or into a sprint
              </Text>
            </Flex>
            <DropList
              id="backlog"
              isEmptyText={backlog.length === 0 ? 'Backlog is empty.' : null}
            >
              {backlog.map((t) => (
                <Row key={t.id} task={t} ctx={ctx} />
              ))}
            </DropList>
          </Card.Body>
        </Card.Root>
      </DndContext>
    </Box>
  );
}
