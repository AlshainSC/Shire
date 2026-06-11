import { useCallback, useEffect, useState } from 'react';
import { Link as RouterLink, Outlet, useParams, useLocation } from 'react-router-dom';
import { Box, Button, Flex, Heading, HStack, Spinner, Text } from '@chakra-ui/react';
import { api } from '../api.js';
import TaskDialog from '../components/TaskDialog.jsx';
import ColorModeToggle from '../components/ColorModeToggle.jsx';

const TABS = [
  { path: 'board', label: 'Board' },
  { path: 'backlog', label: 'Backlog' },
  { path: 'timeline', label: 'Timeline' },
];

export default function ProjectLayout() {
  const { projectId } = useParams();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [openTaskId, setOpenTaskId] = useState(null);

  const refresh = useCallback(
    () =>
      api
        .get(`/api/projects/${projectId}/full`)
        .then(setData)
        .catch((e) => setError(e.message)),
    [projectId]
  );

  useEffect(() => {
    setData(null);
    refresh();
  }, [refresh]);

  if (error)
    return (
      <Text color="red.500" p="8">
        {error}
      </Text>
    );
  if (!data)
    return (
      <Flex h="100vh" align="center" justify="center">
        <Spinner size="xl" />
      </Flex>
    );

  const ctx = { ...data, refresh, openTask: setOpenTaskId };
  const activeSprint = data.sprints.find((s) => s.status === 'active');

  return (
    <Flex direction="column" h="100vh">
      <Flex
        as="header"
        px="6"
        py="3"
        borderBottomWidth="1px"
        align="center"
        gap="6"
        flexShrink={0}
      >
        <HStack gap="3">
          <Button asChild variant="ghost" size="sm">
            <RouterLink to="/">← Projects</RouterLink>
          </Button>
          <Heading size="md">{data.project.name}</Heading>
          {activeSprint && (
            <Text fontSize="sm" color="fg.muted">
              {activeSprint.name} · ends {activeSprint.end_date}
            </Text>
          )}
        </HStack>
        <HStack gap="1">
          {TABS.map((t) => {
            const active = location.pathname.endsWith(t.path);
            return (
              <Button
                key={t.path}
                asChild
                size="sm"
                variant={active ? 'subtle' : 'ghost'}
                colorPalette={active ? 'brand' : 'gray'}
              >
                <RouterLink to={`/p/${projectId}/${t.path}`}>{t.label}</RouterLink>
              </Button>
            );
          })}
        </HStack>
        <Box ml="auto">
          <ColorModeToggle />
        </Box>
      </Flex>
      <Box flex="1" overflow="auto" bg="bg.subtle">
        <Outlet context={ctx} />
      </Box>
      {openTaskId && (
        <TaskDialog
          taskId={openTaskId}
          ctx={ctx}
          onClose={() => {
            setOpenTaskId(null);
            refresh();
          }}
        />
      )}
    </Flex>
  );
}
