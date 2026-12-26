export class ErrorUbicacion extends Error {}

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
          new ErrorUbicacion(
            error.code === error.PERMISSION_DENIED
              ? 'Permite el acceso a la ubicación en los ajustes de tu navegador y vuelve a intentarlo.'
              : 'No pudimos obtener tu ubicación. Activa el GPS, acércate a una ventana e intenta de nuevo.',
          ),
        ),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  });
}
