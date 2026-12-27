import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [tailwindcss(), react()],
  resolve: {
    alias: {
      'firebase/auth': path.resolve(__dirname, 'src/localDb/auth.js'),
      'firebase/firestore': path.resolve(__dirname, 'src/localDb/firestore.js'),
      'firebase/storage': path.resolve(__dirname, 'src/localDb/storage.js'),
    },
  },
});
