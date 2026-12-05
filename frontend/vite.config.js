import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // xfwd sender klientens IP videre, så rate limiting per IP ser browseren og ikke proxyen.
    proxy: { '/api': { target: 'http://backend:3000', xfwd: true } },
  },
});
