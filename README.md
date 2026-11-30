# Centro Wellness · Minijuego pixel art

Minijuego hecho con HTML, CSS y JavaScript puro (sin librerías ni instalación).

## Fase 1
- Exterior del centro de terapias con dos personajes caminando sobre la terraza.
- Pasa el cursor sobre un personaje para ver su nombre y haz clic para elegirlo.
- El personaje elegido baja hasta la puerta; haz clic en el edificio para entrar.
- En la recepción aparece el menú de terapias.

## Jugar en local
Abre `index.html` con doble clic en cualquier navegador.

## Publicar en GitHub Pages
1. Crea un repositorio nuevo en GitHub (por ejemplo `centro-wellness`).
2. Sube `index.html`, `style.css`, `game.js` y este `README.md` a la raíz del repositorio
   (botón **Add file → Upload files**).
3. Ve a **Settings → Pages**.
4. En **Source** elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y pulsa **Save**.
5. En uno o dos minutos el juego estará en `https://TU-USUARIO.github.io/centro-wellness/`.

## Personalizar
En `game.js`, arriba del todo:
- `CHARACTERS`: nombre y descripción de cada personaje, con dos looks:
  `start` (cómo llegan al centro) y `final` (rehabilitados, al ganar).
- `SPRITES`: el dibujo pixel de cada look (`ca7riel`, `paco` = inicio; `braid`, `bowl` = final).
- El progreso de terapias se guarda en el navegador; "Jugar de nuevo" lo reinicia.
- `THERAPIES`: la lista del menú (icono, nombre, duración y descripción).
