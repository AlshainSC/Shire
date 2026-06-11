import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Button,
  Card,
  Flex,
  Heading,
  HStack,
  IconButton,
  Input,
  Text,
} from '@chakra-ui/react';
import { api } from '../api.js';
import ColorModeToggle from '../components/ColorModeToggle.jsx';
import { useDialogs } from '../components/dialogs.jsx';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState('');
  const navigate = useNavigate();
  const dialogs = useDialogs();

  const load = () => api.get('/api/projects').then(setProjects);
  useEffect(() => {
    load();
  }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const p = await api.post('/api/projects', { name });
    setName('');
    navigate(`/p/${p.id}/board`);
  };

  const remove = async (id) => {
    const ok = await dialogs.confirm({
      title: 'Delete project',
      message: 'Delete this project and all of its tasks?',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    await api.del(`/api/projects/${id}`);
    load();
  };

  return (
    <Box maxW="2xl" mx="auto" p="8">
      <Flex justify="space-between" align="center" mb="1">
        <Heading size="2xl">Shire</Heading>
        <ColorModeToggle />
      </Flex>
      <Text color="fg.muted" mb="8">
        Minimal task tracking for software teams.
      </Text>

      <form onSubmit={create}>
        <HStack mb="8">
          <Input
            placeholder="New project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" colorPalette="brand">
            Create
          </Button>
        </HStack>
      </form>

      {projects.map((p) => (
        <Card.Root key={p.id} mb="3" _hover={{ bg: 'bg.subtle' }} cursor="pointer">
          <Card.Body py="4" onClick={() => navigate(`/p/${p.id}/board`)}>
            <Flex justify="space-between" align="center">
              <Box>
                <Heading size="md">
                  {p.name}{' '}
                  <Text as="span" color="fg.muted" fontSize="sm" fontWeight="normal">
                    {p.key}
                  </Text>
                </Heading>
                <Text color="fg.muted" fontSize="sm">
                  {p.task_count} task{p.task_count === 1 ? '' : 's'}
                </Text>
              </Box>
              <IconButton
                aria-label="Delete project"
                variant="ghost"
                colorPalette="red"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  remove(p.id);
                }}
              >
                ✕
              </IconButton>
            </Flex>
          </Card.Body>
        </Card.Root>
      ))}
      {projects.length === 0 && (
        <Text color="fg.muted" textAlign="center" mt="12">
          No projects yet — create one above to get started.
        </Text>
      )}
    </Box>
  );
}
