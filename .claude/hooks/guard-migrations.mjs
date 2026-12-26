#!/usr/bin/env node
// PreToolUse(Edit|Write) hook: block edits to a migration .sql file that is
// already committed (exists in HEAD). Applied migrations are immutable — editing
// one breaks its _prisma_migrations checksum. This is fast feedback for Claude;
// the CI job `migrations-immutable` is the gate for every author and write path.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { readHookInput, reportToModel } from './lib/read-hook-input.mjs';

const MIGRATION_SQL = /(^|\/)prisma\/migrations\/.+\.sql$/;

function isCommitted(file) {
  try {
    // Run from the file's own directory so worktrees resolve to their own repo.
    execFileSync('git', ['cat-file', '-e', `HEAD:./${path.basename(file)}`], {
      cwd: path.dirname(file),
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

readHookInput((input) => {
  const file = path.resolve(input.cwd ?? process.cwd(), input.tool_input?.file_path ?? '');
  if (!MIGRATION_SQL.test(file.replace(/\\/g, '/')) || !isCommitted(file)) process.exit(0);

  reportToModel(
    `[repo-guard] Blocked: ${file} is a committed migration. Applied migrations are immutable — ` +
      'create a NEW migration instead (CLAUDE.md says how).',
  );
});
