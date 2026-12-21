import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 3000 },
  resolve: { tsconfigPaths: true },
  plugins: [
    // Start must come before the React plugin (TanStack Start docs).
    tanstackStart(),
    // Nitro builds the Node production server in .output/.
    nitro(),
    viteReact(),
    tailwindcss(),
  ],
});
