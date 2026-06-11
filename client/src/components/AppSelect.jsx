import { useMemo } from 'react';
import { Portal, Select, createListCollection } from '@chakra-ui/react';

const EMPTY = '$empty';

// Chakra-rendered select (no OS dropdown). Options: [{ label, value }] where
// value '' is allowed and maps to a sentinel internally.
export default function AppSelect({
  value,
  onChange,
  options,
  placeholder,
  width = '100%',
  size = 'sm',
  portalled = true,
}) {
  const collection = useMemo(
    () =>
      createListCollection({
        items: options.map((o) => ({
          label: o.label,
          value: o.value === '' ? EMPTY : String(o.value),
        })),
      }),
    [options]
  );

  const hasEmpty = options.some((o) => o.value === '');
  const current =
    value === '' || value === null || value === undefined ? EMPTY : String(value);
  const selectValue = current === EMPTY && !hasEmpty ? [] : [current];

  const positioner = (
    <Select.Positioner>
      <Select.Content>
        {collection.items.map((item) => (
          <Select.Item item={item} key={item.value}>
            <Select.ItemText>{item.label}</Select.ItemText>
            <Select.ItemIndicator />
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Positioner>
  );

  return (
    <Select.Root
      collection={collection}
      value={selectValue}
      onValueChange={(e) => onChange(e.value[0] === EMPTY ? '' : (e.value[0] ?? ''))}
      size={size}
      width={width}
    >
      <Select.HiddenSelect />
      <Select.Control>
        <Select.Trigger>
          <Select.ValueText placeholder={placeholder} />
        </Select.Trigger>
        <Select.IndicatorGroup>
          <Select.Indicator />
        </Select.IndicatorGroup>
      </Select.Control>
      {portalled ? <Portal>{positioner}</Portal> : positioner}
    </Select.Root>
  );
}
