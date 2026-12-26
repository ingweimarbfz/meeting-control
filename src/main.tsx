import '@fontsource-variable/archivo';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './estilos.css';

// Permite abrir la página sin internet en un celular que ya la visitó.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}

createRoot(document.getElementById('root')!).render(<App />);
