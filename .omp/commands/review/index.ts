// `/review [base]`: the diff is read by an agent that never saw the author's conversation, then its
// findings are checked by another one. Replaces OMP's built-in `/review`, whose reviewer does not
// know REVIEW.md. The agents are in .omp/agents/.
interface CommandApi {
  exec(command: string, args: string[]): Promise<{ stdout: string; code: number }>;
}

interface Command {
  name: string;
  description: string;
  execute(args: string[]): Promise<string>;
}

const prompt = (base: string, untracked: string): string => `\
Have the current change reviewed by agents that know nothing about this conversation. Do not review
it yourself, and do not add context, explanations or opinions to their tasks: what you know as the
author is what the review must do without.

1. Call \`task\` with one item: agent \`fresh-reviewer\`, task:
   "Review the change \`git diff ${base}\` in this repository.${untracked}"
2. If it reports findings, call \`task\` with one item: agent \`finding-verifier\`, task: "Verify these
   findings about \`git diff ${base}\`:" followed by the reviewer's findings, copied word for word.
3. Report to the user the confirmed findings, with file and line, then the rejected ones in one line
   each with the reason. Stop there: one round only, and no fix before the user has chosen.
`;

export default function reviewCommand(api: CommandApi): Command {
  const git = async (...args: string[]): Promise<string> => {
    const { stdout, code } = await api.exec('git', args);
    return code === 0 ? stdout.trim() : '';
  };
  return {
    name: 'review',
    description: 'Review the current change with fresh eyes, against REVIEW.md',
    async execute([target = 'origin/main']) {
      const base = (await git('merge-base', target, 'HEAD')) || target;
      const untracked = (await git('ls-files', '--others', '--exclude-standard'))
        .split('\n')
        .filter(Boolean);
      const extra =
        untracked.length > 0 ? ` Also read these new files: ${untracked.join(', ')}.` : '';
      return prompt(base, extra);
    },
  };
}
