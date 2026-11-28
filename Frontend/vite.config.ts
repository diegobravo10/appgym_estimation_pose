import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// El backend FastAPI (TESIS/Backend) escuchará por defecto en el puerto 8000.
// Se puede cambiar con APPGYM_BACKEND en un archivo .env.local.
export default defineConfig(({ mode }) => {
  const backend = loadEnv(mode, '.', 'APPGYM_').APPGYM_BACKEND ?? 'http://localhost:8000';
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': backend,
        '/ws': { target: backend.replace(/^http/, 'ws'), ws: true },
      },
    },
  };
});
