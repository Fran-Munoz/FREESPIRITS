<div align="center">

# 🌿 Free Spirits Center
### THE GAME

Ca7riel y Paco Amoroso llegan al centro de terapias.<br />
Pasan por tres terapias, se rehabilitan y se llevan una carta coleccionable.

**[▶ Jugar ahora](https://fran-munoz.github.io/FREESPIRITS/)**

<img src="img/cartas.png" alt="Las 12 cartas coleccionables" width="100%" />

</div>

---

## 🎮 Cómo se juega

1. Elige a **Ca7riel** o a **Paco** haciendo clic sobre el personaje.
2. Baja hasta la puerta y haz clic en el edificio para entrar.
3. En la recepción elige una terapia del menú. Hay que completar las tres:

| # | Terapia | De qué se trata |
|---|---------|-----------------|
| 1 | **Skin Change Artotherapy** | Pinta el cuadro completo de rojo antes de que se acabe el tiempo. |
| 2 | **Cryo Cerebral Rebirth** | Gatea y atrapa las cosas de bebé. Esquiva las tentaciones. |
| 3 | **Pain Endurence Menthoring** | Abofetéate con el otro personaje durante 20 segundos. |

4. Al terminar las tres, sales del centro y ganas.
5. En la pantalla final toca **Recibir mi carta**.

## 🃏 Las cartas

Hay **12 cartas**, una por escena, dibujadas en pixel art directo en el código
(`cards.js`), sin imágenes. Cada jugador escribe su nombre y su Instagram, y
la carta sale con sus datos. Se puede **girar** tocándola, **descargar** como
imagen para historias (1080 x 1920) y **compartir** desde el celular.

<div align="center">
  <img src="img/carta.png" alt="Frente y reverso de una carta" width="520" />
</div>

### Rarezas

<img src="img/rarezas.png" alt="Las cuatro rarezas" width="100%" />

| Rareza | Cómo se ve | Probabilidad |
|--------|------------|:------------:|
| Normal | Carta sin efectos | 60 % |
| Shiny · Especial | Brillo que cruza la carta | 25 % |
| Holo · Rara | Fondo holográfico de colores | 11 % |
| Animada · Súper rara | Escena en movimiento y holográfica | 4 % |

Si alguien saca 6 cartas normales seguidas, la siguiente sale al menos shiny.
Las cartas que se sacan quedan guardadas en el navegador de cada jugador.

## 📊 Estadísticas

`analytics.js` cuenta las visitas con [GoatCounter](https://www.goatcounter.com)
(gratis y sin cookies), más estos eventos:

| Evento | Cuándo se cuenta |
|--------|------------------|
| `gano` | Termina el juego |
| `carta-normal`, `carta-shiny`, `carta-holo`, `carta-animated` | Carta que sacó |
| `carta-descargo`, `carta-compartio` | Descarga o comparte su carta |

No se guarda ningún nombre ni Instagram. Las visitas hechas abriendo
`index.html` en el computador no se cuentan, solo las de la web publicada.

## 📁 Archivos

```
index.html        página principal
style.css         estilos del juego
cards.css         estilos de las cartas y el crédito
game.js           motor del juego: personajes, recepción, menú y pantalla final
therapies/        una terapia por archivo (skin.js, cryo.js, pain.js)
cards.js          dibujo y sorteo de las cartas
cards-ui.js       ventana de la carta: formulario, descarga y compartir
analytics.js      estadísticas
sounds/           música y sonidos
img/              imágenes de este README
```

## 🚀 Jugar en local

Abre `index.html` con doble clic en cualquier navegador.

## 🌐 Publicar en GitHub Pages

1. Sube todos los archivos a la raíz del repositorio (**Add file → Upload files**).
2. Ve a **Settings → Pages**.
3. En **Source** elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y pulsa **Save**.
4. En uno o dos minutos el juego estará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## 🛠️ Personalizar

| Quiero cambiar | Dónde |
|----------------|-------|
| Personajes (nombre, descripción, dibujo) | `game.js`, arriba del todo: `CHARACTERS` y `SPRITES` |
| Agregar una terapia | Crea `therapies/mi-terapia.js`, regístrala con `THERAPY_GAMES.miId = { meta, start(api) }` y súmala en `index.html` |
| Dificultad de una terapia | Las variables del comienzo del archivo, por ejemplo `therapies/cryo.js` |
| Probabilidades de las cartas | `cards.js`, función `roll`, busca `// rareza` |
| Textos del reverso de la carta | `cards.js`, función `drawBack` |
| Crédito | `index.html`, párrafo con `id="credit"` |
| Sitio de estadísticas | `SITE` en `analytics.js` |

El progreso de las terapias se guarda en el navegador. "Jugar de nuevo" lo reinicia.

---

<div align="center">

Hecho con 🤍 por [@panchagatofloreado](https://instagram.com/panchagatofloreado)

</div>
