/**
 * Correo que avisa a un administrador o líder que ya puede entrar. Sale del Gmail dueño de la
 * hoja con MailApp, sin costo: 100 destinatarios al día en una cuenta de Gmail.
 */
const TEXTOS_INVITACION = {
  admin: {
    rol: 'Administrador',
    ruta: '#/admin',
    resumen: 'Ya puedes entrar al panel de administración.',
    detalle: 'Desde el panel puedes crear eventos, ver los asistentes y administrar a los líderes con sus listados.',
    aviso: 'En el panel hay datos personales de otras personas. No compartas tu cuenta.',
  },
  lider: {
    rol: 'Líder',
    ruta: '#/lider',
    resumen: 'Ya puedes crear tu listado de personas.',
    detalle: 'La primera vez completas tus datos. Después agregas a las personas a tu cargo y ves cómo avanza tu listado.',
    aviso: 'Agrega solo a personas que hayan autorizado el uso de sus datos.',
  },
};
// Logo inicial en blanco y sin fondo (public/logo.svg): los correos no muestran SVG.
const LOGO_CORREO =
  'iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAQAAABIkb+zAAAI9klEQVR42u1ba3BV1RX+dsCQYh6ScEMSaEmASURAgVqqkDRkaEMiAyOURwPSML' +
  'TDY9oBx0dBWqWtOIBaEY3YEWdAQEQ7UBEGcHg0YJBYLFgLRSiElJCQR1VoKIny+PrjJuHee/Y6r3tyozOu/Mo+e631rbP2XnutdfYFvuakvBXH' +
  '25GJFPRAClLgQ0+kgKhDNRpQ2/J3Up36ChrAfhiJXIxELxuTq1CKUpSqiq+AAeyGScjFj+BzwVyHPSjFZvV5h60//pT1DJfqOLWj4M+jVzS3I+' +
  'D3YZNnBjSxT+QNWEcvaW3ENzHrXW1ciS6otEgbQI8PJJdIolxr/NRT/LVuGd0bsM1TA7ZHfg+k4Ay6egS/CRmqzh1rZ9eW1/JJLBUShWNoQD0a' +
  '0IALAFLhQzJ88GEg8rTJxuNu4YcXSBV/wUttgfDfXMeZ1vGcfTiT63iuje9zzmYYCU24uVAcpiIVp3BInXXImYnhSEcN3lCN7ZbMMRVZqFWfdF' +
  'y2zzTchhp10YUBLMRjyGn5ZwmWqisRht4F4zGu5Z8T2Ko+dmQAH8HyoBD7IXJUc0ThL0Z6wMANrFfv2j4HOA3PhDy5G29G1AHzg+ADUSjmvTYN' +
  'oA+rNDPH8Y6Ivf/eGKwZnsFYex54DfFauRMi9v6/px2Nw0wbBnAqCgWxgyNmQHdh/B4OsTiJ6cOL4SdcHIcR6IU0pCENQA1qUIPzKFN28yc54s' +
  '3iw8HxMDSVWI1EkfljS+CxGIMJuA/BazUTmQCAX7ERO7AFO9RlC0EnUCA8SUAxXhbDKIuwURT6Gb5tdhYwFo/iIcTaeL+NeA5/MDt/qfACksTH' +
  'S9U/pD3wtInaX8vwGc0HUYEnbMEH4rAYZziP0eLpSrxtwj9d2MScZNKWOqj+KMK/A0ewwmGB6cNKfMh+4vN9OC0+68UBeg/MF1maIfZuOA1/ww' +
  'BXsWYQjrBY9MFLuCZyjtYYwLswQmR4VJ3Tgr+V67EBMa7DZRzWcg21/KoOb4l8Q5lk9MBDJsunRFg6f8cDYcf8GfgrB2qf7EClWAiPDolCTEa1' +
  'WJ0NVMe1kWJnoCvDop0YozRdDvbEMnQSToq56mqgB+aK8Hfr4ANY6hl8oFBbnEJV44DA0bU11W81YLIoXBtaORELPE0eFnCy4BuJvh9gALtByj' +
  'SPqT0a+Ml41fP85xVqUkh1XgynWf5K2u+BXFHsU9rRRUgIG/DhkIwnAYv0S1jgj0bGTQN+IEyq1JUxTMbsMME/iXg1TN2K54KLGPbQzC2HlHRk' +
  '3TQgR5jyli424PdhRH4AyFdP+DMh9TB+GTAeg8c0i+gqPrIwgF0wVJhSpnn/6fh5WPDHq4BFoV4KWiKzmaHhOClI6t/qgVyxQ7pPM1YgRGZ7NF' +
  'OFpmnvBvlgtAMD4pjqN6C/MOG4+p9m9P4w4D+o1hjGEq2kq2qzXRAFiHlkmbYTl+ca/jK1Urekgv7L4y0OfJDiN6C7WBcZaQyiXcJfrTRblE+F' +
  '+D8aoxwY8C1zDzRoxm53CX8z5mjgF2nizj0abql3HeOviZ0YkK6deRK7AeS31L66fGqitvTfaFNDs+yBziZLqN6m+K34iWoGGIMt2pbM4bYeZy' +
  'D84fiTVqtOQ5N3SyjFMHIUE/1dU9WMsdhkjGXIN3ZVeRd2CbspxYEHYkw3saqxJb5ItZV+6roqwutBTyuQZ2yOMwt7ESdHFidLyP1HvpZIpUIi' +
  'hHoAawNaYaOUwY/shb0mTRM494ATCu3OJetOW6wDAFzED5WhKGQS9qOnAw0AtAdqgAFHtQ//aUt8EscaOwqqGK/gCgqMtRzjsBt9HL0iP1VJc6' +
  'MAvK99+JFN8aup8YKajbvVBwb4MdiJIQ597Kca7egpvwHLccnw6At9laoR3wMHdHm8Mpzj7IStJq0bcwPe0XSJLmMHEAWoKkzRZI3HtILKtSnV' +
  '+9pSJLSLsR75NnZZuTYinsVqw+AL6j832yqZ2Ijvtr2DceqwACMeDdr4fRq5qsbUgFWwc63pSyRJvWv2wyNtn15O42V1IXTCAM7ifP2XqIBZu4' +
  'QbP5U0iS1cbPPe0C4L7Zks5EgzTZbEOaLySvZ2zBNKc9DexFTeENVX6a4acJpt+Des95IXJjxvAuF8qAnM5zXbBjyPSBCTedEERG2gCRzu4Grg' +
  'JfoQGeJvLYBM8Md9Ps6rDi7+LUSkiPGstQBzlCUBV2rsXYDtgsgR7+N1T69dXmcBIktc6KkBCxF54nbP4G/yHtwsHmIjyUouF4+neJ7wBP4RCr' +
  '1WpvNpVpJs5CHOsg++K8uDFNRoO5YAGMfdYcPfRqG4ZN+QUFFOe7ckecCgpIJC3cxOXBYW/GekC3/szrOG2fvswNcf/PspFp+cyi9cgb9C8cMW' +
  'o/iBlmeStQGHBHUrTXgyWOLwMn4TS6SFCQAsEfgOWBsg03RTvh58lpdtgb/MZ82TNs6Qma0NuGjy1oZa8MZyMjfxv6KERr7JKbS4EsJhJsZ/Zq' +
  'jVDOzlrR8wNfQpCqVaLUjGWGRrLjwdVO/Y4B2GnSZ3lspUjpWAYou1O6pdD8cCi71UZEfIfos1PKPd4P/MQnOpPTE+VlsIWtQBSTpZw252RQ1h' +
  's4WwvVKC4RJ8b+610NjMwU4EFtmI5L9htCfgu/B3li+M8qEniX3RRkQ/zZyw4edpUgYjrXAuOMpyM7dsLP6Yrr4csxMn8z1bOt6jm88A7Ga5mV' +
  'vpHBcw0ZHsRC5ilW3p3dy6ty//5SC/WcNBtqQOcvQrwE+YHs4KTeRBh9n9naby7uQ2R/L287ZwN9kt3OxI5SX5Nij7BfxoyA69wc7eROkljtSe' +
  'EeVUOJKzxMuDZrqDBiE5XitjkgMJX3KK1wf9IAe7YZVWwmrb/OXMap9kazobbAH4s5b7bVu89ZzmBJOjA0KtR1+sNLnT3Er6H8VVWvJdwwpkqN' +
  'fbu6HV33IxaUMp77XgKmunhaMFk831Yumx3fHnqSt8jSMQaWIC5/O4AcxxucvPVJ4yzD/GeUxAxxGzuSEAzh7zvIWJ/EvA7A3MDle/8sYXmIDv' +
  'oBJl6oydDAvZSMc5bFGX8A197en/SHVs+4EyAH4AAAAASUVORK5CYII=';

