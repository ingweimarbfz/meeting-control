export class ErrorUbicacion extends Error {
  constructor(mensaje: string, public pasos: string[] = []) {
    super(mensaje);
  }
}

/** Indica cómo dar el permiso según el celular. Los nombres de los menús cambian un poco entre versiones. */
export function pasosPermiso(agente: string): string[] {
  const ultimo = 'Recarga esta página y regístrate de nuevo.';
  if (/iPhone|iPad/.test(agente)) {
    const app = /CriOS/.test(agente) ? 'Chrome' : 'Sitios web de Safari';
    return [
      'Abre Ajustes > Privacidad y seguridad > Localización y actívala.',
      `En esa misma pantalla entra a ${app} y elige "Al usar la app", con ubicación exacta.`,
      ultimo,
    ];
  }
  if (/Android/.test(agente)) {
    return [
      'Activa la ubicación del celular.',
      'Toca el ícono a la izquierda de la dirección de esta página, entra a Permisos y permite la ubicación.',
      ultimo,
    ];
  }
  return ['Toca el ícono a la izquierda de la dirección de esta página y permite la ubicación.', ultimo];
}

export interface Ubicacion {
  latitud: number;
  longitud: number;
  precision: number;
}

export function pedirUbicacion(): Promise<Ubicacion> {
  return new Promise((listo, fallo) => {
    if (!navigator.geolocation) {
      fallo(new ErrorUbicacion('Este navegador no permite usar la ubicación. Abre la página en Chrome o Safari.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => listo({ latitud: coords.latitude, longitud: coords.longitude, precision: coords.accuracy }),
      (error) =>
        fallo(
          error.code === error.PERMISSION_DENIED
            ? new ErrorUbicacion('Tu celular no nos dio permiso para ver la ubicación. Para permitirla:', pasosPermiso(navigator.userAgent))
            : new ErrorUbicacion('No pudimos obtener tu ubicación. Activa el GPS, acércate a una ventana e intenta de nuevo.'),
        ),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  });
}
