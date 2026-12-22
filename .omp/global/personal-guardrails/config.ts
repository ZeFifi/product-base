import { readFileSync } from 'node:fs';

export interface PersonalConfig {
  secretPaths: string[];
  /** Readable, but only the owner changes them. */
  ownerOnlyPaths: string[];
}

export function readPersonalConfig(): PersonalConfig {
  const text = readFileSync(new URL('config.json', import.meta.url), 'utf8');
  const config: PersonalConfig = JSON.parse(text);
  return config;
}
