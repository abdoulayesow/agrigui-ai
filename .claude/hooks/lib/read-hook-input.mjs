// Shared stdin reader for this repo's hooks. Every hook is fail-open: if the
// payload can't be parsed or the handler throws, it exits 0 so a hook bug never
// wedges work.
export function readHookInput(handler) {
  let raw = '';
  process.stdin.on('data', (chunk) => (raw += chunk));
  process.stdin.on('end', async () => {
    try {
      await handler(JSON.parse(raw));
    } catch {
      process.exit(0);
    }
  });
}

// Exit 2 feeds stderr back to the model and blocks the PreToolUse call.
export function reportToModel(message) {
  console.error(message);
  process.exit(2);
}
