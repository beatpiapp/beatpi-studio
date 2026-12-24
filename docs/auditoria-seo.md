# Auditoría SEO de beatpi.app (24 de diciembre de 2026)

## Lo que se encontró y lo que se ha hecho

| # | Problema | Efecto | Arreglo |
|---|---|---|---|
| 1 | Inglés y alemán solo existían al ejecutar JavaScript, en la misma dirección que el español | Google indexa una versión por dirección: las otras dos no podían salir en búsquedas | Una dirección por idioma (`/`, `/en/`, `/de/`), todas enlazadas con `hreflang`. `x-default` es el inglés |
| 2 | El texto cambiaba según el idioma del navegador | El robot de Google podía ver un título en español y un cuerpo en inglés | Sin cambios automáticos: si el navegador habla otro idioma, un aviso pequeño ofrece la otra versión |
| 3 | `beatpi.app/beatpi/` daba 404 con la app ya publicada | Una app en Google Play sin página propia | Página nueva en tres idiomas, con un secuenciador que suena |
| 4 | Armas, zonas, jefes y personajes de KnifePi los escribía JavaScript | El contenido más buscable no estaba en el HTML | Todo está escrito en el HTML de cada idioma |
| 5 | Datos viejos: «Zombie Survivor», Sussy, un taladro sin fondo, «sin servidores propios» | Nombre distinto al de Google Play y datos falsos | Nombres y cifras sacados del código actual de cada juego |
| 6 | El H1 eran letras sueltas, títulos sin orden y capturas llamadas «captura 1» | Google no sabía de qué iba cada página ni cada imagen | Un H1 descriptivo por página, títulos ordenados y un texto alternativo por captura |
| 7 | Los juegos no se enlazaban entre sí | La autoridad de una página no llegaba a las demás | Menú, bloque «Más de BeatPi» y pie en todas |
| 8 | Fuentes de Google, imágenes JPG pesadas y una intro opaca de unos 3 segundos | Carga más lenta y envío de la IP de cada visita a Google | Fuentes propias, WebP, vídeos que solo cargan al verse, sin intro |
| 9 | Datos estructurados incompletos | Fichas pobres en resultados | Organización, sitio, app o videojuego, migas y vídeo. La oferta solo aparece en las apps publicadas |
| 10 | Sitemap con fechas viejas y sin idiomas | Rastreo menos preciso | 28 direcciones, con idiomas, imágenes y la fecha real de cada cambio |
| 11 | `robots.txt` bloqueaba `/estudio/` | Google no podía leer que esa página redirige | Bloqueo quitado: la propia página ya pide no indexarse |
| 12 | La fuente de píxel no tenía tildes altas («PRóXIMAMENTE») | Textos con aspecto roto | La fuente de TurretPi, que sí las tiene |
| 13 | Una sola imagen para compartir | Enlaces poco atractivos en redes | Una imagen de 1200×630 por juego |

## Medición

Lighthouse, en móvil simulado y con la web servida en local:

| Página | Rendimiento | Accesibilidad | Buenas prácticas | SEO | Contenido principal |
|---|---|---|---|---|---|
| Portada | 100 | 100 | 100 | 100 | 0,9 s |
| KnifePi | 100 | 100 | 100 | 100 | 0,9 s |
| TurretPi | 100 | 100 | 100 | 100 | 0,9 s |
| Supermarket | 99 | 100 | 100 | 100 | 2,0 s |
| Endless Drill | 100 | 100 | 100 | 100 | 0,9 s |
| beatPi | 100 | 100 | 100 | 100 | 0,9 s |

La velocidad real se verá en Search Console cuando haya visitas suficientes.

## Búsquedas a las que apunta cada página

| Página | Español | Inglés | Alemán |
|---|---|---|---|
| KnifePi | roguelike de zombies, juego de zombies sin internet | zombie roguelike, offline zombie game | Zombie-Roguelike |
| TurretPi | tower defense de zombies | zombie tower defense | Zombie Tower Defense |
| Supermarket Crowd Tycoon | simulador de supermercado | supermarket simulator, supermarket tycoon | Supermarkt-Simulator |
| Endless Drill | juego de minería, juego de excavar | mining game, drilling game | Bergbau-Spiel |
| beatPi | caja de ritmos, crear beats | drum machine, beat maker, polyrhythm | Drumcomputer, Beats machen |

Se eligieron por el género de cada app. No hay datos de volumen de búsqueda detrás: cuando
Search Console tenga unas semanas de datos, conviene revisarlas.

## Lo que solo puede hacer el dueño de las cuentas

1. **Search Console**: verificar el dominio `beatpi.app` por DNS y enviar `https://beatpi.app/sitemap.xml`. Pedir la indexación de `/`, `/en/`, `/de/`, `/knifepi/` y `/beatpi/`.
2. **Bing Webmaster Tools**: importar el sitio desde Search Console.
3. **Google Play Console**: poner como sitio web de cada ficha la página de su app, no la portada.
4. **Enlaces de fuera**: son lo que más falta. Fichas en itch.io e IndieDB, una publicación en r/AndroidGaming y r/WebGames, y claves o vídeos para creadores.
5. **Reseñas**: con valoraciones reales en Google Play se puede añadir la nota a los datos estructurados. No antes: inventarla se penaliza.
6. **Lista de aviso para TurretPi, Supermarket y Endless Drill**: abrir el registro previo en Google Play y cambiar «Próximamente» por ese enlace.

## Cómo se mantiene la web

- Los textos están en `tools/content.py`. Tras cambiarlos: `python3 tools/build.py` y `python3 tools/check.py`.
- `check.py` avisa de enlaces rotos, idiomas sin pareja, títulos largos o repetidos e imágenes sin texto.
- Capturas, iconos y vídeos: `python3 tools/make_images.py`, con los repositorios de los juegos al lado.
- Armas, zonas, jefes y personajes de KnifePi: `tools/make_web.py` del repositorio de KnifePi genera `knifepi/data.js`.
- La avenida de la cabecera de KnifePi: `python3 tools/make_ciudad.py` (usa Godot y el repositorio de KnifePi, sin tocarlo). Escribe `knifepi/ciudad.js`, `knifepi/img/ciudad.webp` y `knifepi/img/horda.png`.
- El mundo de Endless Drill: `node tools/make_drill.mjs` (necesita `esbuild` y el repositorio de Endless Drill). Empaqueta el generador, la luz y la física del juego en `endlessdrill/drill.js` y `mundo.js`; lo propio de la web está en `tools/drill/`.
- Después de cualquiera de los dos, `python3 tools/build.py`.
- Cuando se publique un juego, basta con añadir su identificador a `PLAY` en `tools/content.py`.
- No editar a mano los `index.html` de los juegos ni de la portada: se sobrescriben. Privacidad, términos y `/beatpi/b/` sí se editan a mano.
