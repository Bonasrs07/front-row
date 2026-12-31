import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: {
    assetsInlineLimit: 0, // the page's security rules only accept files of its own
    rolldownOptions: { input: ['index.html', 'overlay/index.html'] },
  },
});
