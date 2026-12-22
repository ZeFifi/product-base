// Runs scripts/check.sh when the agent wants to stop, and sends it back to work while it fails. The
// script executes dependencies, so it only runs inside the sandbox. OMP_CHECK_GATE=off turns the
// gate off for a session.
import { spawn } from 'node:child_process';

import { type ExtensionApi, type ExtensionContext, findSandbox } from '../guardrails/lib/types.ts';

const MAX_FAILURES = 3;
/** OMP stops waiting for a `session_stop` handler after 30 seconds, and lets the agent stop. */
const HANDLER_BUDGET_MS = 25_000;
const CHECK_TIMEOUT_MS = 10 * 60_000;

const BLOCKED_HINT =
  "If a check is wrong or you can't reach something, don't work around it. Say what's blocking you.";

interface CheckRun {
  result: Promise<{ passed: boolean; output: string }>;
  cancel(): void;
}

function runChecks(command: string, cwd: string): CheckRun {
  // Its own process group, so that cancelling also stops the tools the script started.
  const child = spawn('/bin/bash', ['-c', command], {
    cwd,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  const collect = (chunk: Buffer): void => {
    output = (output + chunk.toString()).slice(-200_000);
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  const cancel = (): void => {
    try {
      if (child.pid !== undefined && child.exitCode === null) process.kill(-child.pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
  };
  const timer = setTimeout(cancel, CHECK_TIMEOUT_MS);
  const result = new Promise<{ passed: boolean; output: string }>((done) => {
    child.on('error', (error) => done({ passed: false, output: error.message }));
    child.on('close', (code) => {
      clearTimeout(timer);
      done({ passed: code === 0, output });
    });
  });
  return { result, cancel };
}

/** The command that runs the checks in the sandbox, or null when the sandbox is off or broken. */
async function sandboxedCheck(cwd: string): Promise<string | null> {
  const sandbox = findSandbox();
  if (!sandbox?.covers(cwd)) return null;
  try {
    return await sandbox.wrap('bash scripts/check.sh', cwd);
  } catch {
    return null;
  }
}

/** The last 80 lines, 8,000 characters at most, without colour codes. */
function tail(output: string): string {
  // eslint-disable-next-line no-control-regex
  const plain = output.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '').trimEnd();
  return plain.split('\n').slice(-80).join('\n').slice(-8000);
}

export default function checkGate(pi: ExtensionApi): void {
  let failures = 0;
  let running: CheckRun | undefined;

  pi.setLabel('Check gate');

  /** Shown and saved, but kept from the model: it would start another turn. */
  const tellUser = (content: string): void =>
    pi.sendMessage({ customType: 'check-gate', content, display: true, excludeFromContext: true });

  /** What to tell the agent, or undefined when it may stop. */
  function verdict(passed: boolean, output: string, ctx: ExtensionContext): string | undefined {
    if (passed) {
      failures = 0;
      return undefined;
    }
    failures += 1;
    if (failures < MAX_FAILURES) {
      return `scripts/check.sh fails (${failures} of ${MAX_FAILURES}). Fix the cause, then finish.\n${BLOCKED_HINT}\n\n${tail(output)}`;
    }
    failures = 0;
    const message = `Check gate: scripts/check.sh failed ${MAX_FAILURES} times in a row. The agent stops here and the work is NOT done.\n\n${tail(output)}`;
    ctx.ui.notify(message.split('\n')[0] ?? message, 'error');
    tellUser(message);
    return undefined;
  }

  pi.on('session_stop', async (_event, ctx) => {
    if (process.env['OMP_CHECK_GATE'] === 'off') return undefined;
    if (!running) {
      const command = await sandboxedCheck(ctx.cwd);
      if (command === null) {
        const message = 'Check gate: the sandbox is not active, so scripts/check.sh was not run.';
        ctx.ui.notify(message, 'warning');
        tellUser(message);
        return undefined;
      }
      running = runChecks(command, ctx.cwd);
    }
    const run = running;
    const budget = new Promise<null>((done) => {
      setTimeout(() => done(null), HANDLER_BUDGET_MS).unref();
    });
    const result = await Promise.race([run.result, budget]);
    if (result) {
      running = undefined;
      const reason = verdict(result.passed, result.output, ctx);
      return reason === undefined ? undefined : { decision: 'block', reason };
    }
    if (ctx.mode === 'print' || ctx.mode === 'json') {
      // The process would exit before the result: keep the turn open until it is known.
      return { decision: 'block', reason: 'The checks are still running. Reply only: waiting.' };
    }
    ctx.ui.notify('Check gate: scripts/check.sh is still running…', 'info');
    void run.result.then(({ passed, output }) => {
      if (running !== run) return;
      running = undefined;
      const reason = verdict(passed, output, ctx);
      if (reason === undefined) return;
      pi.sendMessage(
        { customType: 'check-gate', content: reason, display: true },
        { triggerTurn: true, deliverAs: 'nextTurn' },
      );
    });
    return undefined;
  });

  // The user spoke before the result: it no longer describes the code, and the next stop reruns it.
  pi.on('agent_start', (_event, ctx) => {
    if (ctx.mode === 'print' || ctx.mode === 'json') return undefined;
    running?.cancel();
    running = undefined;
    return undefined;
  });
  pi.on('session_shutdown', () => {
    running?.cancel();
    return undefined;
  });
}
