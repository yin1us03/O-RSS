# Identidad de marca — OpenRSS

Kit de marca de **OpenRSS** (versión `0.1.1`): símbolo, lockups, iconos de aplicación, favicon y banners.

## Concepto

El símbolo es una **«O» completa y geométrica** —el anillo coral— que contiene la señal RSS: un punto y dos arcos cortos concéntricos que se abren hacia arriba-derecha. Doble lectura: inicial de **OpenRSS** y emisión de un feed. Estilo plano, minimalista y con líneas cortas pero significativas; sin degradados en el símbolo.

Geometría maestra (`viewBox="0 0 512 512"`):

- Anillo: centro `(256, 256)`, radio `186`, grosor `76`.
- Punto RSS: `(192, 320)`, radio `34`.
- Arcos: centro `(192, 320)`, radios `86` y `146`, grosor `36`, extremos redondeados.
- Variante óptica para tamaños pequeños (16–32 px): anillo `82`, arcos `42`, radios `84`/`148`, punto `37` y escala `0.88` dentro del icono de app. Se usa en `favicon/` y en los PNG de 16, 24 y 32 px.

## Colores

| Uso                                   | Color     |
| ------------------------------------- | --------- |
| Fondo oscuro / icono de app           | `#0f0f1a` |
| Acento sobre fondo oscuro             | `#e94560` |
| Acento sobre fondo claro              | `#c81e46` |
| Texto principal sobre fondo oscuro    | `#eceef5` |
| Texto principal sobre fondo claro     | `#1a1c28` |
| Texto secundario (tagline en banners) | `#c7ccdc` |
| Fondo claro de referencia             | `#f1f3f8` |

El icono de app usa un fondo azul noche con un degradado muy sutil (`#17172b → #10101e → #0b0b15`) y un resplandor coral mínimo; el símbolo siempre es coral sólido (`#e94560` en la versión oscura).

## Tipografía

- **Wordmark:** Inter ExtraBold, tracking `-25/1000 em`. «Open» en color de texto y «RSS» en coral.
- **Tagline:** Inter Medium. Texto oficial: «Lector RSS de escritorio, rápido y privado».
- En la interfaz, el encabezado de la barra lateral usa Inter Bold con «Open» en color de texto y «RSS» en el acento del tema.

Los SVG incluidos tienen el texto convertido a trazados para que no dependan de la fuente instalada.

## Contenido del kit

| Ruta                            | Contenido                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| `svg/openrss-symbol.svg`        | Símbolo transparente principal (coral `#e94560`, para fondos oscuros).                      |
| `svg/openrss-symbol-small.svg`  | Símbolo con ajuste óptico para tamaños pequeños (base del favicon).                         |
| `svg/openrss-symbol-on-light.svg` | Símbolo para fondos claros (coral `#c81e46`).                                             |
| `svg/openrss-app-icon.svg`      | Icono de app: contenedor redondeado + símbolo.                                              |
| `svg/openrss-app-icon-small.svg`| Icono de app con ajuste óptico para 16–32 px.                                               |
| `svg/openrss-lockup-dark.svg`   | Lockup horizontal para fondos oscuros (símbolo + «OpenRSS»).                                |
| `svg/openrss-lockup-light.svg`  | Lockup horizontal para fondos claros.                                                       |
| `svg/openrss-banner-social.svg` | Banner social 1280×640 (GitHub social preview y difusión).                                  |
| `svg/openrss-banner-readme.svg` | Cabecera para README 1600×400.                                                              |
| `png/app-icon/`                 | Icono de app en PNG: 16, 24, 32, 48, 64, 128, 256, 512 y 1024 px.                           |
| `png/symbol/`                   | Símbolo transparente en PNG de 256, 512 y 1024 px (versión oscura y `on-light`).            |
| `png/lockup/`                   | Lockup horizontal en PNG (1600 px de ancho, fondo transparente, versiones oscura y clara).  |
| `windows/icon.ico`              | Icono de Windows multi-resolución: 16, 24, 32, 48, 64, 128 y 256 px.                        |
| `macos/icon.icns`               | Icono de macOS multi-resolución: 16–1024 px (incluye variantes `@2x`).                      |
| `favicon/favicon.svg`           | Favicon vectorial (símbolo transparente con ajuste óptico).                                 |
| `favicon/favicon.ico`           | Favicon ICO multi-resolución: 16, 32 y 48 px.                                               |
| `favicon/favicon-{16,32,48}.png`| Favicon PNG transparente.                                                                   |
| `banners/`                      | `openrss-banner-social-1280x640.png` y `openrss-banner-readme-1600x400.png`.                |

Los iconos de aplicación usados por el proyecto están en `resources/icon.png`, `resources/icon.ico` y `resources/icon.icns`; el favicon servido por la app está en `src/renderer/public/favicon.svg` y `favicon.ico`.

## Normas de uso

- **Fondo:** usa el lockup oscuro sobre fondos oscuros (azul noche) y el lockup claro sobre fondos claros. Para fondos arbitrarios, usa el símbolo en el acento que garantice contraste (`#e94560` sobre oscuro, `#c81e46` sobre claro).
- **Área de respeto:** deja libre alrededor del símbolo al menos el diámetro del punto RSS (`≈ 1/6` del diámetro exterior del anillo).
- **Tamaño mínimo:** 16 px para el icono de app y el favicon; 24 px para el símbolo suelto.
- **No hacer:** deformar, rotar, inclinar, cambiar la proporción de los arcos, recolorear fuera de la paleta, añadir sombras/contornos al símbolo ni colocar el lockup oscuro sobre fondos claros (o viceversa).
- **Banners:** `banners/openrss-banner-readme-1600x400.png` ya está insertado al inicio de `README.md`. El banner de `1280×640` puede subirse como **Social preview** en *Settings → General → Social preview* de GitHub y usarse en la ficha de releases.

## Aplicación en el producto

- Icono de app/instalador/ejecutable (Windows `.ico`, macOS `.icns`) configurado en `package.json`.
- Icono de ventana (`resources/icon.png`), barra lateral (`OpenRssMark` en React) y favicon (`src/renderer/public/`).
- Banner en el README y guía de marca en `brand/`.
