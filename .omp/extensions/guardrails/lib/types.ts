// The part of OMP's extension API these files use, checked against omp 19.8.9. Declared here
// because the omp package is not a dependency of this repo: type-checking must work without it.

export type ToolInput = Record<string, unknown>;

export interface ToolCallEvent {
  toolName: string;
  toolCallId: string;
  input: ToolInput;
}

export interface ToolCallResult {
  block?: boolean;
  reason?: string;
  input?: ToolInput;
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
