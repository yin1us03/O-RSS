![OpenRSS — Lector RSS de escritorio, rápido y privado](brand/banners/openrss-banner-readme-1600x400.png)

# OpenRSS

Lector RSS de escritorio moderno y rápido. Construido con Electron, React, TypeScript y SQLite.

## Características

-   **Lectura de feeds RSS/Atom**: Añade feeds por URL directa o descubre automáticamente el feed a partir de la URL de una web (`<link rel="alternate">`). Si la web ofrece varios feeds, puedes elegir cuál añadir.
-   **Organización por categorías**: Crea, renombra y elimina categorías, y asigna cada feed a la categoría que quieras.
-   **Gestión de feeds**: Renombra feeds, cambia su categoría o elimínalos (con confirmación) desde el menú contextual del feed.
-   **Filtros inteligentes**: Todos, No leídos, Favoritos y Leer más tarde.
-   **Búsqueda global**: Busca por título, resumen, autor o contenido en todos tus feeds, con paginación mediante «Cargar más».
-   **«Leer todo»**: Marca como leídos los artículos no leídos de la vista actual (feed y filtro activos), con confirmación si afecta a todos los feeds o a muchos artículos.
-   **Lector integrado seguro**: El contenido HTML de los artículos se sanea con DOMPurify y se muestra con tipografía ajustable (A− / A+) y opción de copiar el enlace.
-   **Marcar leído/no leído, favoritos y guardar**: Desde la lista de artículos o desde el lector.
-   **Atajos de teclado**: `J`/`K` para navegar, `M` para leído/no leído, `F` para favoritos, `?` para ver la ayuda.
-   **Tema claro y oscuro**: Tema oscuro por defecto; cambia desde la barra lateral o el menú Ver. Se guarda tu preferencia.
-   **Actualización automática**: Al arrancar se actualizan los feeds desactualizados (más de 30 minutos) y se repite cada 30 minutos en segundo plano. También puedes actualizar manualmente con el botón de refresco.
-   **Importar/Exportar OPML**: Importa feeds desde otros lectores (con resumen de importados, duplicados y fallidos) y exporta tu suscripción.
-   **Base de datos local SQLite**: Todo se almacena localmente, sin cuentas ni servidores. Las migraciones de esquema se hacen automáticamente con copia de seguridad previa.

## Atajos de teclado

| Tecla        | Acción                                      |
| ------------ | ------------------------------------------- |
| `J` / `K`    | Artículo siguiente / anterior               |
| `M`          | Marcar como leído / no leído                |
| `F`          | Añadir / quitar de favoritos                |
| `?`          | Mostrar ayuda de atajos                     |
| `Ctrl+N`     | Añadir feed (desde el menú o barra lateral) |
| `Esc`        | Cerrar el modal o menú abierto              |

## Instalación

### Descargar ejecutable

Descarga el instalador para Windows x64 desde [Releases](https://github.com/yin1us03/OpenRSS/releases):

-   `OpenRSS Setup 0.1.1.exe`

### Compilar desde fuente

Requiere Node.js 20 o superior.

```bash
git clone https://github.com/yin1us03/OpenRSS.git
cd OpenRSS
npm install
npm run dev             # Desarrollo con Electron y hot reload
npm run electron:build  # Compilar para la plataforma actual
```

### Scripts disponibles

| Comando                      | Descripción                                                     |
| ---------------------------- | --------------------------------------------------------------- |
| `npm run dev`                | Desarrollo con Electron y hot reload (Vite)                     |
| `npm run build`              | Compila renderer, main y preload                                |
| `npm run typecheck`          | Comprueba tipos de TypeScript (renderer y main/preload/tests)    |
| `npm test`                   | Ejecuta las pruebas unitarias (Vitest con el Node de Electron)  |
| `npm run lint`               | Ejecuta ESLint                                                  |
| `npm run electron:dev`       | Alias de `npm run dev`                                          |
| `npm run electron:build`     | Compila el instalador para la plataforma actual                 |
| `npm run electron:build:win` | Compila el instalador NSIS para Windows x64                     |
| `npm run electron:build:mac` | Compila el instalador DMG para macOS                            |

## Seguridad

-   Aislamiento de contexto activado (`contextIsolation: true`), integración de Node desactivada (`nodeIntegration: false`) y sandbox activado (`sandbox: true`).
-   El preload usa un contrato IPC tipado y valida las entradas en el proceso principal.
-   La navegación dentro de la ventana está restringida a la propia aplicación; los enlaces externos se abren en el navegador del sistema solo si usan `http` o `https`.
-   Política CSP estricta en producción (más permisiva solo en desarrollo para el hot reload de Vite).
-   El contenido HTML de los feeds se sanea con una lista blanca de etiquetas y atributos antes de mostrarse.

## Datos y copias de seguridad

La base de datos SQLite (`openrss.db`) se guarda en la carpeta de datos de usuario de la aplicación (`%APPDATA%\openrss` en Windows). Al migrar desde una versión anterior se crea una copia de seguridad automática `openrss.db.bak-v0-<fecha>` junto a la base de datos, y los contadores de leído/favorito/guardado se conservan al fusionar artículos duplicados.

## Tecnologías

-   **Electron** - Shell de escritorio
-   **React** - UI
-   **TypeScript** - Tipado estático
-   **Vite** - Bundler
-   **Tailwind CSS** - Estilos
-   **better-sqlite3** - Base de datos local
-   **fast-xml-parser** - Análisis de RSS/Atom/OPML
-   **DOMPurify** - Saneamiento del HTML de los artículos
-   **Vitest** - Pruebas unitarias
-   **ESLint** - Análisis estático
-   **electron-builder** - Empaquetado

## Marca

El logotipo de OpenRSS (la «O» con ondas RSS), sus iconos y sus banners están en [`brand/`](brand/README.md):

-   `brand/svg/`: fuentes vectoriales (símbolo, icono de app, lockups y banners).
-   `brand/png/`: exportaciones PNG del icono de app (16–1024 px), símbolo y lockups.
-   `brand/windows/icon.ico` y `brand/macos/icon.icns`: iconos de aplicación.
-   `brand/favicon/`: favicon en SVG, ICO y PNG.
-   `brand/banners/`: banner para README (1600×400) y social preview de GitHub (1280×640).

## Licencia

GPL-3.0-or-later. Consulta [LICENSE](LICENSE) y [NOTICE](NOTICE).
