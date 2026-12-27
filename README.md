# meeting-control

Registro de asistencia a eventos: cada persona escanea un QR y se registra desde su celular. Solo los administradores ven los datos y el panel.

- **Web** (`src/`): React y Vite, pensada para GitHub Pages.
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

### Emoji del evento

Al crear o editar un evento se elige un emoji de la lista o se escribe otro. Sale en su cuadro en Eventos, los dashboards y la página de registro; sin emoji se muestra un calendario. Al actualizar desde una versión sin esta opción, ejecuta `instalar` **antes** de crear la versión nueva.

### Ubicación y fotografía

En **Configuración** se enciende o se apaga cada una para toda la aplicación, y cada evento elige entre lo que esté encendido: solo ubicación, solo fotografía, las dos o ninguna.

- Lo que se apaga en Configuración deja de pedirse en todos los eventos, también en los ya creados, y no aparece en el formulario del evento. Al encenderlo, cada evento vuelve a lo que tenía elegido.
- Sin ubicación no se pide el punto del mapa, y cualquiera con el enlace puede registrarse durante el horario. El código dictado ayuda a evitarlo.
- La foto se toma con la cámara del celular o con la cámara web. Con la cámara del celular no se puede impedir del todo que alguien elija una imagen guardada.
- En **Asistentes**, el ojo de cada fila abre la fotografía con los datos de la persona.
- Las fotografías se reducen y se guardan en hojas de cálculo aparte, privadas, en el Drive de la misma cuenta (`Asistencia a eventos: fotografías`, 500 por hoja). No las compartas ni las borres. Al eliminar a un asistente se borra también su foto.

### Sesión del panel

Al recargar la página la sesión sigue abierta. Termina al cerrar la pestaña, con «Cerrar sesión» o una hora después de entrar, que es lo que dura el permiso de Google.

### Corregir datos personales

En **Configuración**, «Edición de datos personales» tiene un permiso para los asistentes, que empieza apagado, y otro para las personas de las listas. Encendidos, edita quien tenga «Ver y editar» en Asistentes o en Listados.

- De un asistente se corrige lo que escribió. La hora, la ubicación, la fotografía y la autorización que aceptó no cambian.
- La hoja guarda quién hizo el último cambio y cuándo. En un asistente también se ve en su ficha.
- Un líder siempre puede corregir sus propias listas.

Al actualizar desde una versión sin esta opción, ejecuta `instalar` **antes** de crear la versión nueva.

### Medios de convocatoria

Al crear o editar un evento se activa **¿Cómo se enteró de la convocatoria?** Quien se registra elige una opción; si elige «Un líder» debe escribir su nombre, y en «Otro» puede escribir cuál.

- Las opciones se cambian en Configuración. «Un líder» y «Otro» siempre están.
- **Medios de convocatoria**, en el menú, muestra el medio principal, las personas por medio, los líderes que más convocan y el resultado de cada evento.
- El nombre del líder es texto libre, para no publicar quiénes son. El dashboard lo une con el líder registrado si el nombre escrito coincide con uno solo.
- La respuesta también sale en la ficha de cada asistente y en el Excel.

Al actualizar desde una versión sin esta pregunta, ejecuta `instalar` **antes** de crear la versión nueva.

### Quién puede registrar

Se elige en **Configuración** y cada evento puede cambiarlo:

- **Desde un celular:** cada persona se registra y también puede registrar a otras. El máximo por celular es opcional (0 es sin límite). El límite se cuenta por navegador, así que borrar sus datos lo reinicia.
- **Desde una mesa:** solo registran los correos autorizados, con su cuenta de Google. No ven la lista ni el panel. Un correo puede estar abierto en más de un equipo a la vez.

### Muchos registros a la vez

El servidor guarda por lotes y en turnos: quien obtiene el turno escribe lo suyo y lo que esperaba en la cola. Escribir en la hoja sin turno pierde filas. En la prueba con 300 registros en dos minutos, todos quedaron guardados; con 90 en el mismo segundo, el último tardó 28 segundos.

## Líderes y listados

1. En **Líderes**, el administrador crea a cada líder con su nombre y su correo de Google, y le envía el enlace de ingreso (`#/lider`).
2. La primera vez, el líder completa sus datos: documento, celular, sector, departamento, ciudad y tipo de zona (barrio, corregimiento, vereda, caserío…).
3. Después crea sus listas, por ejemplo una por barrio, vereda o corregimiento, y agrega a las personas con sus datos de contacto. No se pide ubicación GPS.

