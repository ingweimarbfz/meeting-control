# meeting-control

Registro de asistencia a eventos: cada persona escanea un QR y se registra desde su celular. Solo los administradores ven los datos y el panel.

- **Web** (`src/`): React y Vite. Es un sitio estático.
- **Servidor** (`apps-script/`): Google Apps Script. Guarda los registros en una hoja de cálculo privada.
- **Logo** (`public/logo.svg`): el que se usa mientras no se suba otro en Configuración.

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
4. Ejecuta la función `instalar` y acepta los permisos. Crea la hoja y te registra como administrador.
5. **Implementar > Nueva implementación > Aplicación web**: ejecutar como *tú*, acceso para *cualquier persona*. Copia la dirección que termina en `/exec`; es `VITE_API_URL`.

**2. Inicio de sesión**

1. En [Google Cloud Console](https://console.cloud.google.com/auth/clients) crea un cliente OAuth de tipo *Aplicación web*.
2. En **Orígenes autorizados de JavaScript** agrega `http://localhost`, `http://localhost:5173` y el dominio donde se publique la web.
3. El ID de cliente es `VITE_GOOGLE_CLIENT_ID`. Agrégalo también en Apps Script, en **Configuración del proyecto > Propiedades del script**, con el nombre `GOOGLE_CLIENT_ID`.

**Al cambiar el servidor:** vuelve a pegar el código, ejecuta `instalar` (agrega columnas nuevas y no borra datos) y edita la implementación existente con una versión nueva; así la dirección no cambia.

## Uso en un evento

1. En **Eventos**, crea el evento con su responsable, su horario, el punto del mapa y el radio permitido. El lugar se busca en el mismo formulario. Imprime el QR.
2. El registro solo funciona dentro del horario y del radio. La persona puede llenar su nombre y su correo con **Continuar con Google**.
3. Si a alguien le falla el GPS, usa **Asistentes > Registro manual**. Queda marcado con el correo del administrador.
4. Sin internet, el celular que ya abrió la página del evento guarda los registros y los envía al recuperar la señal, hasta 48 horas después del cierre. Un celular que nunca la abrió necesita internet la primera vez: si el lugar no tiene señal, abre antes el QR en el celular de quien organiza.

El GPS de un celular se puede falsificar. La lista muestra la distancia y cuántos registros hizo cada equipo para revisar los casos raros; el código dictado es una barrera adicional.

### Quién puede registrar

Se elige en **Configuración** y cada evento puede cambiarlo:

- **Desde un celular:** cada persona se registra y también puede registrar a otras. El máximo por celular es opcional (0 es sin límite). El límite se cuenta por navegador, así que borrar sus datos lo reinicia.
- **Desde una mesa:** solo registran los correos autorizados, con su cuenta de Google. No ven la lista ni el panel. Un correo puede estar abierto en más de un equipo a la vez.

### Muchos registros a la vez

El servidor guarda por lotes y en turnos: quien obtiene el turno escribe lo suyo y lo que esperaba en la cola. Escribir en la hoja sin turno pierde filas. En la prueba con 300 registros en dos minutos, todos quedaron guardados; con 90 en el mismo segundo, el último tardó 28 segundos.

## Líderes y listados

1. En **Líderes**, el administrador crea a cada líder con su nombre y su correo de Google o un usuario, y le envía el enlace de ingreso (`#/lider`).
2. La primera vez, el líder completa sus datos: documento, celular, sector, departamento, ciudad y tipo de zona (barrio, corregimiento, vereda, caserío…).
3. Después agrega a las personas a su cargo con sus datos de contacto. No se pide ubicación GPS.

- Cada líder solo ve, corrige y elimina su propio listado. El servidor lo comprueba en cada solicitud.
- Al desactivar a un líder pierde el acceso de inmediato y su listado se conserva.
- Un documento no se repite dentro de un listado, pero sí puede estar en los de varios líderes. **Dashboard de líderes** muestra cuántos son.
- En **Configuración** se definen los sectores y el texto de autorización de estas personas, que debe decir para qué se usarán sus datos.

Los departamentos y municipios (`src/municipios.json`) son los de la DIVIPOLA del DANE, tomados del paquete [@colombia-kit/divipola](https://www.npmjs.com/package/@colombia-kit/divipola) (datos con licencia CC BY-SA 4.0), con algunos nombres abreviados, como Cali o Cúcuta.

## Administradores

Se manejan en **Administradores**. Ven y cambian todo. La cuenta dueña de la hoja no se puede quitar desde el panel, y nadie cambia su propio acceso.

Quien tenga acceso a la hoja también puede ver los datos: no la compartas con enlace.

## Ingreso con usuario y contraseña

Los líderes y administradores entran con su cuenta de Google o, si no tienen correo, con un usuario.

1. Al crear a la persona, elige **Con usuario y contraseña**. Al guardar aparece una contraseña temporal, solo esa vez, para entregársela.
2. La primera vez, la persona crea su propia contraseña. La temporal no abre sesión.
3. Si la olvida o se bloquea, edítala y marca **Crear una contraseña temporal nueva**.

- La contraseña no sale del navegador: se envía una clave derivada de ella (PBKDF2, 600.000 vueltas). La pestaña **Cuentas** guarda solo su huella.
- Las huellas dependen de `SECRETO_CUENTAS`, en las propiedades del script. Lo crea `instalar`. Si se borra o cambia, hay que renovar todas las contraseñas.
- Cinco intentos fallidos bloquean el usuario por 15 minutos. La sesión dura hasta 8 horas y se cierra al cambiar la contraseña.
- La mesa de registro usa solo cuentas de Google.

**No publiques este ingreso en GitHub Pages:** GitHub [pide no usarlo para enviar contraseñas](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## Privacidad

Este repositorio no debe contener datos personales, hojas exportadas ni claves. La dirección del servidor y el ID de cliente no son secretos: el navegador los necesita, y el servidor comprueba cada acceso.
