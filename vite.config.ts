import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Rutas relativas: el sitio funciona igual en GitHub Pages o en un dominio propio.
export default defineConfig({ base: './', plugins: [react()] });
