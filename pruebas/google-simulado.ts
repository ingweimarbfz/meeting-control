// Ejecuta el servidor real de apps-script/ sobre sustitutos en memoria de los
// servicios de Google, para probarlo sin una cuenta.
import { createHash, createSign, generateKeyPairSync, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

export const CLIENTE = 'cliente-de-prueba.apps.googleusercontent.com';
export const DUENO = 'duena@gmail.com';

const conSigno = (datos: Buffer) => [...datos].map((b) => (b > 127 ? b - 256 : b));
const llaves = generateKeyPairSync('rsa', { modulusLength: 2048 });
const llavesAjenas = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwks = JSON.stringify({ keys: [{ ...llaves.publicKey.export({ format: 'jwk' }), kid: 'k1' }] });

class Hoja {
  filas: unknown[][] = [];
  constructor(public nombre: string) {}
  getName() { return this.nombre; }
  getMaxRows() { return 1000; }
  getLastRow() { return this.filas.length; }
  insertRowsAfter() {}
  clear() { this.filas = []; }
  deleteRow(numero: number) { this.filas.splice(numero - 1, 1); }
  setFrozenRows() {}
  getDataRange() { return { getValues: () => this.filas.map((f) => [...f]) }; }
  getRange(fila: number, columna: number, altas = 1, anchas = 1) {
    const rango = {
      getValues: () => Array.from({ length: altas }, (_f, i) => Array.from({ length: anchas }, (_c, j) => this.filas[fila - 1 + i]?.[columna - 1 + j] ?? '')),
      setNumberFormat: () => rango,
      setFontWeight: () => rango,
      setValues: (valores: unknown[][]) => {
        valores.forEach((v, i) => {
          const destino = (this.filas[fila - 1 + i] ??= []);
          v.forEach((celda, j) => { destino[columna - 1 + j] = celda; });
        });
        return rango;
      },
    };
    return rango;
  }
}

export interface Correo {
  to: string;
  name: string;
  subject: string;
  body: string;
  htmlBody: string;
  replyTo?: string;
  inlineImages: { logo: { bytes: number[]; tipo: string } };
}

export function crearServidor() {
  const propiedades = new Map<string, string>([['GOOGLE_CLIENT_ID', CLIENTE]]);
  const cache = new Map<string, string>();
  const hojas = new Map<string, Hoja>();
  const estado = { consultasDeLlaves: 0, cupoDeCorreos: 100, fallaElCorreo: false };
  const correos: Correo[] = [];
  /** Libros de fotografías, por id. */
  const librosDeFotos = new Map<string, Hoja>();
  /** Archivos y carpetas de Drive, por id. */
  const drive = new Map<string, { name: string; parents?: string[]; bytes: number[]; trashed: boolean }>();
  const enDrive = (id: string) => {
    const archivo = drive.get(id);
    if (!archivo) throw new Error('File not found');
    return archivo;
  };
  const abrir = (id: string) => {
    if (id === 'libro') return libro;
    const hojaFotos = librosDeFotos.get(id);
    if (!hojaFotos) throw new Error('Documento no encontrado');
    return { getId: () => id, getSheets: () => [hojaFotos] };
  };
  const libro = {
    getId: () => 'libro',
    getUrl: () => 'https://docs.google.com/spreadsheets/d/libro',
    getSheetByName: (n: string) => hojas.get(n) ?? null,
    insertSheet: (n: string) => { const h = new Hoja(n); hojas.set(n, h); return h; },
  };
  const contexto = vm.createContext({
    console: { log() {}, error() {} },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k: string) => propiedades.get(k) ?? null,
      setProperty: (k: string, v: string) => propiedades.set(k, v),
    }) },
    CacheService: { getScriptCache: () => ({
      get: (k: string) => cache.get(k) ?? null,
      put: (k: string, v: string) => cache.set(k, v),
      remove: (k: string) => cache.delete(k),
      getAll: (claves: string[]) => Object.fromEntries(claves.filter((k) => cache.has(k)).map((k) => [k, cache.get(k)!])),
      putAll: (valores: Record<string, string>) => Object.entries(valores).forEach(([k, v]) => cache.set(k, v)),
      removeAll: (claves: string[]) => claves.forEach((k) => cache.delete(k)),
    }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    SpreadsheetApp: {
      create: (nombre: string) => {
        if (!nombre.includes('fotografías')) return libro;
        const id = `fotos-${librosDeFotos.size + 1}`;
        librosDeFotos.set(id, new Hoja(nombre));
        return abrir(id);
      },
      openById: abrir,
      flush() {},
    },
    Session: { getEffectiveUser: () => ({ getEmail: () => DUENO }) },
    UrlFetchApp: { fetch: (url: string) => {
      if (url.includes('/drive/')) {
        const archivo = drive.get(url.match(/files\/([^?]+)/)![1]);
        return { getResponseCode: () => (archivo ? 200 : 404), getContent: () => archivo!.bytes };
      }
      estado.consultasDeLlaves++;
      return { getContentText: () => jwks };
    } },
    ScriptApp: { getOAuthToken: () => 'token' },
    Drive: { Files: {
      create: ({ name, parents }: { name: string; parents?: string[] }, blob: { bytes: number[] } | null) => {
        const id = `drive-${drive.size + 1}`;
        drive.set(id, { name, parents, bytes: blob?.bytes ?? [], trashed: false });
        return { id };
      },
      get: enDrive,
      update: (cambios: { trashed: boolean }, id: string) => Object.assign(enDrive(id), cambios),
    } },
    MailApp: {
      getRemainingDailyQuota: () => estado.cupoDeCorreos,
      sendEmail: (correo: Correo) => {
        if (estado.fallaElCorreo) throw new Error('Invalid email');
        correos.push(correo);
      },
    },
    Utilities: {
      base64Decode: (texto: string) => conSigno(Buffer.from(texto, 'base64')),
      base64Encode: (bytes: number[]) => Buffer.from(bytes).toString('base64'),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (_a: string, texto: string) => conSigno(createHash('sha256').update(texto).digest()),
      base64DecodeWebSafe: (texto: string) => conSigno(Buffer.from(texto, 'base64url')),
      getUuid: () => randomUUID(),
      newBlob: (bytes: number[], tipo?: string) => ({ bytes, tipo, getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
    },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput: (texto: string) => ({ texto, setMimeType() { return this; } }),
    },
  });
  for (const archivo of readdirSync('apps-script').filter((a) => a.endsWith('.js')).sort()) {
    vm.runInContext(readFileSync(`apps-script/${archivo}`, 'utf8'), contexto, { filename: archivo });
  }
  const servidor = contexto as unknown as {
    instalar(): void;
    enviarResumenPersonal(): void;
    doPost(e: { postData: { contents: string } }): { texto: string };
  };
  servidor.instalar();
  const recibir = (cuerpo: string) => servidor.doPost({ postData: { contents: cuerpo } }).texto;
  return {
    estado,
    correos,
    hojas,
    librosDeFotos,
    drive,
    instalar: servidor.instalar,
    enviarResumenPersonal: servidor.enviarResumenPersonal,
    cache,
    recibir,
    pedir: (accion: string, datos?: unknown, token?: string) =>
      JSON.parse(recibir(JSON.stringify({ accion, datos, token }))),
  };
}

export function crearToken(cambios: Record<string, unknown> = {}, opciones: { kid?: string; alg?: string; ajena?: boolean } = {}) {
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const mensaje = `${b64({ alg: opciones.alg ?? 'RS256', kid: opciones.kid ?? 'k1' })}.${b64({
    iss: 'https://accounts.google.com',
    aud: CLIENTE,
    exp: Math.floor(Date.now() / 1000) + 3600,
    email: DUENO,
    email_verified: true,
    name: 'Dueña Ñandú',
    ...cambios,
  })}`;
  const llave = (opciones.ajena ? llavesAjenas : llaves).privateKey;
  return `${mensaje}.${createSign('RSA-SHA256').update(mensaje).sign(llave).toString('base64url')}`;
}
