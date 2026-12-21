import { type HealthResponse, healthResponseSchema } from '@product-base/shared';

const API_URL = import.meta.env['VITE_API_URL'] ?? 'http://localhost:8787';

/** Fetches `/health` and parses it with the shared schema: types alone don't validate network data. */
export async function fetchHealth(fetcher: typeof fetch = fetch): Promise<HealthResponse> {
  const response = await fetcher(`${API_URL}/health`);
  if (!response.ok) throw new Error(`GET /health failed with status ${response.status}`);
  return healthResponseSchema.parse(await response.json());
}
