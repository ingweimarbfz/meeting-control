// Une los archivos del servidor en uno solo, listo para pegar en script.google.com.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const partes = readdirSync('apps-script')
  .filter((archivo) => archivo.endsWith('.js'))
  .sort()
  .map((archivo) => `// ===== ${archivo} =====\n${readFileSync(`apps-script/${archivo}`, 'utf8')}`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/Codigo.gs', partes.join('\n'));
console.log('Listo: dist/Codigo.gs');
