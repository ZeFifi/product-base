// Architecture rules. Each comment names the AGENTS.md section that explains it.
const SERVER_ONLY = 'node_modules/(postgres|drizzle-orm|drizzle-kit|resend)/';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'client-imports-api',
      severity: 'error',
      comment:
        'Clients (web, mobile) talk to the API over HTTP, never by importing it. See AGENTS.md, "Protected patterns".',
      from: { path: '^apps/(web|mobile)/' },
      to: { path: '^apps/api/' },
    },
    {
      name: 'client-imports-server-package',
      severity: 'error',
      comment:
        'Database and e-mail packages hold server values: they never ship to a client. See AGENTS.md, "Protected patterns".',
      from: { path: '^apps/(web|mobile)/' },
      to: { path: SERVER_ONLY },
    },
    {
      name: 'api-imports-client',
      severity: 'error',
      comment:
        'The API never depends on a client: share code through packages/. See AGENTS.md, "Protected patterns".',
      from: { path: '^apps/api/' },
      to: { path: '^apps/(web|mobile)/' },
    },
    {
      name: 'package-imports-app',
      severity: 'error',
      comment:
        'Packages are shared by every app, so they never import one. See AGENTS.md, "Protected patterns".',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Circular imports break module order and tests. See AGENTS.md, "Protected patterns".',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(routeTree\\.gen\\.ts|\\.output|dist)' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'default'],
      extensions: ['.ts', '.tsx', '.js', '.mjs'],
    },
    reporterOptions: { text: { highlightFocused: true } },
  },
};
