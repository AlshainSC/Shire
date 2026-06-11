import { createContext, useContext, useState } from 'react';
import {
  Box,
  Button,
  CloseButton,
  Dialog,
  Input,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react';

const Ctx = createContext(null);
export const useDialogs = () => useContext(Ctx);

// Chakra-rendered replacements for window.prompt / confirm / alert.
// confirm({ title, message, confirmLabel, danger }) -> boolean
// prompt({ title, message, fields: [{ name, label, type, defaultValue }] }) -> object | null
// alert({ title, message }) -> void
export function DialogProvider({ children }) {
  const [req, setReq] = useState(null);
  const [values, setValues] = useState({});

  const open = (config) =>
    new Promise((resolve) => {
      setValues(
        Object.fromEntries(
          (config.fields ?? []).map((f) => [f.name, f.defaultValue ?? ''])
        )
      );
      setReq({ ...config, resolve });
    });

  const api = {
    confirm: (cfg) => open({ kind: 'confirm', confirmLabel: 'Confirm', ...cfg }),
    prompt: (cfg) => open({ kind: 'prompt', confirmLabel: 'Save', ...cfg }),
    alert: (cfg) => open({ kind: 'alert', confirmLabel: 'OK', ...cfg }),
  };

  const finish = (result) => {
    req?.resolve(result);
    setReq(null);
  };
  const submit = (e) => {
    e.preventDefault();
    finish(req.kind === 'prompt' ? values : true);
  };
  const cancel = () => {
    if (!req) return;
    finish(req.kind === 'prompt' ? null : req.kind === 'confirm' ? false : undefined);
  };

  return (
    <Ctx.Provider value={api}>
      {children}
      <Dialog.Root
        open={!!req}
        onOpenChange={(e) => !e.open && cancel()}
        size="sm"
        role={req?.kind === 'confirm' ? 'alertdialog' : 'dialog'}
      >
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content as="form" onSubmit={submit}>
              <Dialog.Header>
                <Dialog.Title>{req?.title}</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body>
                <Stack gap="3">
                  {req?.message && <Text fontSize="sm">{req.message}</Text>}
                  {(req?.fields ?? []).map((f, i) => (
                    <Box key={f.name}>
                      <Text fontSize="xs" fontWeight="semibold" color="fg.muted" mb="1">
                        {f.label}
                      </Text>
                      <Input
                        autoFocus={i === 0}
                        type={f.type ?? 'text'}
                        value={values[f.name] ?? ''}
                        onChange={(e) =>
                          setValues((v) => ({ ...v, [f.name]: e.target.value }))
                        }
                      />
                    </Box>
                  ))}
                </Stack>
              </Dialog.Body>
              <Dialog.Footer>
                {req?.kind !== 'alert' && (
                  <Button type="button" variant="ghost" onClick={cancel}>
                    Cancel
                  </Button>
                )}
                <Button type="submit" colorPalette={req?.danger ? 'red' : 'brand'}>
                  {req?.confirmLabel}
                </Button>
              </Dialog.Footer>
              <Dialog.CloseTrigger asChild>
                <CloseButton size="sm" />
              </Dialog.CloseTrigger>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </Ctx.Provider>
  );
}
