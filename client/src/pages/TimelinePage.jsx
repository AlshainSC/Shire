import { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Badge,
  Box,
  Flex,
  Grid,
  GridItem,
  Heading,
  Tabs,
  Text,
} from '@chakra-ui/react';
import AppSelect from '../components/AppSelect.jsx';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api, PRIORITY_COLOR } from '../api.js';

const DAY = 86400000;
const toDate = (s) => new Date(s + 'T00:00:00');
const fmt = (d) => d.toISOString().slice(0, 10);

const CFD_COLORS = ['#94a3b8', '#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa'];

const tooltipStyle = {
  background: 'var(--chakra-colors-bg)',
  border: '1px solid var(--chakra-colors-border)',
  borderRadius: '8px',
  color: 'var(--chakra-colors-fg)',
};

function Gantt({ ctx }) {
  const { sprints, tasks, project, openTask } = ctx;
  const dated = tasks.filter((t) => t.start_date && t.due_date && t.parent_id === null);
  const sprintsWithDates = sprints.filter((s) => s.start_date && s.end_date);

  const range = useMemo(() => {
    const all = [
      ...dated.flatMap((t) => [t.start_date, t.due_date]),
      ...sprintsWithDates.flatMap((s) => [s.start_date, s.end_date]),
    ];
    if (!all.length) return null;
    const min = toDate(all.reduce((a, b) => (a < b ? a : b)));
    const max = toDate(all.reduce((a, b) => (a > b ? a : b)));
    const days = [];
    for (let d = new Date(min); d <= max; d = new Date(d.getTime() + DAY)) {
      days.push(new Date(d));
    }
    return { min, days };
  }, [tasks, sprints]);

  if (!range)
    return (
      <Text color="fg.muted" p="6">
        Nothing to chart yet — give tasks start/due dates or set sprint dates.
      </Text>
    );

  const dayIndex = (s) => Math.round((toDate(s) - range.min) / DAY);
  const today = fmt(new Date());
  const todayIdx = range.days.findIndex((d) => fmt(d) === today);
  const rows = [
    ...sprintsWithDates.map((s) => ({ kind: 'sprint', item: s })),
    ...dated.map((t) => ({ kind: 'task', item: t })),
  ];

  return (
    <Box overflowX="auto" p="2">
      <Grid
        templateColumns={`280px repeat(${range.days.length}, minmax(2.5rem, 1fr))`}
        alignItems="center"
        minW="fit-content"
      >
        <GridItem borderBottomWidth="2px" />
        {range.days.map((d, i) => (
          <GridItem
            key={i}
            py="2"
            borderBottomWidth="2px"
            bg={i === todayIdx ? 'brand.subtle' : 'transparent'}
            borderTopRadius={i === todayIdx ? 'md' : undefined}
          >
            <Text
              fontSize="xs"
              color={i === todayIdx ? 'brand.fg' : 'fg.muted'}
              fontWeight={i === todayIdx ? 'bold' : 'normal'}
              textAlign="center"
            >
              {d.getDate() === 1 || i === 0
                ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                : d.getDate()}
            </Text>
          </GridItem>
        ))}

        {rows.map(({ kind, item }) => {
          const start = dayIndex(item.start_date);
          const end = dayIndex(kind === 'sprint' ? item.end_date : item.due_date);
          return [
            <GridItem
              key={`${kind}-${item.id}-label`}
              py="2.5"
              pr="4"
              borderBottomWidth="1px"
              borderColor="border.muted"
            >
              <Text
                fontSize="sm"
                truncate
                fontWeight={kind === 'sprint' ? 'bold' : 'normal'}
                cursor={kind === 'task' ? 'pointer' : 'default'}
                _hover={kind === 'task' ? { color: 'brand.fg' } : undefined}
                onClick={kind === 'task' ? () => openTask(item.id) : undefined}
              >
                {kind === 'sprint' ? item.name : `${project.key}-${item.id} ${item.title}`}
              </Text>
            </GridItem>,
            <GridItem
              key={`${kind}-${item.id}-bar`}
              colStart={2 + start}
              colEnd={3 + end}
              py="2.5"
            >
              <Box
                h={kind === 'sprint' ? '4' : '7'}
                borderRadius="md"
                bg={
                  kind === 'sprint'
                    ? 'purple.300'
                    : item.completed_at
                      ? 'green.400'
                      : `${PRIORITY_COLOR[item.priority]}.400`
                }
                cursor={kind === 'task' ? 'pointer' : 'default'}
                _hover={kind === 'task' ? { opacity: 0.8 } : undefined}
                onClick={kind === 'task' ? () => openTask(item.id) : undefined}
                title={kind === 'sprint' ? item.name : item.title}
                display="flex"
                alignItems="center"
                px="2"
                overflow="hidden"
              >
                {kind === 'task' && end - start >= 2 && (
                  <Text fontSize="xs" color="white" truncate fontWeight="medium">
                    {item.title}
                  </Text>
                )}
              </Box>
            </GridItem>,
          ];
        })}
      </Grid>
      <Flex gap="3" mt="5" px="2">
        <Badge colorPalette="purple">sprint</Badge>
        <Badge colorPalette="green">done task</Badge>
        <Badge colorPalette="blue">open task (colored by priority)</Badge>
      </Flex>
    </Box>
  );
}

