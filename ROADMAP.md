<!-- SPDX-FileCopyrightText: 2026 Eugenio Moreta Villar (Yin1us) -->
<!-- SPDX-License-Identifier: GPL-3.0-or-later -->

# Plan de ampliación de O-RSS

**Estado:** plan acordado, sin ejecutar. No se toca código ni se publica nada de este plan sin confirmación explícita del usuario.

## Regla de trabajo

Antes de empezar cualquier ampliación:

1. Consultar este archivo.
2. Explicar al usuario el siguiente paso concreto del plan.
3. Esperar su confirmación: el usuario decide si se sigue el plan o no.
4. Avanzar en cambios pequeños y comprobables; no mezclar mejoras independientes en la misma release.

## Principios

- **Local-first**: 100 % local por ahora, sin cuentas, nube, telemetría, anuncios ni servidores propios.
- **Público objetivo**: lectores individuales de escritorio con entre 20 y 200 feeds. Las funciones avanzadas serán opcionales y no estorbarán a la interfaz básica.
- **Licencia intacta**: GPL-3.0-or-later, sin componentes propietarios.
- **Crecimiento incremental**: releases pequeñas, una mejora coherente por versión menor; parches para correcciones. Nada de actualizaciones masivas que bloqueen mejoras.
- **Compatibilidad**: versionado semántico (`1.1.0`, `1.2.0`…); migraciones automáticas con backup previo; los datos deben seguir siendo recuperables durante toda la línea `1.x`.
- **Sin prisa por calendario**: las releases se harán cuando estén listas y probadas.

## Orden de trabajo

### 1. Release técnica pequeña

- Publicar `tests/`, `scripts/run-tests.mjs`, `vitest.config.ts` y `.github/workflows/ci.yml`; mantener fuera las notas locales.
- CI en cada push/PR: typecheck, lint, tests y build.
- Actualizar **solo Electron** a una versión soportada y ajustar dependencias nativas si hace falta.
- No actualizar todavía React, Tailwind, Vite ni TypeScript a sus últimas majors.

### 2. B1 — Lectura completa

- Extracción del artículo completo al abrir por primera vez un artículo cuyo feed esté recortado.
- Descarga directa desde la URL original, sin servicios de terceros ni intentos de saltar muros de pago/inicios de sesión.
- Si el feed ya trae el contenido completo, no se extrae nada.
- Si hay éxito, mostrar el artículo completo por defecto con selector **Feed / Completo / Original**.
- Si falla, mostrar el contenido del feed con botones de reintentar y abrir en el navegador.
- Bloquear por defecto imágenes remotas, píxeles de seguimiento e iframes; botón **Cargar imágenes/contenido** por artículo.
- Caché local: favoritos/guardados permanentes; artículos normales 90 días; botón **Limpiar caché de artículos** en Ajustes.

### 3. Backups y exportación completa

- Backup automático una vez al día al abrir la app, conservando las 7 copias más recientes.
- Copia adicional antes de cada migración de esquema.
- Exportación/restauración manual completa en un único archivo con feeds, carpetas, artículos, estados, reglas, ajustes y datos de lectura.
- Validar el archivo antes de sustituir la base actual.
- Sin cifrado propio: protección basada en los permisos de la cuenta del sistema.

### 4. B2 — Ajustes de lectura

- Solo fuentes del sistema.
- Tamaño de texto, ancho de columna, altura de línea y temas de lectura claro/sepia/oscuro.

### 5. A1 — Carpetas anidadas

- Evolucionar las categorías actuales a un único árbol de carpetas, migrando automáticamente las asignaciones.
- Anidación sin límite práctico.
- Borrar una carpeta mueve sus feeds y subcarpetas al nivel superior; nunca borra feeds.
- OPML importa y exporta toda la jerarquía.
- Etiquetas/multi-etiqueta quedan para más adelante.

### 6. A2 — Reglas básicas

- Condiciones: título, resumen, autor o URL contiene / no contiene un texto.
- Acciones: marcar leído, favorito, guardar, mover a carpeta.
- Reglas ordenadas; se aplican todas las coincidentes; si dos mueven a carpeta gana la última.
- Se ejecutan automáticamente solo con artículos nuevos; **Aplicar a artículos existentes** con vista previa.
- Activables/desactivables; sin regex ni scripting inicialmente.

### 7. Autoactualización

- Cuando SignPath esté operativo: comprobar versiones estables, descargar en segundo plano y avisar para reiniciar/instalar; nunca forzar.
- Cobertura inicial: Windows instalado y Linux AppImage.
- `.deb` y macOS: aviso con enlace a la release para descarga manual al principio.
- Al activarla se permitirá publicar `latest.yml`/blockmap además del instalador; mientras tanto se mantiene la release con un solo `.exe`.

### 8. Linux x64

- Formatos: `AppImage` + `.deb` + `SHA256SUMS`.
- Solo x64; Flatpak, Snap y arm64 más adelante.

### 9. macOS

- Cuando esté disponible la cuenta Apple Developer de pago: DMGs separados para Apple Silicon e Intel, firmados y notarizados; sin Mac App Store.

### 10. Resto de F y mejoras posteriores

- WinGet.
- Modo portable: ZIP/ejecutable con carpeta `data` junto al ejecutable, sin instalación, sin tocar `%APPDATA%` ni registro, incompatible con ejecutar a la vez la versión instalada.
- Accesibilidad con objetivo WCAG 2.1 AA.
- Resaltados y notas locales por artículo, incluidos en backups/exportación, sin sincronización.
- Inglés y español como idiomas oficiales; traducciones comunitarias completas más adelante.

## Fuera de alcance por ahora

Sincronización/cuentas/nube, móvil, web, extensiones de navegador, podcasts/vídeo, API/CLI, scripting, anuncios, telemetría y funciones propietarias.

## Dependencias y riesgos

- **SignPath Foundation**: la firma del instalador de Windows sigue pendiente de aprobación y configuración; la autoactualización depende de ello.
- **Electron 33**: está sin soporte; por eso la primera release técnica actualizará solo Electron, de forma aislada y probada.
- **macOS**: requiere Apple Developer de pago para notarizar.
- **Tests/CI**: actualmente están ignorados en `.gitignore`; se publicarán en la primera release técnica.