- Cada líder solo ve, corrige y elimina sus propias listas. El servidor lo comprueba en cada solicitud.
- Al desactivar a un líder pierde el acceso de inmediato y sus listas se conservan. El administrador también puede crear y corregir listas de cualquier líder.
- Una lista solo se elimina cuando está vacía. Para pasar a una persona a otra lista, edítala.
- Al corregir el lugar de una lista cambia el de sus personas, salvo el de quienes tenían otro.
- Un líder no repite un documento entre sus listas, pero sí puede estar en las de varios líderes, como se explica abajo.
- En **Configuración** se definen los sectores y el texto de autorización de estas personas, que debe decir para qué se usarán sus datos.

### Registro por QR en una lista

Cada lista tiene su propio QR y enlace (`#/l/CÓDIGO`). Cualquier persona se registra sola con él, o el líder la agrega a mano: funcionan las dos formas a la vez.

- El QR recibe registros hasta la fecha de cierre de la lista. Al cambiarla se cierra o se vuelve a abrir, y el QR impreso sigue siendo el mismo.
- Sin fecha, el QR está cerrado. Así quedan las listas creadas antes de esta opción, que reciben su código al ejecutar `instalar`.
- Quien se registra solo ve el nombre de la lista, el del líder y el lugar. Acepta la autorización de los listados.
- Necesita internet: a diferencia de los eventos, no guarda registros pendientes en el celular.

### Personas en listas de varios líderes

El servidor compara las listas por número de documento. El administrador ve en **Dashboard de líderes** quién se repite, con qué líderes y en qué listas; cada líder ve las suyas y solo el nombre de los otros líderes. La campana avisa de las personas repetidas y de los registros por QR de las últimas 24 horas. Lo leído se recuerda en cada navegador.

Al actualizar desde una versión sin listas, ejecuta `instalar` **antes** de crear la versión nueva: agrega la pestaña `Listas` y reparte a las personas que ya estaban en una lista por cada lugar.