/** `sitio` es la dirección de la web, sin la ruta. */
function enviarInvitacion(persona, tipo, sitio) {
  if (!/^(https:\/\/|http:\/\/localhost[:/])[^\s"'<>#]+$/.test(sitio)) throw errorApi('datos_invalidos', 'La dirección de la web no es válida.');
  if (String(persona.activo).toLowerCase() !== 'si') throw errorApi('datos_invalidos', 'Activa su acceso antes de enviarle el correo.');
  if (MailApp.getRemainingDailyQuota() < 1) {
    throw errorApi('sin_cupo', 'Ya se enviaron los correos que Google permite por día. Intenta mañana o cópiale el enlace de ingreso.');
  }
  try {
    MailApp.sendEmail(crearInvitacion(persona, tipo, sitio, configuracionVigente()));
  } catch (error) {
    console.error(error.stack || error);
    throw errorApi('correo_fallido', 'La cuenta quedó creada, pero no pudimos enviar el correo. Revisa la dirección o cópiale el enlace de ingreso.');
  }
  return { correo: persona.correo };
}

function invitarAdministrador(datos) {
  const filas = leerFilas('Administradores');
  return enviarInvitacion(filas[posicionDeAdministrador(filas, datos.correo)], 'admin', datos.sitio);
}

function invitarLider(datos) {
  const lider = leerFilas('Lideres').find((fila) => fila.id === datos.id);
  if (!lider) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return enviarInvitacion(lider, 'lider', datos.sitio);
}

function crearInvitacion(persona, tipo, sitio, marca) {
  const textos = TEXTOS_INVITACION[tipo];
  const enlace = sitio + textos.ruta;
  const nombre = String(persona.nombre || '').trim();
  const pasos = ['Abre el enlace desde tu celular o computador.', 'Pulsa «Continuar con Google».', 'Elige la cuenta ' + persona.correo + '.'];
  const mensaje = {
    to: persona.correo,
    name: marca.nombre,
    subject: 'Tu acceso a ' + marca.nombre + ' está listo',
    body: [
      'Hola' + (nombre ? ', ' + nombre : '') + '.',
      textos.resumen + ' ' + textos.detalle,
      'Rol: ' + textos.rol + '\nCuenta de Google: ' + persona.correo + '\nEnlace de ingreso: ' + enlace,
      pasos.map((paso, i) => i + 1 + '. ' + paso).join('\n'),
      textos.aviso,
    ].join('\n\n'),
    htmlBody: htmlInvitacion({ textos, enlace, nombre, correo: persona.correo, pasos, marca }),
    inlineImages: { logo: imagenDelLogo(marca) },
  };
  if (marca.correoDatos) mensaje.replyTo = marca.correoDatos;
  return mensaje;
}

function imagenDelLogo(marca) {
  const partes = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(marca.logo);
  return Utilities.newBlob(Utilities.base64Decode(partes ? partes[2] : LOGO_CORREO), partes ? partes[1] : 'image/png', 'logo');
}

/** Tablas y estilos en línea: es lo que entienden Gmail, Outlook y los demás. */
function htmlInvitacion({ textos, enlace, nombre, correo, pasos, marca }) {
  const e = escaparHtml;
  const principal = marca.colorPrincipal;
  const tinta = tintaSobre(principal);
  // El logo inicial es blanco: necesita un fondo oscuro.
  const fondoLogo = tinta === '#FFFFFF' ? principal : '#111827';
  const letra = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const encabezado = marca.logo
    ? `<img src="cid:logo" alt="${e(marca.nombre)}" style="display:block;max-width:180px;max-height:64px;width:auto;height:auto;border:0;">`
    : `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td width="44" height="44" align="center" bgcolor="${fondoLogo}" style="border-radius:11px;"><img src="cid:logo" width="32" height="32" alt="" style="display:block;border:0;"></td>
        <td style="${letra}padding-left:12px;font-size:17px;font-weight:700;color:#111827;">${e(marca.nombre)}</td>
      </tr></table>`;
  const dato = (titulo, valor, ultimo) => `<tr>
      <td style="${letra}padding:12px 16px;font-size:13px;color:#6B7280;${ultimo ? '' : 'border-bottom:1px solid #E5E7EB;'}">${titulo}</td>
      <td align="right" style="${letra}padding:12px 16px;font-size:14px;font-weight:600;color:#111827;word-break:break-word;${ultimo ? '' : 'border-bottom:1px solid #E5E7EB;'}">${valor}</td>
    </tr>`;
  const paso = (texto, i) => `<tr>
      <td width="26" valign="top" style="padding:5px 0;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="24" height="24" align="center" bgcolor="#F3F4F6" style="${letra}border-radius:12px;font-size:12px;font-weight:700;color:#374151;">${i + 1}</td></tr></table></td>
      <td style="${letra}padding:5px 0 5px 12px;font-size:14px;line-height:24px;color:#374151;">${e(texto)}</td>
    </tr>`;
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#F3F4F6;">
<div style="display:none;max-height:0;overflow:hidden;">${e(textos.resumen)} Entra con tu cuenta de Google.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F3F4F6"><tr><td align="center" style="padding:28px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#FFFFFF" style="max-width:560px;border:1px solid #E5E7EB;border-radius:14px;overflow:hidden;">
    <tr><td style="padding:22px 32px;">${encabezado}</td></tr>
    <tr><td bgcolor="${principal}" style="${letra}padding:32px;color:${tinta};">
      <div style="font-size:25px;line-height:32px;font-weight:700;">Tu acceso está listo</div>
      <div style="padding-top:6px;font-size:15px;line-height:22px;">${e(textos.resumen)}</div>
    </td></tr>
    <tr><td style="padding:28px 32px 8px;">
      <p style="${letra}margin:0 0 10px;font-size:16px;font-weight:600;color:#111827;">Hola${nombre ? ', ' + e(nombre) : ''}.</p>
      <p style="${letra}margin:0 0 22px;font-size:15px;line-height:24px;color:#374151;">${e(textos.detalle)}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E5E7EB;border-radius:10px;">
        ${dato('Rol', textos.rol)}${dato('Cuenta', e(correo), true)}
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;"><tr><td bgcolor="${marca.colorBotones}" style="border-radius:9px;">
        <a href="${e(enlace)}" style="${letra}display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:${tintaSobre(marca.colorBotones)};text-decoration:none;">Entrar ahora</a>
      </td></tr></table>
      <p style="${letra}margin:0 0 6px;font-size:14px;font-weight:600;color:#111827;">Cómo entrar</p>
      <table role="presentation" cellpadding="0" cellspacing="0">${pasos.map(paso).join('')}</table>
      <p style="${letra}margin:18px 0 22px;font-size:13px;line-height:20px;color:#6B7280;">${e(textos.aviso)}</p>
    </td></tr>
    <tr><td bgcolor="#F9FAFB" style="${letra}padding:18px 32px;border-top:1px solid #E5E7EB;font-size:12px;line-height:19px;color:#6B7280;">
      Si el botón no abre, copia este enlace: <a href="${e(enlace)}" style="color:#374151;word-break:break-all;">${e(enlace)}</a><br>
      Recibes este correo porque un administrador de ${e(marca.nombre)} creó tu acceso. Si no lo esperabas, ignóralo.
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, (signo) => '&#' + signo.charCodeAt(0) + ';');
}

/** Blanco u oscuro, el que mejor se lee sobre el fondo. Es la misma regla de src/marca.ts. */
function tintaSobre(fondo) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(fondo.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const luzOscuro = 0.0099;
  return 1.05 / (luz + 0.05) >= (luz + 0.05) / (luzOscuro + 0.05) ? '#FFFFFF' : '#111827';
}
