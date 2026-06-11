import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  Menu,
  Portal,
  Text,
} from '@chakra-ui/react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import TaskCard from '../components/TaskCard.jsx';
import FilterBar, { applyFilter, emptyFilter } from '../components/FilterBar.jsx';
import { useDialogs } from '../components/dialogs.jsx';
import { api } from '../api.js';

function SortableCard({ task, ctx }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id, data: { task } });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  return (
    <TaskCard
      task={task}
      ctx={ctx}
      dragRef={setNodeRef}
      style={style}
      dragProps={{ ...listeners, ...attributes }}
    />
  );
}

function Column({ column, taskIds, taskById, ctx, onMoveColumn, index, total }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${column.id}`, data: { column } });
  const tasks = taskIds.map((id) => taskById.get(id)).filter(Boolean);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const inputRef = useRef(null);
  const { project, refresh } = ctx;
  const dialogs = useDialogs();

  useEffect(() => {
    if (adding) inputRef.current?.focus();
  }, [adding]);

  const addTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setAdding(false);
    await api.post('/api/tasks', {
      project_id: project.id,
      column_id: column.id,
      sprint_id: ctx.sprints.find((s) => s.status === 'active')?.id ?? null,
      title,
    });
    setTitle('');
    refresh();
  };

  const rename = async () => {
    const res = await dialogs.prompt({
      title: 'Rename column',
      fields: [{ name: 'name', label: 'Name', defaultValue: column.name }],
    });
    if (res?.name?.trim()) {
      await api.patch(`/api/projects/${project.id}/columns/${column.id}`, {
        name: res.name,
      });
      refresh();
    }
  };

  const markDone = async () => {
    await api.patch(`/api/projects/${project.id}/columns/${column.id}`, { is_done: true });
    refresh();
  };

  const remove = async () => {
    const ok = await dialogs.confirm({
      title: 'Delete column',
      message: `Delete "${column.name}"? Its tasks move to the first column.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await api.del(`/api/projects/${project.id}/columns/${column.id}`);
    refresh();
  };

  return (
    <Box
      ref={setNodeRef}
      minW="72"
      w="72"
      bg={isOver ? 'brand.subtle' : 'bg.muted'}
      borderRadius="lg"
      p="3"
      alignSelf="flex-start"
      maxH="full"
      overflowY="auto"
    >
      <Flex justify="space-between" align="center" mb="3">
        <Heading size="xs" textTransform="uppercase" color="fg.muted">
          {column.name}{' '}
          <Text as="span" fontWeight="normal">
            {tasks.length}
          </Text>
          {!!column.is_done && (
            <Text as="span" ml="1" color="green.500">
              ✓
            </Text>
          )}
        </Heading>
        <Menu.Root>
          <Menu.Trigger asChild>
            <Button variant="ghost" size="xs">
              ⋯
            </Button>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content>
                <Menu.Item value="rename" onClick={rename}>
                  Rename
                </Menu.Item>
                <Menu.Item
                  value="left"
                  disabled={index === 0}
                  onClick={() => onMoveColumn(column.id, -1)}
                >
                  Move left
                </Menu.Item>
                <Menu.Item
                  value="right"
                  disabled={index === total - 1}
                  onClick={() => onMoveColumn(column.id, 1)}
                >
                  Move right
                </Menu.Item>
                <Menu.Item value="done" onClick={markDone} disabled={!!column.is_done}>
                  Mark as Done column
                </Menu.Item>
                <Menu.Item value="delete" color="red.500" onClick={remove}>
                  Delete
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>
      </Flex>

      <SortableContext items={taskIds} strategy={verticalListSortingStrategy}>
        {tasks.map((t) => (
          <SortableCard key={t.id} task={t} ctx={ctx} />
        ))}
      </SortableContext>

      {adding ? (
        <form onSubmit={addTask}>
          <Input
            ref={inputRef}
            size="sm"
            bg="bg"
            placeholder="Task title — Enter to add"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => !title.trim() && setAdding(false)}
            data-quickadd={index === 0 ? 'true' : undefined}
          />
        </form>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          w="full"
          data-board-addbtn={index === 0 ? 'true' : undefined}
          onClick={() => setAdding(true)}
        >
          + Add task
        </Button>
      )}
    </Box>
  );
}

