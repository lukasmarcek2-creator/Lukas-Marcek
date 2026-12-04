import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // relatívne cesty: funguje na snackpot.eu/app/ aj v natívnej appke (Capacitor)
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173
  }
});
