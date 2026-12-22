// Reads the obvious structure of a shell command: enough to find `git reset --hard` in a chain, a
// substitution or `sh -c '…'`. A variable or a script file can still hide a command: only the
// sandbox sees those, and only for files and network.

interface SimpleCommand {
  words: string[];
  /** Files after `>`, `>>`, `<`… */
  redirects: { write: boolean; target: string }[];
}

export interface Command extends SimpleCommand {
  /** Program name without its folder. */
  program: string;
  args: string[];
}

interface Heredoc {
  command: SimpleCommand;
  delimiter: string;
}

/** Index just after the `)` closing a substitution whose content starts at `start`. */
function endOfSubstitution(text: string, start: number): number {
  let depth = 1;
  let quote = '';
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (char === '\\' && quote !== "'") i++;
    else if (quote !== '') quote = char === quote ? '' : quote;
    else if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth++;
    else if (char === ')' && --depth === 0) return i + 1;
  }
  return text.length;
}

/** Splits a command line into simple commands, substitutions included. */
function parse(text: string): SimpleCommand[] {
  const commands: SimpleCommand[] = [];
  const heredocs: Heredoc[] = [];
  let current: SimpleCommand = { words: [], redirects: [] };
  let word: string | null = null;
  let redirect: { write: boolean; heredoc: boolean } | null = null;

  const endWord = (): void => {
    if (word === null) return;
    if (redirect?.heredoc) heredocs.push({ command: current, delimiter: word });
    else if (redirect) current.redirects.push({ write: redirect.write, target: word });
    else current.words.push(word);
    word = null;
    redirect = null;
  };
  const endCommand = (): void => {
    endWord();
    if (current.words.length > 0 || current.redirects.length > 0) commands.push(current);
    current = { words: [], redirects: [] };
  };
  const substitution = (start: number): number => {
    const end = endOfSubstitution(text, start);
    commands.push(...parse(text.slice(start, end - 1)));
    word = `${word ?? ''}$()`;
    return end - 1;
  };
  const backticks = (start: number): number => {
    const end = text.indexOf('`', start);
    const stop = end === -1 ? text.length : end;
    commands.push(...parse(text.slice(start, stop)));
    word = `${word ?? ''}$()`;
    return stop;
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i] ?? '';
    const next = text[i + 1] ?? '';
    if (char === '\\') {
      if (next !== '\n') word = (word ?? '') + next;
      i++;
    } else if (char === "'") {
      const end = text.indexOf("'", i + 1);
      const stop = end === -1 ? text.length : end;
      word = (word ?? '') + text.slice(i + 1, stop);
      i = stop;
    } else if (char === '"') {
      word ??= '';
      for (i++; i < text.length && text[i] !== '"'; i++) {
        if (text[i] === '\\') word += text[++i] ?? '';
        else if (text[i] === '$' && text[i + 1] === '(') i = substitution(i + 2);
        else if (text[i] === '`') i = backticks(i + 1);
        else word += text[i];
      }
    } else if (char === '`') {
      i = backticks(i + 1);
    } else if ((char === '$' || char === '<' || char === '>') && next === '(') {
      i = substitution(i + 2);
    } else if (char === '<' || char === '>') {
      // `2>file`: the digit names a descriptor, not an argument.
      if (word !== null && /^\d+$/.test(word)) word = null;
      endWord();
      const operator = /^(?:<<<|<<-?|<>|<&|>>|>\||>&|<|>)/.exec(text.slice(i))?.[0] ?? char;
      redirect = { write: operator.includes('>'), heredoc: /^<<-?$/.test(operator) };
      i += operator.length - 1;
    } else if (char === '#' && word === null) {
      const end = text.indexOf('\n', i);
      i = end === -1 ? text.length : end - 1;
    } else if (char === '\n') {
      endCommand();
      for (const { command, delimiter } of heredocs.splice(0)) {
        const lines = text.slice(i + 1).split('\n');
        const end = lines.findIndex((line) => line.trim() === delimiter);
        const body = lines.slice(0, end === -1 ? lines.length : end).join('\n');
        // A heredoc is only a script when a shell reads it.
        if (resolveCommands(command).some(({ program }) => SHELLS.has(program))) {
          commands.push(...parse(body));
        }
        i += body.length + delimiter.length + 2;
      }
    } else if (/[;&|(){}]/.test(char) && !(/[{}]/.test(char) && word !== null)) {
      if (char === '&' && next === '>') endWord();
      else endCommand();
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word = (word ?? '') + char;
    }
  }
  endCommand();
  return commands;
}

const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish']);
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'while', 'until', 'do', 'time', '!']);
/** Programs that run the command given in their arguments. */
const WRAPPERS = new Set(
  (
    'env command builtin exec nohup setsid time timeout nice ionice stdbuf caffeinate sudo doas ' +
    'arch xargs parallel watch find fd entr flock ifne rtk npx pnpx bunx pnpm npm yarn bun corepack'
  ).split(' '),
);
const ASSIGNMENT = /^[A-Za-z_]\w*\+?=/;

const programName = (word: string): string => (word.split('/').pop() ?? word).toLowerCase();

/** The command itself, plus each command it launches: `env X=1 git …`, `sh -c '…'`. */
function resolveCommands(command: SimpleCommand): Command[] {
  const start = command.words.findIndex((word) => !ASSIGNMENT.test(word) && !KEYWORDS.has(word));
  const words = start === -1 ? [] : command.words.slice(start);
  const program = programName(words[0] ?? '');
  const args = words.slice(1);
  const found: Command[] = [{ ...command, program, args }];

  if (SHELLS.has(program)) {
    const flag = args.findIndex((arg) => /^-[a-z]*c[a-z]*$/i.test(arg));
    if (flag !== -1) found.push(...readCommands(args[flag + 1] ?? ''));
  } else if (program === 'eval') {
    found.push(...readCommands(args.join(' ')));
  } else if (/\/omp-sandbox-[^/]+\/run$/.test(words[0] ?? '')) {
    found.push(...readCommands(args[1] ?? ''));
  } else if (WRAPPERS.has(program)) {
    args.forEach((arg, index) => {
      if (arg.startsWith('-') || ASSIGNMENT.test(arg)) return;
      found.push(...resolveCommands({ words: args.slice(index), redirects: [] }));
    });
  }
  return found;
}

/** Every command a shell line runs, as far as its text shows. */
export const readCommands = (text: string): Command[] => parse(text).flatMap(resolveCommands);

export const quote = (text: string): string => `'${text.replaceAll("'", `'\\''`)}'`;
