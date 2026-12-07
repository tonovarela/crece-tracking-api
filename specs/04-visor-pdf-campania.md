# SPEC 04 — Visor web del PDF de campaña

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-07
> **Objetivo:** Servir en `/` una página `index.html` que, con la API key y un id de campaña, muestre en el navegador el PDF de tracking del endpoint 4.

## Por qué existe esta spec

Hoy, para ver el PDF de una campaña hay que armar a mano la URL `/api/v2/orden/reporteCampania/{id}` con la llave. Esta página da un formulario y un visor para hacerlo sin herramientas. No dispara correos: solo llama al endpoint 4, que es de solo lectura.

El visor muestra lo que devuelva el endpoint 4. Si la SPEC 03 (rediseño de campaña) se implementa antes o después, el visor no cambia.

## Alcance

**Entra:**

- Archivo `public/index.html` con CSS y JS en línea, sin CDN ni recursos externos.
- Controlador `VisorController` en `src/visor/visor.controller.ts`, marcado `@Publico()`, que responde `GET /` con el HTML.
- Excluir `/` del prefijo global `api/v2` en `src/app.setup.ts`, igual que `health`.
- Formulario con API key (campo tipo contraseña) e id de campaña (entero positivo), y botón "Ver reporte".
- Carga del PDF con `fetch('/api/v2/orden/reporteCampania/{id}?api_key={llave}')`. Si la respuesta es 200, el PDF se muestra en un `<iframe>` desde un `blob:` URL.
- Botones "Abrir en pestaña" y "Descargar" sobre el PDF cargado.
- Mensajes de error con el `mensaje` del JSON de la API: 401 (llave), 404 (campaña) y otros códigos, y un mensaje propio si no hay conexión.
- La llave se recuerda en `sessionStorage`, con un botón "Olvidar llave".
- Estilo de los reportes: azul marca `#1a237e`, grises del PDF y el texto "LITOPROCESS · impresos + soluciones".
- Prueba e2e de `GET /` y una fila nueva en la tabla de endpoints del README.

**Fuera de alcance (para specs futuras):**

- Lista o buscador de campañas, que requeriría un endpoint nuevo.
- Ver el PDF de oportunidad, que hoy no tiene endpoint propio.
- Botones para disparar envíos (endpoints 1, 2, 3 y 5).
- Mandar la llave por header `X-API-Key` en lugar de `?api_key=`.
- Reactivar el `ApiKeyGuard` (hoy tiene `return true;`).
- Logo PNG embebido, más páginas o enrutamiento del lado del cliente.

## Modelo de datos

Esta spec no agrega estructuras de servidor. Del lado del navegador:

```js
// sessionStorage
'crece-tracking:api-key' // string: la llave escrita por el usuario
```

```ts
// src/visor/visor.controller.ts
@Publico()
@Controller()
export class VisorController {
  // Se lee una vez al cargar el módulo: public/index.html,
  // resuelto desde import.meta.dirname ('..', '..', 'public'),
  // igual en src/ que en dist/.
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Cache-Control', 'no-cache')
  @Header('Referrer-Policy', 'no-referrer')
  index(): string;
}
```

Así se comporta la página:

| Situación | Lo que se ve |
| --- | --- |
| Inicio | Formulario. Si hay llave en `sessionStorage`, el campo ya está lleno. Visor vacío con el texto "Escribe la API key y el id de la campaña". |
| Id vacío, no numérico o menor que 1 | "El id de la campaña debe ser un número entero positivo." No se hace la petición. |
| Llave vacía | "Escribe la API key." No se hace la petición. |
| Petición en curso | Botón deshabilitado y el texto "Generando reporte…". |
| 200 `application/pdf` | El PDF en el iframe. "Abrir en pestaña" y "Descargar" se habilitan. Se revoca el `blob:` URL anterior. |
| Error con JSON | "{statusCode} · {mensaje}" (o `message` si no hay `mensaje`), p. ej. "404 · Campania no encontrada". |
| Error sin JSON | "{statusCode} · Error inesperado del servidor". |
| Falla de red | "No se pudo conectar con el servidor". |

- **Descargar:** el nombre del archivo se toma de `filename*` del `Content-Disposition` (UTF-8). Si no viene, se usa `Tracking[{id}].pdf`.
- **Llave:** se guarda al pulsar "Ver reporte". "Olvidar llave" la borra de `sessionStorage` y vacía el campo.

## Plan de implementación

1. **Controlador y ruta.** Crear `public/index.html` con un esqueleto mínimo (título y formulario sin JS). Crear `VisorController` y registrarlo en `AppModule`. Agregar `/` al `exclude` del prefijo global en `app.setup.ts`. Prueba: `curl -i localhost:3000/` responde 200 `text/html` sin llave, y `/api/v2/...` sigue igual.
2. **Prueba e2e.** En `test/app.e2e-spec.ts`, comprobar que `GET /` responde 200 sin API key, con `Content-Type: text/html` y el formulario (`id="api-key"` e `id="id-campania"`).
3. **Estilo.** Cabecera con "LITOPROCESS · impresos + soluciones", formulario a la izquierda o arriba, visor ocupando el resto. Tonos del PDF y sin recursos externos.
4. **Lógica del formulario.**
   - Validación del id y de la llave.
   - `fetch` con `?api_key=` (con `encodeURIComponent`).
   - Estados de carga, éxito y error de la tabla anterior, y `blob:` URL en el iframe, revocando el anterior.
