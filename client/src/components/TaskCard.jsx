import { Badge, Box, Card, HStack, Text } from '@chakra-ui/react';
import { PRIORITY_COLOR } from '../api.js';

export default function TaskCard({ task, ctx, dragProps = {}, dragRef, style }) {
  const { tasks, epics, links, project, openTask } = ctx;
  const epic = epics.find((e) => e.id === task.epic_id);
  const subtasks = tasks.filter((t) => t.parent_id === task.id);
  const doneSubtasks = subtasks.filter((t) => t.completed_at).length;
  const blockers = links.filter(
    (l) =>
      l.type === 'blocks' &&
      l.linked_task_id === task.id &&
      !tasks.find((t) => t.id === l.task_id)?.completed_at
  );

  return (
    <Card.Root
      ref={dragRef}
      style={style}
      size="sm"
      mb="2"
      cursor="grab"
      _hover={{ borderColor: 'brand.400' }}
      onClick={() => openTask(task.id)}
      {...dragProps}
    >
      <Card.Body p="3">
        <Text fontSize="sm" fontWeight="medium" mb="2">
          <Text as="span" color="fg.muted" mr="1">
            {project.key}-{task.id}
          </Text>
          {task.title}
        </Text>
        <HStack gap="1" flexWrap="wrap">
          <Badge colorPalette={PRIORITY_COLOR[task.priority]} size="sm">
            {task.priority}
          </Badge>
          {epic && (
            <Badge colorPalette={epic.color} size="sm" variant="subtle">
              {epic.name}
            </Badge>
          )}
          {blockers.length > 0 && (
            <Badge colorPalette="red" size="sm" variant="solid">
              blocked
            </Badge>
          )}
          {subtasks.length > 0 && (
            <Badge size="sm" variant="outline">
              {doneSubtasks}/{subtasks.length}
            </Badge>
          )}
          {task.tags.map((t) => (
            <Badge key={t} size="sm" variant="surface">
              {t}
            </Badge>
          ))}
        </HStack>
        {task.due_date && (
          <Box mt="1">
            <Text fontSize="xs" color="fg.muted">
              due {task.due_date}
            </Text>
          </Box>
        )}
      </Card.Body>
    </Card.Root>
  );
}
