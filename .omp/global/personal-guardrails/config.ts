import { readFileSync } from 'node:fs';

export interface ProjectSettings {
  allowedDomains?: string[];
  allowLocalPorts?: number[];
  /** Values the project needs in the sandbox, where its .env cannot be read. Test values only. */
  env?: Record<string, string>;
}

export interface PersonalConfig {
  secretPaths: string[];
  /** Readable, but only the owner changes them. */
  ownerOnlyPaths: string[];
  sandbox: {
    disabledIn: string[];
    allowedDomains: string[];
    allowWrite: string[];
    allowLocalPorts: number[];
    passEnv: string[];
    projects: Record<string, ProjectSettings>;
  };
}

export function readPersonalConfig(): PersonalConfig {
  const text = readFileSync(new URL('config.json', import.meta.url), 'utf8');
  const config: PersonalConfig = JSON.parse(text);
  return config;
}