Los departamentos y municipios (`src/municipios.json`) son los de la DIVIPOLA del DANE, tomados del paquete [@colombia-kit/divipola](https://www.npmjs.com/package/@colombia-kit/divipola) (datos con licencia CC BY-SA 4.0), con algunos nombres abreviados, como Cali o Cúcuta.

## Talento Humano

Control del personal vinculado, con los permisos de «Usuarios y permisos».

1. En **Cargos y requisitos** se crean los cargos, los requisitos y los jefes. Un requisito se exige a todo el personal o solo a los cargos que lo marquen, como obligatorio u opcional. Hay requisitos iniciales que se pueden cambiar o borrar.
2. En **Hojas de vida** se registra a cada persona con su cargo y su jefe.
3. Al abrir una hoja de vida se cargan sus **contratos** y los **soportes** de cada requisito, en PDF, JPG o PNG de hasta 5 MB.

- **Solo ver** o **ver y editar:** un administrador lo decide para cada usuario, y también si alcanza todo el personal o solo los equipos de ciertos jefes. Sin elegir equipos no ve a nadie. El servidor lo comprueba en cada solicitud.
- Crear un jefe no le da acceso: se le autoriza como a cualquier usuario.
- Solo un administrador borra una hoja de vida. Quien deja de trabajar queda como Inactivo.
- Un cargo o un jefe con personas no se puede borrar; al desactivarlo deja de asignarse a personas nuevas.
- La hoja guarda quién hizo el último cambio y cuándo.

### Contratos y soportes

- Un contrato o un soporte está **por vencer** cuando le quedan 30 días o menos, y vale hasta el día del vencimiento inclusive.
- El vencimiento de un soporte se calcula con la vigencia del requisito, o se escribe a mano.
- De cada requisito solo cuenta el soporte más reciente; los anteriores se conservan. El porcentaje mide los requisitos obligatorios que tienen un soporte sin vencer.
- **Verificado** deja constancia de quién lo comparó con el original. Al corregir el soporte se quita.
- Los archivos quedan en la carpeta privada «Talento Humano: contratos y soportes» del Drive de la cuenta dueña y ocupan su espacio. No la compartas: la aplicación los entrega solo a quien alcanza el equipo de la persona. Lo que se reemplaza o se elimina pasa 30 días en la papelera.
- El permiso de Drive que se pide solo alcanza los archivos que crea esta aplicación.

### Lista de chequeo y vacaciones

- La **lista de chequeo** es una constancia fechada de quién revisó la carpeta de una persona. Viene marcada según los soportes cargados y se corrige antes de guardar. No se edita: se hace otra, y solo un administrador la borra. No cumple si falla un requisito obligatorio; lo que no aplica exige explicar por qué.
- Las **vacaciones** son solo para contratos laborales en curso: término indefinido, término fijo, obra o labor, y nombramiento. Se causan 15 días hábiles por año, en meses de 30 días, desde que trabaja sin interrupción. La prestación de servicios no las genera.
- El regreso se calcula sin domingos ni festivos de Colombia, incluido el del 9 de julio (Ley 2578 de 2026). El sábado cuenta como hábil solo si se marca que la persona lo trabaja.
- En dinero se registra hasta la mitad de lo causado. Es un control interno: no liquida valores ni reemplaza la revisión de quien maneja la nómina, y el nombramiento puede tener reglas propias.
- El **listado** y cada **hoja de vida** salen con el logo en Excel, o en PDF al imprimir. Cada lista de chequeo también se imprime, con espacio para firmas.

### Dashboard, avisos y correo semanal

- **Dashboard de personal** es un módulo aparte: se puede dar sin las hojas de vida. Muestra solo los equipos que alcanza cada usuario y solo cuenta a las personas activas.
- La campana avisa de contratos y soportes vencidos o a 30 días de vencer, de quien no tiene contrato, de los requisitos obligatorios que faltan, de quien no tiene lista de chequeo en el último año, de quien acumula 15 días de vacaciones o más y de quien sale en los próximos 15 días.
- Los lunes llega un correo con esos pendientes a quienes pueden ver las hojas de vida, si los hay. Se apaga en **Configuración**. Usa el mismo cupo diario de los correos de ingreso.

El correo se activa una sola vez, a mano para no pedir otro permiso de Google:

1. En el editor de Apps Script, abre **Activadores** y añade uno: función `enviarResumenPersonal`, implementación **Principal** (el código guardado), según tiempo, semanal, lunes, de 7 a 8 a. m.
2. Para que el correo lleve un botón, agrega en **Configuración del proyecto** la propiedad `SITIO_WEB` con la dirección de la web, terminada en `/`.

Al actualizar desde una versión sin listas de chequeo ni vacaciones, ejecuta `instalar` **antes** de crear la versión nueva: agrega sus dos pestañas.

Al actualizar desde una versión sin contratos ni soportes, reemplaza también `appsscript.json` y ejecuta `instalar` para aceptar el permiso de Drive **antes** de crear la versión nueva; sin él, el servidor deja de responder.

## Usuarios y permisos

En **Usuarios y permisos** se agrega a cada persona con su correo de Gmail o de Google Workspace, y se le envía el enlace de ingreso (`#/admin`).

- **Administrador:** ve y cambia todo, también los módulos que se agreguen después, y es quien reparte permisos.
- **Por módulos:** en cada uno se elige sin acceso, solo ver o ver y editar. El servidor comprueba el permiso en cada solicitud.
- **También es líder:** la misma cuenta llena sus propias listas desde el panel, en «Mi equipo». Al quitarlo, sus listas se conservan.
- Al desactivar o eliminar a alguien pierde el acceso de inmediato.
- La cuenta dueña de la hoja no se puede quitar desde el panel, y nadie cambia su propio acceso.
- Quien tenga acceso a la hoja también puede ver los datos: no la compartas con enlace.

El ingreso es solo con Google porque GitHub [pide no enviar contraseñas](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) desde sitios de Pages.

### Agregar un módulo

1. En `apps-script/Permisos.js`, agrégalo a `MODULOS`.
2. En `apps-script/Principal.js`, pon ese `modulo` y su `nivel` a cada acción nueva. Una acción sin módulo queda solo para administradores.
3. En `src/paginas/Admin.tsx`, ponlo en el menú con la misma clave.

Aparece solo en la página de permisos, sin acceso para los usuarios por módulos hasta que un administrador se lo dé. Al actualizar desde una versión sin permisos, ejecuta `instalar` antes de crear la versión nueva; los administradores que ya estaban conservan todo.

## Correo de ingreso

Al crear a un usuario o a un líder se le puede enviar un correo con el enlace y los pasos para entrar. El sobre de cada fila lo envía otra vez.

- Sale del Gmail dueño de la hoja, con el nombre, el lema, el logo y los colores de Configuración. El logo inicial se dibuja sin imágenes, porque muchos buzones las bloquean si el remitente es nuevo. Las respuestas llegan al correo de contacto de Configuración.
- No tiene costo. Google permite [100 destinatarios al día](https://developers.google.com/apps-script/guides/services/quotas) en una cuenta de Gmail.
- Si el envío falla, la cuenta queda creada: usa **Copiar enlace de ingreso**.
- Requiere el permiso de enviar correo. Al actualizar desde una versión sin él, reemplaza también `appsscript.json` y ejecuta `instalar` para aceptarlo **antes** de crear la versión nueva; sin el permiso, el servidor deja de responder.

## Privacidad

Este repositorio no debe contener datos personales, hojas exportadas ni claves. La dirección del servidor y el ID de cliente no son secretos: el navegador los necesita, y el servidor comprueba cada acceso.