export default function BoardPage() {
  const ctx = useOutletContext();
  const { columns, tasks, sprints, project, refresh } = ctx;
  const [filter, setFilter] = useState(emptyFilter);
  const [items, setItems] = useState({}); // columnId -> ordered task ids
  const [activeId, setActiveId] = useState(null);
  const dialogs = useDialogs();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const activeSprint = sprints.find((s) => s.status === 'active');
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const boardTasks = useMemo(
    () =>
      applyFilter(
        tasks.filter(
          (t) =>
            t.parent_id === null &&
            (activeSprint ? t.sprint_id === activeSprint.id : t.sprint_id !== null)
        ),
        filter
      ),
    [tasks, filter, activeSprint]
  );

  // rebuild local ordering whenever server data or filters change
  useEffect(() => {
    const next = {};
    for (const c of columns) {
      next[c.id] = boardTasks.filter((t) => t.column_id === c.id).map((t) => t.id);
    }
    setItems(next);
  }, [columns, boardTasks]);

  const findContainer = (id) => {
    if (String(id).startsWith('col-')) return Number(String(id).slice(4));
    const key = Object.keys(items).find((colId) => items[colId].includes(id));
    return key === undefined ? null : Number(key);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'n' && !/input|textarea|select/i.test(e.target.tagName)) {
        e.preventDefault();
        document.querySelector('[data-board-addbtn]')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onMoveColumn = async (colId, dir) => {
    const order = columns.map((c) => c.id);
    const i = order.indexOf(colId);
    const j = i + dir;
    [order[i], order[j]] = [order[j], order[i]];
    await api.post(`/api/projects/${project.id}/columns/reorder`, { order });
    refresh();
  };

  // move the dragged card between columns live so cards make room
  const onDragOver = ({ active, over }) => {
    if (!over) return;
    const from = findContainer(active.id);
    const to = findContainer(over.id);
    if (from === null || to === null || from === to) return;
    setItems((prev) => {
      const fromIds = prev[from].filter((id) => id !== active.id);
      const toIds = [...prev[to]];
      const overIndex = toIds.indexOf(over.id);
      toIds.splice(overIndex === -1 ? toIds.length : overIndex, 0, active.id);
      return { ...prev, [from]: fromIds, [to]: toIds };
    });
  };

  const onDragEnd = async ({ active, over }) => {
    setActiveId(null);
    const container = findContainer(active.id);
    if (container === null) return;
    let order = items[container];
    if (over && !String(over.id).startsWith('col-') && over.id !== active.id) {
      const overContainer = findContainer(over.id);
      if (overContainer === container) {
        order = arrayMove(order, order.indexOf(active.id), order.indexOf(over.id));
        setItems((prev) => ({ ...prev, [container]: order }));
      }
    }
    await api.post(`/api/tasks/${active.id}/move`, {
      column_id: container,
      order,
    });
    refresh();
  };

  const onDragCancel = () => {
    setActiveId(null);
    const next = {};
    for (const c of columns) {
      next[c.id] = boardTasks.filter((t) => t.column_id === c.id).map((t) => t.id);
    }
    setItems(next);
  };

  const addColumn = async () => {
    const res = await dialogs.prompt({
      title: 'Add column',
      confirmLabel: 'Add',
      fields: [{ name: 'name', label: 'Name' }],
    });
    if (res?.name?.trim()) {
      await api.post(`/api/projects/${project.id}/columns`, { name: res.name });
      refresh();
    }
  };

  return (
    <Box p="6" h="full">
      <FilterBar filter={filter} setFilter={setFilter} ctx={ctx} />
      {!activeSprint && (
        <Text fontSize="sm" color="fg.muted" mb="3">
          No active sprint — showing all sprint-assigned tasks. Start a sprint from the
          Backlog tab.
        </Text>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={({ active }) => setActiveId(active.id)}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <Flex gap="4" align="flex-start" h="calc(100% - 60px)">
          {columns.map((col, i) => (
            <Column
              key={col.id}
              column={col}
              index={i}
              total={columns.length}
              taskIds={items[col.id] ?? []}
              taskById={taskById}
              ctx={ctx}
              onMoveColumn={onMoveColumn}
            />
          ))}
          <Button variant="outline" size="sm" minW="40" onClick={addColumn}>
            + Add column
          </Button>
        </Flex>
        <DragOverlay>
          {activeId && taskById.get(activeId) ? (
            <TaskCard task={taskById.get(activeId)} ctx={ctx} />
          ) : null}
        </DragOverlay>
      </DndContext>
    </Box>
  );
}
