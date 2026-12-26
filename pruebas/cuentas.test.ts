import { pbkdf2Sync } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { crearClaveTemporal, derivarClave } from '../src/cuentas';

describe('contraseñas en el navegador', () => {
  it('derivan la misma clave sin importar cómo se escriba el usuario', async () => {
    const esperada = pbkdf2Sync('mi frase', 'meeting-control:rosa', 600_000, 32, 'sha256').toString('hex');
    expect(await derivarClave(' Rosa', 'mi frase')).toBe(esperada);
    expect(await derivarClave('luis', 'mi frase')).not.toBe(esperada);
  });
  it('las temporales no usan signos que se confundan', () => {
    const claves = Array.from({ length: 200 }, crearClaveTemporal);
    expect(new Set(claves).size).toBe(200);
    for (const clave of claves) expect(clave).toMatch(/^([a-hjkmnp-z2-9]{4}-){2}[a-hjkmnp-z2-9]{4}$/);
  });
});