function Burndown({ ctx }) {
  const { sprints, project } = ctx;
  const candidates = sprints.filter((s) => s.start_date && s.end_date);
  const active = candidates.find((s) => s.status === 'active');
  const [sprintId, setSprintId] = useState(active?.id ?? candidates[0]?.id ?? '');
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!sprintId) return;
    api
      .get(`/api/projects/${project.id}/charts/burndown?sprint=${sprintId}`)
      .then(setData)
      .catch(() => setData(null));
  }, [sprintId, project.id]);

  if (!candidates.length)
    return (
      <Text color="fg.muted" p="6">
        No sprints with dates yet.
      </Text>
    );

  return (
    <Box p="4">
      <Box width="64" mb="4">
        <AppSelect
          value={sprintId}
          onChange={(v) => setSprintId(Number(v))}
          options={candidates.map((s) => ({
            label: `${s.name} (${s.status})`,
            value: String(s.id),
          }))}
        />
      </Box>
      {data && (
        <Box h="calc(100vh - 330px)" minH="420px">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.points}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="day" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend />
              <Line
                type="monotone"
                dataKey="ideal"
                stroke="#94a3b8"
                strokeDasharray="6 4"
                dot={false}
                name="Ideal"
              />
              <Line
                type="stepAfter"
                dataKey="remaining"
                stroke="#6366f1"
                strokeWidth={2.5}
                name="Remaining tasks"
              />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      )}
    </Box>
  );
}

function CFD({ ctx }) {
  const { project } = ctx;
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(`/api/projects/${project.id}/charts/cfd`).then(setData).catch(() => {});
  }, [project.id]);

  if (!data) return null;
  if (!data.points.length)
    return (
      <Text color="fg.muted" p="6">
        No activity recorded yet.
      </Text>
    );

  return (
    <Box p="4">
      <Box h="calc(100vh - 330px)" minH="420px">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data.points}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" fontSize={12} />
            <YAxis allowDecimals={false} fontSize={12} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend />
            {data.columns.map((c, i) => (
              <Area
                key={c.id}
                type="monotone"
                dataKey={c.name}
                stackId="1"
                stroke={CFD_COLORS[i % CFD_COLORS.length]}
                fill={CFD_COLORS[i % CFD_COLORS.length]}
                fillOpacity={0.7}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </Box>
      <Text fontSize="xs" color="fg.muted" mt="2">
        Task count per column per day. Widening bands indicate bottlenecks.
      </Text>
    </Box>
  );
}

export default function TimelinePage() {
  const ctx = useOutletContext();
  return (
    <Box p="6">
      <Heading size="md" mb="4">
        Timeline
      </Heading>
      <Tabs.Root defaultValue="gantt" variant="enclosed">
        <Tabs.List>
          <Tabs.Trigger value="gantt">Gantt</Tabs.Trigger>
          <Tabs.Trigger value="burndown">Burndown</Tabs.Trigger>
          <Tabs.Trigger value="cfd">Cumulative Flow</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="gantt">
          <Gantt ctx={ctx} />
        </Tabs.Content>
        <Tabs.Content value="burndown">
          <Burndown ctx={ctx} />
        </Tabs.Content>
        <Tabs.Content value="cfd">
          <CFD ctx={ctx} />
        </Tabs.Content>
      </Tabs.Root>
    </Box>
  );
}
