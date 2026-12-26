# meeting-control

Registro de asistencia a eventos: cada persona escanea un QR y se registra desde su celular. Solo los administradores ven los datos y el panel.

- **Web** (`src/`): React y Vite, pensada para GitHub Pages.
- **Servidor** (`apps-script/`): Google Apps Script. Guarda los registros en una hoja de cálculo y las fotos en una carpeta privada de Drive.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # completa los dos valores
npm run dev                  # http://localhost:5173
npm test                     # prueba el servidor real con servicios de Google simulados
npm run build
```

## Conectar la cuenta de Google (una sola vez)

Usa la cuenta que va a guardar la información.

**1. Servidor**

1. Ejecuta `npm run servidor`. Crea `dist/Codigo.gs`.
2. En [script.google.com](https://script.google.com) crea un proyecto y pega ese archivo en `Código.gs`.
3. En **Configuración del proyecto**, activa la opción de mostrar `appsscript.json` y reemplázalo por `apps-script/appsscript.json`.
4. Ejecuta la función `instalar` y acepta los permisos. Crea la hoja, la carpeta de fotos y te registra como administrador.
5. **Implementar > Nueva implementación > Aplicación web**: ejecutar como *tú*, acceso para *cualquier persona*. Copia la dirección que termina en `/exec`; es `VITE_API_URL`.

**2. Inicio de sesión**

1. En [Google Cloud Console](https://console.cloud.google.com/auth/clients) crea un cliente OAuth de tipo *Aplicación web*.
2. En **Orígenes autorizados de JavaScript** agrega `http://localhost`, `http://localhost:5173` y el dominio donde se publique la web.
3. El ID de cliente es `VITE_GOOGLE_CLIENT_ID`. Agrégalo también en Apps Script, en **Configuración del proyecto > Propiedades del script**, con el nombre `GOOGLE_CLIENT_ID`.

Al cambiar el servidor, vuelve a pegar el código y edita la implementación existente con una versión nueva; así la dirección no cambia.

## Administradores

Se manejan en la pestaña **Administradores** de la hoja: correo, nombre y `si` en la columna `activo`. Escribe `no` para quitar el acceso; se aplica de inmediato. Deben ser cuentas de Gmail o de Google Workspace.

Quien tenga acceso a la hoja o a la carpeta de fotos también puede ver los datos: no las compartas con enlace.

## Privacidad

Este repositorio no debe contener datos personales, hojas exportadas, fotos ni claves. La dirección del servidor y el ID de cliente no son secretos: el navegador los necesita, y el servidor comprueba cada acceso.
