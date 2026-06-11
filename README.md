# OpenRSS

Lector RSS de escritorio moderno y rápido. Construido con Electron, React, TypeScript y SQLite.

## Características

-   **Lectura de feeds RSS/Atom**: Añade cualquier feed y lee los artículos directamente en la app.
-   **Organización por categorías**: Agrupa tus feeds por categorías.
-   **Filtros inteligentes**: Todos, No leídos, Favoritos, Leer más tarde.
-   **Búsqueda**: Busca artículos por título, resumen o contenido.
-   **Atajos de teclado**: `J`/`K` para navegar artículos, `M` para marcar leído/no leído, `F` para favoritos.
-   **Modo oscuro**: Interfaz oscura por defecto con toggle desde el menú.
-   **Importar/Exportar OPML**: Migra tus feeds desde/hacia otros lectores.
-   **Base de datos local SQLite**: Todo se almacena localmente, sin cuentas ni servidores.

## Instalación

### Descargar ejecutable

Descarga el instalador para Windows desde [Releases](https://github.com/yin1us03/OpenRSS/releases):

-   `OpenRSS Setup 1.0.0.exe`

### Compilar desde fuente

```bash
git clone https://github.com/yin1us03/OpenRSS.git
cd OpenRSS
npm install
npm run dev            # Desarrollo (hot reload)
npm run electron:build # Compilar para plataforma actual
```

### Scripts disponibles

| Comando                     | Descripción                                    |
| --------------------------- | ---------------------------------------------- |
| `npm run dev`               | Inicia el servidor de desarrollo Vite          |
| `npm run build`             | Compila el frontend                            |
| `npm run electron:dev`      | Desarrollo con Electron (hot reload)           |
| `npm run electron:build`    | Compila el instalador para la plataforma actual |
| `npm run electron:build:win`| Compila instalador para Windows                |
| `npm run electron:build:mac`| Compila instalador para macOS                  |

## Tecnologías

-   **Electron** - Shell de escritorio
-   **React** - UI
-   **TypeScript** - Tipado estático
-   **Vite** - Bundler
-   **Tailwind CSS** - Estilos
-   **better-sqlite3** - Base de datos local
-   **electron-builder** - Empaquetado

## Licencia

GPL-3.0-or-later. Consulta [LICENSE](LICENSE) y [NOTICE](NOTICE).
