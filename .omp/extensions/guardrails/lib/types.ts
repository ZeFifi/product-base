// The part of OMP's extension API these files use, checked against omp 19.8.9. Declared here
// because the omp package is not a dependency of this repo: type-checking must work without it.

export type ToolInput = Record<string, unknown>;

export interface ToolCallEvent {
  toolName: string;
  toolCallId: string;
  input: ToolInput;
}

export interface ToolResultEvent {
  toolName: string;
  content: readonly { type: string; text?: string }[];
}

export interface ToolCallResult {
  block?: boolean;
  reason?: string;
  input?: ToolInput;
}

/** A conversation message, as sent to the model. */
export interface ContextMessage {
  role: string;
  content?: string | { type: string; name?: string; arguments?: ToolInput }[];
}

export interface StopResult {
  decision?: 'block';
  reason?: string;
}

export interface ExtensionContext {
  cwd: string;
  mode: 'tui' | 'rpc' | 'json' | 'print';
  agent: { kind: 'main' | 'sub' };
  ui: { notify(message: string, type?: 'info' | 'warning' | 'error'): void };
}

type Handler<Event, Result> = (
  event: Event,
  ctx: ExtensionContext,
) => Promise<Result | undefined> | Result | undefined;

export interface ExtensionApi {
  setLabel(label: string): void;
  on(event: 'tool_call', handler: Handler<ToolCallEvent, ToolCallResult>): void;
  on(event: 'tool_result', handler: Handler<ToolResultEvent, { additionalContext?: string }>): void;
  on(
    event: 'context',
    handler: Handler<{ messages: ContextMessage[] }, { messages: ContextMessage[] }>,
  ): void;
  on(event: 'session_stop', handler: Handler<unknown, StopResult>): void;
  on(
    event: 'session_start' | 'session_shutdown' | 'agent_start',
    handler: Handler<unknown, undefined>,
  ): void;
  sendMessage(
    message: {
      customType: string;
      content: string;
      display: boolean;
      excludeFromContext?: boolean;
    },
    options?: { triggerTurn?: boolean; deliverAs?: 'nextTurn' },
  ): void;
}

/** What the personal sandbox extension publishes, so that repo extensions can rely on it. */
export interface Sandbox {
  /** Whether commands run from `cwd` are sandboxed. */
  covers(cwd: string): boolean;
  /** Shell command that runs `command` inside the sandbox. Throws when the sandbox cannot start. */
  wrap(command: string, cwd: string): Promise<string>;
}

// On globalThis because each extension loads its own copy of this module.
const SANDBOX = Symbol.for('personal-guardrails.sandbox');

export const publishSandbox = (sandbox: Sandbox): void => {
  Reflect.set(globalThis, SANDBOX, sandbox);
};

export function findSandbox(): Sandbox | undefined {
  const sandbox: Sandbox | undefined = Reflect.get(globalThis, SANDBOX);
  return sandbox;
}
