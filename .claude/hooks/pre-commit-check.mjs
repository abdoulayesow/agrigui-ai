#!/usr/bin/env node
// PreToolUse(Bash) hook: before Claude runs `git commit`, run typecheck, lint and
// tests in parallel (~7s) and block the commit if any fails. Skipped when no
// code-affecting file has changed (docs-only commits). CI runs the same gates
// for every author; this is early feedback for Claude.
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { readHookInput, reportToModel } from './lib/read-hook-input.mjs';

const run = promisify(exec);

// `git commit` anywhere in the command (after env prefixes, `time`, `bash -c "…"`,
// continuation lines), allowing global flags such as `git -C "my dir" commit`.
// `git log --grep commit` and `git commit-tree` do not match.
const GIT_COMMIT = /\bgit(?:\s+-[^\s]+(?:\s+(?:"[^"]*"|'[^']*'|[^\s-][^\s]*))?)*\s+commit(?![\w-])/;
const CODE_PATH = /^(src|tests|prisma)\/|\.(ts|mjs|js)$|^package(-lock)?\.json$|^tsconfig|^eslint\.config/;
const CHECKS = ['npm run typecheck', 'npm run lint', 'npm test'];

async function changedFiles(cwd) {
  // Superset of what the commit can include: tracked changes vs HEAD plus
  // untracked files (covers `git add … && git commit` run as one command).
  const [{ stdout: tracked }, { stdout: untracked }] = await Promise.all([
    run('git diff --name-only HEAD', { cwd }),
    run('git ls-files --others --exclude-standard', { cwd }),
  ]);
  return `${tracked}${untracked}`.split('\n').filter(Boolean);
}

readHookInput(async (input) => {
  if (!GIT_COMMIT.test(input.tool_input?.command ?? '')) process.exit(0);

  // The repo the session is in (a worktree, if so) — not necessarily the main checkout.
  const { stdout } = await run('git rev-parse --show-toplevel', { cwd: input.cwd ?? process.cwd() });
  const cwd = stdout.trim();
  if (!(await changedFiles(cwd)).some((file) => CODE_PATH.test(file))) process.exit(0);

  const results = await Promise.allSettled(CHECKS.map((check) => run(check, { cwd, maxBuffer: 16 * 1024 * 1024 })));
  const failures = results.flatMap((result, i) =>
    result.status === 'rejected'
      ? [`### \`${CHECKS[i]}\`\n${`${result.reason.stdout ?? ''}${result.reason.stderr ?? ''}`.trim().slice(-1500)}`]
      : [],
  );
  if (failures.length === 0) process.exit(0);

  reportToModel(`Pre-commit check failed — fix before committing.\n\n${failures.join('\n\n')}`);
});