5. **Acciones y llave.** "Abrir en pestaña", "Descargar" (nombre desde `Content-Disposition`), `sessionStorage` y "Olvidar llave".
6. **README.** Agregar a la tabla de endpoints la fila `GET /`, "Visor del PDF de campaña, sin API key (la llave se escribe en la página)".

## Criterios de aceptación

- [ ] `GET /` responde 200 con `text/html; charset=utf-8` sin header `X-API-Key`, y lo comprueba una prueba e2e.
- [ ] Las rutas `/api/v2/...` y `/health` responden igual que antes.
- [ ] `public/index.html` no carga ningún recurso externo (no hay `http://`, `https://` ni `//` en `src`/`href`).
- [ ] Con la llave del `.env` y el id 1207, la página muestra el PDF de "CALENDARIOS AXALTA 2027" dentro del visor.
- [ ] Con un id que no existe (p. ej. 99999999), la página muestra "404 · Campania no encontrada" y el visor queda sin PDF.
- [ ] Con el id vacío, `abc` o `0`, la página muestra el mensaje de validación y no hace la petición (no aparece en la pestaña Red).
- [ ] "Descargar" guarda el archivo con el nombre `Tracking[CALENDARIOS AXALTA 2027].pdf`.
- [ ] "Abrir en pestaña" abre el mismo PDF en una pestaña nueva.
- [ ] Al recargar la página, la llave sigue escrita. Al cerrar la pestaña y abrir otra, ya no está. "Olvidar llave" la borra.
- [ ] Mientras el PDF se genera, el botón "Ver reporte" está deshabilitado y se ve "Generando reporte…".
- [ ] La respuesta de `GET /` trae `Referrer-Policy: no-referrer`.
- [ ] `npm run lint` no reporta advertencias en `src/visor/` ni en `src/app.setup.ts`.
- [ ] El README lista `GET /` en la tabla de endpoints.

## Decisiones

- **Sí:** controlador `@Publico()` que devuelve el archivo. No agrega dependencias y respeta el guard global.
- **No:** `@nestjs/serve-static`. Sería una dependencia más para servir un solo archivo.
- **No:** `useStaticAssets`. Acopla `app.setup.ts` a Express.
- **Sí:** llave por `?api_key=`, a elección del usuario. El guard ya contempla ese parámetro para abrir el PDF desde un navegador.
- **No:** header `X-API-Key`. Era la recomendación, porque la llave no queda en logs ni en el historial. Se descartó a favor de la opción elegida y queda anotado en Riesgos.
- **Sí:** `fetch` y luego un blob. Es una sola petición y permite mostrar el `mensaje` de error legible.
- **No:** iframe apuntando directo a la URL. Los errores se verían como JSON crudo.
- **Sí:** `sessionStorage`. Se olvida al cerrar la pestaña.
- **No:** `localStorage`. Quedaría expuesta en equipos compartidos.
- **No:** no guardar la llave. Habría que escribirla en cada recarga.
- **Sí:** id a mano y visor embebido. No requiere endpoints nuevos.
- **No:** lista de campañas. Amplía el alcance con un endpoint nuevo.
- **Sí:** estilo de los reportes, con CSS y JS en línea, sin recursos externos. La página funciona sin internet y sin CDN.
- **No:** logo PNG embebido. Agregaría unos 25 KB solo de marca.
- **Sí:** `Referrer-Policy: no-referrer` y `Cache-Control: no-cache` en `GET /`. Cuestan poco y reducen fugas de la URL.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La llave viaja en la URL (`?api_key=`): queda en los logs de acceso, en proxies y en las herramientas del navegador | Es la decisión elegida. El `ConsoleLogger` ya redacta `api_key`, y `Referrer-Policy: no-referrer` evita que salga en el Referer. Si se necesita más, otra spec cambia a header `X-API-Key`. |
| El `ApiKeyGuard` está desactivado (`return true;`), así que hoy cualquier llave, incluso vacía en la URL, obtiene el PDF | Fuera de alcance. La validación de llave vacía es del lado del cliente. Reactivar el guard es una spec o un arreglo aparte, y entonces el visor mostrará "401 · API key inválida". |
| Excluir `/` del prefijo podría capturar otras rutas | `VisorController` solo declara `GET /`. La prueba e2e y el criterio "las rutas `/api/v2/...` responden igual" lo cubren. |
| `public/` no llega al despliegue | Va versionado en el repo, como `assets/fonts/`. El controlador lee el archivo al cargar el módulo, así que si falta la app no arranca y el error es visible. |
| PDFs grandes en memoria del navegador | Se revoca el `blob:` URL anterior en cada carga. |

## Lo que **no** entra en esta spec

- Lista o buscador de campañas.
- Visor del PDF de oportunidad.
- Disparar envíos desde la página.
- Llave por header `X-API-Key`.
- Reactivar el `ApiKeyGuard`.

Cada uno de esos, si llega, va en su propia spec.
