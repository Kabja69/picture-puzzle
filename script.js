'use strict';

/* =====================================================================
   TABLETOP JIGSAW

   Contents
     1. Settings and state
     2. Small helpers
     3. Pictures and table tops (drawn in code)
     4. Cutting the picture into pieces
     5. Rendering pieces to canvases
     6. Layout: sizing the frame and scattering pieces
     7. Motion: lifting, tilting, springs and light
     8. The tray for loose pieces on small screens
     9. Dragging, turning and snapping
    10. Sound effects
    11. Ambience: lo-fi music
    12. Starting and finishing a puzzle
    13. The gallery of finished puzzles
    14. Dialogs, menu and moving between screens
    15. The shelf and saved progress
    16. My puzzle: a photo of the player's own
    17. Saving an unfinished puzzle
    18. Start

   Two kinds of coordinates are used:
     - "units":  the finished picture is always 1000 x 1000 units.
                 Shapes and pictures use these, so screen size never matters.
     - "pixels": CSS pixels measured from the table's top-left corner.
   view.scale converts units to pixels.
   ===================================================================== */


/* ---------- 1. Settings and state ---------- */

const UNITS = 1000;             // width and height of the picture, in units
const PICTURE_PIXELS = 2000;    // real resolution of the picture canvas
const MARGIN = 0.4;             // room around a piece for tabs and shadow (part of a cell)
const SOFT_MARGIN = 0.62;       // the same for the wide shadow of a lifted piece
const TAB_REACH = 0.28;         // furthest a tab sticks out (part of a cell)
const FRAME_GAP = 3;            // pixels between the puzzle and the inside of the frame
const SNAP_DISTANCE = 0.2;      // how close counts as "near" (part of a cell)
const SNAP_MINIMUM = 12;        // ... but never less than this many pixels

/* All puzzles, in the order of the shelf. To add one, add a single entry:
     id     the name used in saved games and best times, so never change it
     name   what the player sees
     row    'journey': opened one after the other
            'bonus':   opened together when the journey is finished
     spine  the colour of the box (see INK)
     grid   pieces per side, so 4 means 4 x 4 = 16 pieces (only for the journey;
            on the bonus row the player chooses)
     turned true if the pieces start turned (only for the journey)
     image  a picture file. It is used if the file exists. Or else:
     draw   a function that paints the picture                              */
const PUZZLES = [
  { id: 'balloons', name: 'Hot air balloons', row: 'journey', spine: 'teal', grid: 4, turned: false, draw: drawBalloonPicture },
  { id: 'boats', name: 'Fishing boats', row: 'journey', spine: 'wine', grid: 5, turned: false, draw: drawFishingPicture },
  { id: 'himalaya', name: 'Prayer flags', row: 'journey', spine: 'moss', grid: 6, turned: false, draw: drawHimalayaPicture },
  { id: 'city', name: 'Night city', row: 'journey', spine: 'night', grid: 7, turned: true, draw: drawCityPicture },
  { id: 'market', name: 'Market street', row: 'journey', spine: 'plum', grid: 8, turned: true, draw: drawMarketPicture },

  { id: 'rhino', name: 'Rhino in Chitwan', row: 'bonus', spine: 'pine', draw: drawRhinoPicture },
  { id: 'swayambhunath', name: 'Swayambhunath', row: 'bonus', spine: 'blue', draw: drawSwayambhunathPicture },
  { id: 'terraces', name: 'Rice terraces', row: 'bonus', spine: 'leaf', draw: drawRiceTerracePicture },
  { id: 'danphe', name: 'Danphe', row: 'bonus', spine: 'lilac', draw: drawDanphePicture },
  { id: 'kites', name: 'Dashain kites', row: 'bonus', spine: 'coral', draw: drawKitePicture },

  { id: 'photo', name: 'My puzzle', row: 'photo', spine: 'earth', draw: drawPhotoBoxPicture },   // see section 16
];

const LEVELS = PUZZLES.filter(item => item.row === 'journey');
const BONUS = PUZZLES.filter(item => item.row === 'bonus');
const PHOTO_BOX = PUZZLES.find(item => item.row === 'photo');
const PRESENTS = [...BONUS, PHOTO_BOX];            // the second row of the shelf

const tableEl = document.getElementById('table');
const frameEl = document.getElementById('frame');
const surfaceEl = document.getElementById('surface');
const tablePicker = document.getElementById('tablePicker');
const counterEl = document.getElementById('counter');
const progressEl = document.getElementById('progress');
const progressBar = document.getElementById('progressBar');
const gameTitle = document.getElementById('gameTitle');
const pauseButton = document.getElementById('pauseButton');
const menuButton = document.getElementById('menuButton');
const menuDialog = document.getElementById('menu');
const pauseDialog = document.getElementById('pauseScreen');
const questionDialog = document.getElementById('question');
const puzzleOptions = document.getElementById('puzzleOptions');
const edgesButton = document.getElementById('edgesButton');
const tidyButton = document.getElementById('tidyButton');
const restartButton = document.getElementById('restartButton');
const musicButton = document.getElementById('musicButton');
const peekButton = document.getElementById('peekButton');
const soundButton = document.getElementById('soundButton');
const frameLightEl = document.getElementById('frameLight');
const finishedEl = document.getElementById('finishedPicture');
const sweepEl = document.getElementById('sweep');
const confettiEl = document.getElementById('confetti');
const trayEl = document.getElementById('tray');
const trayPiecesEl = document.getElementById('trayPieces');
const trayBar = document.getElementById('trayBar');
const galleryEl = document.getElementById('gallery');
const galleryListEl = document.getElementById('galleryList');
const galleryEmptyEl = document.getElementById('galleryEmpty');
const galleryButton = document.getElementById('galleryButton');
const shelfButton = document.getElementById('shelfButton');
const viewerDialog = document.getElementById('viewer');
const viewerArtEl = document.getElementById('viewerArt');
const removeButton = document.getElementById('removeButton');
const photoDialog = document.getElementById('photoSetup');
const photoInput = document.getElementById('photoInput');
const choosePhotoButton = document.getElementById('choosePhotoButton');
const photoMessage = document.getElementById('photoMessage');
const photoSettings = document.getElementById('photoSettings');
const cropCanvas = document.getElementById('cropCanvas');
const zoomSlider = document.getElementById('zoomSlider');
const photoSizesEl = document.getElementById('photoSizes');
const photoTurnButton = document.getElementById('photoTurnButton');
const makePhotoButton = document.getElementById('makePhotoButton');
const winPanel = document.getElementById('winPanel');
const winTimeEl = document.getElementById('winTime');
const winBestEl = document.getElementById('winBest');
const nextButton = document.getElementById('nextButton');
const againButton = document.getElementById('againButton');
const mapEl = document.getElementById('map');
const cupboardEl = document.getElementById('cupboard');
const journeyRowEl = document.getElementById('journeyRow');
const bonusRowEl = document.getElementById('bonusRow');
const bonusNoteEl = document.getElementById('bonusNote');
const shelfMessageEl = document.getElementById('shelfMessage');
const bonusDialog = document.getElementById('bonusSetup');
const bonusSizesEl = document.getElementById('bonusSizes');
const bonusTurnButton = document.getElementById('bonusTurnButton');
const playBonusButton = document.getElementById('playBonusButton');
const mapButton = document.getElementById('mapButton');
const winMapButton = document.getElementById('winMapButton');
const hintEl = document.getElementById('hint');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Sizes that depend on the screen. layout() fills these in.
const view = { width: 0, height: 0, scale: 1, boardX: 0, boardY: 0, landscape: true, tray: null, trayScale: 1 };

let picture;        // canvas holding the finished picture
let boardPicture;   // the same picture, shrunk to the size of the frame
let grid = 3;       // pieces per side
let cell = 0;       // size of one piece in units (without tabs)
let cutSeed = 0;    // the same seed always gives the same cuts
let pieces = [];
let groups = [];    // every piece belongs to a group; at first each is alone
let topZ = 10;      // z-index given to the most recently touched group
let drag = null;    // details of the current drag, or null
let level = null;   // the level on the table
let playedTime = 0; // milliseconds played before the clock was last started
let clockStart = 0; // when the clock was last started (0 = it is not running)
let finished = false;
let edgesOnly = false; // true while loose middle pieces are hidden

// Best times in milliseconds: by id for the levels, and by id, number of pieces
// and turning for bonus puzzles, such as "rhino-16" or "rhino-16-turned".
const bestTimes = loadSetting('bestTimes', {});


/* ---------- 2. Small helpers ---------- */

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

// Random number between low and high. Pictures pass their own generator.
const between = (low, high, random = Math.random) => low + (high - low) * random();

const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// A repeatable random generator: the same seed always gives the same
// numbers, so a picture looks identical every time it is drawn.
function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// localStorage can be blocked by the browser, so never let it stop the game.
function loadSetting(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem('jigsaw.' + name)) ?? fallback;
  } catch {
    return fallback;
  }
}

// Returns false if the browser could not keep the value.
function saveSetting(name, value) {
  try {
    localStorage.setItem('jigsaw.' + name, JSON.stringify(value));
    return true;
  } catch {
    return false;                                  // the setting just lasts until the page is closed
  }
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function fillCircle(ctx, x, y, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}


/* ---------- 3. Pictures and table tops (drawn in code) ----------
   All five pictures are painted with the same few tools, so they look like
   one series:
     - one palette (INK), mixed for lighter, darker and hazier colours
     - light that always comes from the left
     - grainy shading, as if dabbed on with a dry brush (see "grain")
     - layers that fade into haze as they get further away
   A small fox hides in every picture. */

const INK = {
  night: '#1b2046', plum: '#4a3060', wine: '#8f3049', coral: '#e0604a', orange: '#ec8b3a', gold: '#f6bf4e',
  cream: '#fdecc9', blush: '#f4b9a2', rose: '#d96f88', lilac: '#9785b9', sky: '#83bdd2', blue: '#38749f',
  teal: '#26878a', mint: '#92c8a6', leaf: '#679f52', moss: '#33704f', pine: '#1b4541', earth: '#80503c',
  bark: '#48292f', sand: '#ddb079',
};

function makePicture(draw, pixels = PICTURE_PIXELS) {
  const canvas = makeCanvas(pixels, pixels);
  const ctx = canvas.getContext('2d');
  ctx.scale(pixels / UNITS, pixels / UNITS);
  ctx.lineCap = ctx.lineJoin = 'round';
  draw(ctx);
  return canvas;
}

// ----- Colour -----

// A colour between a and b. mix(a, b, 0) is a and mix(a, b, 1) is b.
function mix(a, b, part) {
  const numbers = colour => [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16));
  const from = numbers(a), to = numbers(b);
  return '#' + from.map((value, i) => Math.round(value + (to[i] - value) * part).toString(16).padStart(2, '0')).join('');
}

// The colour found at "part" (0 to 1) of a list of colours that blend into each other.
function colourAt(colours, part) {
  const place = clamp(part, 0, 1) * (colours.length - 1);
  const i = Math.min(Math.floor(place), colours.length - 2);
  return mix(colours[i], colours[i + 1], place - i);
}

// Colours spread evenly from y1 down to y2.
function verticalGradient(ctx, y1, y2, colours) {
  const gradient = ctx.createLinearGradient(0, y1, 0, y2);
  colours.forEach((colour, i) => gradient.addColorStop(i / (colours.length - 1), colour));
  return gradient;
}

// ----- Shapes. The first group returns a path, the second fills it at once. -----

// Straight sides. Points are x, y, x, y, ...
function polygon(...points) {
  const path = new Path2D();
  for (let i = 0; i < points.length; i += 2) path.lineTo(points[i], points[i + 1]);
  path.closePath();
  return path;
}

// The same, but with every corner rounded into a smooth curve.
function blob(...points) {
  const count = points.length / 2;
  const at = i => [points[(i % count) * 2], points[(i % count) * 2 + 1]];
  const middle = i => at(i).map((value, axis) => (value + at(i + 1)[axis]) / 2);
  const path = new Path2D();
  path.moveTo(...middle(0));
  for (let i = 1; i <= count; i++) path.quadraticCurveTo(...at(i), ...middle(i));
  return path;
}

function oval(x, y, across, down = across, turn = 0) {
  const path = new Path2D();
  path.ellipse(x, y, across, down, turn, 0, Math.PI * 2);
  return path;
}

// Everything below a line, where line(x) gives the height at x.
function landBelow(line) {
  const path = new Path2D();
  path.moveTo(-10, UNITS + 10);
  for (let x = -10; x <= UNITS + 10; x += 6) path.lineTo(x, line(x));
  path.lineTo(UNITS + 10, UNITS + 10);
  return path;
}

function fillPath(ctx, path, colour) {
  ctx.fillStyle = colour;
  ctx.fill(path);
}

const fillShape = (ctx, colour, ...points) => fillPath(ctx, polygon(...points), colour);
const fillOval = (ctx, colour, ...sizes) => fillPath(ctx, oval(...sizes), colour);

function fillBox(ctx, colour, x, y, width, height, radius = 0) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function drawLine(ctx, colour, width, ...points) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

// One curved line from (x1, y1) to (x2, y2), pulled towards (bendX, bendY).
function drawCurve(ctx, colour, width, x1, y1, bendX, bendY, x2, y2) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(bendX, bendY, x2, y2);
  ctx.stroke();
}

// ----- Light and texture -----

// Grain has random numbers of its own, so a small preview can use fewer dots
// and still show exactly the same picture.
const grainRandom = seededRandom(5);

/* Grainy shading inside a box: dark dots gather away from the light and light
   dots gather towards it. The light comes from the top left, or straight from
   the left when "side" is true. "amount" is how many dots there are. */
function grain(ctx, [x, y, width, height], light, dark, { amount = 1, side = false } = {}) {
  const matrix = ctx.getTransform();
  const scale = Math.hypot(matrix.a, matrix.b) / (ctx.canvas.width / UNITS);   // keeps dots the same size everywhere
  const count = Math.min(15000, amount * width * height * scale * scale / 24) * Math.min(1, ctx.canvas.width / 1000);
  const dots = [new Path2D(), new Path2D()];         // dark dots, light dots
  for (let i = 0; i < count; i++) {
    const across = grainRandom(), down = grainRandom();
    const depth = side ? across : across * 0.3 + down * 0.7;
    const kind = grainRandom() < depth * depth ? 0 : grainRandom() < (1 - depth) ** 2 * 0.6 ? 1 : -1;
    if (kind < 0) continue;
    const size = between(0.8, 2, grainRandom) / scale;
    dots[kind].rect(x + across * width, y + down * height, size, size);
  }
  ctx.globalAlpha = 0.4;
  fillPath(ctx, dots[0], mix(dark, INK.night, 0.3));
  fillPath(ctx, dots[1], mix(light, INK.cream, 0.4));
  ctx.globalAlpha = 1;
}

// Paint a path: a soft change from light to dark, with grain on top.
function paint(ctx, path, light, dark, box, options = {}) {
  const [x, y, width, height] = box;
  const gradient = options.side
    ? ctx.createLinearGradient(x, 0, x + width, 0)
    : ctx.createLinearGradient(x, y, x + Math.min(width, height) * 0.5, y + height);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
  grain(ctx, box, light, dark, options);
  ctx.restore();
}

const paintBox = (ctx, light, dark, x, y, width, height, options) =>
  paint(ctx, polygon(x, y, x + width, y, x + width, y + height, x, y + height), light, dark, [x, y, width, height], options);

// A sky whose colours are dabbed into each other, with long thin brush strokes.
function paintSky(ctx, colours, bottom, random) {
  ctx.fillStyle = verticalGradient(ctx, 0, bottom, colours);
  ctx.fillRect(0, 0, UNITS, bottom);
  const steps = 48;
  for (let i = 0; i < steps * 3; i++) {
    const y = ((i % steps) + random()) / steps * bottom;
    const colour = colourAt(colours, y / bottom + between(-0.15, 0.15, random));
    ctx.globalAlpha = between(0.2, 0.5, random);
    const dots = new Path2D();
    for (let dot = 0; dot < 80; dot++) dots.rect(random() * UNITS, y + between(-14, 14, random), 2, 2);
    fillPath(ctx, dots, colour);
    for (let stroke = 0; stroke < 3; stroke++) {
      fillOval(ctx, colour, random() * UNITS, y + between(-9, 9, random), between(40, 150, random), between(1.5, 6, random), between(-0.06, 0.03, random));
    }
  }
  ctx.globalAlpha = 1;
}

// A soft round light. The colour fades to nothing at the radius.
function drawGlow(ctx, x, y, radius, colour, strength) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, colour + '00');
  ctx.globalAlpha = strength;
  fillCircle(ctx, x, y, radius, glow);
  ctx.globalAlpha = 1;
}

// The sun or moon, with rings of light around it.
function drawSun(ctx, x, y, radius, colour, light) {
  drawGlow(ctx, x, y, radius * 7, light, 0.75);
  for (const [ring, strength] of [[4.6, 0.1], [3.2, 0.13], [2.1, 0.18], [1.45, 0.25]]) {
    ctx.globalAlpha = strength;
    fillCircle(ctx, x, y, radius * ring, colour);
  }
  ctx.globalAlpha = 1;
  paint(ctx, oval(x, y, radius), mix(colour, '#ffffff', 0.4), colour, [x - radius, y - radius, radius * 2, radius * 2], { amount: 0.5 });
}

// Haze that settles between two layers.
function drawMist(ctx, y, height, colour, strength) {
  ctx.globalAlpha = strength;
  ctx.fillStyle = verticalGradient(ctx, y, y + height, [colour + '00', colour, colour + '00']);
  ctx.fillRect(0, y, UNITS, height);
  ctx.globalAlpha = 1;
}

// ----- Nature -----

// A cloud with a flat base: three layers of puffs, each smaller and brighter.
function drawCloud(ctx, x, y, size, light, dark, random) {
  const puffs = Array.from({ length: 11 }, (_, i) => {
    const across = i / 5 - 1;                      // -1 at the left end, 1 at the right end
    return [across * 92, between(16, 40, random) * (1.15 - Math.abs(across) * 0.75)];
  });
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.rect(-160, -120, 320, 120);
  ctx.clip();
  for (const [layer, [shift, shrink]] of [[0, 1], [-7, 0.78], [-13, 0.5]].entries()) {
    const path = new Path2D();
    for (const [px, r] of puffs) {
      path.moveTo(px + shift + r * 1.2 * shrink, -r * 0.55);
      path.ellipse(px + shift, -r * 0.55 + shift * 0.5, r * 1.2 * shrink, r * 1.05 * shrink, 0, 0, Math.PI * 2);
    }
    paint(ctx, path, mix(dark, light, 0.35 + layer * 0.32), mix(dark, light, layer * 0.3), [-150, -90, 300, 92], { amount: 0.5 });
  }
  ctx.restore();
}

// A row of mountains. Every peak has a sunny left side and a shaded right side.
function drawPeaks(ctx, y, height, step, light, dark, random, snow = '') {
  for (let x = -step * 0.5; x < UNITS + step; x += step * between(0.65, 1.15, random)) {
    const top = y - height * between(0.5, 1, random), half = step * between(0.9, 1.25, random), base = y + height * 0.6;
    const bend = between(-0.12, 0.12, random) * half;
    const box = [x - half, top, half * 2, base - top];
    paint(ctx, polygon(x, top, x - half * 0.4, top + (base - top) * 0.34, x - half * 0.62, top + (base - top) * 0.62, x - half, base, x + half, base, x + half * 0.55, top + (base - top) * 0.48, x + half * 0.3, top + (base - top) * 0.32), light, mix(light, dark, 0.45), box, { amount: 0.6 });
    paint(ctx, polygon(x, top, x + half * 0.3, top + (base - top) * 0.32, x + half * 0.55, top + (base - top) * 0.48, x + half, base, x + bend, base, x + half * 0.16, top + (base - top) * 0.6, x - half * 0.06, top + (base - top) * 0.3), dark, mix(dark, light, 0.35), box, { amount: 0.6 });
    if (snow) fillShape(ctx, snow, x, top, x - half * 0.27, top + (base - top) * 0.23, x - half * 0.14, top + (base - top) * 0.2, x - half * 0.06, top + (base - top) * 0.29, x + half * 0.03, top + (base - top) * 0.2, x + half * 0.14, top + (base - top) * 0.25, x + half * 0.2, top + (base - top) * 0.21);
  }
}

// A round tree: dark leaves behind, lighter ones towards the light.
function drawTree(ctx, x, y, size, colour, random) {
  drawLine(ctx, INK.bark, 4 * size, x, y, x, y - 22 * size);
  drawLine(ctx, INK.bark, 2.4 * size, x, y - 14 * size, x + 7 * size, y - 24 * size);
  for (const [shade, shift, count, radius] of [[mix(colour, INK.night, 0.38), 0, 9, 10], [colour, -3, 9, 7], [mix(colour, INK.gold, 0.45), -7, 7, 3.6]]) {
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2, reach = random() * 12;
      fillCircle(ctx, x + (Math.cos(angle) * reach + shift) * size, y + (Math.sin(angle) * reach - 34 + shift) * size, radius * between(0.8, 1.2, random) * size, shade);
    }
  }
}

// A pointed tree made of drooping branches.
function drawFir(ctx, x, y, size, colour) {
  const shade = mix(colour, INK.night, 0.35);
  drawLine(ctx, INK.bark, 3 * size, x, y, x, y - 8 * size);
  for (let i = 0; i < 5; i++) {
    const half = (15 - i * 2.7) * size, top = y - (26 + i * 10) * size, bottom = y - (4 + i * 10) * size;
    fillShape(ctx, colour, x, top, x - half, bottom, x - half * 0.4, bottom - 2 * size, x, bottom + 2 * size);
    fillShape(ctx, shade, x, top, x + half, bottom, x + half * 0.4, bottom - 2 * size, x, bottom + 2 * size);
  }
}

// A stem with pairs of leaves. Used to frame the front of the pictures.
function drawSprig(ctx, x, y, length, lean, colour, random) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  drawCurve(ctx, mix(colour, INK.night, 0.3), 2.4, 0, 0, length * 0.1, -length * 0.5, 0, -length);
  for (let up = length * 0.2; up < length; up += 13) {
    const size = 13 * (1.25 - up / length) + 3;
    for (const side of [-1, 1]) {
      const reach = size * between(0.9, 1.3, random), bend = length * 0.2 * (up / length) * (1 - up / length);
      fillPath(ctx, blob(bend, -up, bend + side * reach * 0.7, -up - reach * 0.75, bend + side * reach * 1.4, -up - reach * 0.7, bend + side * reach * 0.8, -up - reach * 0.1),
        side < 0 ? mix(colour, INK.gold, 0.22) : mix(colour, INK.night, 0.18));
    }
  }
  ctx.restore();
}

function drawFlower(ctx, x, y, radius, colour, random) {
  const turn = random() * 6;
  for (const [shade, reach, size] of [[mix(colour, INK.plum, 0.3), 0.72, 0.5], [colour, 0.6, 0.42]]) {
    for (let i = 0; i < 6; i++) {
      const angle = turn + (i / 6) * Math.PI * 2;
      fillOval(ctx, shade, x + Math.cos(angle) * radius * reach, y + Math.sin(angle) * radius * reach * 0.85, radius * size, radius * size * 0.72, angle);
    }
  }
  fillCircle(ctx, x, y, radius * 0.3, colour === INK.gold ? INK.earth : INK.gold);
  fillCircle(ctx, x + radius * 0.07, y + radius * 0.07, radius * 0.16, INK.earth);
}

function drawGrass(ctx, top, bottom, count, colours, random, size = 1) {
  for (let i = 0; i < count; i++) {
    const x = random() * UNITS, y = top(x) + random() ** 0.8 * (bottom - top(x)), tall = between(9, 24, random) * size;
    drawCurve(ctx, pick(colours, random), between(1.4, 2.8, random), x, y, x, y - tall * 0.6, x + between(-8, 8, random) * size, y - tall);
  }
}

function drawBird(ctx, x, y, size, colour) {
  fillShape(ctx, colour, x, y, x - size * 0.5, y - size * 0.5, x - size * 1.1, y - size * 0.25, x - size * 0.5, y - size * 0.32, x, y + size * 0.16, x + size * 0.45, y - size * 0.36, x + size, y - size * 0.4, x + size * 0.45, y - size * 0.56);
}

// ----- Houses and characters -----

// A small house seen from the front, with its shaded side on the right.
function drawHouse(ctx, x, y, width, height, wall, roof, lit = false) {
  const side = width * 0.32, rise = height * 0.55, top = y - height;
  paintBox(ctx, wall, mix(wall, INK.rose, 0.2), x, top, width - side, height, { amount: 0.6 });
  paintBox(ctx, mix(wall, INK.plum, 0.35), mix(wall, INK.plum, 0.5), x + width - side, top, side, height, { amount: 0.6 });
  fillShape(ctx, roof, x - 3, top + 2, x + side * 0.4, top - rise, x + width - side * 0.6, top - rise, x + width - side + 1, top + 2);
  fillShape(ctx, mix(roof, INK.night, 0.35), x + width - side * 0.6, top - rise, x + width + 3, top + 2, x + width - side + 1, top + 2);
  const pane = lit ? INK.gold : INK.blue, size = Math.min(width * 0.13, height * 0.24);
  for (const place of [0.12, 0.42]) fillBox(ctx, pane, x + width * place, top + height * 0.25, size, size * 1.3, 1);
  fillBox(ctx, mix(pane, INK.plum, 0.25), x + width - side * 0.65, top + height * 0.25, size * 0.8, size * 1.3, 1);
  fillBox(ctx, INK.earth, x + width * 0.27, y - height * 0.45, width * 0.13, height * 0.45, [2, 2, 0, 0]);
}

/* A person 100 units tall at size 1. (x, y) is the ground between the feet.
   look: skin, hair, top, bottom, and if wanted skirt, hat, pack, basket. */
function drawPerson(ctx, x, y, size, look, facing = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  const dark = colour => mix(colour, INK.night, 0.28);
  if (look.skirt) {
    drawLine(ctx, look.skin, 5, -4, -20, -5, -3);
    drawLine(ctx, dark(look.skin), 5, 5, -20, 6, -3);
    fillPath(ctx, blob(-9, -56, 9, -56, 17, -30, 20, -10, 0, -12, -20, -10, -16, -30), look.bottom);
    fillPath(ctx, blob(3, -56, 9, -56, 17, -30, 20, -10, 8, -12, 6, -34), dark(look.bottom));
  } else {
    drawLine(ctx, dark(look.bottom), 9, 4, -48, 8, -5);
    drawLine(ctx, look.bottom, 9, -4, -48, -7, -5);
  }
  drawLine(ctx, INK.bark, 6, -9, -2, -4, -2);
  drawLine(ctx, INK.bark, 6, 6, -2, 11, -2);
  if (look.pack) fillPath(ctx, blob(-24, -80, -8, -82, -8, -46, -24, -46), look.pack);
  drawCurve(ctx, dark(look.top), 7.5, 9, -73, 20, -64, 19, -51);
  fillPath(ctx, blob(-15, -84, 12, -86, 16, -60, 13, -40, -14, -40, -16, -60), look.top);
  fillPath(ctx, blob(4, -84, 13, -85, 16, -60, 13, -40, 5, -40, 8, -60), dark(look.top));
  drawCurve(ctx, mix(look.top, INK.cream, 0.18), 7.5, -10, -73, -20, -62, -13, -51);
  fillCircle(ctx, -12, -50, 3.8, look.skin);
  fillCircle(ctx, 19, -49, 3.8, look.skin);
  if (look.basket) {
    drawCurve(ctx, INK.earth, 2, 11, -44, 20, -60, 30, -44);
    for (const [bx, colour] of [[14, INK.coral], [21, INK.leaf], [27, INK.gold]]) fillCircle(ctx, bx, -44, 5, colour);
    fillPath(ctx, blob(8, -45, 33, -45, 29, -27, 13, -27), INK.sand);
    fillPath(ctx, blob(22, -45, 33, -45, 29, -27, 22, -27), mix(INK.sand, INK.earth, 0.5));
  }
  fillBox(ctx, dark(look.skin), -3, -88, 7, 9, 3);
  fillOval(ctx, look.hair, -1.5, -95, 10.5, 11);
  fillOval(ctx, look.skin, 1.5, -93, 8, 9);
  if (look.hat) {
    fillOval(ctx, dark(look.hat), 0, -100, 18, 4.2);
    fillPath(ctx, blob(-11, -99, -9, -114, 9, -114, 11, -99), look.hat);
  } else {
    fillOval(ctx, look.hair, -2, -102, 9.5, 5);
  }
  ctx.restore();
}

// The fox that hides in every picture. Sitting it is about 60 units tall at size 1.
function drawFox(ctx, x, y, size, facing = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  const fur = INK.orange, shade = mix(INK.coral, INK.earth, 0.35);
  fillPath(ctx, blob(-10, 0, -34, 4, -46, -14, -38, -34, -28, -20, -14, -14), shade);            // tail
  fillPath(ctx, blob(-46, -14, -40, -38, -30, -26, -36, -18), INK.cream);
  fillPath(ctx, blob(-18, 2, -20, -22, -4, -42, 12, -38, 17, -12, 16, 2), fur);                  // body
  fillPath(ctx, blob(4, 0, 2, -20, 8, -36, 16, -30, 17, 0), INK.cream);
  drawLine(ctx, INK.bark, 4.5, 9, -8, 10, -1);
  fillShape(ctx, shade, -6, -52, -5, -70, 5, -56);                                              // ears
  fillShape(ctx, fur, 8, -56, 15, -71, 18, -52);
  fillPath(ctx, blob(-9, -56, 8, -62, 21, -54, 33, -42, 22, -36, 2, -34, -9, -42), fur);         // head
  fillPath(ctx, blob(8, -40, 20, -46, 33, -42, 24, -35, 10, -34), INK.cream);
  fillCircle(ctx, 32, -42, 2.6, INK.bark);
  fillCircle(ctx, 14, -49, 2.1, INK.bark);
  ctx.restore();
}

// Points along a rope that hangs between two places.
const hangingRope = (x1, y1, x2, y2, sag) => part => [x1 + (x2 - x1) * part, y1 + (y2 - y1) * part + sag * 4 * part * (1 - part)];

function drawRope(ctx, rope, colour, width) {
  drawLine(ctx, colour, width, ...Array.from({ length: 31 }, (_, i) => rope(i / 30)).flat());
}

const SKINS = ['#f0c4a0', '#c98f66', '#8f5c40', '#5f3c2c'];

// ----- Level 1: hot air balloons at sunrise -----

function drawBalloonPicture(ctx) {
  const random = seededRandom(11);
  paintSky(ctx, [INK.blue, mix(INK.blue, INK.sky, 0.7), INK.sky, mix(INK.sky, INK.cream, 0.6), INK.blush, INK.gold], 620, random);
  drawSun(ctx, 318, 548, 44, INK.cream, INK.gold);
  for (const [x, y, size] of [[90, 78, 1.25], [470, 60, 0.9], [905, 60, 1.15], [420, 262, 1.1], [60, 345, 1.05], [930, 400, 1.2], [560, 420, 0.85], [250, 440, 0.7], [770, 500, 1]]) {
    drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, colourAt([INK.sky, INK.blush, INK.gold], y / 520), 0.5), random);
  }
  for (const [x, y, size] of [[452, 318, 9], [478, 306, 11], [505, 316, 9], [530, 304, 8], [430, 334, 7]]) drawBird(ctx, x, y, size, INK.plum);

  drawPeaks(ctx, 610, 125, 130, mix(INK.blush, INK.lilac, 0.45), mix(INK.lilac, INK.blue, 0.25), random, INK.cream);
  drawMist(ctx, 545, 110, INK.cream, 0.7);
  drawPeaks(ctx, 645, 75, 105, mix(INK.lilac, INK.mint, 0.45), mix(INK.blue, INK.lilac, 0.35), random);
  drawMist(ctx, 590, 90, INK.blush, 0.75);
  drawValley(ctx, random);

  drawBalloon(ctx, 118, 505, 27, [INK.wine, INK.gold], 'stripes');
  drawBalloon(ctx, 868, 512, 30, [INK.teal, INK.cream], 'stripes');
  drawBalloon(ctx, 540, 520, 38, [INK.coral, INK.cream], 'band');
  drawBalloon(ctx, 438, 400, 30, [INK.plum, INK.rose, INK.cream], 'stripes');
  drawBalloon(ctx, 936, 212, 62, [INK.gold, INK.wine, INK.cream], 'diamonds');
  drawBalloon(ctx, 232, 216, 122, [INK.teal, INK.cream, INK.gold, INK.blue], 'band');
  drawBalloon(ctx, 652, 262, 172, [INK.coral, INK.gold, INK.cream, INK.wine, INK.orange, INK.plum], 'diamonds');
  drawFox(ctx, 645, 576, 0.78);                    // the fox is flying the biggest balloon
  drawBasketRim(ctx, 652, 262, 1.72);

  drawSunriseMeadow(ctx, random);
}

// Hills of fields, a river, and a village. Nearer hills are darker and clearer.
function drawValley(ctx, random) {
  const crops = [INK.leaf, INK.gold, INK.moss, INK.sand, INK.mint, INK.orange];
  const hills = [
    { y: 648, wave: 12, length: 120, shift: 0.5, patch: 62, haze: 0.42 },
    { y: 690, wave: 20, length: 165, shift: 2.8, patch: 92, haze: 0.24 },
    { y: 752, wave: 26, length: 210, shift: 4.9, patch: 135, haze: 0.08 },
  ];
  let crop = 0;
  for (const [index, hill] of hills.entries()) {
    const line = x => hill.y + Math.sin(x / hill.length + hill.shift) * hill.wave;
    ctx.save();
    ctx.clip(landBelow(line));
    for (let x = -260; x < UNITS + 200; x += hill.patch * between(0.8, 1.3, random)) {
      const colour = mix(crops[crop++ % crops.length], INK.blush, hill.haze);
      const width = hill.patch * 1.4, slant = (x - 420) * 0.4 + 40, top = hill.y - 30, bottom = hill.y + 190;
      paint(ctx, polygon(x, top, x + width, top, x + width * 1.5 + slant, bottom, x + slant, bottom), mix(colour, INK.cream, 0.2), mix(colour, INK.moss, 0.3), [x - 160, top, width * 1.5 + 330, 220], { amount: 0.28 });
      // Rows of vines, ploughed lines or little haystacks
      const rows = 5 + index * 2;
      for (let row = 1; row < rows; row++) {
        const part = row / rows, x1 = x + width * part, x2 = x + slant + width * 1.5 * part;
        if (crop % 3 === 0) {
          for (let step = 0.08; step < 0.95; step += 0.05) fillCircle(ctx, x1 + (x2 - x1) * step, top + 220 * step, 1.6 + index * 0.9, mix(colour, INK.pine, 0.6));
        } else {
          drawLine(ctx, row % 2 ? mix(colour, INK.earth, 0.4) : mix(colour, INK.cream, 0.4), 1.2 + index * 0.6, x1, top, x2, bottom);
        }
      }
    }
    ctx.restore();
    if (index < 2) for (let x = 10; x < UNITS; x += between(26, 74, random)) {
      if (random() < 0.45) drawFir(ctx, x, line(x) + 5, 0.42 + index * 0.24, mix(INK.pine, INK.blush, hill.haze * 0.7));
      else drawTree(ctx, x, line(x) + 5, 0.42 + index * 0.26, mix(pick([INK.moss, INK.leaf, INK.orange], random), INK.blush, hill.haze * 0.7), random);
    }
    if (index === 0) {                             // village with a church, beside a windmill
      for (const [x, y, w, h] of [[176, 668, 26, 15], [208, 662, 24, 16], [262, 664, 28, 16], [228, 678, 30, 17], [286, 676, 26, 15]]) drawHouse(ctx, x, y, w, h, INK.cream, pick([INK.coral, INK.wine], random));
      fillBox(ctx, INK.cream, 240, 622, 13, 42);
      fillBox(ctx, mix(INK.cream, INK.plum, 0.4), 248, 622, 5, 42);
      fillShape(ctx, INK.wine, 237, 623, 246, 596, 256, 623);
      drawWindmill(ctx, 806, 668);
    }
    drawMist(ctx, hill.y + 25, 60, INK.cream, 0.32 - index * 0.13);
  }

  // The river winds down from the hills and catches the light of the sky.
  const river = new Path2D('M 566 700 C 470 722 420 742 500 772 C 566 798 610 812 530 850 C 460 882 420 930 405 1010 L 700 1010 C 700 930 806 884 792 832 C 780 792 700 790 664 768 C 626 744 556 722 580 700 Z');
  paint(ctx, river, mix(INK.gold, INK.cream, 0.5), INK.blue, [400, 700, 410, 300], { amount: 0.6 });
  ctx.save();
  ctx.clip(river);
  for (let i = 0; i < 90; i++) {
    const y = 770 + random() ** 0.8 * 230, x = between(420, 800, random), length = 5 + (y - 750) * 0.16;
    drawCurve(ctx, pick([INK.cream, INK.sky, INK.teal, INK.gold], random), 1.6 + (y - 750) * 0.008, x, y, x + length, y - 5, x + length * 2, y);
  }
  ctx.restore();
  // Stone bridge, a walker and a grazing deer
  fillPath(ctx, new Path2D('M 492 764 Q 578 728 668 768 L 664 796 Q 580 782 498 788 Z'), INK.sand);
  for (const [x, y] of [[540, 786], [582, 785], [624, 789]]) fillPath(ctx, new Path2D(`M ${x - 15} ${y + 2} A 15 19 0 0 1 ${x + 15} ${y + 2} Z`), mix(INK.blue, INK.night, 0.35));
  drawCurve(ctx, INK.earth, 4, 492, 764, 578, 728, 668, 768);
  drawPerson(ctx, 590, 748, 0.24, { skin: SKINS[1], hair: INK.bark, top: INK.coral, bottom: INK.plum, hat: INK.cream });
  drawHouse(ctx, 838, 812, 74, 40, INK.cream, INK.coral);
  drawHouse(ctx, 66, 800, 66, 36, INK.blush, INK.wine);
  for (const [x, y, size, colour] of [[822, 818, 1.2, INK.moss], [930, 822, 1.35, INK.orange], [968, 806, 1, INK.leaf], [48, 806, 1.15, INK.leaf], [150, 812, 1.3, INK.orange], [190, 806, 0.95, INK.moss], [356, 778, 1, INK.moss]]) drawTree(ctx, x, y, size, colour, random);
  drawDeer(ctx, 300, 822, 0.62);
  drawDeer(ctx, 264, 830, 0.5);
}

function drawWindmill(ctx, x, y) {
  fillShape(ctx, INK.cream, x - 11, y, x - 7, y - 38, x + 7, y - 38, x + 11, y);
  fillShape(ctx, mix(INK.cream, INK.plum, 0.4), x + 2, y, x + 2, y - 38, x + 7, y - 38, x + 11, y);
  fillShape(ctx, INK.wine, x - 9, y - 37, x, y - 50, x + 9, y - 37);
  for (const angle of [0.5, 2.07, 3.64, 5.21]) {
    const dx = Math.cos(angle), dy = Math.sin(angle), hub = y - 38;
    fillShape(ctx, INK.cream, x + dx * 6, hub + dy * 6, x + dx * 28, hub + dy * 28, x + dx * 28 - dy * 7, hub + dy * 28 + dx * 7, x + dx * 6 - dy * 6, hub + dy * 6 + dx * 6);
    drawLine(ctx, INK.earth, 1.6, x, hub, x + dx * 29, hub + dy * 29);
  }
}

function drawDeer(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const leg of [-16, -10, 12, 18]) drawLine(ctx, INK.bark, 3.4, leg, -22, leg + 1, 0);
  fillPath(ctx, blob(-24, -36, 0, -40, 24, -40, 24, -20, 0, -20, -24, -20), INK.earth);
  fillPath(ctx, blob(14, -36, 30, -60, 38, -58, 28, -26), INK.earth);
  fillPath(ctx, blob(28, -66, 40, -66, 50, -56, 34, -52), INK.earth);
  drawLine(ctx, INK.bark, 2.4, 33, -64, 28, -80, 22, -84);
  drawLine(ctx, INK.bark, 2.4, 37, -64, 42, -80, 50, -84);
  fillCircle(ctx, -24, -32, 4, INK.cream);
  ctx.restore();
}

/* One balloon. (x, y) is the centre of the round part and r its radius.
   The cloth is made of vertical strips. Each strip edge is the balloon's
   outline squashed sideways by k, where k runs from -1 (left) to 1 (right). */
function drawBalloon(ctx, x, y, r, colours, pattern) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r / 100, r / 100);                     // from here the radius is 100
  for (const side of [-1, -0.35, 0.35, 1]) drawLine(ctx, INK.bark, 1.6, side * 17, 134, side * 15, 172);
  fillPath(ctx, blob(-5, 156, 0, 126, 5, 156, 0, 162), INK.gold);
  if (r < 150) {                                   // two passengers
    fillCircle(ctx, -6, 164, 5, SKINS[2]);
    fillCircle(ctx, 6, 163, 5, SKINS[0]);
    drawBasket(ctx);
  }

  const edge = k => `C ${k * 55} -100 ${k * 100} -55 ${k * 100} 0 C ${k * 100} 52 ${k * 40} 98 ${k * 17} 136`;
  const back = k => `C ${k * 40} 98 ${k * 100} 52 ${k * 100} 0 C ${k * 100} -55 ${k * 55} -100 0 -100`;
  const strips = 14, k = i => Math.sin((i / strips - 0.5) * Math.PI);
  const cloth = new Path2D(`M 0 -100 ${edge(-1)} L 17 136 ${back(1)} Z`);
  ctx.save();
  ctx.clip(cloth);
  for (let i = 0; i < strips; i++) {
    const colour = colours[i % colours.length];
    fillPath(ctx, new Path2D(`M 0 -100 ${edge(k(i))} L ${k(i + 1) * 17} 136 ${back(k(i + 1))} Z`), colour);
    ctx.strokeStyle = mix(colour, INK.plum, 0.45);
    ctx.lineWidth = 1;
    ctx.stroke(new Path2D(`M 0 -100 ${edge(k(i))}`));
  }
  if (pattern !== 'stripes') {                     // a band around the middle, curved like the balloon
    const bend = across => Math.sqrt(1 - across * across) * 24;
    const ring = (from, to, colour) => {
      const path = new Path2D();
      for (let i = -20; i <= 20; i++) path.lineTo(i * 5.1, from + bend(clamp(i / 20, -1, 1)));
      for (let i = 20; i >= -20; i--) path.lineTo(i * 5.1, to + bend(clamp(i / 20, -1, 1)));
      fillPath(ctx, path, colour);
    };
    ring(-38, 8, INK.cream);
    ring(-34, 4, colours.at(-1));
    for (let i = 0; i < strips; i++) {
      const left = k(i), right = k(i + 1), middle = (left + right) / 2, y1 = -15 + bend(middle);
      if (pattern === 'diamonds') fillShape(ctx, i % 2 ? INK.gold : INK.cream, left * 100, y1, middle * 100, y1 - 14, right * 100, y1, middle * 100, y1 + 14);
      else fillOval(ctx, INK.cream, middle * 100, y1, (right - left) * 28, 9);
    }
  }
  // Light from the left, shadow curling round the right side
  const shade = ctx.createRadialGradient(-42, -38, 8, -14, -10, 138);
  shade.addColorStop(0, INK.cream + 'aa');
  shade.addColorStop(0.38, INK.cream + '00');
  shade.addColorStop(0.62, INK.plum + '18');
  shade.addColorStop(1, INK.plum + 'c0');
  ctx.fillStyle = shade;
  ctx.fillRect(-110, -110, 220, 260);
  grain(ctx, [-100, -100, 200, 238], INK.cream, INK.plum, { amount: 0.8, side: true });
  fillBox(ctx, INK.bark + 'aa', -20, 128, 40, 10);
  ctx.restore();
  ctx.restore();
}

function drawBasket(ctx) {
  paint(ctx, blob(-19, 166, 0, 167, 19, 166, 17, 196, 0, 198, -17, 196), INK.sand, INK.earth, [-19, 166, 38, 32], { side: true });
  for (let row = 0; row < 4; row++) drawLine(ctx, INK.earth, 1.1, -15, 174 + row * 5.5, 15, 174 + row * 5.5);
  drawLine(ctx, INK.bark, 2.6, -17, 169, 17, 169);
}

// The basket of the biggest balloon goes in front of its pilot.
function drawBasketRim(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  drawBasket(ctx);
  for (const side of [-1, 1]) fillOval(ctx, INK.cream, side * 19, 182, 3, 6);    // sandbags
  ctx.restore();
}

// Tall flowers in the shade at the front, with the sun behind them.
function drawSunriseMeadow(ctx, random) {
  const line = x => 905 + Math.sin(x / 130 + 0.6) * 16 + ((x - 540) / 540) ** 2 * -62;
  paint(ctx, landBelow(line), INK.moss, INK.pine, [0, 830, UNITS, 180]);
  drawGrass(ctx, line, 1010, 900, [INK.pine, INK.moss, INK.leaf, mix(INK.leaf, INK.gold, 0.4)], random, 1.3);
  for (let i = 0; i < 26; i++) {
    const x = pick([between(-10, 330, random), between(700, 1010, random)], random);
    drawSprig(ctx, x, 1010, between(90, 175, random), between(-0.25, 0.25, random), pick([INK.moss, INK.pine, INK.leaf], random), random);
  }
  const petals = [INK.coral, INK.cream, INK.gold, INK.rose, INK.lilac];
  for (let i = 0; i < 125; i++) {
    const x = random() * UNITS, top = line(x) + 6, y = top + (i / 125) * (1000 - top);
    if (i % 3 === 0) drawLine(ctx, INK.leaf, 2, x, y, x + 3, y + 24);
    drawFlower(ctx, x, y, 6 + (y - 830) * 0.062, pick(petals, random), random);
  }
  // A hare watching the balloons
  fillPath(ctx, blob(452, 934, 462, 906, 486, 904, 494, 934, 474, 940), INK.earth);
  fillPath(ctx, blob(478, 908, 484, 892, 502, 892, 504, 906, 490, 914), INK.earth);
  for (const ear of [484, 491]) fillOval(ctx, INK.sand, ear, 882, 3, 13, -0.15);
  fillCircle(ctx, 497, 899, 1.8, INK.bark);
  fillCircle(ctx, 453, 930, 5, INK.cream);
}

// ----- Level 2: fishing boats at sunset -----

const HORIZON = 432;

function drawFishingPicture(ctx) {
  const random = seededRandom(23);
  const sky = [INK.night, INK.plum, INK.wine, INK.coral, INK.orange, INK.gold];
  paintSky(ctx, sky, HORIZON, random);
  drawSun(ctx, 262, 372, 54, INK.cream, INK.gold);
  for (const [x, y, size] of [[110, 92, 1.3], [420, 70, 1], [700, 112, 1.35], [955, 60, 1], [505, 200, 1.15], [70, 232, 0.95], [860, 232, 1], [380, 300, 0.7], [640, 322, 0.75]]) {
    const colour = colourAt(sky, y / HORIZON);
    drawCloud(ctx, x, y, size, mix(INK.blush, INK.gold, y / 500), mix(colour, INK.plum, 0.55), random);
  }

  drawPeaks(ctx, HORIZON - 5, 52, 150, mix(INK.coral, INK.gold, 0.35), mix(INK.wine, INK.coral, 0.4), random);
  drawMist(ctx, HORIZON - 55, 70, INK.gold, 0.55);
  drawSea(ctx, random);
  drawHarbourHill(ctx, random);

  // A whale waves its tail far out
  fillPath(ctx, new Path2D('M 420 474 C 424 458 420 448 402 440 C 418 434 428 440 432 448 C 436 440 446 434 462 440 C 444 448 440 458 446 474 Z'), INK.plum);
  drawCurve(ctx, INK.cream, 2, 404, 474, 432, 468, 462, 475);

  drawSailBoat(ctx, 96, 484, 0.3, INK.wine, INK.cream, INK.coral, random);
  drawSailBoat(ctx, 330, 512, 0.36, INK.plum, INK.gold, INK.cream, random);
  drawTrawler(ctx, 560, 520, 0.42, INK.teal, INK.cream, random);
  drawSailBoat(ctx, 505, 628, 0.62, INK.moss, INK.cream, INK.gold, random);
  drawTrawler(ctx, 838, 640, 0.76, INK.wine, INK.gold, random);
  drawSailBoat(ctx, 205, 790, 1.22, INK.blue, INK.cream, INK.coral, random);
  drawTrawler(ctx, 650, 826, 1.3, INK.coral, INK.cream, random);
  for (const [x, y, size] of [[330, 150, 15], [372, 172, 11], [596, 262, 13], [160, 300, 10], [470, 378, 12], [770, 300, 14], [40, 420, 11], [385, 560, 17], [710, 420, 10]]) drawBird(ctx, x, y, size, INK.cream);
  drawPier(ctx, random);
}

// Short waves in rows. They mirror the sky far away and turn deep blue nearby.
function drawSea(ctx, random) {
  const depth = UNITS - HORIZON;
  const water = [mix(INK.gold, INK.coral, 0.35), INK.rose, mix(INK.lilac, INK.blue, 0.45), INK.blue, mix(INK.teal, INK.night, 0.35), INK.pine];
  ctx.fillStyle = verticalGradient(ctx, HORIZON, UNITS, water);
  ctx.fillRect(0, HORIZON, UNITS, depth);
  for (let i = 0; i < 2300; i++) {
    const near = (i / 2300) ** 1.15;               // 0 at the horizon, 1 at the front
    const x = random() * UNITS, y = HORIZON + 3 + near * depth, length = 8 + near * 46;
    const underSun = Math.exp(-(((x - 262) / (45 + near * 120)) ** 2)) * 0.85;
    const colour = random() < underSun
      ? pick([INK.cream, INK.gold, INK.orange], random)
      : colourAt(water, near + between(-0.3, 0.3, random));
    const tall = 2 + near * 8;
    ctx.globalAlpha = between(0.45, 0.9, random);
    fillPath(ctx, new Path2D(`M ${x - length / 2} ${y} Q ${x} ${y - tall} ${x + length / 2} ${y} Q ${x} ${y - tall * 0.35} ${x - length / 2} ${y} Z`), colour);
  }
  ctx.globalAlpha = 1;
}

// A headland with a lighthouse, and a village on its slope.
function drawHarbourHill(ctx, random) {
  const hill = blob(585, 446, 700, 432, 740, 372, 812, 330, 872, 262, 1000, 236, 1060, 260, 1060, 520, 800, 500, 660, 462);
  paint(ctx, hill, mix(INK.coral, INK.plum, 0.45), INK.plum, [585, 236, 430, 260]);
  for (let i = 0; i < 26; i++) drawTree(ctx, between(835, 1000, random), between(290, 340, random), between(0.5, 0.8, random), mix(INK.moss, INK.plum, 0.45), random);
  for (let row = 0; row < 5; row++) {
    for (let x = 1000 - row * 4; x > Math.max(700, 800 - row * 38); x -= between(31, 39, random)) {
      const y = 356 + row * 25 + (1000 - x) * 0.07;
      drawHouse(ctx, x - 14, y, 34, 20, mix(pick([INK.cream, INK.blush, INK.sand, INK.rose], random), INK.plum, 0.12), pick([INK.wine, INK.coral, INK.plum], random), true);
    }
  }
  fillPath(ctx, blob(640, 462, 760, 470, 1020, 470, 1020, 500, 780, 492, 650, 472), INK.bark);    // quay
  for (let x = 700; x < 1000; x += 42) drawGlow(ctx, x, 470, 13, INK.gold, 0.9);

  drawGlow(ctx, 884, 170, 120, INK.gold, 0.6);
  ctx.globalAlpha = 0.45;
  const beam = ctx.createLinearGradient(884, 0, 560, 0);
  beam.addColorStop(0, INK.cream);
  beam.addColorStop(1, INK.cream + '00');
  fillShape(ctx, beam, 884, 166, 560, 128, 560, 196, 884, 176);
  ctx.globalAlpha = 1;
  const tower = polygon(864, 276, 872, 184, 896, 184, 904, 276);
  paint(ctx, tower, INK.cream, mix(INK.cream, INK.plum, 0.6), [864, 184, 40, 92], { side: true });
  ctx.save();
  ctx.clip(tower);
  for (const y of [198, 238]) paintBox(ctx, INK.coral, INK.wine, 860, y, 48, 19, { side: true });
  ctx.restore();
  fillBox(ctx, INK.bark, 866, 180, 36, 5, 2);
  fillBox(ctx, INK.gold, 874, 160, 20, 20, 2);
  fillShape(ctx, INK.wine, 869, 161, 884, 143, 899, 161);
}

// The hull with its stripes, tyres and broken reflection. Used by both kinds of boat.
function drawHull(ctx, colour, trim) {
  for (let i = 0; i < 13; i++) {
    ctx.globalAlpha = 0.55 * (1 - i / 13);
    fillOval(ctx, i % 3 === 1 ? trim : mix(colour, INK.night, 0.2), Math.sin(i * 1.9) * 10, 25 + i * 7, 92 - i * 5, 3);
  }
  ctx.globalAlpha = 1;
  const hull = new Path2D('M -116 -42 Q -10 -14 124 -60 Q 110 -4 82 26 L -88 26 Q -112 0 -116 -42 Z');
  paint(ctx, hull, mix(colour, INK.cream, 0.12), mix(colour, INK.night, 0.45), [-116, -60, 240, 88]);
  ctx.save();
  ctx.clip(hull);
  drawCurve(ctx, trim, 11, -120, -39, -10, -9, 126, -57);
  drawCurve(ctx, mix(colour, INK.night, 0.5), 2, -120, -20, -10, 10, 126, -38);
  drawCurve(ctx, mix(colour, INK.cream, 0.35), 2, -120, -9, -10, 21, 126, -27);
  fillBox(ctx, mix(colour, INK.night, 0.6), -120, 14, 250, 14);
  ctx.restore();
  for (const tyre of [-72, -26, 22, 66]) {
    fillCircle(ctx, tyre, 1, 9.5, INK.bark);
    fillCircle(ctx, tyre, 1, 4.5, mix(colour, INK.night, 0.35));
  }
  drawCurve(ctx, INK.cream, 3, -104, 27, -50, 20, 0, 27);
  drawCurve(ctx, INK.cream, 3, 10, 28, 50, 21, 98, 27);
}

function placeBoat(ctx, x, y, size, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  draw();
  ctx.restore();
}

function drawSailBoat(ctx, x, y, size, colour, trim, sail, random) {
  placeBoat(ctx, x, y, size, () => {
    drawLine(ctx, INK.bark, 5, 0, -20, 0, -236);
    for (const [path, box] of [['M 6 -226 C 62 -170 92 -118 98 -56 Q 50 -46 6 -56 Z', [6, -226, 92, 176]], ['M -6 -208 C -34 -150 -68 -104 -86 -60 Q -46 -50 -6 -58 Z', [-86, -208, 80, 156]]]) {
      const cloth = new Path2D(path);
      paint(ctx, cloth, mix(sail, INK.cream, 0.35), mix(sail, INK.wine, 0.35), box);
      ctx.save();
      ctx.clip(cloth);
      for (const [stripe, width] of [[-150, 14], [-104, 20]]) drawCurve(ctx, mix(colour, sail, 0.12), width, -110, stripe + 14, 0, stripe - 12, 120, stripe + 14);
      for (let seam = -4; seam < 5; seam++) drawCurve(ctx, mix(sail, INK.earth, 0.5), 1.2, seam * 12, -230, seam * 24, -130, seam * 24, -48);
      ctx.restore();
    }
    fillPath(ctx, blob(0, -238, 18, -246, 38, -236, 20, -228, 0, -224), INK.wine);
    drawPerson(ctx, -52, -20, 0.6, { skin: pick(SKINS, random), hair: INK.bark, top: pick([INK.gold, INK.cream, INK.teal], random), bottom: INK.night, hat: INK.sand });
    drawHull(ctx, colour, trim);
  });
}

function drawTrawler(ctx, x, y, size, colour, trim, random) {
  placeBoat(ctx, x, y, size, () => {
    drawLine(ctx, INK.bark, 5, 34, -30, 34, -176);
    drawLine(ctx, INK.bark, 1.6, 114, -52, 34, -174, -108, -40);
    const line = hangingRope(34, -174, -108, -40, 6);
    for (let i = 1; i < 11; i++) {
      const [fx, fy] = line(i / 11);
      fillShape(ctx, [INK.gold, INK.coral, INK.cream, INK.teal][i % 4], fx - 6, fy + 5, fx + 6, fy - 6, fx + 5, fy + 12);
    }
    paintBox(ctx, INK.cream, INK.blush, -70, -92, 52, 62, { side: true });
    paintBox(ctx, mix(INK.cream, INK.plum, 0.35), mix(INK.cream, INK.plum, 0.55), -18, -92, 20, 62);
    fillBox(ctx, trim === INK.cream ? INK.wine : trim, -78, -101, 88, 12, 5);
    paintBox(ctx, INK.wine, INK.bark, -40, -126, 16, 26, { side: true });       // funnel with smoke
    for (const [sx, sy, r] of [[-28, -136, 7], [-20, -149, 9], [-8, -163, 11]]) { ctx.globalAlpha = 0.6; fillCircle(ctx, sx, sy, r, INK.blush); }
    ctx.globalAlpha = 1;
    fillBox(ctx, INK.gold, -62, -80, 17, 18, 3);
    fillBox(ctx, INK.gold, -39, -80, 17, 18, 3);
    fillBox(ctx, INK.orange, -14, -80, 11, 18, 3);
    for (let i = 0; i < 34; i++) fillCircle(ctx, between(52, 98, random), between(-64, -44, random), 7, pick([INK.teal, INK.pine, mix(INK.teal, INK.mint, 0.5)], random));
    for (let i = 0; i < 6; i++) fillCircle(ctx, 53 + i * 8, -60 + (i % 2) * 9, 4, INK.orange);
    drawPerson(ctx, 18, -22, 0.62, { skin: pick(SKINS, random), hair: INK.bark, top: pick([INK.gold, INK.teal, INK.cream], random), bottom: INK.plum, hat: INK.sand });
    drawHull(ctx, colour, trim);
  });
}

function drawGull(ctx, x, y, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  drawLine(ctx, INK.orange, 2.4, -2, -8, -2, 2);
  drawLine(ctx, INK.orange, 2.4, 5, -8, 5, 2);
  fillPath(ctx, blob(-26, -16, -4, -26, 16, -30, 18, -10, -4, -5), INK.cream);
  fillPath(ctx, blob(-38, -14, -10, -27, 8, -20, -8, -11), INK.lilac);
  fillPath(ctx, blob(8, -22, 10, -42, 24, -42, 24, -24, 16, -16), INK.cream);
  fillShape(ctx, INK.orange, 22, -37, 34, -32, 22, -30);
  fillCircle(ctx, 18, -36, 1.9, INK.bark);
  ctx.restore();
}

function drawPier(ctx, random) {
  fillBox(ctx, INK.bark, 0, 914, UNITS, 90);
  for (let x = -14; x < UNITS; x += 35) {
    const lean = (x - 500) * 0.07, wood = mix(pick([INK.earth, INK.sand], random), INK.plum, between(0.1, 0.4, random));
    paint(ctx, polygon(x, 922, x + 32, 922, x + 33 + lean, 1002, x + lean, 1002), mix(wood, INK.cream, 0.18), mix(wood, INK.bark, 0.35), [x - 36, 922, 104, 80], { amount: 0.5 });
    drawCurve(ctx, mix(wood, INK.bark, 0.5), 1.4, x + 12, 926, x + 18, 960, x + 13 + lean, 1000);
    fillCircle(ctx, x + 16, 930, 2.2, INK.bark);
  }
  paintBox(ctx, INK.earth, INK.bark, 0, 908, UNITS, 13);
  for (const [x, gull] of [[36, 1], [330, 0], [612, -1], [962, -1]]) {
    paintBox(ctx, mix(INK.earth, INK.gold, 0.25), INK.bark, x - 16, 846, 32, 112, { side: true });
    fillOval(ctx, INK.sand, x, 847, 16, 5);
    for (let turn = 0; turn < 4; turn++) drawCurve(ctx, turn % 2 ? INK.cream : INK.sand, 6, x - 17, 876 + turn * 7, x, 882 + turn * 7, x + 17, 876 + turn * 7);
    if (gull) drawGull(ctx, x, 846, gull);
  }
  for (const [x, colour, goods] of [[78, INK.teal, [INK.sky, INK.cream, INK.lilac]], [392, INK.wine, [INK.orange, INK.gold, INK.coral]], [500, INK.moss, [INK.coral, INK.wine, INK.rose]], [812, INK.blue, [INK.sky, INK.mint, INK.cream]]]) {
    for (let i = 0; i < 34; i++) fillOval(ctx, pick(goods, random), x + between(8, 90, random), between(918, 940, random), 12, 6, between(-0.7, 0.7, random));
    paintBox(ctx, mix(colour, INK.cream, 0.15), mix(colour, INK.night, 0.35), x, 938, 98, 48);
    for (const y of [954, 970]) drawLine(ctx, mix(colour, INK.night, 0.6), 3, x + 2, y, x + 96, y);
    for (const post of [x + 5, x + 85]) fillBox(ctx, mix(colour, INK.cream, 0.3), post, 938, 8, 48);
  }
  for (const [x, y] of [[250, 972], [700, 974]]) {
    for (let r = 38; r > 5; r -= 7) {
      ctx.strokeStyle = r % 2 ? INK.sand : INK.cream;
      ctx.lineWidth = 6.5;
      ctx.stroke(oval(x, y, r, r * 0.42));
    }
  }
  for (const [x, y, colour] of [[766, 976, INK.coral], [790, 988, INK.gold], [196, 984, INK.teal], [932, 984, INK.orange], [22, 984, INK.rose]]) {
    paint(ctx, oval(x, y, 15), mix(colour, INK.cream, 0.4), mix(colour, INK.plum, 0.3), [x - 15, y - 15, 30, 30]);
  }
  // A lantern, and the fox eyeing the fish
  drawGlow(ctx, 352, 936, 52, INK.gold, 0.8);
  fillBox(ctx, INK.bark, 341, 920, 22, 40, 5);
  fillBox(ctx, INK.gold, 345, 927, 14, 24, 3);
  drawFox(ctx, 925, 962, 0.95, -1);
}

// ----- Level 3: prayer flags in the Himalayas -----

function drawHimalayaPicture(ctx) {
  const random = seededRandom(37);
  paintSky(ctx, [mix(INK.blue, INK.night, 0.35), INK.blue, INK.sky, mix(INK.sky, INK.cream, 0.6), INK.cream], 560, random);
  for (const [x, y, size] of [[110, 150, 1.2], [650, 80, 1.05], [930, 190, 1.2], [330, 60, 0.8], [560, 250, 0.9]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.sky, 0.6), random);

  drawGreatPeak(ctx, 905, 268, 300, 660, random);
  drawGreatPeak(ctx, 90, 300, 270, 650, random);
  drawGreatPeak(ctx, 655, 218, 300, 660, random);
  drawMist(ctx, 420, 190, INK.cream, 0.45);
  drawGreatPeak(ctx, 372, 118, 370, 680, random);
  for (const [x, y, size] of [[60, 520, 1.1], [560, 505, 1], [900, 500, 1.25], [330, 560, 0.85]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.sky, 0.35), random);
  drawMist(ctx, 470, 130, INK.cream, 0.8);
  drawPeaks(ctx, 610, 85, 95, mix(INK.moss, INK.sky, 0.45), mix(INK.pine, INK.lilac, 0.45), random);
  drawMist(ctx, 570, 90, INK.cream, 0.6);

  drawTerraces(ctx, random, 628, 24, 170, 1.2, [INK.leaf, INK.gold, INK.moss, INK.mint, INK.sand], 0.3);
  for (let i = 0; i < 46; i++) {
    const x = between(0, UNITS, random), size = between(0.55, 0.95, random);
    drawFir(ctx, x, between(640, 690, random), size, mix(INK.pine, INK.sky, 0.28));
  }
  drawMonastery(ctx, 215, 772);
  drawTerraces(ctx, random, 762, 26, 210, 3.4, [INK.moss, INK.leaf, INK.gold, INK.leaf, INK.sand, INK.mint], 0.04);
  drawStupa(ctx, 760, 832);
  for (const [x, y, size] of [[418, 800, 1.3], [452, 816, 1.7], [492, 806, 1.4], [525, 824, 1.8], [905, 806, 1.6], [945, 826, 2], [985, 814, 1.7], [24, 800, 1.5], [372, 818, 1.2]]) drawFir(ctx, x, y, size, pick([INK.pine, INK.moss], random));
  drawMountainMeadow(ctx, random);

  drawFlagString(ctx, -20, 46, 1020, 96, 120, 46, random);
  drawFlagString(ctx, -20, 440, 560, -30, 90, 38, random);
  drawFlagString(ctx, 500, -30, 1020, 420, 110, 40, random);
  drawFlagString(ctx, 48, 578, 1020, 500, 95, 50, random);
  drawLine(ctx, INK.earth, 11, 48, 560, 44, 1000);  // pole for the nearest flags
  drawLine(ctx, mix(INK.earth, INK.gold, 0.4), 3, 45, 560, 41, 1000);
  fillCircle(ctx, 48, 556, 10, INK.gold);
}

/* A snowy peak. The left side catches the sun. Smaller ridges run down both
   sides, each with a bright and a shaded edge of its own. */
function drawGreatPeak(ctx, x, y, half, base, random) {
  const height = base - y, box = [x - half, y, half * 2, height];
  const slope = direction => Array.from({ length: 9 }, (_, i) => {
    const part = (i + 1) / 9, wobble = i === 8 ? 0 : between(-0.035, 0.035, random);
    return [x + direction * half * (part + wobble), y + height * (part ** 0.9 + wobble)];
  });
  const spine = Array.from({ length: 9 }, (_, i) => [x + (i % 2 ? 0.09 : -0.05) * half * (i / 8) + i * half * 0.02, y + height * i / 8]);
  const left = slope(-1), right = slope(1);
  const whole = polygon(x, y, ...right.flat(), ...left.toReversed().flat());
  paint(ctx, whole, mix(INK.lilac, INK.blue, 0.45), mix(INK.blue, INK.lilac, 0.25), box, { amount: 0.6 });
  paint(ctx, polygon(...spine.flat(), ...left.toReversed().flat()), mix(INK.cream, '#ffffff', 0.5), INK.blush, box, { amount: 0.5 });

  ctx.save();
  ctx.clip(whole);
  for (let i = 0; i < 44; i++) {
    const side = i % 2 ? 1 : -1, down = between(0.1, 0.92, random), along = random() * 0.85;
    const sx = x + side * half * down * along + half * 0.04, sy = y + height * down * (1 - along * 0.12);
    const length = between(30, 85, random) * (0.5 + down * 0.7), width = length * 0.34;
    const [bright, shade] = side < 0 ? [mix(INK.cream, '#ffffff', 0.6), mix(INK.lilac, INK.blush, 0.35)] : [mix(INK.sky, INK.cream, 0.4), mix(INK.blue, INK.night, 0.35)];
    fillShape(ctx, bright, sx, sy, sx - width * 0.8 + side * width * 0.5, sy + length * 0.8, sx + side * width * 0.6, sy + length);
    fillShape(ctx, shade, sx, sy, sx + side * width * 0.6, sy + length, sx + width + side * width * 0.4, sy + length * 0.7);
  }
  for (let i = 0; i < 60; i++) {                   // bare rock showing through the snow
    const down = between(0.25, 1, random), across = between(-1, 1, random) * down;
    const sx = x + across * half, sy = y + height * down, long = between(8, 34, random);
    fillShape(ctx, across < 0.05 ? mix(INK.earth, INK.lilac, 0.55) : mix(INK.night, INK.blue, 0.35), sx, sy, sx + Math.sign(across) * long * 0.7, sy + long, sx + Math.sign(across) * long * 0.2, sy + long * 0.75);
  }
  ctx.restore();
}

// Rice terraces: the same hill line repeated lower and lower.
function drawTerraces(ctx, random, y, wave, length, shift, colours, haze) {
  for (let step = 0; step < 11; step++) {
    const line = x => y + step * 17 + Math.sin(x / length + shift) * wave + Math.sin(x / 52 + step * 0.8) * 5;
    const colour = mix(colours[step % colours.length], INK.cream, haze);
    paint(ctx, landBelow(line), mix(colour, INK.gold, 0.15), mix(colour, INK.moss, 0.3), [0, y + step * 17 - wave - 5, UNITS, wave * 2 + 32], { amount: 0.35 });
    drawLine(ctx, mix(colour, INK.cream, 0.55), 2.2, ...Array.from({ length: 101 }, (_, i) => [i * 10, line(i * 10)]).flat());
    for (let x = random() * 16; x < UNITS; x += between(8, 20, random)) {
      drawLine(ctx, mix(colour, random() < 0.6 ? INK.pine : INK.cream, 0.45), 1.8, x, line(x) + 5, x + 2, line(x) + 12);
    }
  }
}

function drawMonastery(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const cliff = blob(-190, 30, -170, -30, -120, -40, 10, -52, 130, -36, 175, 0, 190, 40);
  paint(ctx, cliff, INK.sand, INK.earth, [-190, -50, 380, 90]);
  // Each block: left, top, width, height
  for (const [left, top, width, height] of [[-128, -110, 88, 90], [44, -118, 96, 98], [-62, -172, 124, 150]]) {
    const right = left + width, fold = left + width * 0.7;
    paint(ctx, polygon(left - 6, top + height, left, top, fold, top, fold, top + height), INK.cream, mix(INK.cream, INK.blush, 0.6), [left - 6, top, width, height]);
    paint(ctx, polygon(fold, top, right, top, right + 6, top + height, fold, top + height), mix(INK.cream, INK.plum, 0.35), mix(INK.cream, INK.plum, 0.5), [fold, top, width * 0.4, height]);
    fillBox(ctx, INK.wine, left, top, width, 20);
    fillBox(ctx, mix(INK.wine, INK.night, 0.35), fold, top, right - fold, 20);
    for (let dot = left + 9; dot < right - 4; dot += 15) fillCircle(ctx, dot, top + 10, 3.8, INK.gold);
    fillPath(ctx, new Path2D(`M ${left - 18} ${top + 3} Q ${left - 2} ${top - 4} ${left + 12} ${top - 24} L ${right - 12} ${top - 24} Q ${right + 2} ${top - 4} ${right + 18} ${top + 3} Z`), INK.orange);
    fillPath(ctx, new Path2D(`M ${fold} ${top - 24} L ${right - 12} ${top - 24} Q ${right + 2} ${top - 4} ${right + 18} ${top + 3} L ${fold} ${top + 3} Z`), mix(INK.orange, INK.wine, 0.5));
    drawLine(ctx, INK.gold, 3, left + 12, top - 24, right - 12, top - 24);
    for (let row = top + 34; row < top + height - 18; row += 32) {
      for (let col = left + 10; col < right - 14; col += 25) {
        fillBox(ctx, INK.blue, col - 3, row - 3, 17, 22, 1);
        fillBox(ctx, (row * 7 + col) % 5 < 1.6 ? INK.gold : INK.bark, col, row, 11, 17);
        fillBox(ctx, INK.coral, col - 4, row - 7, 19, 5, 1);
      }
    }
  }
  fillPath(ctx, new Path2D('M -34 -195 Q -8 -202 0 -230 Q 8 -202 34 -195 Z'), INK.gold);
  drawLine(ctx, INK.gold, 4, 0, -225, 0, -244);
  fillBox(ctx, INK.wine, -13, -54, 26, 34, [6, 6, 0, 0]);
  for (let step = 0; step < 5; step++) fillBox(ctx, step % 2 ? INK.sand : INK.cream, -16 - step * 3, -20 + step * 8, 32 + step * 6, 8, 1);
  ctx.restore();
}

function drawStupa(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  for (let step = 0; step < 4; step++) {
    const half = 112 - step * 14;
    paintBox(ctx, INK.cream, mix(INK.cream, INK.lilac, 0.55), -half, -20 - step * 18, half * 2, 20, { side: true });
  }
  for (let step = 0; step < 4; step++) drawLine(ctx, INK.orange, 3.5, step * 14 - 112, -20 - step * 18, 112 - step * 14, -20 - step * 18);
  const dome = new Path2D('M -66 -74 C -70 -150 70 -150 66 -74 Z');
  paint(ctx, dome, mix(INK.cream, '#ffffff', 0.5), mix(INK.lilac, INK.cream, 0.35), [-66, -134, 132, 62], { side: true, amount: 1.4 });
  for (const arch of [-34, 0, 34]) drawCurve(ctx, INK.gold, 5.5, arch - 17, -96, arch, -70, arch + 17, -96);
  paintBox(ctx, INK.gold, INK.orange, -27, -170, 54, 38, { side: true });
  for (const eye of [-12, 12]) {                   // painted eyes that look over the valley
    fillPath(ctx, blob(eye - 11, -152, eye, -160, eye + 11, -152, eye, -147), INK.cream);
    fillCircle(ctx, eye, -153, 3.2, INK.blue);
    drawCurve(ctx, INK.wine, 2.4, eye - 10, -161, eye, -168, eye + 10, -161);
  }
  drawCurve(ctx, INK.wine, 2.4, 0, -150, 6, -143, -2, -140);
  for (let ring = 0; ring < 9; ring++) fillBox(ctx, ring % 2 ? INK.orange : INK.gold, -21 + ring * 2, -178 - ring * 8, 42 - ring * 4, 8, 2);
  fillPath(ctx, new Path2D('M -16 -248 Q -4 -256 0 -278 Q 4 -256 16 -248 Z'), INK.gold);
  ctx.restore();
}

function drawMountainMeadow(ctx, random) {
  const line = x => 868 + Math.sin(x / 160 + 1) * 13;
  paint(ctx, landBelow(line), INK.leaf, INK.moss, [0, 850, UNITS, 150]);
  drawGrass(ctx, line, 1005, 1000, [INK.moss, INK.leaf, INK.pine, mix(INK.leaf, INK.gold, 0.5)], random);
  for (let i = 0; i < 95; i++) {                   // stone path, wider towards the viewer
    const part = i / 95, across = 640 + Math.sin(part * 4) * 42 + between(-1, 1, random) * (12 + part * 62);
    const stone = pick([INK.sand, INK.lilac, INK.cream, INK.blush], random), y = 872 + part * 132, size = 6 + part * 13;
    fillOval(ctx, mix(stone, INK.bark, 0.55), across + 1, y + size * 0.2, size, size * 0.52);
    fillOval(ctx, mix(stone, INK.earth, 0.2), across, y, size * 0.92, size * 0.45);
  }
  drawYak(ctx, 232, 944, 1.05, INK.coral);
  drawYak(ctx, 440, 912, 0.66, INK.teal);
  drawPerson(ctx, 606, 966, 0.98, { skin: SKINS[1], hair: INK.bark, top: INK.coral, bottom: INK.night, hat: INK.gold, pack: INK.teal });
  drawPerson(ctx, 668, 928, 0.78, { skin: SKINS[2], hair: INK.bark, top: INK.plum, bottom: INK.earth, hat: INK.coral, pack: INK.gold });
  drawFox(ctx, 884, 900, 0.72, -1);

  for (const [bx, colours] of [[80, [INK.rose, INK.coral, INK.blush]], [345, [INK.cream, INK.lilac, INK.blush]], [800, [INK.coral, INK.orange, INK.gold]], [945, [INK.rose, INK.lilac, INK.rose]]]) {
    for (let i = 0; i < 16; i++) drawSprig(ctx, bx + between(-80, 80, random), 1012, between(42, 86, random), between(-0.5, 0.5, random), pick([INK.pine, INK.moss], random), random);
    for (let i = 0; i < 26; i++) drawFlower(ctx, bx + between(-85, 85, random), 990 - random() * 48, between(8, 13, random), pick(colours, random), random);
  }
}

function drawYak(ctx, x, y, size, blanket) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const leg of [-42, -26, 24, 40]) drawLine(ctx, INK.bark, 11, leg, -30, leg, -3);
  drawCurve(ctx, INK.bark, 9, -58, -60, -80, -50, -72, -22);
  const body = blob(-70, -30, -68, -74, -30, -86, 20, -96, 58, -84, 66, -40, 40, -22, -40, -20);
  paint(ctx, body, INK.earth, INK.bark, [-68, -92, 132, 72]);
  for (let hair = -58; hair <= 56; hair += 5) drawCurve(ctx, hair % 2 ? mix(INK.earth, INK.bark, 0.5) : INK.bark, 4.5, hair, -46, hair - 3, -30, hair - 1, -14 + Math.abs(hair) * 0.12);
  paint(ctx, blob(-40, -88, 14, -96, 18, -48, -38, -44), blanket, mix(blanket, INK.night, 0.35), [-40, -94, 58, 50]);
  for (const [y1, colour] of [[-80, INK.gold], [-70, INK.cream], [-60, INK.wine]]) drawCurve(ctx, colour, 4, -36, y1 + 3, -10, y1 - 4, 14, y1 - 3);
  fillPath(ctx, blob(52, -76, 76, -84, 92, -56, 90, -34, 70, -36, 54, -50), INK.bark);
  fillPath(ctx, blob(76, -52, 94, -52, 94, -34, 76, -36), INK.blush);
  fillCircle(ctx, 76, -62, 2.4, INK.cream);
  drawCurve(ctx, INK.cream, 5, 62, -74, 46, -94, 62, -106);
  drawCurve(ctx, INK.cream, 5, 78, -76, 98, -90, 86, -108);
  ctx.restore();
}

// Prayer flags always repeat blue, white, red, green, yellow.
function drawFlagString(ctx, x1, y1, x2, y2, sag, size, random) {
  const colours = [INK.blue, INK.cream, INK.coral, INK.leaf, INK.gold];
  const rope = hangingRope(x1, y1, x2, y2, sag);
  const count = Math.floor(Math.hypot(x2 - x1, y2 - y1) / (size * 1.12));
  for (let i = 0; i < count; i++) {
    const [ax, ay] = rope((i + 0.05) / count), [bx, by] = rope((i + 0.92) / count);
    const wind = between(-0.1, 0.45, random) * size, drop = size * between(1, 1.2, random), colour = colours[i % 5];
    const cloth = new Path2D(`M ${ax} ${ay} L ${bx} ${by} Q ${bx + wind * 1.4} ${by + drop * 0.5} ${bx + wind} ${by + drop} Q ${(ax + bx) / 2 + wind} ${ay + drop * 1.22} ${ax + wind} ${ay + drop} Q ${ax + wind * 1.4} ${ay + drop * 0.5} ${ax} ${ay} Z`);
    paint(ctx, cloth, mix(colour, INK.cream, 0.2), mix(colour, INK.plum, 0.32), [Math.min(ax, ax + wind), Math.min(ay, by), size * 1.5, drop * 1.2], { side: true });
    for (let row = 1; row <= 5; row++) {           // printed prayers
      const part = row / 6.2, shift = wind * part;
      drawLine(ctx, mix(colour, INK.night, 0.5), size * 0.03, ax + shift + size * 0.16, ay + drop * part, bx + shift - size * 0.12, by + drop * part);
    }
    fillCircle(ctx, (ax + bx) / 2 + wind * 0.5, (ay + by) / 2 + drop * 0.5, size * 0.13, mix(colour, INK.night, 0.55));
  }
  drawRope(ctx, rope, INK.cream, 2.6);
}

// ----- Level 4: lantern night in the city -----

function drawCityPicture(ctx) {
  const random = seededRandom(58);
  const sky = [mix(INK.night, '#000000', 0.25), INK.night, mix(INK.night, INK.blue, 0.55), INK.plum, INK.wine, INK.coral];
  paintSky(ctx, sky, 720, random);
  for (let i = 0; i < 260; i++) fillCircle(ctx, random() * UNITS, random() * 400, between(0.8, 2.5, random), pick([INK.cream, INK.gold, INK.sky], random));
  drawSun(ctx, 208, 150, 66, INK.cream, INK.sky);
  for (const [x, y, r] of [[188, 132, 14], [226, 124, 8], [234, 166, 16], [196, 178, 9], [170, 160, 6]]) fillCircle(ctx, x, y, r, mix(INK.cream, INK.sand, 0.55));
  for (const [x, y, size] of [[95, 235, 1.05], [360, 80, 0.9], [560, 215, 1.1], [800, 92, 1.25], [930, 270, 1]]) {
    drawCloud(ctx, x, y, size, mix(INK.lilac, INK.sky, 0.35), mix(INK.night, INK.plum, y / 300), random);
  }

  // Three rows of buildings, from far and hazy to near and clear
  const rows = [
    { base: 690, top: [320, 470], width: [40, 68], walls: [INK.plum, INK.blue, INK.lilac], haze: 0.45, pane: 5.5 },
    { base: 790, top: [400, 570], width: [72, 108], walls: [INK.blue, INK.plum, INK.teal, INK.wine], haze: 0.2, pane: 9.5 },
  ];
  for (const row of rows) {
    let last = '';
    for (let x = -16; x < UNITS;) {
      const width = between(...row.width, random), wall = pick(row.walls.filter(colour => colour !== last), random);
      drawTower(ctx, { x, width, top: between(...row.top, random), base: row.base, wall: mix(mix(wall, INK.night, 0.45), INK.wine, row.haze * 0.5), pane: row.pane }, random);
      last = wall;
      x += width + between(0, 5, random);
    }
    drawMist(ctx, row.base - 190, 230, INK.coral, row.haze);
  }
  const lanterns = [[352, 178, 17], [420, 290, 21], [470, 130, 13], [540, 330, 15], [620, 105, 22], [665, 250, 25], [742, 178, 14], [780, 330, 18], [868, 200, 23], [925, 95, 15], [962, 345, 20], [330, 372, 14], [95, 330, 18], [40, 60, 14], [590, 420, 13], [720, 440, 17]];
  for (const [x, y, size] of lanterns) drawSkyLantern(ctx, x, y, size);

  // The old street in front
  const shops = [['BAKERY', INK.wine], ['BOOKS', INK.teal], ['CINEMA', INK.plum], ['TEA', INK.moss], ['MUSIC', INK.blue], ['FLOWERS', INK.earth], ['TOYS', INK.wine]];
  const widths = [148, 132, 172, 122, 148, 146, 150], tops = [596, 640, 566, 652, 604, 632, 580];
  let x = -8;
  shops.forEach(([name, wall], i) => {
    drawOldHouse(ctx, x, widths[i], tops[i], 868, name, wall, random);
    x += widths[i];
  });
  drawRoofLife(ctx, random);
  drawNightStreet(ctx, random);
}

// A paper lantern floating up, lit from inside.
function drawSkyLantern(ctx, x, y, size) {
  drawGlow(ctx, x, y, size * 2.8, INK.orange, 0.65);
  const paper = blob(x - size * 0.75, y - size * 1.15, x + size * 0.75, y - size * 1.15, x + size * 0.85, y - size * 0.2, x + size * 0.45, y + size, x - size * 0.45, y + size, x - size * 0.85, y - size * 0.2);
  paint(ctx, paper, INK.coral, INK.gold, [x - size, y - size, size * 2, size * 2]);
  drawGlow(ctx, x, y + size * 0.55, size * 0.75, INK.cream, 0.95);
  for (const rib of [-0.3, 0.3]) drawCurve(ctx, mix(INK.orange, INK.wine, 0.4), 1.2, x + rib * size, y - size, x + rib * size * 1.7, y - size * 0.2, x + rib * size * 0.7, y + size * 0.85);
}

function drawTower(ctx, { x, width, top, base, wall, pane }, random) {
  const middle = x + width / 2, roof = Math.floor(random() * 4);
  if (roof === 0) {                                // mast with a red light
    drawLine(ctx, wall, pane * 0.35, middle, top, middle, top - pane * 6);
    drawGlow(ctx, middle, top - pane * 6, pane * 2.4, INK.coral, 0.9);
    fillCircle(ctx, middle, top - pane * 6, pane * 0.4, INK.blush);
  } else if (roof === 1) {                         // steps
    fillBox(ctx, wall, x + width * 0.14, top - pane * 1.8, width * 0.72, pane * 2);
    fillBox(ctx, wall, x + width * 0.3, top - pane * 3.6, width * 0.4, pane * 2);
  } else if (roof === 2) {                         // water tank
    for (const leg of [-1, 1]) drawLine(ctx, INK.bark, pane * 0.3, middle + leg * pane, top, middle + leg * pane, top - pane * 1.4);
    paintBox(ctx, INK.earth, INK.bark, middle - pane * 1.4, top - pane * 3.6, pane * 2.8, pane * 2.5, { side: true });
    fillShape(ctx, INK.bark, middle - pane * 1.7, top - pane * 3.6, middle, top - pane * 5, middle + pane * 1.7, top - pane * 3.6);
  } else {                                         // pointed roof
    fillShape(ctx, mix(wall, INK.lilac, 0.3), x, top + 1, middle, top - pane * 5, middle, top + 1);
    fillShape(ctx, mix(wall, INK.night, 0.3), middle, top + 1, middle, top - pane * 5, x + width, top + 1);
  }
  const fold = width * 0.78;
  paintBox(ctx, mix(wall, INK.lilac, 0.25), wall, x, top, fold, base - top, { amount: 0.4 });
  paintBox(ctx, mix(wall, INK.night, 0.35), mix(wall, INK.night, 0.5), x + fold, top, width - fold, base - top, { amount: 0.4 });
  fillBox(ctx, mix(wall, INK.cream, 0.35), x, top, fold, pane * 0.3);

  const arched = random() < 0.4, lights = pick([[INK.gold, INK.cream, INK.orange], [INK.gold, INK.blush, INK.orange], [INK.cream, INK.mint, INK.gold]], random);
  const columns = Math.max(2, Math.round(fold / (pane * 1.75))), gap = fold / columns;
  for (let y = top + pane * 1.2; y < base - pane; y += pane * 1.9) {
    for (let column = 0; column < columns; column++) {
      const colour = random() < 0.6 ? pick(lights, random) : mix(wall, INK.night, 0.45);
      const w = gap * 0.6, corners = arched ? [w / 2, w / 2, 0, 0] : 0;
      fillBox(ctx, colour, x + (column + 0.2) * gap, y, w, pane * 1.25, corners);
    }
    if (random() < 0.5) fillBox(ctx, mix(INK.orange, wall, 0.3), x + fold + (width - fold) * 0.3, y, (width - fold) * 0.4, pane * 1.25);
  }
}

// One house of the old street: a decorated gable, warm windows and a shop below.
function drawOldHouse(ctx, x, width, top, base, name, wall, random) {
  const lit = mix(wall, INK.blush, 0.16), dark = mix(wall, INK.night, 0.45), middle = x + width / 2, shop = base - 92;
  const gable = new Path2D(`M ${x} ${top + 2} L ${x} ${top - 8} Q ${x + width * 0.2} ${top - 10} ${x + width * 0.24} ${top - 30} Q ${x + width * 0.3} ${top - 50} ${middle} ${top - 54} Q ${x + width * 0.7} ${top - 50} ${x + width * 0.76} ${top - 30} Q ${x + width * 0.8} ${top - 10} ${x + width} ${top - 8} L ${x + width} ${base} L ${x} ${base} Z`);
  paint(ctx, gable, lit, dark, [x, top - 54, width, base - top + 54]);
  fillBox(ctx, mix(wall, INK.cream, 0.45), x, top - 2, width, 6);
  fillCircle(ctx, middle, top - 26, 11, mix(wall, INK.cream, 0.45));
  fillCircle(ctx, middle, top - 26, 7.5, INK.gold);
  fillBox(ctx, mix(dark, INK.night, 0.3), x + width - 7, top + 4, 7, base - top - 4);

  const columns = Math.round(width / 46), gap = (width - 10) / columns;
  for (let y = top + 18; y + 38 < shop; y += 52) {
    for (let column = 0; column < columns; column++) {
      const wx = x + 5 + (column + 0.5) * gap, glowing = random() < 0.72;
      if (glowing) drawGlow(ctx, wx, y + 17, 34, INK.gold, 0.35);
      fillBox(ctx, mix(wall, INK.cream, 0.5), wx - 13, y - 3, 26, 40, [13, 13, 2, 2]);
      fillBox(ctx, glowing ? pick([INK.gold, INK.cream, INK.orange], random) : INK.night, wx - 10, y, 20, 34, [10, 10, 0, 0]);
      if (glowing && random() < 0.6) {             // curtains, a plant or somebody at home
        const look = Math.floor(random() * 3);
        if (look === 0) for (const side of [-10, 4]) fillBox(ctx, pick([INK.coral, INK.teal, INK.rose], random), wx + side, y + 4, 6, 30, 2);
        else if (look === 1) for (let i = 0; i < 6; i++) fillOval(ctx, INK.moss, wx + between(-6, 6, random), y + between(20, 30, random), 4, 2.4, random() * 3);
        else { fillCircle(ctx, wx + 1, y + 17, 4.5, INK.plum); fillBox(ctx, INK.plum, wx - 6, y + 21, 14, 13, [6, 6, 0, 0]); }
      }
      drawLine(ctx, mix(wall, INK.cream, 0.4), 1.8, wx, y + 2, wx, y + 34);
      fillBox(ctx, mix(wall, INK.cream, 0.35), wx - 15, y + 35, 30, 4, 1);
    }
  }

  // The shop: sign, striped awning, bright window and a door
  const neon = pick([INK.gold, INK.mint, INK.blush, INK.sky], random);
  fillBox(ctx, mix(INK.night, wall, 0.2), x + 4, shop, width - 8, 92);
  drawGlow(ctx, middle, shop + 13, width * 0.5, neon, 0.3);
  ctx.fillStyle = neon;
  ctx.font = '700 18px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, middle, shop + 19, width - 24);
  paintBox(ctx, INK.cream, INK.gold, x + 10, shop + 42, width * 0.58, 42);
  for (let i = 0; i < 8; i++) {
    const tall = between(9, 26, random);
    fillBox(ctx, pick([INK.coral, INK.teal, INK.moss, INK.plum, INK.orange], random), x + 14 + i * width * 0.068, shop + 84 - tall, width * 0.05, tall, 2);
  }
  paintBox(ctx, INK.orange, INK.earth, x + width * 0.7, shop + 42, width * 0.2, 50);
  fillBox(ctx, INK.gold, x + width * 0.735, shop + 48, width * 0.13, 20, 2);
  const stripes = 9, wide = (width - 8) / stripes;
  for (let i = 0; i < stripes; i++) {
    const left = x + 4 + i * wide, colour = i % 2 ? INK.cream : mix(wall, INK.coral, 0.55);
    fillShape(ctx, colour, left, shop + 26, left + wide, shop + 26, left + wide, shop + 42, left, shop + 42);
    fillOval(ctx, mix(colour, INK.plum, 0.18), left + wide / 2, shop + 42, wide / 2, 6);
  }
}

// Small stories on the rooftops of the old street.
function drawRoofLife(ctx, random) {
  drawFox(ctx, 196, 591, 0.62, -1);                // the fox admires the moon
  // Someone with a telescope
  drawPerson(ctx, 512, 602, 0.55, { skin: SKINS[1], hair: INK.bark, top: INK.gold, bottom: INK.teal }, -1);
  drawLine(ctx, INK.bark, 2.4, 494, 604, 486, 574, 478, 610);
  drawLine(ctx, INK.sand, 6, 498, 580, 470, 558);
  // Washing between two roofs
  const line = hangingRope(148, 578, 278, 562, 7);
  drawRope(ctx, line, INK.sand, 1.6);
  for (const [i, colour] of [INK.cream, INK.coral, INK.gold, INK.teal].entries()) {
    const [x, y] = line(0.48 + i * 0.13);
    paintBox(ctx, colour, mix(colour, INK.plum, 0.4), x - 6, y, 12, 19);
  }
  // Strings of lamps across the street
  for (const [x1, y1, x2, y2] of [[0, 706, 330, 690], [330, 690, 660, 706], [660, 706, 1000, 690]]) {
    const rope = hangingRope(x1, y1, x2, y2, 26);
    drawRope(ctx, rope, INK.bark, 1.8);
    for (let i = 1; i < 12; i++) {
      const [x, y] = rope(i / 12);
      drawGlow(ctx, x, y + 6, 15, INK.gold, 0.7);
      fillOval(ctx, pick([INK.cream, INK.gold, INK.coral], random), x, y + 6, 4, 5);
    }
  }
}

function drawNightStreet(ctx, random) {
  paintBox(ctx, mix(INK.lilac, INK.plum, 0.4), INK.plum, 0, 864, UNITS, 24);
  for (let x = 0; x < UNITS; x += 27) drawLine(ctx, INK.plum, 1.8, x, 865, x - 6, 887);
  ctx.fillStyle = verticalGradient(ctx, 888, 1000, [mix(INK.night, INK.plum, 0.5), INK.night]);
  ctx.fillRect(0, 888, UNITS, 114);
  // Wet cobbles that mirror the shop windows
  for (let row = 0; row < 9; row++) {
    const y = 895 + row * 12, wide = 20 + row * 2.6;
    for (let x = -(row % 2) * wide * 0.5; x < UNITS + wide; x += wide) {
      const shine = random();
      const colour = shine < 0.34 ? pick([INK.gold, INK.orange, INK.coral, INK.teal, INK.sky], random) : mix(INK.blue, INK.plum, random());
      fillOval(ctx, mix(colour, INK.night, shine < 0.34 ? 0.25 + row * 0.03 : 0.5), x, y, wide * 0.45, 4.8);
    }
  }
  for (const rail of [962, 984]) drawLine(ctx, mix(INK.sky, INK.night, 0.35), 3, 0, rail, UNITS, rail);

  for (const [x, look] of [[52, { top: INK.gold, bottom: INK.night, skirt: true }], [128, { top: INK.teal, bottom: INK.plum, hat: INK.bark }], [268, { top: INK.coral, bottom: INK.blue, skirt: true, hat: INK.gold }], [300, { top: INK.cream, bottom: INK.plum }], [872, { top: INK.rose, bottom: INK.teal, skirt: true }], [905, { top: INK.sky, bottom: INK.night, hat: INK.wine }]]) {
    drawPerson(ctx, x, 890, between(0.56, 0.64, random), { skin: pick(SKINS, random), hair: INK.bark, ...look });
  }
  drawLine(ctx, INK.bark, 2.6, 284, 868, 284, 812);  // the couple share an umbrella
  fillPath(ctx, new Path2D('M 246 826 Q 250 794 284 790 Q 318 794 322 826 Q 312 818 303 825 Q 293 817 284 825 Q 274 817 265 825 Q 256 818 246 826 Z'), INK.wine);

  drawTram(ctx, 590, 972, random);
  for (const x of [141, 444, 859]) {
    drawLine(ctx, INK.bark, 6, x, 892, x, 772);
    drawCurve(ctx, INK.bark, 4, x - 18, 782, x, 768, x + 18, 782);
    for (const side of [-18, 18]) {
      drawGlow(ctx, x + side, 790, 46, INK.gold, 0.75);
      fillOval(ctx, INK.cream, x + side, 791, 7, 9);
    }
  }
  // A cyclist hurrying home
  ctx.strokeStyle = INK.sand;
  ctx.lineWidth = 4;
  for (const wheel of [96, 158]) ctx.stroke(oval(wheel, 958, 21));
  drawLine(ctx, INK.coral, 5, 96, 958, 116, 926, 148, 926, 126, 958, 96, 958);
  drawLine(ctx, INK.coral, 5, 158, 958, 145, 916, 156, 912);
  drawPerson(ctx, 118, 962, 0.86, { skin: SKINS[0], hair: INK.earth, top: INK.mint, bottom: INK.sand, hat: INK.coral, pack: INK.gold });
}

function drawTram(ctx, x, y, random) {
  ctx.save();
  ctx.translate(x, y);
  drawLine(ctx, INK.bark, 3, -40, -140, -10, -166, 40, -166);
  fillOval(ctx, INK.night, 0, 2, 215, 9);
  const body = new Path2D();
  body.roundRect(-208, -128, 416, 122, [26, 26, 10, 10]);
  paint(ctx, body, INK.cream, INK.sand, [-208, -128, 416, 60]);
  ctx.save();
  ctx.clip(body);
  paintBox(ctx, INK.coral, INK.wine, -210, -62, 420, 58);
  fillBox(ctx, INK.gold, -210, -66, 420, 6);
  fillBox(ctx, INK.gold, -210, -22, 420, 3);
  fillBox(ctx, INK.wine, -210, -130, 420, 12);
  ctx.restore();
  for (let i = 0; i < 7; i++) {
    const wx = -192 + i * 56, door = i === 3;
    fillBox(ctx, INK.wine, wx - 3, -109, 48, door ? 98 : 42, 5);
    fillBox(ctx, i % 2 ? INK.gold : mix(INK.gold, INK.cream, 0.45), wx, -106, 42, door ? 92 : 36, 3);
    if (door) drawLine(ctx, INK.wine, 3, wx + 21, -106, wx + 21, -14);
    else if (i !== 1) {                            // passengers
      const coat = pick([INK.plum, INK.teal, INK.blue, INK.wine], random), px = wx + between(14, 28, random);
      fillBox(ctx, coat, px - 10, -84, 20, 14, [8, 8, 0, 0]);
      fillCircle(ctx, px, -90, 6.5, pick(SKINS, random));
      fillPath(ctx, new Path2D(`M ${px - 7} -90 A 7 7 0 0 1 ${px + 7} -90 Z`), INK.bark);
    }
  }
  ctx.fillStyle = INK.cream;
  ctx.font = '700 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('5', -108, -34);
  ctx.fillText('CITY LINE', 118, -34);
  for (const wheel of [-150, -100, 100, 150]) {
    fillCircle(ctx, wheel, -3, 13, INK.bark);
    fillCircle(ctx, wheel, -3, 6, INK.lilac);
  }
  drawGlow(ctx, 206, -40, 60, INK.cream, 0.8);
  fillCircle(ctx, 200, -40, 7, INK.cream);
  ctx.restore();
}

// ----- Level 5: market street in the afternoon -----

function drawMarketPicture(ctx) {
  const random = seededRandom(91);
  paintSky(ctx, [INK.blue, INK.sky, mix(INK.sky, INK.cream, 0.6)], 240, random);
  drawCloud(ctx, 300, 74, 0.9, INK.cream, INK.lilac, random);
  drawCloud(ctx, 700, 62, 0.9, INK.cream, INK.lilac, random);

  const walls = [INK.coral, INK.gold, INK.teal, INK.rose, INK.leaf, INK.blue, INK.sand, INK.lilac];
  const shutters = [INK.pine, INK.wine, INK.cream, INK.blue, INK.earth, INK.gold, INK.moss, INK.plum];
  const widths = [122, 138, 112, 132, 126, 118, 134, 126], tops = [112, 66, 138, 50, 104, 76, 128, 60];
  let x = -4;
  widths.forEach((width, i) => {
    drawTownHouse(ctx, x, width, tops[i], walls[i], shutters[i], i, random);
    x += width;
  });
  // Afternoon light falls across the houses and leaves the right side in shade
  ctx.globalAlpha = 0.3;
  fillShape(ctx, INK.plum, 1000, 60, 1000, 720, 330, 720);
  ctx.globalAlpha = 0.16;
  fillShape(ctx, INK.gold, 0, 130, 640, 130, 250, 720, 0, 720);
  ctx.globalAlpha = 1;

  drawWashingLine(ctx, 60, 262, 372, 238, random);
  drawWashingLine(ctx, 612, 250, 934, 276, random);
  drawBunting(ctx, 0, 72, 520, 152, 60);
  drawBunting(ctx, 480, 152, 1000, 62, 60);

  drawCobbles(ctx, random);
  const stalls = [['fruit', INK.coral, INK.cream], ['flowers', INK.teal, INK.cream], ['spices', INK.orange, INK.cream], ['pots', INK.moss, INK.cream], ['cloth', INK.plum, INK.blush]];
  stalls.forEach(([goods, main, second], i) => drawStall(ctx, 6 + i * 199, 742, 190, main, second, goods, random));
  drawMarketPeople(ctx, random);
}

function drawTownHouse(ctx, x, width, top, wall, shutter, index, random) {
  const base = 720, middle = x + width / 2;
  if (index % 2) {                                 // curved gable with a round window
    const gable = new Path2D(`M ${x} ${top + 6} Q ${x + width * 0.24} ${top + 4} ${x + width * 0.27} ${top - 24} Q ${x + width * 0.34} ${top - 50} ${middle} ${top - 52} Q ${x + width * 0.66} ${top - 50} ${x + width * 0.73} ${top - 24} Q ${x + width * 0.76} ${top + 4} ${x + width} ${top + 6} Z`);
    paint(ctx, gable, mix(wall, INK.cream, 0.3), wall, [x, top - 52, width, 60]);
    fillCircle(ctx, middle, top - 20, 11, INK.cream);
    fillCircle(ctx, middle, top - 20, 7.5, INK.blue);
  } else {                                         // tiled roof with a chimney
    paintBox(ctx, INK.earth, INK.bark, x + width * 0.66, top - 74, 18, 40, { side: true });
    fillBox(ctx, INK.cream, x + width * 0.66 - 3, top - 77, 24, 5);
    const roof = polygon(x - 5, top + 8, x + width * 0.18, top - 50, x + width * 0.82, top - 50, x + width + 5, top + 8);
    paint(ctx, roof, INK.coral, INK.wine, [x, top - 50, width, 58]);
    ctx.save();
    ctx.clip(roof);
    for (let row = 0; row < 6; row++) {
      for (let tile = 0; tile < 14; tile++) {
        const tx = x - 6 + (tile + (row % 2) / 2) * width / 12.5, ty = top - 46 + row * 10;
        drawCurve(ctx, mix(pick([INK.coral, INK.wine, INK.orange], random), INK.bark, 0.2), 2.6, tx - 5, ty, tx, ty + 9, tx + 5, ty);
      }
    }
    ctx.restore();
  }
  paintBox(ctx, mix(wall, INK.cream, 0.28), mix(wall, INK.plum, 0.22), x, top + 4, width, base - top, { amount: 1.2 });
  for (let i = 0; i < 34; i++) {                   // worn plaster and a few bare bricks
    const bx = x + between(4, width - 22, random), by = between(top + 24, base - 20, random);
    fillBox(ctx, i < 12 ? mix(wall, INK.earth, 0.55) : mix(wall, INK.cream, 0.42), bx, by, between(9, 17, random), i < 12 ? 6 : between(3, 6, random), 2);
  }
  fillBox(ctx, INK.cream, x, top + 4, width, 8);
  fillBox(ctx, mix(wall, INK.plum, 0.45), x, top + 12, width, 4);
  fillBox(ctx, mix(wall, INK.plum, 0.4), x + width - 4, top + 4, 4, base - top);

  for (let row = 0, y = top + 36; y < 480; row++, y += 96) {
    for (const [column, place] of [0.27, 0.73].entries()) drawTownWindow(ctx, x + width * place, y, shutter, wall, index % 3 === 0, (row + index) % 3 === 0, random);
    if (row === 1 && index === 6) {                // a cat asleep between the windows
      fillPath(ctx, blob(middle - 14, y + 52, middle - 10, y + 40, middle + 6, y + 40, middle + 14, y + 52), INK.bark);
      fillCircle(ctx, middle - 10, y + 44, 5.5, INK.bark);
      fillShape(ctx, INK.bark, middle - 15, y + 42, middle - 14, y + 34, middle - 9, y + 40);
      fillBox(ctx, INK.cream, middle - 17, y + 51, 34, 4, 1);
    }
  }
}

function drawTownWindow(ctx, x, y, shutter, wall, arched, balcony, random) {
  const corners = arched ? [16, 16, 0, 0] : 2;
  fillBox(ctx, mix(wall, INK.plum, 0.4), x - 26, y + 2, 58, 56, 3);                 // shadow on the wall
  fillBox(ctx, INK.cream, x - 16, y - 4, 32, 58, corners);
  fillBox(ctx, pick([INK.blue, INK.pine, mix(INK.gold, INK.cream, 0.3), INK.night], random), x - 12, y, 24, 50, arched ? [12, 12, 0, 0] : 0);
  fillShape(ctx, INK.sky, x - 12, y + 26, x - 12, y + 12, x + 4, y + 1, x + 11, y + 4);           // reflection
  fillBox(ctx, pick([INK.cream, INK.blush, INK.mint], random), x - 12, y + 10, 7, 40);
  drawLine(ctx, INK.cream, 2.5, x, y, x, y + 50);
  drawLine(ctx, INK.cream, 2.5, x - 12, y + 25, x + 12, y + 25);
  for (const side of [-28, 17]) {
    fillBox(ctx, side < 0 ? mix(shutter, INK.cream, 0.15) : mix(shutter, INK.night, 0.15), x + side, y - 2, 11, 54, 1);
    for (let slat = 0; slat < 8; slat++) drawLine(ctx, mix(shutter, INK.night, 0.45), 1.3, x + side + 2, y + 4 + slat * 6.3, x + side + 9, y + 4 + slat * 6.3);
  }
  if (balcony) {
    fillBox(ctx, INK.bark, x - 32, y + 60, 64, 5);
    drawLine(ctx, INK.bark, 3, x - 30, y + 40, x + 30, y + 40);
    for (let bar = -28; bar <= 28; bar += 7) drawLine(ctx, INK.bark, 1.7, x + bar, y + 40, x + bar, y + 60);
  } else {
    paintBox(ctx, INK.sand, INK.earth, x - 21, y + 53, 42, 11);
  }
  for (let i = 0; i < 11; i++) fillOval(ctx, pick([INK.moss, INK.leaf, INK.pine], random), x + between(-21, 21, random), y + between(44, 58, random), 6, 3, random() * 3);
  for (let i = 0; i < 9; i++) fillCircle(ctx, x + between(-20, 20, random), y + between(42, 55, random), 3.8, pick([INK.coral, INK.gold, INK.cream, INK.rose, INK.lilac], random));
}

function drawWashingLine(ctx, x1, y1, x2, y2, random) {
  const rope = hangingRope(x1, y1, x2, y2, 24);
  drawRope(ctx, rope, INK.cream, 2);
  const colours = shuffleWith([INK.cream, INK.coral, INK.sky, INK.gold, INK.mint, INK.rose, INK.lilac, INK.orange, INK.cream], random);
  colours.forEach((colour, i) => {
    const [x, y] = rope((i + 0.7) / 9.6);
    const shirt = [x - 9, y, x + 9, y, x + 20, y + 11, x + 14, y + 18, x + 9, y + 13, x + 9, y + 38, x - 9, y + 38, x - 9, y + 13, x - 14, y + 18, x - 20, y + 11];
    const towel = [x - 12, y, x + 12, y, x + 10, y + 40, x - 13, y + 42];
    const trousers = [x - 9, y, x + 9, y, x + 12, y + 42, x + 2, y + 42, x, y + 14, x - 2, y + 42, x - 11, y + 42];
    const cloth = polygon(...[shirt, towel, trousers][i % 3]);
    paint(ctx, cloth, colour, mix(colour, INK.plum, 0.4), [x - 20, y, 40, 42], { side: true });
    if (i % 3 === 1) for (const stripe of [9, 19, 29]) drawLine(ctx, mix(colour, INK.wine, 0.6), 3, x - 11, y + stripe, x + 10, y + stripe - 1);
    for (const peg of [-7, 6]) fillBox(ctx, INK.earth, x + peg, y - 4, 3, 8);
  });
}

// Shuffle with a picture's own random numbers, so it is the same every time.
const shuffleWith = (list, random) => list.map(item => [random(), item]).sort((a, b) => a[0] - b[0]).map(pair => pair[1]);

function drawBunting(ctx, x1, y1, x2, y2, sag) {
  const rope = hangingRope(x1, y1, x2, y2, sag);
  const colours = [INK.coral, INK.cream, INK.teal, INK.gold, INK.wine, INK.mint];
  for (let i = 0; i < 18; i++) {
    const [ax, ay] = rope(i / 18), [bx, by] = rope((i + 0.85) / 18), colour = colours[i % colours.length];
    const tx = (ax + bx) / 2 + 3, ty = (ay + by) / 2 + 31;
    fillShape(ctx, colour, ax, ay, bx, by, tx, ty);
    fillShape(ctx, mix(colour, INK.plum, 0.3), (ax + bx) / 2, (ay + by) / 2, bx, by, tx, ty);
  }
  drawRope(ctx, rope, INK.bark, 2);
}

// Rounded stones that grow towards the viewer, warmer in the light on the left.
function drawCobbles(ctx, random) {
  fillBox(ctx, mix(INK.bark, INK.plum, 0.4), 0, 700, UNITS, 300);
  const stones = [INK.sand, INK.lilac, INK.blush, INK.cream, mix(INK.earth, INK.sand, 0.4), mix(INK.sky, INK.lilac, 0.6)];
  for (let y = 712, row = 0; y < 1012; row++) {
    const size = 13 + (y - 700) * 0.07;
    for (let x = -(row % 2) * size; x < UNITS + size; x += size * 2) {
      const wide = size * between(0.82, 0.96, random), stone = mix(pick(stones, random), INK.plum, 0.12 + clamp(x / UNITS, 0, 1) * 0.25);
      fillBox(ctx, mix(stone, INK.plum, 0.35), x - wide, y - size * 0.52, wide * 2, size * 1.1, size * 0.45);
      fillBox(ctx, stone, x - wide, y - size * 0.56, wide * 1.88, size * 0.92, size * 0.42);
      fillBox(ctx, mix(stone, INK.cream, 0.4), x - wide * 0.72, y - size * 0.42, wide * 0.9, size * 0.2, size * 0.1);
    }
    y += size * 1.22;
  }
  grain(ctx, [0, 700, UNITS, 300], INK.cream, INK.plum, { amount: 0.9 });
}

function drawStall(ctx, x, ground, width, main, second, goods, random) {
  const counter = ground - 88, middle = x + width / 2;
  ctx.globalAlpha = 0.4;
  fillShape(ctx, INK.night, x + 6, ground, x + width, ground, x + width + 26, ground + 24, x + 34, ground + 24);
  ctx.globalAlpha = 1;
  paintBox(ctx, INK.earth, INK.bark, x + 10, counter - 120, width - 20, 125);
  for (let i = 0; i < 11; i++) {                   // jars on the back shelf
    const jar = pick([INK.sand, INK.teal, INK.coral, INK.gold, INK.moss], random), jx = x + 18 + i * (width - 38) / 11;
    fillBox(ctx, jar, jx, counter - 60, 11, 24, 3);
    fillBox(ctx, INK.cream, jx + 1, counter - 63, 9, 4, 1);
  }
  fillBox(ctx, INK.sand, x + 12, counter - 36, width - 24, 4);
  drawPerson(ctx, middle + between(-24, 24, random), counter + 42, 1.02, { skin: pick(SKINS, random), hair: INK.bark, top: mix(second, main, 0.15), bottom: INK.night, hat: main });

  const boxes = 5, wide = (width - 8) / boxes;
  for (let i = 0; i < boxes; i++) drawGoods(ctx, goods, i, x + 4 + i * wide, counter, wide, random);

  // Counter with a scalloped cloth, and crates below it
  for (let i = 0; i < 4; i++) {
    const w = (width - 26) / 4, bx = x + 6 + i * (width - 10) / 4, wood = pick([INK.sand, INK.earth], random);
    for (let n = 0; n < 7; n++) fillCircle(ctx, bx + 6 + n * (w - 12) / 6, counter + 53, 6.5, pick([INK.leaf, INK.orange, INK.coral, INK.plum, INK.gold], random));
    paintBox(ctx, wood, mix(wood, INK.bark, 0.5), bx, counter + 55, w, 35, { side: true });
    for (const line of [66, 78]) drawLine(ctx, INK.bark, 2, bx + 1, counter + line, bx + w - 1, counter + line);
  }
  paintBox(ctx, main, mix(main, INK.night, 0.35), x + 4, counter + 12, width - 8, 30);
  for (let i = 0; i < 9; i++) {
    const cx = x + 4 + (i + 0.5) * (width - 8) / 9;
    fillOval(ctx, mix(main, INK.night, 0.2), cx, counter + 42, (width - 8) / 18, 8);
    fillOval(ctx, second, cx, counter + 28, 5, 6.5);
  }
  paintBox(ctx, INK.sand, INK.earth, x, counter, width, 13);

  // Poles, and a striped awning with a scalloped edge
  for (const pole of [x + 4, x + width - 10]) paintBox(ctx, INK.sand, INK.bark, pole, counter - 130, 6, 218, { side: true });
  const stripes = 11, top = counter - 180, edge = counter - 112;
  for (let i = 0; i < stripes; i++) {
    const colour = i % 2 ? second : main, a = i / stripes, b = (i + 1) / stripes;
    const left = x - 3 + a * (width + 6), right = x - 3 + b * (width + 6);
    fillShape(ctx, colour, x + 14 + a * (width - 28), top, x + 14 + b * (width - 28), top, right, edge, left, edge);
    fillPath(ctx, new Path2D(`M ${left} ${edge} L ${right} ${edge} A ${(right - left) / 2} 9 0 0 1 ${left} ${edge} Z`), mix(colour, INK.plum, 0.28));
  }
  ctx.save();
  ctx.clip(polygon(x + 14, top, x + width - 14, top, x + width + 3, edge, x - 3, edge));
  ctx.fillStyle = verticalGradient(ctx, top, edge, [INK.cream + '50', INK.cream + '00', INK.plum + '60']);
  ctx.fillRect(x - 4, top, width + 8, edge - top);
  grain(ctx, [x, top, width, edge - top], INK.cream, INK.plum);
  ctx.restore();
  drawLine(ctx, INK.bark, 2, x + 24, edge + 6, x + 24, edge + 16);
  drawGlow(ctx, x + 24, edge + 26, 28, INK.gold, 0.8);
  fillBox(ctx, INK.gold, x + 17, edge + 16, 14, 20, 5);
}

// The things one stall sells. i counts the five boxes from left to right.
function drawGoods(ctx, kind, i, x, y, width, random) {
  const middle = x + width / 2;
  if (kind === 'fruit') {
    const colour = [INK.coral, INK.orange, INK.leaf, INK.gold, INK.plum][i];
    for (let n = 0; n < 20; n++) {
      const fx = x + between(6, width - 6, random), fy = y - between(-3, 25, random) * (1 - Math.abs(fx - middle) / width);
      fillCircle(ctx, fx, fy, 6.5, mix(colour, INK.plum, 0.25));
      fillCircle(ctx, fx - 1, fy - 1, 5.2, colour);
      fillCircle(ctx, fx - 2.5, fy - 2.5, 1.7, INK.cream);
    }
  } else if (kind === 'flowers') {
    for (let n = 0; n < 5; n++) drawSprig(ctx, middle + between(-10, 10, random), y, between(30, 48, random), between(-0.4, 0.4, random), pick([INK.moss, INK.leaf], random), random);
    for (let n = 0; n < 10; n++) drawFlower(ctx, x + between(4, width - 4, random), y - between(12, 48, random), 7.5, [INK.rose, INK.gold, INK.cream, INK.lilac, INK.orange][i], random);
  } else if (kind === 'spices') {
    const colour = [INK.coral, INK.gold, INK.earth, INK.leaf, INK.wine][i];
    paint(ctx, polygon(x + 1, y + 2, middle - 3, y - 45, middle + 4, y - 44, x + width - 1, y + 2), mix(colour, INK.cream, 0.25), mix(colour, INK.bark, 0.35), [x, y - 45, width, 47], { side: true, amount: 2.5 });
  } else if (kind === 'pots') {
    const colour = [INK.blue, INK.coral, INK.cream, INK.teal, INK.wine][i], pot = blob(middle - 9, y - 47, middle + 9, y - 47, middle + 9, y - 38, middle + 21, y - 22, middle + 11, y + 4, middle - 11, y + 4, middle - 21, y - 22, middle - 9, y - 38);
    paint(ctx, pot, mix(colour, INK.cream, 0.3), mix(colour, INK.night, 0.35), [middle - 18, y - 46, 36, 48], { side: true, amount: 2 });
    const trim = i === 2 ? INK.coral : INK.cream;
    drawLine(ctx, trim, 2.6, middle - 14, y - 20, middle - 7, y - 26, middle, y - 20, middle + 7, y - 26, middle + 14, y - 20);
    drawLine(ctx, trim, 2.6, middle - 13, y - 12, middle + 13, y - 12);
  } else {
    for (let roll = 0; roll < 5; roll++) {
      const colour = pick([INK.coral, INK.blue, INK.gold, INK.teal, INK.rose, INK.orange, INK.lilac], random), ry = y - 10 - roll * 10;
      fillBox(ctx, mix(colour, INK.plum, 0.35), x + 2, ry, width - 4, 9.5, 4);
      fillBox(ctx, colour, x + 2, ry, width - 4, 6.5, 3);
      for (let dot = 0; dot < 4; dot++) fillCircle(ctx, x + 8 + dot * 7.5, ry + 4, 1.6, INK.cream);
    }
  }
}

function drawMarketPeople(ctx, random) {
  const people = [
    [62, 854, 1.25, { skin: SKINS[1], hair: INK.bark, top: INK.teal, bottom: INK.orange, skirt: true, basket: true, hat: INK.sand }, 1],
    [208, 826, 1.1, { skin: SKINS[3], hair: INK.bark, top: INK.gold, bottom: INK.blue }, 1],
    [264, 830, 0.72, { skin: SKINS[3], hair: INK.bark, top: INK.coral, bottom: INK.mint, skirt: true }, -1],
    [418, 872, 1.35, { skin: SKINS[0], hair: INK.wine, top: INK.plum, bottom: INK.night, basket: true }, 1],
    [588, 834, 1.15, { skin: SKINS[2], hair: INK.bark, top: INK.coral, bottom: INK.moss, skirt: true, basket: true }, -1],
    [742, 868, 1.3, { skin: SKINS[1], hair: INK.bark, top: INK.cream, bottom: INK.wine, hat: INK.blue, pack: INK.coral }, -1],
    [934, 842, 1.2, { skin: SKINS[0], hair: INK.gold, top: INK.rose, bottom: INK.teal, skirt: true, hat: INK.cream }, -1],
  ];
  for (const [x, y, size, look, facing] of people) {
    ctx.globalAlpha = 0.4;                         // long shadows point away from the light
    fillPath(ctx, blob(x - 14 * size, y - 3, x + 12 * size, y - 4, x + 78 * size, y + 14 * size, x + 66 * size, y + 24 * size, x, y + 5), INK.night);
    ctx.globalAlpha = 1;
    drawPerson(ctx, x, y, size, look, facing);
  }
  drawFlowerCart(ctx, 132, 974, random);
  drawBicycle(ctx, 852, 968, random);
  for (const [x, y, facing] of [[300, 930, 1], [342, 950, -1], [520, 938, 1], [566, 962, -1], [618, 936, 1], [322, 984, 1], [690, 980, -1]]) drawPigeon(ctx, x, y, facing);
  drawFox(ctx, 462, 988, 1.05);                    // the fox has found a bread roll
  fillPath(ctx, blob(506, 978, 522, 972, 538, 978, 536, 990, 508, 990), INK.sand);
  drawLine(ctx, INK.earth, 2, 515, 978, 519, 984);
  drawLine(ctx, INK.earth, 2, 524, 977, 528, 983);
}

function drawPigeon(ctx, x, y, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  drawLine(ctx, INK.coral, 1.8, -1, -4, -1, 4);
  drawLine(ctx, INK.coral, 1.8, 4, -4, 4, 4);
  fillPath(ctx, blob(-28, -8, -10, -18, 14, -20, 14, -2, -6, -1), mix(INK.lilac, INK.sky, 0.4));
  fillPath(ctx, blob(-28, -7, -10, -16, 4, -12, -8, -5), INK.plum);
  fillPath(ctx, blob(5, -12, 7, -26, 18, -27, 19, -17, 13, -8), INK.teal);
  fillShape(ctx, INK.orange, 17, -22, 24, -19, 17, -18);
  fillCircle(ctx, 14, -22, 1.4, INK.cream);
  ctx.restore();
}

function drawBicycle(ctx, x, y, random) {
  for (const wheel of [-52, 52]) {
    ctx.strokeStyle = INK.bark;
    ctx.lineWidth = 5.5;
    ctx.stroke(oval(x + wheel, y - 32, 32));
    for (let i = 0; i < 6; i++) {
      const dx = Math.cos(i * Math.PI / 6) * 29, dy = Math.sin(i * Math.PI / 6) * 29;
      drawLine(ctx, INK.cream, 1.3, x + wheel - dx, y - 32 - dy, x + wheel + dx, y - 32 + dy);
    }
  }
  drawLine(ctx, INK.coral, 6, x - 52, y - 32, x - 22, y - 78, x + 34, y - 78, x, y - 32, x - 52, y - 32);
  drawLine(ctx, INK.coral, 6, x - 26, y - 88, x, y - 32);
  drawLine(ctx, INK.coral, 6, x + 52, y - 32, x + 32, y - 98, x + 14, y - 102);
  fillBox(ctx, INK.bark, x - 44, y - 96, 32, 9, 5);
  for (let i = 0; i < 7; i++) drawSprig(ctx, x + between(44, 74, random), y - 94, between(28, 44, random), between(-0.5, 0.5, random), INK.moss, random);
  for (let i = 0; i < 11; i++) drawFlower(ctx, x + between(36, 82, random), y - between(102, 132, random), 8, pick([INK.rose, INK.gold, INK.cream, INK.lilac], random), random);
  paint(ctx, polygon(x + 34, y - 102, x + 84, y - 102, x + 77, y - 68, x + 41, y - 68), INK.sand, INK.earth, [x + 34, y - 102, 50, 34]);
}

function drawFlowerCart(ctx, x, y, random) {
  for (let i = 0; i < 26; i++) drawSprig(ctx, x + between(-84, 84, random), y - 58, between(24, 52, random), between(-0.5, 0.5, random), pick([INK.moss, INK.pine, INK.leaf], random), random);
  for (let i = 0; i < 46; i++) drawFlower(ctx, x + between(-90, 90, random), y - 62 - random() * 46, between(8, 11, random), pick([INK.coral, INK.gold, INK.cream, INK.lilac, INK.rose, INK.orange], random), random);
  drawLine(ctx, INK.earth, 7, x + 82, y - 46, x + 130, y - 70);
  paint(ctx, polygon(x - 98, y - 62, x + 98, y - 62, x + 84, y - 22, x - 84, y - 22), INK.teal, INK.pine, [x - 98, y - 62, 196, 40]);
  for (let i = -3; i <= 3; i++) drawLine(ctx, INK.pine, 2, x + i * 26, y - 60, x + i * 23, y - 24);
  drawLine(ctx, INK.gold, 5, x - 95, y - 58, x + 95, y - 58);
  for (const wheel of [-50, 50]) {
    fillCircle(ctx, x + wheel, y - 16, 22, INK.bark);
    fillCircle(ctx, x + wheel, y - 16, 16, INK.sand);
    for (let i = 0; i < 4; i++) {
      const dx = Math.cos(i * Math.PI / 4) * 18, dy = Math.sin(i * Math.PI / 4) * 18;
      drawLine(ctx, INK.earth, 4, x + wheel - dx, y - 16 - dy, x + wheel + dx, y - 16 + dy);
    }
    fillCircle(ctx, x + wheel, y - 16, 5, INK.bark);
  }
}

// ----- Bonus: a rhino in Chitwan on a misty morning -----

function drawRhinoPicture(ctx) {
  const random = seededRandom(61);
  paintSky(ctx, [mix(INK.lilac, INK.sky, 0.5), INK.blush, mix(INK.gold, INK.blush, 0.4), INK.cream], 560, random);
  drawSun(ctx, 690, 262, 62, INK.cream, INK.gold);
  for (const [x, y, size] of [[180, 118, 1.25], [480, 82, 0.9], [905, 140, 1.2], [345, 214, 0.8]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.blush, 0.4), random);
  drawPeaks(ctx, 402, 100, 150, mix(INK.lilac, INK.cream, 0.5), mix(INK.lilac, INK.blush, 0.4), random, INK.cream);
  drawMist(ctx, 350, 120, INK.cream, 0.8);

  // The forest: three rows of trees, each darker and nearer than the last
  for (const [y, size, haze] of [[446, 1.35, 0.62], [486, 1.9, 0.4], [532, 2.5, 0.2]]) {
    const ground = x => y - 8 + Math.sin(x / 40 + size) * 3;
    paint(ctx, landBelow(ground), mix(INK.leaf, INK.blush, haze), mix(INK.moss, INK.blush, haze), [0, y - 12, UNITS, 130], { amount: 0.5 });
    for (let x = -10; x < UNITS + 20; x += between(20, 38, random) * size) {
      const colour = mix(pick([INK.moss, INK.pine, INK.leaf, INK.moss], random), INK.blush, haze);
      if (random() < 0.24) drawPalm(ctx, x, y + 6, size * 0.95, colour, random);
      else drawTree(ctx, x, y + between(0, 10, random), size * between(0.8, 1.15, random), colour, random);
    }
    drawGrass(ctx, ground, y + 40, 160, [mix(INK.moss, INK.blush, haze), mix(INK.leaf, INK.gold, 0.4), mix(INK.pine, INK.blush, haze)], random, size * 0.5);
    drawMist(ctx, y - 50, 100, INK.cream, 0.66 - size * 0.12);
  }

  drawRapti(ctx, random);
  drawDeer(ctx, 884, 612, 0.78);
  drawDeer(ctx, 948, 616, 0.62);
  for (const [x, y, size] of [[300, 330, 13], [336, 314, 10], [270, 306, 9], [850, 330, 12], [884, 346, 9]]) drawBird(ctx, x, y, size, mix(INK.night, INK.lilac, 0.35));

  // Tall grass behind the rhino, then the rhino, then the grass in front
  const far = x => 716 + Math.sin(x / 90) * 10, near = x => 868 + Math.sin(x / 130 + 1) * 16;
  paint(ctx, landBelow(far), mix(INK.leaf, INK.gold, 0.35), INK.moss, [0, 700, UNITS, 300]);
  drawTallGrass(ctx, far, 300, 0.9, [mix(INK.leaf, INK.gold, 0.5), INK.leaf, INK.sand, INK.moss], random, 110);
  drawFox(ctx, 922, 748, 0.62, -1);
  drawMist(ctx, 600, 170, INK.cream, 0.5);
  drawTallGrass(ctx, x => far(x) + 60, 260, 0.8, [INK.leaf, INK.moss, INK.pine, mix(INK.leaf, INK.gold, 0.5)], random, 62);
  drawRhino(ctx, 530, 892, 1.16);
  drawEgret(ctx, 590, 540, 0.62, -1);
  drawEgret(ctx, 706, 536, 0.5, 1);
  drawEgret(ctx, 838, 836, 0.95, -1);

  paint(ctx, landBelow(near), INK.moss, INK.pine, [0, 850, UNITS, 150]);
  drawGrass(ctx, near, 1010, 900, [INK.pine, INK.moss, INK.leaf, mix(INK.leaf, INK.gold, 0.5)], random, 1.5);
  drawTallGrass(ctx, x => 1010 - Math.abs(x - 520) * 0.02, 130, 1.25, [INK.moss, INK.leaf, INK.pine, mix(INK.leaf, INK.gold, 0.45), INK.sand], random, 150);
  for (let i = 0; i < 70; i++) drawFlower(ctx, random() * UNITS, between(905, 992, random), between(6, 12, random), pick([INK.cream, INK.gold, INK.rose, INK.lilac, INK.coral], random), random);
  for (const [x, y, size, colour] of [[382, 624, 1, INK.coral], [905, 668, 1.2, INK.gold], [92, 748, 1.1, INK.lilac], [455, 905, 1.2, INK.cream]]) drawButterfly(ctx, x, y, size, colour);
}

function drawPalm(ctx, x, y, size, colour, random) {
  const top = y - 62 * size;
  drawCurve(ctx, mix(colour, INK.bark, 0.55), 3.6 * size, x, y, x + 4 * size, y - 30 * size, x, top);
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI * (1.08 + i * 0.105), reach = between(20, 27, random) * size;
    const tx = x + Math.cos(angle) * reach, ty = top + Math.sin(angle) * reach * 0.6 + 12 * size;
    fillPath(ctx, new Path2D(`M ${x} ${top} Q ${(x + tx) / 2} ${top - 15 * size} ${tx} ${ty} Q ${(x + tx) / 2} ${top - 4 * size} ${x} ${top} Z`), i % 2 ? colour : mix(colour, INK.gold, 0.25));
  }
}

// The Rapti river, with the pale morning light on it.
function drawRapti(ctx, random) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 545, UNITS, 190);
  ctx.clip();
  ctx.fillStyle = verticalGradient(ctx, 545, 730, [mix(INK.gold, INK.cream, 0.6), INK.blush, mix(INK.lilac, INK.sky, 0.4)]);
  ctx.fillRect(0, 545, UNITS, 190);
  grain(ctx, [0, 545, UNITS, 190], INK.cream, INK.lilac, { amount: 0.6 });
  for (let i = 0; i < 170; i++) {
    const y = 552 + random() * 175, x = random() * UNITS, length = between(14, 52, random);
    ctx.globalAlpha = 0.65;
    drawCurve(ctx, pick([INK.cream, INK.sky, INK.lilac, INK.gold, INK.moss], random), between(1.4, 3.4, random), x, y, x + length / 2, y - 3, x + length, y);
  }
  ctx.globalAlpha = 1;
  for (const [x, y, across] of [[70, 652, 190], [860, 612, 170], [470, 590, 70]]) {      // sand banks
    paint(ctx, oval(x, y, across, 17), INK.cream, INK.sand, [x - across, y - 17, across * 2, 34]);
    for (let i = 0; i < across / 7; i++) drawCurve(ctx, pick([INK.leaf, INK.moss, INK.sand], random), 2.2, x + between(-0.9, 0.9, random) * across, y + 2, x, y - 12, x + between(-0.9, 0.9, random) * across, y - between(10, 26, random));
  }
  drawMist(ctx, 540, 90, INK.cream, 0.75);
  ctx.restore();
}

// Grass as high as a person, with feathery tops. line(x) is the ground.
function drawTallGrass(ctx, line, count, size, colours, random, height) {
  for (let i = 0; i < count; i++) {
    const x = random() * UNITS, y = line(x) + between(-4, 20, random), tall = height * between(0.6, 1.25, random), lean = between(-26, 34, random) * size;
    const colour = pick(colours, random);
    drawCurve(ctx, colour, between(2.4, 5, random) * size, x, y, x + lean * 0.1, y - tall * 0.65, x + lean, y - tall);
    if (i % 4 === 0) {
      for (let seed = 0; seed < 9; seed++) fillOval(ctx, mix(pick([INK.cream, INK.sand, INK.blush], random), colour, 0.12), x + lean + (seed % 2 ? 3 : -3) * size - seed * lean * 0.018, y - tall + seed * 5 * size - 14 * size, 2.6 * size, 6 * size, lean * 0.012);
    }
  }
}

/* A one-horned rhino walking to the left. Its skin hangs in plates, like
   armour: every fold is a dark line with a light edge beside it. */
function drawRhino(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const random = seededRandom(9);
  const skin = mix(INK.lilac, INK.earth, 0.34), light = mix(skin, INK.cream, 0.38), dark = mix(skin, INK.night, 0.5);
  fillPath(ctx, oval(0, 2, 270, 20), 'rgb(27 32 70 / .3)');

  const leg = (lx, top, width, shade) => {
    const path = new Path2D(`M ${lx - width * 0.62} ${top} C ${lx - width * 0.6} -70 ${lx - width * 0.42} -50 ${lx - width * 0.52} -6 L ${lx + width * 0.5} -6 C ${lx + width * 0.42} -50 ${lx + width * 0.66} -70 ${lx + width * 0.66} ${top} Z`);
    paint(ctx, path, shade ? mix(skin, INK.night, 0.22) : skin, dark, [lx - width, top, width * 2, -top], { side: true });
    for (const toe of [-0.36, 0, 0.36]) fillPath(ctx, oval(lx + toe * width - 2, -7, width * 0.18, 8), mix(INK.cream, skin, 0.45));
    for (const crease of [-34, -46]) drawCurve(ctx, dark, 2.4, lx - width * 0.42, crease, lx, crease + 7, lx + width * 0.42, crease);
  };
  leg(-82, -120, 62, true);
  leg(196, -130, 64, true);
  leg(-142, -140, 70, false);
  leg(126, -150, 76, false);

  // The tail, then the body, which hangs over the tops of the legs
  drawCurve(ctx, dark, 9, 238, -232, 268, -180, 252, -118);
  for (const tip of [-6, 0, 6]) drawCurve(ctx, INK.bark, 3, 252, -122, 254 + tip, -108, 252 + tip, -92);
  const body = blob(-196, -150, -204, -252, -128, -306, -20, -288, 100, -312, 212, -290, 262, -190, 250, -96, 130, -82, -20, -66, -150, -88);
  paint(ctx, body, light, dark, [-200, -308, 458, 262]);
  ctx.save();
  ctx.clip(body);
  fillPath(ctx, blob(-120, -40, 0, -86, 150, -84, 250, -110, 240, -30, 0, -20), 'rgb(27 32 70 / .22)');
  for (let i = 0; i < 260; i++) {                  // small bumps on the shoulder and the hip
    const hip = i % 2, angle = random() * 6.28, reach = Math.sqrt(random());
    const px = (hip ? 168 : -96) + Math.cos(angle) * reach * (hip ? 66 : 58), py = (hip ? -178 : -190) + Math.sin(angle) * reach * 82;
    fillCircle(ctx, px + 1.4, py + 1.6, 3.8, mix(skin, INK.night, 0.42));
    fillCircle(ctx, px, py, 3.1, mix(skin, INK.cream, between(0.2, 0.5, random)));
  }
  ctx.restore();

  ctx.save();
  ctx.clip(body);
  const fold = (...points) => {
    drawCurve(ctx, dark, 7, ...points);
    drawCurve(ctx, light, 3, ...points.map((value, i) => value + (i % 2 ? 0 : 6)));
  };
  fold(-34, -290, 6, -190, -24, -60);              // behind the shoulder
  fold(88, -306, 62, -190, 96, -62);               // in front of the hip
  fold(-168, -286, -128, -210, -176, -128);        // round the neck
  fold(-150, -300, -96, -240, -48, -252);
  fold(98, -190, 170, -92, 250, -134);
  fold(-176, -120, -110, -92, -34, -112);
  fold(104, -122, 140, -104, 176, -116);
  ctx.restore();

  // The head hangs low, with a heavy jaw and one horn
  const ear = (ex, ey, turn, colour) => {
    fillPath(ctx, oval(ex, ey, 15, 31, turn), colour);
    fillPath(ctx, oval(ex - 2, ey + 3, 8, 21, turn), mix(INK.rose, INK.earth, 0.45));
  };
  ear(-226, -290, 0.25, dark);
  const head = blob(-160, -258, -232, -286, -292, -250, -336, -204, -392, -178, -404, -122, -376, -92, -318, -92, -268, -106, -214, -108, -164, -140);
  paint(ctx, head, light, mix(dark, skin, 0.25), [-402, -282, 240, 190]);
  ear(-206, -286, -0.3, mix(skin, INK.cream, 0.12));
  drawCurve(ctx, dark, 4, -402, -128, -366, -112, -330, -124);                              // mouth
  fillPath(ctx, oval(-386, -156, 6, 9, 0.4), dark);
  for (const [a, b, c, d, e, f] of [[-300, -232, -280, -206, -288, -176], [-262, -250, -226, -200, -258, -126], [-222, -262, -190, -200, -222, -126], [-352, -186, -340, -160, -346, -132]]) drawCurve(ctx, mix(dark, skin, 0.3), 3.4, a, b, c, d, e, f);
  paint(ctx, new Path2D('M -394 -170 C -398 -210 -404 -240 -390 -266 C -372 -236 -352 -218 -336 -200 C -350 -180 -374 -168 -394 -170 Z'), mix(INK.sand, INK.cream, 0.3), INK.bark, [-402, -266, 66, 100]);
  for (const ring of [0, 1, 2]) drawCurve(ctx, INK.bark, 2, -396 - ring, -184 - ring * 13, -372, -178 - ring * 16, -346 - ring * 9, -196 - ring * 10);
  fillPath(ctx, oval(-312, -190, 14, 9, -0.3), dark);                                       // eye
  fillCircle(ctx, -313, -190, 5.8, INK.bark);
  fillCircle(ctx, -315, -192, 2, INK.cream);
  drawCurve(ctx, light, 3, -328, -200, -314, -208, -298, -196);
  ctx.restore();
}

function drawEgret(ctx, x, y, size, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  for (const leg of [-3, 7]) drawLine(ctx, INK.bark, 3, leg, -30, leg + 2, 0, leg + 11, 1);
  paint(ctx, blob(-44, -28, -26, -58, 8, -70, 26, -50, 12, -28, -14, -24), '#ffffff', mix(INK.cream, INK.lilac, 0.4), [-42, -68, 66, 42]);
  drawCurve(ctx, INK.cream, 10, 14, -56, 44, -76, 22, -96);
  drawCurve(ctx, INK.cream, 10, 22, -96, 12, -110, 28, -116);
  fillOval(ctx, INK.cream, 29, -117, 10, 7.5);
  fillShape(ctx, INK.orange, 36, -121, 62, -113, 36, -112);
  fillCircle(ctx, 32, -119, 1.9, INK.bark);
  drawCurve(ctx, mix(INK.lilac, INK.cream, 0.4), 2.5, -34, -34, -12, -44, 6, -58);
  ctx.restore();
}

function drawButterfly(ctx, x, y, size, colour) {
  for (const side of [-1, 1]) {
    fillOval(ctx, mix(colour, INK.night, 0.2), x + side * 6 * size, y + 5 * size, 6 * size, 5 * size, side * 0.6);
    fillOval(ctx, colour, x + side * 8 * size, y - 4 * size, 9 * size, 6.5 * size, side * -0.6);
    fillCircle(ctx, x + side * 10 * size, y - 5 * size, 2.2 * size, INK.bark);
  }
  drawLine(ctx, INK.bark, 2.4 * size, x, y - 8 * size, x, y + 8 * size);
}

// ----- Bonus: the great stupa of Swayambhunath -----

function drawSwayambhunathPicture(ctx) {
  const random = seededRandom(83);
  paintSky(ctx, [mix(INK.blue, INK.night, 0.25), INK.blue, INK.sky, INK.blush, INK.cream], 600, random);
  for (const [x, y, size] of [[120, 236, 1.1], [880, 200, 1.2], [250, 92, 0.9], [735, 76, 1], [60, 392, 0.9], [946, 372, 1]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.sky, 0.5), random);
  drawPeaks(ctx, 506, 150, 165, INK.cream, INK.lilac, random, '#ffffff');
  drawMist(ctx, 430, 110, INK.cream, 0.7);
  drawPeaks(ctx, 575, 70, 120, mix(INK.moss, INK.sky, 0.45), mix(INK.pine, INK.lilac, 0.4), random);

  // The houses of the valley on both sides
  for (let row = 0; row < 5; row++) {
    for (let x = -20 + (row % 2) * 22; x < UNITS; x += between(38, 56, random)) {
      const haze = 0.42 - row * 0.09, wall = pick([INK.cream, INK.blush, INK.sand, INK.coral, INK.mint, INK.gold], random);
      drawHouse(ctx, x, 604 + row * 27, between(34, 48, random), between(24, 40, random), mix(wall, INK.cream, haze), mix(pick([INK.wine, INK.coral, INK.earth, INK.teal], random), INK.cream, haze));
    }
    drawMist(ctx, 575 + row * 27, 40, INK.cream, 0.25 - row * 0.05);
  }
  paint(ctx, landBelow(x => 712 + Math.sin(x / 60) * 5), INK.moss, INK.pine, [0, 705, UNITS, 120]);
  drawGrass(ctx, () => 735, 830, 420, [INK.leaf, INK.moss, INK.pine], random, 1.2);
  for (let i = 0; i < 44; i++) {
    const x = i % 2 ? between(-10, 250, random) : between(750, 1010, random);
    drawTree(ctx, x, between(690, 770, random), between(1.1, 1.9, random), pick([INK.moss, INK.pine, INK.leaf], random), random);
  }

  drawTopFlags(ctx, random);
  drawGreatStupa(ctx, 500, 800, random);
  drawVotiveShrine(ctx, 128, 838, 1.12);
  drawVotiveShrine(ctx, 872, 838, 1.12);
  drawVotiveShrine(ctx, 236, 822, 0.72);
  drawVotiveShrine(ctx, 764, 822, 0.72);
  drawTempleSquare(ctx, random);
}

// Strings of prayer flags run from the top of the spire to every side.
function drawTopFlags(ctx, random) {
  for (const [x, y, sag, size] of [[-30, 250, 40, 27], [1030, 250, 40, 27], [-30, 470, 70, 31], [1030, 470, 70, 31], [-20, 690, 90, 35], [1020, 690, 90, 35], [250, -30, 14, 23], [760, -30, 14, 23]]) {
    if (x < 500) drawFlagString(ctx, x, y, 496, 92, sag, size, random);
    else drawFlagString(ctx, 504, 92, x, y, sag, size, random);
  }
}

function drawGreatStupa(ctx, x, y, random) {
  ctx.save();
  ctx.translate(x, y);
  const white = mix(INK.cream, '#ffffff', 0.55), shade = mix(INK.lilac, INK.cream, 0.25);
  // The white dome, with saffron washed over it in arches
  const dome = new Path2D('M -322 0 C -336 -150 -232 -262 0 -262 C 232 -262 336 -150 322 0 Z');
  paint(ctx, dome, white, shade, [-326, -262, 652, 262], { side: true, amount: 1.4 });
  ctx.save();
  ctx.clip(dome);
  for (let ring = 0; ring < 3; ring++) {
    for (let i = -7; i <= 7; i++) {
      const ax = i * (46 - ring * 5) + (ring % 2) * 22, ay = -204 + ring * 62 + Math.abs(i) * (6 - ring);
      drawCurve(ctx, mix(INK.gold, INK.orange, ring * 0.35), 8 - ring, ax - 23, ay, ax, ay + 44, ax + 23, ay);
      fillCircle(ctx, ax - 23, ay, 5, INK.orange);
    }
  }
  ctx.restore();

  // A ring of prayer wheels and small golden shrines round the foot
  paintBox(ctx, INK.cream, mix(INK.sand, INK.plum, 0.25), -350, -26, 700, 48, { side: true });
  drawLine(ctx, INK.wine, 6, -350, -26, 350, -26);
  for (let i = 0; i < 25; i++) drawPrayerWheel(ctx, -328 + i * 27.3, 14);
  for (const [sx, size] of [[-212, 0.82], [0, 1.15], [212, 0.82]]) drawGoldShrine(ctx, sx, -24, size);

  // The golden box with the eyes that look in all directions
  paintBox(ctx, mix(INK.gold, INK.cream, 0.35), INK.orange, -92, -392, 184, 136, { side: true, amount: 1.3 });
  fillShape(ctx, mix(INK.orange, INK.wine, 0.4), 92, -392, 112, -404, 112, -262, 92, -256);
  for (const side of [-1, 1]) {
    fillPath(ctx, new Path2D(`M ${side * 10} -322 Q ${side * 42} -352 ${side * 82} -328 Q ${side * 48} -306 ${side * 10} -322 Z`), INK.cream);
    fillCircle(ctx, side * 44, -328, 12.5, INK.blue);
    fillCircle(ctx, side * 44, -329, 6.5, INK.night);
    fillCircle(ctx, side * 41, -332, 2.4, INK.cream);
    drawCurve(ctx, INK.night, 4.4, side * 8, -321, side * 42, -354, side * 85, -328);
    drawCurve(ctx, INK.wine, 7, side * 8, -350, side * 46, -384, side * 86, -352);
  }
  drawCurve(ctx, INK.wine, 4.5, -4, -318, 14, -296, 0, -286);
  drawCurve(ctx, INK.wine, 4.5, 0, -286, -14, -280, -8, -292);
  fillCircle(ctx, 0, -362, 6, INK.coral);
  fillBox(ctx, INK.wine, -98, -398, 212, 10, 3);
  for (let i = 0; i < 13; i++) fillCircle(ctx, -90 + i * 16, -393, 3.6, INK.gold);
  // Golden shield plates above the box
  for (const [px, width] of [[-52, 60], [52, 60], [0, 86]]) {
    paint(ctx, new Path2D(`M ${px - width / 2} -396 L ${px - width / 2} -424 Q ${px - width / 4} -440 ${px} -468 Q ${px + width / 4} -440 ${px + width / 2} -424 L ${px + width / 2} -396 Z`), INK.cream, INK.orange, [px - width / 2, -468, width, 72]);
    fillCircle(ctx, px, -420, 10, INK.wine);
    fillCircle(ctx, px, -420, 5, INK.gold);
  }
  // Thirteen rings, the thirteen steps to wisdom
  for (let ring = 0; ring < 13; ring++) {
    const half = 54 - ring * 3, top = -452 - ring * 15;
    paint(ctx, oval(0, top, half, 9.5), mix(INK.gold, INK.cream, 0.45), INK.earth, [-half, top - 10, half * 2, 20], { side: true });
    drawCurve(ctx, mix(INK.earth, INK.wine, 0.4), 2.4, -half + 2, top + 5, 0, top + 14, half - 2, top + 5);
  }
  paint(ctx, new Path2D('M -46 -640 Q 0 -664 46 -640 L 40 -622 Q 0 -636 -40 -622 Z'), INK.gold, INK.orange, [-46, -660, 92, 40]);
  for (let i = -4; i <= 4; i++) drawLine(ctx, INK.coral, 4, i * 9.5, -628, i * 9.5, -613);
  fillPath(ctx, new Path2D('M -20 -652 Q -5 -668 0 -704 Q 5 -668 20 -652 Z'), INK.gold);
  fillCircle(ctx, 0, -706, 6, INK.cream);
  ctx.restore();
}

function drawPrayerWheel(ctx, x, y) {
  fillBox(ctx, INK.bark, x - 11, y - 31, 22, 34, 2);
  paintBox(ctx, mix(INK.gold, INK.cream, 0.4), INK.earth, x - 7.5, y - 27, 15, 26, { side: true });
  for (const line of [-21, -14, -7]) drawLine(ctx, INK.wine, 2, x - 6, y + line, x + 6, y + line);
}

function drawGoldShrine(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  paintBox(ctx, INK.gold, mix(INK.orange, INK.wine, 0.35), -40, -92, 80, 92, { side: true });
  fillPath(ctx, new Path2D('M -24 0 L -24 -48 Q 0 -84 24 -48 L 24 0 Z'), INK.wine);
  fillPath(ctx, blob(-15, -4, -12, -30, 0, -38, 12, -30, 15, -4), INK.gold);                // a seated Buddha
  fillCircle(ctx, 0, -42, 7, INK.gold);
  fillOval(ctx, INK.orange, 0, -5, 19, 5);
  drawCurve(ctx, INK.cream, 3, -24, -48, 0, -86, 24, -48);
  for (const [top, half] of [[-92, 58], [-116, 40]]) {
    paint(ctx, new Path2D(`M ${-half} ${top + 5} Q ${-half * 0.6} ${top - 4} ${-half * 0.45} ${top - 24} L ${half * 0.45} ${top - 24} Q ${half * 0.6} ${top - 4} ${half} ${top + 5} Z`), INK.cream, INK.orange, [-half, top - 24, half * 2, 30]);
    for (let i = -4; i <= 4; i++) drawLine(ctx, INK.earth, 1.8, i * half * 0.1, top - 22, i * half * 0.2, top + 1);
  }
  fillPath(ctx, new Path2D('M -8 -138 Q -2 -146 0 -164 Q 2 -146 8 -138 Z'), INK.gold);
  ctx.restore();
}

// The small stone stupas that pilgrims have left over the centuries.
function drawVotiveShrine(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const stone = mix(INK.lilac, INK.sand, 0.5), dark = mix(stone, INK.night, 0.45);
  for (let step = 0; step < 4; step++) paintBox(ctx, mix(stone, INK.cream, 0.35), dark, -58 + step * 7, -16 - step * 15, 116 - step * 14, 15, { side: true });
  paintBox(ctx, mix(stone, INK.cream, 0.25), dark, -32, -112, 64, 52, { side: true });
  fillPath(ctx, new Path2D('M -13 -62 L -13 -88 Q 0 -106 13 -88 L 13 -62 Z'), dark);
  fillPath(ctx, blob(-9, -63, -6, -80, 0, -90, 6, -80, 9, -63), INK.gold);
  paint(ctx, new Path2D('M -40 -112 C -44 -168 44 -168 40 -112 Z'), mix(stone, INK.cream, 0.45), dark, [-42, -156, 84, 44], { side: true });
  paintBox(ctx, mix(stone, INK.cream, 0.2), dark, -13, -170, 26, 18);
  for (let ring = 0; ring < 7; ring++) fillBox(ctx, ring % 2 ? dark : mix(stone, INK.cream, 0.3), -11 + ring * 1.4, -177 - ring * 7, 22 - ring * 2.8, 7, 2);
  for (const [px, py] of [[-40, -12], [-20, -44], [30, -28], [16, -60], [44, -10]]) fillOval(ctx, INK.moss, px, py, 10, 3.5);
  for (let i = -3; i <= 3; i++) fillCircle(ctx, i * 9, -114 + (9 - i * i) * 1.7, 4, i % 2 ? INK.orange : INK.gold);
  ctx.restore();
}

function drawTempleSquare(ctx, random) {
  paintBox(ctx, mix(INK.sand, INK.blush, 0.4), mix(INK.earth, INK.lilac, 0.45), 0, 822, UNITS, 180);
  for (let row = 0, y = 830; y < 1005; row++, y += 9 + row * 2.4) {                         // paving stones
    const width = 32 + row * 6;
    for (let x = -width * random(); x < UNITS; x += width) {
      const stone = mix(pick([INK.sand, INK.blush, INK.lilac, INK.cream, INK.earth], random), INK.sand, 0.45);
      fillBox(ctx, stone, x + 1.5, y, width - 3, 7 + row * 2.4, 2);
      drawLine(ctx, mix(stone, INK.cream, 0.5), 1.4, x + 4, y + 2, x + width * 0.6, y + 2);
    }
  }
  // Butter lamps in rows
  for (const [lx, ly] of [[388, 868], [612, 868]]) {
    fillBox(ctx, INK.bark, lx - 66, ly - 8, 132, 10, 2);
    for (let i = 0; i < 9; i++) {
      const x = lx - 56 + i * 14;
      drawGlow(ctx, x, ly - 24, 17, INK.gold, 0.6);
      fillPath(ctx, blob(x - 6, ly - 15, x + 6, ly - 15, x + 3, ly - 7, x - 3, ly - 7), INK.gold);
      fillPath(ctx, new Path2D(`M ${x - 3} ${ly - 16} Q ${x} ${ly - 32} ${x + 3} ${ly - 16} Z`), INK.coral);
    }
  }
  // The great thunderbolt (vajra) on its stone drum
  paint(ctx, blob(446, 938, 450, 896, 550, 896, 554, 938, 500, 948), mix(INK.lilac, INK.cream, 0.3), INK.plum, [446, 896, 108, 50]);
  for (let i = 0; i < 9; i++) fillCircle(ctx, 458 + i * 10.5, 928, 3.4, INK.gold);
  for (const side of [-1, 1]) {
    for (const bend of [-17, 0, 17]) drawCurve(ctx, bend ? INK.orange : INK.gold, 7, 500 + side * 9, 886, 500 + side * 32, 886 + bend * 1.7, 500 + side * 54, 886);
    fillCircle(ctx, 500 + side * 55, 886, 5, INK.gold);
  }
  fillCircle(ctx, 500, 886, 11, INK.gold);

  const looks = [
    { skin: SKINS[1], hair: INK.bark, top: INK.wine, bottom: INK.wine, skirt: true }, { skin: SKINS[2], hair: INK.bark, top: INK.orange, bottom: INK.wine, skirt: true },
    { skin: SKINS[1], hair: INK.bark, top: INK.teal, bottom: INK.night, hat: INK.coral }, { skin: SKINS[0], hair: INK.earth, top: INK.gold, bottom: INK.blue, pack: INK.coral },
    { skin: SKINS[2], hair: INK.bark, top: INK.rose, bottom: INK.plum, skirt: true, basket: true },
  ];
  for (const [x, y, size, look, facing] of [[322, 912, 0.72, 0, 1], [292, 924, 0.76, 1, 1], [690, 914, 0.74, 2, -1], [738, 940, 0.9, 3, -1], [208, 962, 0.98, 4, 1]]) {
    fillOval(ctx, 'rgb(27 32 70 / .25)', x + 6, y, 24 * size, 6 * size);
    drawPerson(ctx, x, y, size, looks[look], facing);
  }
  drawMonkey(ctx, 92, 942, 1.05, 1);
  drawMonkey(ctx, 142, 958, 0.72, -1);
  drawMonkey(ctx, 908, 936, 1, -1);
  drawMonkey(ctx, 236, 722, 0.5, 1);
  drawFox(ctx, 822, 862, 0.5, -1);
  for (let i = 0; i < 22; i++) drawPigeon(ctx, between(330, 900, random), between(954, 992, random), random() < 0.5 ? 1 : -1);
  for (const [x, y] of [[180, 330], [215, 312], [800, 318], [846, 300], [770, 452], [250, 470]]) drawBird(ctx, x, y, 12, INK.night);
  for (const bx of [28, 972]) {
    for (let i = 0; i < 9; i++) drawSprig(ctx, bx + between(-44, 44, random), 1012, between(50, 96, random), between(-0.4, 0.4, random), pick([INK.moss, INK.pine], random), random);
    for (let i = 0; i < 18; i++) drawFlower(ctx, bx + between(-48, 48, random), between(944, 994, random), between(8, 12, random), pick([INK.orange, INK.gold, INK.coral], random), random);
  }
}

// The monkeys that give the hill its other name
function drawMonkey(ctx, x, y, size, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  const fur = mix(INK.earth, INK.sand, 0.4), dark = mix(INK.earth, INK.bark, 0.4), face = mix(INK.rose, INK.blush, 0.5);
  drawCurve(ctx, dark, 6, -20, -6, -58, 4, -52, -34);
  paint(ctx, blob(-28, 2, -26, -34, -8, -56, 14, -48, 20, -18, 20, 2), fur, dark, [-28, -54, 48, 56]);
  drawCurve(ctx, dark, 9, -4, -6, 22, -30, 24, -2);
  drawCurve(ctx, fur, 8, 6, -42, 28, -34, 26, -16);
  fillCircle(ctx, -7, -66, 5.5, face);
  fillCircle(ctx, 6, -66, 16, fur);
  fillPath(ctx, blob(2, -72, 18, -74, 23, -60, 14, -51, 4, -56), face);
  fillCircle(ctx, 10, -66, 2, INK.bark);
  fillCircle(ctx, 17, -66, 2, INK.bark);
  drawCurve(ctx, INK.bark, 1.6, 11, -57, 15, -55, 19, -58);
  fillCircle(ctx, 28, -16, 5.5, INK.gold);
  ctx.restore();
}

// ----- Bonus: rice terraces -----

function drawRiceTerracePicture(ctx) {
  const random = seededRandom(47);
  paintSky(ctx, [INK.blue, INK.sky, mix(INK.sky, INK.cream, 0.55), INK.cream], 380, random);
  for (const [x, y, size] of [[190, 104, 1.15], [520, 70, 0.95], [842, 128, 1.25], [385, 182, 0.7]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.sky, 0.6), random);
  drawPeaks(ctx, 262, 128, 140, INK.cream, INK.lilac, random, '#ffffff');
  drawMist(ctx, 220, 90, INK.cream, 0.7);
  drawPeaks(ctx, 318, 80, 130, mix(INK.moss, INK.sky, 0.5), mix(INK.pine, INK.sky, 0.45), random);
  paint(ctx, landBelow(x => 322 + Math.sin(x / 80) * 6), mix(INK.moss, INK.sky, 0.4), mix(INK.leaf, INK.sky, 0.3), [0, 315, UNITS, 120]);
  drawMist(ctx, 268, 90, INK.cream, 0.6);
  for (let i = 0; i < 60; i++) drawFir(ctx, random() * UNITS, between(336, 352, random), between(0.4, 0.62, random), mix(INK.pine, INK.sky, 0.35));

  // Three slopes. Every terrace is one step of its slope, and steps get wider
  // towards the viewer.
  drawRiceSlope(ctx, x => 330 + 46 * Math.sin(x / 210 + 0.4), { steps: 21, height: 12, grow: 0.7, bend: 34, haze: 0.34, end: 760 }, random);
  for (let i = 0; i < 34; i++) {
    const x = random() * UNITS;
    drawTree(ctx, x, 334 + 46 * Math.sin(x / 210 + 0.4) + between(-2, 18, random), between(0.45, 0.8, random), mix(pick([INK.moss, INK.pine, INK.leaf], random), INK.sky, 0.25), random);
  }
  for (const [x, y, size] of [[150, 420, 0.5], [206, 428, 0.45], [640, 372, 0.42], [694, 380, 0.46], [905, 426, 0.5]]) drawHillHouse(ctx, x, y, size);
  drawMist(ctx, 410, 70, INK.cream, 0.4);

  drawRiceSlope(ctx, x => 486 + (x - 300) * 0.1 + 48 * Math.sin(x / 165 + 2.6), { steps: 13, height: 17, grow: 1.2, bend: 52, haze: 0.14, end: 800 }, random);
  for (const [x, y, size, kind] of [[60, 500, 1.2, 0], [118, 508, 1, 1], [446, 446, 0.95, 1], [482, 452, 1.15, 0], [820, 566, 1.25, 0], [880, 582, 1.1, 1], [945, 588, 1.35, 0], [600, 474, 1, 0]]) {
    if (kind) drawBanana(ctx, x, y, size, random); else drawTree(ctx, x, y, size, pick([INK.moss, INK.leaf], random), random);
  }
  drawHillHouse(ctx, 268, 520, 0.95);
  drawHillHouse(ctx, 372, 492, 0.78);
  drawHillHouse(ctx, 720, 566, 0.92);
  drawFarmer(ctx, 540, 612, 0.5, INK.coral, 1);
  drawFarmer(ctx, 590, 620, 0.5, INK.gold, 1);
  drawFarmer(ctx, 178, 640, 0.52, INK.rose, -1);

  drawRiceSlope(ctx, x => 722 - (x - 500) * 0.07 + 44 * Math.sin(x / 190 + 5.1), { steps: 9, height: 30, grow: 2.6, bend: 62, haze: 0, end: 1010 }, random);
  drawHillHouse(ctx, 838, 760, 1.6);
  drawBanana(ctx, 952, 774, 1.9, random);
  drawBanana(ctx, 720, 744, 1.5, random);
  drawTree(ctx, 60, 742, 2.1, INK.moss, random);
  drawTree(ctx, 990, 760, 1.9, INK.leaf, random);
  drawBuffalo(ctx, 300, 850, 0.92);
  drawFarmer(ctx, 424, 848, 0.92, INK.teal, -1, true);
  drawFarmer(ctx, 604, 868, 0.96, INK.coral, 1);
  drawFarmer(ctx, 690, 880, 0.98, INK.plum, 1);
  drawEgret(ctx, 158, 868, 0.62, 1);
  drawEgret(ctx, 498, 920, 0.7, -1);
  drawFox(ctx, 902, 826, 0.62, -1);

  for (const [bx, colours] of [[70, [INK.gold, INK.orange]], [930, [INK.rose, INK.coral, INK.cream]], [330, [INK.cream, INK.lilac]]]) {
    for (let i = 0; i < 17; i++) drawSprig(ctx, bx + between(-90, 90, random), 1012, between(46, 112, random), between(-0.5, 0.5, random), pick([INK.pine, INK.moss, INK.leaf], random), random);
    for (let i = 0; i < 22; i++) drawFlower(ctx, bx + between(-88, 88, random), 992 - random() * 50, between(8, 14, random), pick(colours, random), random);
  }
  for (const [x, y, size] of [[430, 232, 12], [470, 218, 10], [700, 210, 11]]) drawBird(ctx, x, y, size, mix(INK.night, INK.blue, 0.4));
}

/* One hillside of curved fields. Each terrace has a flat field (young rice or
   water), a bright rim of grass, and an earth wall down to the next one. */
function drawRiceSlope(ctx, ridge, { steps, height, grow, bend, haze, end }, random) {
  let drop = 0;
  for (let step = 0; step < steps; step++) {
    const size = height + step * grow, from = drop, turn = step * 0.23, part = step / steps;
    const line = x => ridge(x) + from + Math.sin(x / 118 + turn) * bend * part + Math.sin(x / 47 + step * 1.7) * size * 0.16;
    const top = Math.min(...Array.from({ length: 51 }, (_, i) => line(i * 20))), bottom = Math.max(...Array.from({ length: 51 }, (_, i) => line(i * 20)));
    const far = colour => mix(colour, INK.sky, haze);
    const area = landBelow(line), box = [0, top, UNITS, bottom - top + size * 1.6];
    const green = pick([INK.leaf, mix(INK.leaf, INK.gold, 0.35), INK.moss, mix(INK.leaf, INK.mint, 0.4)], random);
    paint(ctx, area, far(mix(green, INK.gold, 0.18)), far(mix(green, INK.moss, 0.35)), box, { amount: 0.3 });
    ctx.save();
    ctx.clip(area);
    // Stretches of the terrace are flooded and mirror the sky
    for (let x = between(-80, 160, random); x < UNITS; x += between(300, 520, random)) {
      const long = between(150, 270, random);
      const pool = new Path2D();
      for (let px = x; px <= x + long; px += 8) pool.lineTo(px, line(px) + size * 0.1);
      for (let px = x + long; px >= x; px -= 8) pool.lineTo(px, line(px) + size * 0.8);
      paint(ctx, pool, far(mix(INK.sky, INK.cream, 0.55)), far(mix(INK.sky, INK.blue, 0.35)), [x, line(x) - bend * 0.3, long, size + bend * 0.6], { amount: 0.4 });
      for (let i = 0; i < 7; i++) {
        const px = x + random() * long * 0.8, py = line(px) + size * between(0.2, 0.55, random);
        drawCurve(ctx, far(pick([INK.cream, INK.blue, INK.mint], random)), 1 + size * 0.03, px, py, px + 10, py - 2, px + 22, py);
      }
    }
    // Rows of rice plants
    for (let row = 0; row < 3; row++) {
      for (let x = random() * 10; x < UNITS; x += between(7, 11, random) * (0.6 + size / 34)) {
        const y = line(x) + size * (0.26 + row * 0.19), tall = size * 0.23, colour = far(mix(green, pick([INK.pine, INK.gold, INK.cream, INK.moss], random), 0.42));
        const plant = new Path2D(`M ${x} ${y} L ${x - tall * 0.45} ${y - tall} M ${x} ${y} L ${x} ${y - tall * 1.2} M ${x} ${y} L ${x + tall * 0.45} ${y - tall}`);
        ctx.strokeStyle = colour;
        ctx.lineWidth = 0.8 + size * 0.035;
        ctx.stroke(plant);
      }
    }
    ctx.restore();
    // The earth wall above the field, and the grass on its rim
    const along = Array.from({ length: 101 }, (_, i) => [i * 10, line(i * 10)]);
    drawLine(ctx, far(mix(INK.earth, INK.moss, 0.45)), size * 0.2, ...along.flat());
    drawLine(ctx, far(mix(INK.leaf, INK.cream, 0.5)), size * 0.08, ...along.map(([x, y]) => [x, y - size * 0.1]).flat());
    drop += size;
    if (ridge(500) + drop > end) break;
  }
}

// A farmhouse of the hills: red clay below, white above, under a thatched roof.
function drawHillHouse(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  fillOval(ctx, 'rgb(27 32 70 / .22)', 8, 2, 72, 9);
  paintBox(ctx, INK.cream, mix(INK.cream, INK.blush, 0.6), -50, -66, 72, 38);
  paintBox(ctx, mix(INK.orange, INK.earth, 0.3), mix(INK.earth, INK.wine, 0.3), -50, -30, 72, 32);
  paintBox(ctx, mix(INK.cream, INK.plum, 0.32), mix(INK.cream, INK.plum, 0.48), 22, -66, 32, 38);
  paintBox(ctx, mix(INK.earth, INK.plum, 0.4), INK.bark, 22, -30, 32, 32);
  paint(ctx, new Path2D('M -64 -56 L -40 -100 L 26 -100 L 34 -56 Z'), INK.sand, INK.earth, [-64, -100, 98, 44]);
  paint(ctx, new Path2D('M 26 -100 L 64 -54 L 34 -56 Z'), mix(INK.earth, INK.sand, 0.25), INK.bark, [26, -100, 38, 46]);
  for (let i = 0; i < 13; i++) drawLine(ctx, i % 2 ? mix(INK.sand, INK.cream, 0.4) : INK.earth, 1.8, -38 + i * 5.2, -98, -60 + i * 7.6, -58);
  drawLine(ctx, INK.bark, 3, -40, -100, 26, -100);
  for (const wx of [-40, -14, 6]) {
    fillBox(ctx, INK.bark, wx, -52, 12, 15, 1);
    fillBox(ctx, INK.blue, wx + 2, -50, 8, 11);
    drawLine(ctx, INK.cream, 1.4, wx + 6, -50, wx + 6, -39);
  }
  fillBox(ctx, INK.bark, -22, -24, 17, 26, 1);
  fillBox(ctx, INK.teal, -20, -22, 13, 24);
  for (let i = 0; i < 6; i++) drawLine(ctx, INK.gold, 4.5, -46 + i * 4.4, -28, -46 + i * 4.4, -14);          // corn hung up to dry
  drawLine(ctx, INK.bark, 2.5, 6, -30, 6, 2);
  fillCircle(ctx, 14, -5, 6, mix(INK.earth, INK.coral, 0.4));
  ctx.restore();
}

function drawBanana(ctx, x, y, size, random) {
  drawLine(ctx, mix(INK.leaf, INK.sand, 0.45), 6 * size, x, y, x + 2 * size, y - 34 * size);
  for (let i = 0; i < 7; i++) {
    const angle = -2.7 + i * 0.38, reach = between(26, 34, random) * size, tx = x + Math.cos(angle) * reach, ty = y - 38 * size + Math.sin(angle) * reach * 0.8;
    const colour = i % 2 ? INK.leaf : INK.moss, bx = (x + tx) / 2, by = (y - 34 * size + ty) / 2 - 8 * size;
    fillPath(ctx, new Path2D(`M ${x} ${y - 34 * size} Q ${bx - 7 * size} ${by - 7 * size} ${tx} ${ty} Q ${bx + 7 * size} ${by + 9 * size} ${x} ${y - 34 * size} Z`), colour);
    drawCurve(ctx, mix(colour, INK.gold, 0.5), 1.4 * size, x, y - 34 * size, bx, by, tx, ty);
  }
}

// Someone planting rice, bent forward, or driving the buffalo with a stick.
function drawFarmer(ctx, x, y, size, colour, facing, standing = false) {
  if (standing) {
    drawPerson(ctx, x, y, size, { skin: SKINS[2], hair: INK.bark, top: colour, bottom: INK.earth, hat: INK.sand }, facing);
    drawLine(ctx, INK.bark, 3 * size, x + facing * 18 * size, y - 50 * size, x + facing * 62 * size, y - 88 * size);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size * facing, size);
  drawLine(ctx, SKINS[2], 7, -12, -26, -13, 0);
  drawLine(ctx, mix(SKINS[2], INK.night, 0.25), 7, -2, -26, 0, 0);
  fillPath(ctx, blob(-24, -58, -2, -62, 8, -38, 4, -20, -20, -18, -26, -36), mix(colour, INK.plum, 0.4));
  paint(ctx, blob(-22, -62, 4, -72, 34, -66, 36, -50, 10, -44, -16, -46), mix(colour, INK.cream, 0.15), mix(colour, INK.night, 0.25), [-22, -70, 58, 26]);
  drawLine(ctx, SKINS[2], 6, 26, -54, 32, -30, 36, -12);
  for (const blade of [-7, 0, 7]) drawLine(ctx, INK.leaf, 3, 36, -4, 36 + blade, -26);
  fillCircle(ctx, 42, -60, 9, SKINS[2]);
  fillPath(ctx, blob(24, -62, 40, -84, 62, -58, 44, -60), INK.sand);
  drawCurve(ctx, INK.earth, 2, 28, -63, 42, -66, 58, -59);
  ctx.restore();
}

function drawBuffalo(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const hide = mix(INK.night, INK.earth, 0.45), light = mix(hide, INK.lilac, 0.35);
  for (const leg of [-56, -38, 34, 50]) drawLine(ctx, mix(hide, INK.night, 0.3), 13, leg, -42, leg, -2);
  drawCurve(ctx, hide, 5, 72, -84, 92, -60, 82, -28);
  paint(ctx, blob(-82, -50, -80, -96, -40, -104, 30, -104, 78, -92, 80, -50, 30, -32, -46, -32), light, hide, [-82, -104, 162, 72]);
  paint(ctx, blob(-74, -88, -104, -104, -128, -84, -140, -56, -126, -44, -100, -54, -78, -56), light, hide, [-140, -102, 66, 60]);
  drawCurve(ctx, INK.sand, 8, -98, -100, -74, -128, -46, -114);
  drawCurve(ctx, INK.sand, 8, -110, -98, -128, -126, -98, -136);
  fillOval(ctx, hide, -84, -88, 15, 6, 0.5);
  fillCircle(ctx, -114, -80, 3, INK.cream);
  fillCircle(ctx, -114, -80, 1.6, INK.bark);
  drawLine(ctx, INK.earth, 6, -62, -112, -58, -44);
  drawLine(ctx, INK.sand, 5, -58, -78, 96, -30, 150, -44);                                  // the wooden plough
  fillShape(ctx, INK.earth, 88, -36, 104, -30, 92, 0);
  for (const [px, across] of [[-48, 24], [42, 28]]) drawCurve(ctx, INK.cream, 3, px - across, 2, px, 8, px + across, 2);
  ctx.restore();
}

// ----- Bonus: the danphe, the national bird of Nepal -----

function drawDanphePicture(ctx) {
  const random = seededRandom(29);
  paintSky(ctx, [mix(INK.blue, INK.lilac, 0.35), INK.sky, INK.blush, INK.cream], 640, random);
  for (const [x, y, size] of [[150, 120, 1.1], [900, 110, 1.2], [420, 70, 0.8], [905, 330, 0.8]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.sky, 0.5), random);
  drawGreatPeak(ctx, 846, 226, 330, 690, random);
  drawGreatPeak(ctx, 175, 232, 330, 690, random);
  drawGreatPeak(ctx, 490, 300, 260, 690, random);
  drawMist(ctx, 520, 150, INK.cream, 0.75);
  drawPeaks(ctx, 640, 90, 120, mix(INK.moss, INK.sky, 0.4), mix(INK.pine, INK.lilac, 0.35), random);
  for (const [y, size, haze] of [[694, 1.5, 0.3], [742, 2.2, 0.12]]) {
    paint(ctx, landBelow(() => y - 14), mix(INK.leaf, INK.sky, haze), mix(INK.moss, INK.sky, haze), [0, y - 14, UNITS, 90]);
    for (let x = -10; x < UNITS + 20; x += between(24, 42, random) * size * 0.8) drawFir(ctx, x, y + between(-6, 12, random), size * between(0.8, 1.2, random), mix(pick([INK.pine, INK.moss], random), INK.sky, haze));
    drawMist(ctx, y - 50, 90, INK.cream, 0.34);
  }

  const line = x => 772 + Math.sin(x / 150 + 2) * 16;
  paint(ctx, landBelow(line), INK.leaf, INK.moss, [0, 755, UNITS, 245]);
  drawGrass(ctx, line, 1010, 1300, [INK.moss, INK.leaf, INK.pine, mix(INK.leaf, INK.gold, 0.5)], random, 1.2);
  drawFox(ctx, 66, 872, 0.72, 1);
  drawMossyRock(ctx, random);
  drawRhododendron(ctx, -20, 520, 0.55, random);
  drawRhododendron(ctx, 1015, 640, Math.PI - 0.5, random);
  drawDanpheHen(ctx, 846, 904, 1.02);
  drawDanphe(ctx, random);

  for (const [bx, colours] of [[70, [INK.lilac, INK.cream, INK.rose]], [300, [INK.gold, INK.cream]], [930, [INK.coral, INK.gold, INK.cream]], [700, [INK.lilac, INK.blue]]]) {
    for (let i = 0; i < 13; i++) drawSprig(ctx, bx + between(-90, 90, random), 1012, between(40, 90, random), between(-0.5, 0.5, random), pick([INK.pine, INK.moss, INK.leaf], random), random);
    for (let i = 0; i < 24; i++) drawFlower(ctx, bx + between(-95, 95, random), 994 - random() * 56, between(8, 14, random), pick(colours, random), random);
  }
  drawButterfly(ctx, 212, 706, 1.3, INK.gold);
  drawButterfly(ctx, 842, 596, 1.1, INK.cream);
}

function drawMossyRock(ctx, random) {
  const rock = blob(300, 1010, 318, 890, 390, 822, 520, 796, 640, 806, 732, 868, 770, 1010);
  paint(ctx, rock, mix(INK.lilac, INK.cream, 0.4), mix(INK.plum, INK.earth, 0.35), [300, 800, 470, 210], { amount: 1.3 });
  ctx.save();
  ctx.clip(rock);
  for (const [x1, y1, x2, y2, x3, y3] of [[420, 830, 452, 900, 410, 1000], [560, 806, 540, 890, 590, 960], [680, 840, 650, 910, 700, 1000]]) {
    drawCurve(ctx, mix(INK.plum, INK.bark, 0.4), 5, x1, y1, x2, y2, x3, y3);
    drawCurve(ctx, mix(INK.lilac, INK.cream, 0.5), 2.4, x1 + 5, y1, x2 + 5, y2, x3 + 5, y3);
  }
  for (let i = 0; i < 260; i++) {                  // moss and lichen
    const x = between(300, 770, random), y = 806 + Math.abs(x - 535) * 0.34 + random() ** 2 * 80;
    fillOval(ctx, pick([INK.moss, INK.leaf, INK.pine, mix(INK.leaf, INK.gold, 0.5)], random), x, y, between(5, 13, random), between(3, 7, random), random());
  }
  for (let i = 0; i < 26; i++) fillOval(ctx, mix(pick([INK.gold, INK.cream, INK.mint], random), INK.lilac, 0.3), between(330, 750, random), between(880, 995, random), between(6, 15, random), between(4, 9, random));
  ctx.restore();
}

// A branch of rhododendron with leaves in rosettes and round red flowers.
function drawRhododendron(ctx, x, y, angle, random) {
  ctx.save();
  ctx.translate(x, y);
  if (Math.cos(angle) < 0) ctx.scale(-1, 1);
  const tips = [[118, -92], [212, -26], [172, 72], [66, -168], [60, 120], [262, 60], [20, -30]];
  for (const [tx, ty] of tips) drawCurve(ctx, INK.bark, 9, -40, 30, tx * 0.5, ty * 0.3 + 14, tx, ty);
  for (const [i, [tx, ty]] of tips.entries()) {
    for (let leaf = 0; leaf < 11; leaf++) {
      const turn = leaf / 11 * 6.28 + i, lx = tx + Math.cos(turn) * 38, ly = ty + Math.sin(turn) * 32;
      fillOval(ctx, pick([INK.moss, INK.pine, INK.leaf], random), lx, ly, 27, 9, turn);
      drawLine(ctx, mix(INK.leaf, INK.cream, 0.3), 1.8, tx + Math.cos(turn) * 16, ty + Math.sin(turn) * 14, tx + Math.cos(turn) * 58, ty + Math.sin(turn) * 49);
    }
    for (let bloom = 0; bloom < 12; bloom++) {
      const turn = bloom * 2.4, reach = Math.sqrt(bloom / 12) * 30, fx = tx + Math.cos(turn) * reach, fy = ty + Math.sin(turn) * reach * 0.85 - 4;
      const red = mix(pick([INK.coral, INK.wine, INK.rose], random), INK.coral, 0.35);
      for (let petal = 0; petal < 5; petal++) fillCircle(ctx, fx + Math.cos(petal * 1.257 + bloom) * 6.5, fy + Math.sin(petal * 1.257 + bloom) * 6.5, 6.4, petal < 3 ? red : mix(red, INK.cream, 0.22));
      fillCircle(ctx, fx, fy, 3.2, INK.gold);
    }
  }
  ctx.restore();
}

/* Cover a shape with rows of overlapping feathers. The rows start at the tail
   end and climb towards the head, so each row lies over the one before.
   from and to: the middle of the first and the last row. */
function coverWithFeathers(ctx, shape, [x1, y1], [x2, y2], { width, size, colours, edge, random }) {
  const length = Math.hypot(x2 - x1, y2 - y1), turn = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.clip(shape);
  ctx.translate(x1, y1);
  ctx.rotate(turn);
  for (let row = 0, along = 0; along < length + size; row++, along += size * 0.52) {
    for (let across = -width + (row % 2) * size * 0.42; across < width; across += size * 0.84) {
      const colour = mix(colourAt(colours, along / length + across / width * 0.12), random() < 0.5 ? INK.cream : INK.night, between(0, 0.13, random));
      fillOval(ctx, edge, along, across, size * 0.86, size * 0.52);
      fillOval(ctx, colour, along + size * 0.1, across, size * 0.82, size * 0.44);
      fillOval(ctx, mix(colour, INK.cream, 0.32), along + size * 0.04, across - size * 0.17, size * 0.52, size * 0.09);
      drawLine(ctx, mix(colour, INK.night, 0.35), 1.2, along - size * 0.62, across, along + size * 0.4, across);
    }
  }
  ctx.restore();
}

function drawDanphe(ctx, random) {
  // Tail: copper feathers in a fan
  for (let i = 0; i < 11; i++) {
    const spread = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.062;
    ctx.save();
    ctx.translate(338, 634);
    ctx.rotate(2.62 + spread);
    paint(ctx, blob(-10, -20, 150, -30, 262, -34, 286, 0, 262, 34, 150, 30, -10, 20), mix(INK.orange, INK.gold, 0.25), mix(INK.earth, INK.coral, 0.4), [0, -34, 290, 68]);
    drawLine(ctx, INK.bark, 2.4, 0, 0, 276, 0);
    for (let bar = 60; bar < 270; bar += 24) drawCurve(ctx, mix(INK.earth, INK.bark, 0.5), 3, bar, -24, bar + 13, 0, bar, 24);
    drawCurve(ctx, INK.cream, 4, 262, -24, 290, 0, 262, 24);
    ctx.restore();
  }
  // Legs
  for (const [lx, foot] of [[520, 516], [596, 606]]) {
    drawLine(ctx, INK.earth, 15, lx, 700, foot, 806);
    drawLine(ctx, INK.sand, 6, lx - 3, 704, foot - 3, 804);
    for (const [tx, ty] of [[-28, 14], [4, 22], [36, 12]]) drawCurve(ctx, INK.earth, 9, foot, 804, foot + tx * 0.6, 802, foot + tx, 804 + ty);
    for (let scale = 0; scale < 6; scale++) drawLine(ctx, INK.bark, 1.8, lx - 7, 734 + scale * 12, lx + 6, 732 + scale * 12);
  }
  // The dark belly, then the white rump, the back and the wing
  const belly = blob(330, 640, 420, 480, 610, 400, 728, 430, 752, 560, 676, 690, 540, 750, 400, 726);
  paint(ctx, belly, mix(INK.night, INK.plum, 0.35), mix(INK.night, INK.bark, 0.5), [340, 410, 400, 330]);
  coverWithFeathers(ctx, belly, [390, 700], [740, 470], { width: 190, size: 38, colours: [INK.bark, mix(INK.night, INK.bark, 0.4), mix(INK.night, INK.plum, 0.5), mix(INK.teal, INK.night, 0.6)], edge: mix(INK.night, '#000000', 0.35), random });
  const rump = blob(292, 652, 322, 562, 414, 512, 452, 580, 400, 668, 330, 690);
  coverWithFeathers(ctx, rump, [300, 680], [450, 540], { width: 100, size: 30, colours: [mix(INK.cream, INK.blush, 0.4), '#ffffff', INK.cream], edge: mix(INK.lilac, INK.cream, 0.3), random });
  const back = blob(352, 588, 402, 470, 500, 396, 604, 352, 690, 396, 668, 470, 560, 560, 430, 620);
  coverWithFeathers(ctx, back, [360, 610], [660, 380], { width: 150, size: 36, colours: [INK.blue, mix(INK.blue, INK.lilac, 0.5), mix(INK.plum, INK.blue, 0.35), INK.teal, INK.leaf], edge: mix(INK.night, INK.plum, 0.4), random });
  const wing = blob(300, 690, 346, 600, 452, 520, 570, 474, 642, 510, 630, 592, 536, 650, 420, 690);
  for (let i = 0; i < 9; i++) {                    // long flight feathers under the edge of the wing
    ctx.save();
    ctx.translate(520 - i * 10, 610 + i * 5);
    ctx.rotate(2.78 - i * 0.035);
    paint(ctx, blob(0, -13, 160, -17, 232 - i * 9, 0, 160, 17, 0, 13), mix(INK.earth, INK.sand, 0.25), INK.bark, [0, -15, 230, 30]);
    drawLine(ctx, INK.sand, 1.8, 10, 0, 220 - i * 9, 0);
    ctx.restore();
  }
  coverWithFeathers(ctx, wing, [320, 690], [640, 500], { width: 130, size: 42, colours: [mix(INK.blue, INK.night, 0.2), INK.blue, INK.teal, mix(INK.teal, INK.mint, 0.4), mix(INK.leaf, INK.gold, 0.45), INK.orange], edge: mix(INK.night, INK.pine, 0.4), random });

  // Neck: green, then gold, then copper towards the back
  const neck = blob(556, 450, 604, 340, 644, 250, 700, 204, 758, 246, 752, 330, 782, 440, 730, 528, 620, 514);
  coverWithFeathers(ctx, neck, [650, 520], [700, 220], { width: 120, size: 30, colours: [mix(INK.wine, INK.plum, 0.3), INK.coral, INK.orange, INK.gold, INK.leaf, INK.teal], edge: mix(INK.wine, INK.bark, 0.5), random });

  // The crest: thin stalks with little paddles at the tips
  for (let i = 0; i < 9; i++) {
    const tx = 566 + i * 21, ty = 116 - Math.sin(i / 8 * Math.PI) * 48 + (8 - i) * 5;
    drawCurve(ctx, INK.pine, 3.4, 694, 176, 660 + i * 8, 120, tx, ty);
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(-0.95 + i * 0.16);
    paint(ctx, oval(0, -10, 8.5, 18), mix(INK.mint, INK.teal, 0.35), INK.pine, [-8, -28, 17, 36]);
    fillOval(ctx, INK.gold, -2, -14, 2.4, 7);
    ctx.restore();
  }
  // Head and beak
  const head = blob(638, 214, 664, 160, 724, 146, 776, 182, 780, 232, 738, 268, 676, 262);
  coverWithFeathers(ctx, head, [640, 230], [780, 200], { width: 66, size: 17, colours: [INK.moss, INK.teal, mix(INK.teal, INK.mint, 0.45), INK.teal], edge: INK.pine, random });
  paint(ctx, new Path2D('M 764 184 C 798 182 822 204 822 240 C 810 229 796 226 766 226 Z'), mix(INK.sand, INK.bark, 0.25), INK.bark, [762, 178, 74, 68]);
  paint(ctx, new Path2D('M 766 224 C 788 222 800 228 806 234 C 794 243 780 243 768 238 Z'), INK.earth, INK.bark, [766, 226, 50, 24]);
  fillOval(ctx, INK.bark, 784, 198, 5, 2.6, 0.3);
  fillPath(ctx, blob(700, 196, 722, 174, 756, 180, 772, 204, 752, 224, 716, 222), mix(INK.blue, INK.sky, 0.55));   // bare blue skin
  fillCircle(ctx, 734, 198, 13, INK.bark);
  fillCircle(ctx, 734, 198, 10, INK.earth);
  fillCircle(ctx, 734, 198, 6, '#120d14');
  fillCircle(ctx, 730, 194, 3, '#ffffff');
}

// The hen is brown, which hides her on the nest.
function drawDanpheHen(ctx, x, y, size) {
  const random = seededRandom(8);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-size, size);
  for (const leg of [-8, 12]) drawLine(ctx, INK.sand, 5, leg, -26, leg + 2, 0, leg + 14, 2);
  fillPath(ctx, blob(-44, -52, -104, -34, -108, -18, -50, -26), INK.earth);
  const body = blob(-64, -40, -40, -84, 14, -92, 46, -120, 74, -112, 74, -80, 50, -34, 4, -20, -40, -22);
  coverWithFeathers(ctx, body, [-66, -34], [70, -104], { width: 60, size: 15, colours: [INK.earth, INK.sand, mix(INK.earth, INK.sand, 0.5), INK.sand], edge: INK.bark, random });
  fillCircle(ctx, 64, -118, 17, mix(INK.earth, INK.sand, 0.45));
  fillOval(ctx, INK.sky, 69, -120, 8, 6);
  fillCircle(ctx, 69, -120, 3, INK.bark);
  fillShape(ctx, INK.bark, 78, -124, 96, -112, 78, -110);
  drawCurve(ctx, INK.earth, 5, 56, -132, 44, -146, 36, -140);
  ctx.restore();
}

// ----- Bonus: Dashain kites over old rooftops -----

function drawKitePicture(ctx) {
  const random = seededRandom(95);
  paintSky(ctx, [mix(INK.blue, INK.night, 0.15), INK.blue, INK.sky, mix(INK.sky, INK.cream, 0.6), INK.cream], 640, random);
  for (const [x, y, size] of [[140, 300, 1.1], [890, 258, 1.15], [470, 330, 0.9], [700, 118, 0.9], [300, 84, 0.8], [965, 440, 0.9]]) drawCloud(ctx, x, y, size, INK.cream, mix(INK.lilac, INK.sky, 0.6), random);
  drawPeaks(ctx, 540, 130, 150, INK.cream, INK.lilac, random, '#ffffff');
  drawMist(ctx, 480, 100, INK.cream, 0.6);
  drawPeaks(ctx, 596, 66, 120, mix(INK.moss, INK.sky, 0.4), mix(INK.pine, INK.lilac, 0.35), random);

  paint(ctx, landBelow(() => 622), mix(INK.moss, INK.sand, 0.2), INK.pine, [0, 622, UNITS, 378]);
  for (let row = 0; row < 3; row++) {              // the far side of the town
    for (let x = -10 + row * 14; x < UNITS; x += between(42, 60, random)) drawHouse(ctx, x, 628 + row * 24, between(40, 54, random), between(26, 46, random), mix(pick([INK.coral, INK.sand, INK.cream, INK.blush, INK.gold], random), INK.cream, 0.3 - row * 0.1), mix(pick([INK.wine, INK.earth, INK.coral], random), INK.cream, 0.26 - row * 0.1));
  }
  drawPagoda(ctx, 205, 700, 1.02, 3);
  drawPagoda(ctx, 812, 706, 1.2, 5);
  drawPagoda(ctx, 520, 690, 0.62, 2);
  for (let i = 0; i < 16; i++) drawTree(ctx, between(0, UNITS, random), between(690, 712, random), between(0.7, 1.15, random), pick([INK.moss, INK.pine, INK.leaf], random), random);
  for (let row = 0; row < 4; row++) {              // the near side, with bigger houses in every row
    for (let x = -30 + row * 22; x < UNITS; x += between(64, 92, random) + row * 6) {
      const width = between(60, 78, random) + row * 6, wall = pick([INK.coral, INK.sand, INK.cream, INK.wine, INK.gold, INK.earth, INK.blush], random);
      drawHouse(ctx, x, 746 + row * 34, width, between(38, 58, random), wall, pick([INK.wine, INK.earth, INK.coral, mix(INK.wine, INK.bark, 0.3)], random));
      if (random() < 0.35) drawTree(ctx, x + width + 6, 750 + row * 34, 0.9 + row * 0.16, pick([INK.moss, INK.leaf], random), random);
    }
  }

  // Kites first, so that their strings go behind the houses in front
  const kites = [
    [250, 190, 62, -0.25, INK.coral, INK.gold, 137, 843], [500, 128, 74, 0.2, INK.gold, INK.wine, 405, 849], [742, 236, 64, -0.12, INK.teal, INK.cream, 634, 862],
    [905, 118, 60, 0.3, INK.rose, INK.night, 909, 828], [92, 92, 54, 0.12, INK.leaf, INK.cream, 137, 843], [388, 292, 44, 0.32, INK.plum, INK.gold, 405, 849],
    [614, 356, 40, -0.3, INK.cream, INK.coral, 634, 862], [66, 398, 38, 0.28, INK.orange, INK.blue, -40, 700], [858, 372, 40, 0.1, INK.blue, INK.gold, 909, 828], [640, 62, 38, -0.35, INK.mint, INK.wine, 1040, 640], [334, 60, 32, 0.4, INK.wine, INK.cream, -40, 560],
  ];
  for (const [x, y, size, , , , hx, hy] of kites) drawCurve(ctx, mix(INK.cream, INK.lilac, 0.25), 1.8, x, y + size * 0.2, (x + hx) / 2 + 24, (y + hy) / 2 + 80, hx, hy - 58);
  for (const [x, y, size, turn, colour, second] of kites) drawKite(ctx, x, y, size, turn, colour, second);
  for (const [x, y, size] of [[180, 414, 12], [218, 398, 10], [560, 446, 11], [474, 470, 9], [948, 330, 12]]) drawBird(ctx, x, y, size, INK.night);

  drawOldRooftops(ctx, random);
}

// A Nepali paper kite: a square on its corner, with a bamboo cross and bow.
function drawKite(ctx, x, y, size, turn, colour, second) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  const paper = polygon(0, -size, size * 0.92, 0, 0, size, -size * 0.92, 0);
  paint(ctx, paper, mix(colour, INK.cream, 0.28), mix(colour, INK.plum, 0.2), [-size, -size, size * 2, size * 2], { amount: 0.8 });
  ctx.save();
  ctx.clip(paper);
  fillShape(ctx, second, 0, size * 0.12, size * 0.5, size * 0.6, 0, size * 1.1, -size * 0.5, size * 0.6);
  fillShape(ctx, mix(second, INK.cream, 0.15), 0, -size, size * 0.34, -size * 0.6, 0, -size * 0.26, -size * 0.34, -size * 0.6);
  for (const side of [-1, 1]) fillCircle(ctx, side * size * 0.46, -size * 0.06, size * 0.13, second);
  fillShape(ctx, 'rgb(255 250 235 / .16)', 0, -size, -size, 0, 0, size);
  ctx.restore();
  drawLine(ctx, INK.earth, size * 0.045, 0, -size, 0, size);
  drawCurve(ctx, INK.earth, size * 0.045, -size * 0.92, 0, 0, -size * 0.66, size * 0.92, 0);
  drawLine(ctx, mix(colour, INK.night, 0.35), 1.8, 0, -size, size * 0.92, 0, 0, size, -size * 0.92, 0, 0, -size);
  for (const side of [-1, 0, 1]) drawCurve(ctx, side ? second : colour, size * 0.1, 0, size * 0.94, side * size * 0.24, size * 1.16, side * size * 0.3 + size * 0.1, size * 1.5);
  ctx.restore();
}

// A temple with stacked roofs. (x, y) is the middle of its foot.
function drawPagoda(ctx, x, y, size, roofs) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (let step = 0; step < 4; step++) paintBox(ctx, mix(INK.coral, INK.sand, 0.4), mix(INK.wine, INK.earth, 0.5), -96 + step * 9, -10 - step * 10, 192 - step * 18, 10, { side: true });
  let floor = -40, half = 56, reach = 108;
  for (let roof = 0; roof < roofs; roof++) {
    const tall = roof ? 34 : 58, top = floor - tall, rise = 30;
    paintBox(ctx, mix(INK.coral, INK.earth, 0.3), mix(INK.wine, INK.bark, 0.35), -half, top - 4, half * 2, tall + 4, { side: true });
    for (let brick = 0; brick < tall / 7; brick++) drawLine(ctx, mix(INK.wine, INK.bark, 0.3), 1, -half, floor - brick * 7, half, floor - brick * 7);
    for (const wx of roof ? [-half * 0.5, 0, half * 0.5] : [-half * 0.62, 0, half * 0.62]) {     // carved windows and a golden door
      const wide = roof ? half * 0.3 : 22, high = roof ? 18 : wx ? 26 : 44;
      fillBox(ctx, INK.bark, wx - wide / 2 - 3, floor - high - 6, wide + 6, high + 6, 1);
      fillBox(ctx, wx ? mix(INK.earth, INK.gold, 0.25) : INK.gold, wx - wide / 2, floor - high - 3, wide, high);
      for (let bar = 1; bar < 4; bar++) drawLine(ctx, INK.bark, 1.4, wx - wide / 2 + bar * wide / 4, floor - high - 3, wx - wide / 2 + bar * wide / 4, floor - 3);
    }
    for (let strut = -3; strut <= 3; strut++) drawLine(ctx, INK.gold, 2.6, strut * half * 0.3, top + 16, strut * reach * 0.28, top - 2);
    const inner = half * 0.72;
    const tiles = new Path2D(`M ${-reach} ${top + 3} Q ${-reach * 0.72} ${top - 5} ${-inner} ${top - rise} L ${inner} ${top - rise} Q ${reach * 0.72} ${top - 5} ${reach} ${top + 3} Q 0 ${top + 9} ${-reach} ${top + 3} Z`);
    paint(ctx, tiles, mix(INK.coral, INK.sand, 0.15), INK.wine, [-reach, top - rise, reach * 2, rise + 8]);
    for (let i = -9; i <= 9; i++) drawLine(ctx, mix(INK.wine, INK.bark, 0.35), 1.7, i / 9 * inner, top - rise + 1, i / 9 * reach * 0.95, top + 4);
    drawCurve(ctx, INK.gold, 3, -reach, top + 4, 0, top + 11, reach, top + 4);
    for (const side of [-1, 1]) {
      drawCurve(ctx, INK.gold, 3.4, side * reach * 0.94, top + 2, side * (reach + 7), top, side * (reach + 9), top - 10);
      drawLine(ctx, INK.gold, 1.6, side * reach, top + 4, side * reach, top + 13);
      fillCircle(ctx, side * reach, top + 15, 2.8, INK.gold);
    }
    floor = top - rise + 2;
    half *= 0.76;
    reach *= 0.78;
  }
  fillPath(ctx, new Path2D(`M -13 ${floor} Q -13 ${floor - 13} -4 ${floor - 17} Q -2 ${floor - 26} 0 ${floor - 40} Q 2 ${floor - 26} 4 ${floor - 17} Q 13 ${floor - 13} 13 ${floor} Z`), INK.gold);
  ctx.restore();
}

function drawOldRooftops(ctx, random) {
  const walls = [[-30, 200, 836, INK.coral], [168, 164, 800, INK.sand], [330, 190, 846, INK.wine], [512, 168, 814, INK.coral], [672, 180, 852, INK.earth], [844, 186, 818, INK.coral]];
  for (const [index, [x, width, top, wall]] of walls.entries()) drawNewarHouse(ctx, x, width, top, wall, index, random);

  // Families flying kites from the roofs
  const flyer = (x, y, size, look, facing) => {
    drawPerson(ctx, x, y, size, look, facing);
    const hand = x + facing * 21 * size;
    drawLine(ctx, INK.earth, 3.4 * size, hand - 13 * size, y - 56 * size, hand + 13 * size, y - 60 * size);        // the wooden reel
    fillOval(ctx, INK.cream, hand, y - 58 * size, 8 * size, 6 * size);
  };
  flyer(118, 838, 0.92, { skin: SKINS[1], hair: INK.bark, top: INK.gold, bottom: INK.night, hat: INK.coral }, 1);
  flyer(384, 848, 0.98, { skin: SKINS[2], hair: INK.bark, top: INK.teal, bottom: INK.plum }, 1);
  flyer(652, 854, 0.86, { skin: SKINS[1], hair: INK.bark, top: INK.rose, bottom: INK.blue }, -1);
  flyer(890, 822, 0.9, { skin: SKINS[2], hair: INK.bark, top: INK.leaf, bottom: INK.night, hat: INK.cream }, 1);
  drawPerson(ctx, 52, 838, 0.8, { skin: SKINS[1], hair: INK.bark, top: INK.wine, bottom: INK.coral, skirt: true }, 1);
  drawPerson(ctx, 456, 848, 0.62, { skin: SKINS[1], hair: INK.bark, top: INK.coral, bottom: INK.gold }, -1);
  drawPerson(ctx, 756, 854, 0.9, { skin: SKINS[2], hair: INK.bark, top: INK.teal, bottom: INK.wine, skirt: true, basket: true }, -1);
  drawFox(ctx, 566, 814, 0.52, 1);
  for (const [x, y] of [[236, 800], [258, 800], [972, 818]]) drawPigeon(ctx, x, y, 1);
}

// A brick house with a flat roof, carved windows and a garland for Dashain.
function drawNewarHouse(ctx, x, width, top, wall, index, random) {
  const base = UNITS + 5, right = x + width;
  paintBox(ctx, mix(wall, INK.cream, 0.16), mix(wall, INK.bark, 0.38), x, top, width, base - top, { side: true, amount: 1.2 });
  for (let row = 0, y = top + 14; y < base; row++, y += 10) {
    for (let bx = x + (row % 2) * 9; bx < right - 8; bx += 18) if (random() < 0.66) fillBox(ctx, mix(wall, pick([INK.bark, INK.cream, INK.wine, INK.sand], random), between(0.12, 0.36, random)), bx + 1, y, 15.5, 7.5, 1);
  }
  fillBox(ctx, mix(wall, INK.night, 0.5), right - 7, top, 7, base - top);
  // The edge of the roof, with pots of flowers
  paintBox(ctx, INK.sand, mix(INK.earth, INK.sand, 0.3), x - 6, top - 5, width + 12, 14);
  drawLine(ctx, INK.cream, 2.4, x - 6, top - 5, right + 6, top - 5);
  for (const place of [0.09, 0.9]) {
    const px = x + width * place;
    for (let i = 0; i < 8; i++) drawCurve(ctx, pick([INK.leaf, INK.moss], random), 3, px, top - 18, px, top - 30, px + between(-14, 14, random), top - between(30, 46, random));
    for (let i = 0; i < 6; i++) fillCircle(ctx, px + between(-13, 13, random), top - between(28, 45, random), 4.6, pick([INK.orange, INK.gold, INK.coral], random));
    fillShape(ctx, mix(INK.coral, INK.earth, 0.5), px - 11, top - 21, px + 11, top - 21, px + 7, top - 4, px - 7, top - 4);
  }
  // A garland of marigolds
  for (let i = 0; i <= 26; i++) {
    const part = i / 26, swing = Math.abs(Math.sin(part * Math.PI * 3)) * 20;
    fillCircle(ctx, x + 4 + part * (width - 12), top + 14 + swing, 5.4, i % 3 ? INK.orange : INK.gold);
  }
  for (const [column, place] of [0.27, 0.73].entries()) drawCarvedWindow(ctx, x + width * place, top + 98, 0.92, (index + column) % 2 === 0, random);
}

// Carved wood with a lattice, or open shutters with somebody looking out.
function drawCarvedWindow(ctx, x, y, size, lattice, random) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  fillShape(ctx, INK.bark, -40, -42, 40, -42, 32, -30, 32, 34, 40, 44, -40, 44, -32, 34, -32, -30);
  drawLine(ctx, mix(INK.earth, INK.sand, 0.4), 3, -38, -42, 38, -42);
  fillBox(ctx, INK.earth, -29, -32, 58, 66, 2);
  if (lattice) {
    fillBox(ctx, INK.gold, -23, -26, 46, 54);
    for (let i = -5; i <= 5; i++) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(-23, -26, 46, 54);
      ctx.clip();
      drawLine(ctx, INK.bark, 3.2, i * 10 - 30, -28, i * 10 + 30, 32);
      drawLine(ctx, INK.bark, 3.2, i * 10 + 30, -28, i * 10 - 30, 32);
      ctx.restore();
    }
  } else {
    fillBox(ctx, INK.night, -23, -26, 46, 54);
    drawGlow(ctx, 0, 6, 34, INK.gold, 0.6);
    if (random() < 0.6) {
      fillPath(ctx, blob(-15, 28, -13, 6, 13, 6, 15, 28), pick([INK.coral, INK.teal, INK.rose], random));
      fillCircle(ctx, 0, -3, 9, INK.bark);
      fillCircle(ctx, 1, -1, 7.4, SKINS[1]);
    }
    for (const side of [-1, 1]) paintBox(ctx, INK.earth, INK.bark, side < 0 ? -37 : 25, -26, 12, 54);
  }
  for (let i = 0; i < 9; i++) fillCircle(ctx, -28 + i * 7, 39, 3.6, i % 2 ? INK.gold : INK.orange);
  ctx.restore();
}

// ----- The brown paper around a locked puzzle box -----

const BOX_HEIGHT = 1350;        // a box lid is 1000 units wide and this many tall

// Printed marks on the paper give a hint of the picture inside.
const PAPER_MARKS = [
  (ctx, colour) => fillPath(ctx, new Path2D('M 0 -34 C 40 -34 38 8 8 24 L -8 24 C -38 8 -40 -34 0 -34 Z M -7 30 L 7 30 L 6 40 L -6 40 Z'), colour),
  (ctx, colour) => fillPath(ctx, new Path2D('M -36 14 L 36 14 L 24 34 L -24 34 Z M -3 8 L -3 -38 L -30 8 Z M 4 8 L 4 -30 L 28 8 Z'), colour),
  (ctx, colour) => fillPath(ctx, new Path2D('M -42 32 L -10 -30 L 8 4 L 18 -12 L 42 32 Z'), colour),
  (ctx, colour) => fillPath(ctx, new Path2D('M 14 -34 A 34 34 0 1 0 30 20 A 28 28 0 0 1 14 -34 Z'), colour),
  (ctx, colour) => { for (let i = 0; i < 6; i++) fillOval(ctx, colour, Math.cos(i * 1.047) * 20, Math.sin(i * 1.047) * 20, 15, 9, i * 1.047); },
];

// Folds in the paper: a dark line with a light one beside it.
function drawFolds(ctx, dark, light) {
  for (const points of [[0, 90, 1000, 90], [0, 1262, 1000, 1262], [72, 0, 72, 1350], [0, 0, 72, 90], [0, 1350, 72, 1262], [1000, 0, 930, 90], [1000, 1350, 930, 1262]]) {
    ctx.globalAlpha = 0.5;
    drawLine(ctx, dark, 5, ...points);
    drawLine(ctx, light, 4, ...points.map((value, i) => value + (i % 2 ? 6 : 3)));
  }
  ctx.globalAlpha = 1;
}

function makeWrapping(index) {
  const canvas = makeCanvas(440, 440 * BOX_HEIGHT / UNITS);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / UNITS, canvas.width / UNITS);
  ctx.lineCap = ctx.lineJoin = 'round';
  const paper = mix(INK.sand, INK.earth, 0.22), ink = [INK.wine, INK.blue, INK.moss, INK.plum, INK.coral][index % 5];
  paintBox(ctx, mix(paper, INK.cream, 0.18), mix(paper, INK.earth, 0.35), 0, 0, UNITS, BOX_HEIGHT, { amount: 0.5 });
  for (let row = 0; row < 12; row++) {
    for (let column = 0; column < 9; column++) {
      ctx.save();
      ctx.translate(column * 134 + (row % 2) * 67 - 30, row * 122 + 20);
      PAPER_MARKS[index % PAPER_MARKS.length](ctx, mix(paper, ink, 0.42));
      ctx.restore();
    }
  }
  drawFolds(ctx, INK.earth, INK.cream);

  // Twine both ways round the box, tied in a bow
  for (const points of [[500, 0, 500, 1350], [0, 560, 1000, 560]]) {
    ctx.globalAlpha = 0.35;
    drawLine(ctx, INK.bark, 26, ...points.map(value => value + 9));
    ctx.globalAlpha = 1;
    drawLine(ctx, ink, 24, ...points);
    ctx.setLineDash([4, 26]);
    drawLine(ctx, mix(ink, INK.cream, 0.55), 15, ...points);
    ctx.setLineDash([]);
  }
  for (const [shift, colour, width] of [[9, mix(paper, INK.bark, 0.55), 26], [0, ink, 24], [-3, mix(ink, INK.cream, 0.35), 7]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(`M 500 ${560 + shift} C 380 ${390 + shift} 250 ${440 + shift} 300 ${540 + shift} C 330 ${600 + shift} 440 ${580 + shift} 500 ${560 + shift} C 620 ${390 + shift} 750 ${440 + shift} 700 ${540 + shift} C 670 ${600 + shift} 560 ${580 + shift} 500 ${560 + shift} C 470 ${640 + shift} 440 ${690 + shift} 390 ${740 + shift} M 500 ${560 + shift} C 530 ${640 + shift} 570 ${680 + shift} 630 ${730 + shift}`));
  }
  fillOval(ctx, ink, 500, 560, 32, 27);
  return canvas;
}

// The presents on the bonus row: bright paper with a woven pattern, a satin
// ribbon and a small brass lock. The pattern says nothing about the picture.
const PRESENT_PAPERS = [
  { paper: 'moss', print: 'gold', ribbon: 'cream', motif: 'M 0 -46 L 30 0 L 0 46 L -30 0 Z M 0 -20 L -13 0 L 0 20 L 13 0 Z' },
  { paper: 'wine', print: 'blush', ribbon: 'gold', motif: 'M 0 -34 L 8 -8 L 34 0 L 8 8 L 0 34 L -8 8 L -34 0 L -8 -8 Z' },
  { paper: 'sand', print: 'wine', ribbon: 'teal', motif: 'M -12 -40 L 12 -40 L 12 -12 L 40 -12 L 40 12 L 12 12 L 12 40 L -12 40 L -12 12 L -40 12 L -40 -12 L -12 -12 Z' },
  { paper: 'blue', print: 'cream', ribbon: 'coral', motif: 'M -56 14 L -28 -16 L 0 14 L 28 -16 L 56 14 L 56 28 L 28 -2 L 0 28 L -28 -2 L -56 28 Z' },
  { paper: 'plum', print: 'lilac', ribbon: 'gold', motif: 'M 0 -30 A 30 30 0 1 0 0.1 -30 Z M 0 -14 A 14 14 0 1 1 -0.1 -14 Z' },
  { paper: 'teal', print: 'mint', ribbon: 'gold', motif: 'M 0 -40 C 26 -18 26 18 0 40 C -26 18 -26 -18 0 -40 Z' },
];

function makePresentPaper(index) {
  const canvas = makeCanvas(440, 440 * BOX_HEIGHT / UNITS), ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / UNITS, canvas.width / UNITS);
  ctx.lineCap = ctx.lineJoin = 'round';
  const look = PRESENT_PAPERS[index % PRESENT_PAPERS.length], paper = INK[look.paper];
  paintBox(ctx, mix(paper, INK.cream, 0.1), mix(paper, INK.night, 0.22), 0, 0, UNITS, BOX_HEIGHT, { amount: 0.5 });
  const motif = new Path2D(look.motif), print = mix(paper, INK[look.print], 0.62);
  for (let row = 0; row < 13; row++) {
    for (let column = 0; column < 9; column++) {
      ctx.save();
      ctx.translate(column * 134 + (row % 2) * 67 - 34, row * 112);
      ctx.fillStyle = print;
      ctx.fill(motif, 'evenodd');
      ctx.restore();
      fillCircle(ctx, column * 134 + (row % 2) * 67 + 33, row * 112, 7, print);
    }
  }
  drawFolds(ctx, INK.night, INK.cream);
  return canvas;
}

function makeRibbon(index) {
  const canvas = makeCanvas(440, 440 * BOX_HEIGHT / UNITS), ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / UNITS, canvas.width / UNITS);
  ctx.lineCap = ctx.lineJoin = 'round';
  const colour = INK[PRESENT_PAPERS[index % PRESENT_PAPERS.length].ribbon];
  const light = mix(colour, INK.cream, 0.45), dark = mix(colour, INK.bark, 0.42), y = 400;

  // The bands round the box, with a satin shine
  ctx.fillStyle = 'rgb(20 14 24 / .28)';
  ctx.fillRect(466, 0, 92, BOX_HEIGHT);
  ctx.fillRect(0, y - 34, UNITS, 92);
  for (const [x1, y1, width, height, x2, y2] of [[0, y - 42, UNITS, 84, 0, y + 42], [458, 0, 84, BOX_HEIGHT, 542, 0]]) {
    const satin = ctx.createLinearGradient(x1, y1, x2, y2);
    for (const [place, tone] of [[0, dark], [0.1, colour], [0.38, light], [0.6, colour], [0.92, colour], [1, dark]]) satin.addColorStop(place, tone);
    ctx.fillStyle = satin;
    ctx.fillRect(x1, y1, width, height);
  }

  // Two tails, then two loops, then the knot
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(500, y);
    ctx.scale(side, 1);
    fillPath(ctx, new Path2D('M 8 10 C 60 90 90 160 100 250 L 144 208 L 190 236 C 170 140 120 50 50 -10 Z'), 'rgb(20 14 24 / .3)');
    paint(ctx, new Path2D('M 0 0 C 52 80 82 150 92 240 L 136 198 L 182 226 C 162 130 112 40 42 -20 Z'), colour, dark, [0, -20, 190, 260], { amount: 0.4 });
    fillPath(ctx, new Path2D('M 8 14 C 70 -130 270 -170 282 -46 C 290 60 110 76 8 26 Z'), 'rgb(20 14 24 / .3)');
    paint(ctx, new Path2D('M 0 0 C 60 -150 262 -188 274 -62 C 282 46 104 62 0 14 Z'), light, colour, [0, -180, 290, 240], { amount: 0.4 });
    fillPath(ctx, new Path2D('M 40 -18 C 90 -104 212 -126 222 -62 C 226 -4 120 10 40 -4 Z'), dark);
    ctx.restore();
  }
  paintBox(ctx, light, colour, 448, y - 48, 104, 96, { amount: 0.4 });

  // The brass lock hangs from the knot
  drawCurve(ctx, '#6f5222', 30, 446, y + 134, 500, y - 24, 554, y + 134);
  drawCurve(ctx, '#e9cf8c', 17, 446, y + 134, 500, y - 24, 554, y + 134);
  fillBox(ctx, 'rgb(20 14 24 / .4)', 412, y + 124, 196, 156, 26);
  const brass = ctx.createLinearGradient(400, y + 110, 600, y + 270);
  for (const [place, tone] of [[0, '#f3dfa2'], [0.35, '#d3ab58'], [1, '#93702f']]) brass.addColorStop(place, tone);
  fillBox(ctx, '#6f5222', 398, y + 110, 204, 160, 26);
  fillBox(ctx, brass, 403, y + 115, 194, 150, 22);
  fillCircle(ctx, 500, y + 174, 19, '#4b3516');
  fillPath(ctx, new Path2D(`M 492 ${y + 178} L 508 ${y + 178} L 516 ${y + 228} L 484 ${y + 228} Z`), '#4b3516');
  return canvas;
}

// A lid for a bonus puzzle that has no picture yet: hills in the box's colour.
function drawStandIn(ctx, item) {
  const random = seededRandom(item.name.length * 7), colour = INK[item.spine];
  paintSky(ctx, [mix(colour, INK.cream, 0.45), mix(colour, INK.cream, 0.75), INK.cream], 700, random);
  drawSun(ctx, 640, 330, 74, INK.cream, INK.gold);
  drawPeaks(ctx, 600, 210, 150, mix(colour, INK.cream, 0.5), mix(colour, INK.cream, 0.25), random, INK.cream);
  drawPeaks(ctx, 780, 160, 170, mix(colour, INK.cream, 0.15), colour, random);
  ctx.fillStyle = mix(colour, INK.night, 0.35);
  ctx.fillRect(0, 775, UNITS, 225);
  for (let i = 0; i < 16; i++) drawFir(ctx, i * 66 + between(-14, 14, random), between(850, 985, random), between(2.6, 4.2, random), mix(colour, INK.night, between(0.45, 0.7, random)));
}

// ----- A lamp and a plant for the empty place on the shelf -----

let shelfOrnament = null;

function makeOrnament() {
  const canvas = makeCanvas(520, 700), ctx = canvas.getContext('2d'), random = seededRandom(12);
  ctx.scale(0.52, 0.52);
  ctx.lineCap = ctx.lineJoin = 'round';
  // The lamp: its light first, then a brass foot and a cream shade
  drawGlow(ctx, 350, 420, 345, INK.gold, 0.55);
  fillPath(ctx, oval(385, 1322, 190, 22), 'rgb(10 14 12 / .4)');
  for (const [colour, width, x] of [['#6f5222', 34, 350], ['#c39a4a', 24, 349], ['#f0dba0', 7, 344]]) drawLine(ctx, colour, width, x, 520, x, 1270);
  paint(ctx, new Path2D('M 200 1325 C 205 1262 290 1268 330 1240 L 370 1240 C 410 1268 495 1262 500 1325 Z'), '#dcb869', '#86652a', [200, 1240, 300, 85]);
  fillOval(ctx, '#dcb869', 350, 1010, 34, 44);
  paint(ctx, new Path2D('M 236 210 L 464 210 L 580 600 C 440 628 260 628 120 600 Z'), '#fff3d3', '#eab86a', [120, 210, 460, 415], { amount: 0.5 });
  drawLine(ctx, '#c39a4a', 12, 236, 212, 464, 212);
  drawCurve(ctx, '#c39a4a', 12, 120, 600, 350, 656, 580, 600);
  // The plant in its clay pot
  fillPath(ctx, oval(790, 1322, 180, 20), 'rgb(10 14 12 / .4)');
  for (let i = 0; i < 15; i++) {
    const lean = -1.25 + i * 0.18, far = between(250, 390, random);
    const x = 760 + Math.sin(lean) * far * 0.62, y = 1090 - Math.cos(lean) * far;
    const colour = pick([INK.leaf, INK.moss, mix(INK.leaf, INK.mint, 0.4), mix(INK.moss, INK.pine, 0.3)], random);
    drawCurve(ctx, INK.moss, 9, 760, 1100, 760 + (x - 760) * 0.2, y + 60, x, y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    paint(ctx, new Path2D('M 0 60 C -58 24 -46 -46 0 -92 C 46 -46 58 24 0 60 Z'), mix(colour, INK.cream, 0.18), colour, [-55, -92, 110, 152]);
    drawLine(ctx, mix(colour, INK.pine, 0.4), 5, 0, 52, 0, -62);
    ctx.restore();
  }
  paint(ctx, new Path2D('M 640 1110 L 880 1110 L 846 1325 L 674 1325 Z'), '#cf7a52', INK.earth, [640, 1110, 240, 215]);
  paintBox(ctx, '#dd8c62', '#9a573c', 622, 1078, 276, 52);
  return canvas;
}

/* Cut the wrapping into six torn scraps, three on each side of a long rip.
   Every scrap is a canvas of its own with a pale, rough edge. */
function tearWrapping(wrapping) {
  const rip = Array.from({ length: 19 }, (_, i) => [500 + between(-46, 46), i * BOX_HEIGHT / 18]);
  const tears = [6, 12].map(row => [-1, 1].map(side =>
    Array.from({ length: 8 }, (_, i) => [rip[row][0] + side * i * 90, rip[row][1] + (i ? between(-34, 34) + i * side * 9 : 0)])));
  const scraps = [];
  for (let part = 0; part < 3; part++) {
    for (const [half, side] of [[0, -1], [1, 1]]) {
      const far = 500 + side * 620;
      const above = part ? tears[part - 1][half] : [rip[0], [far, 0]];
      const below = part < 2 ? tears[part][half] : [rip[18], [far, BOX_HEIGHT]];
      const outline = polygon(...rip.slice(part * 6, part * 6 + 7).flat(), ...below.flat(), ...above.toReversed().flat());
      const canvas = makeCanvas(wrapping.width, wrapping.height), ctx = canvas.getContext('2d');
      ctx.scale(canvas.width / UNITS, canvas.width / UNITS);
      ctx.clip(outline);
      ctx.drawImage(wrapping, 0, 0, UNITS, BOX_HEIGHT);
      ctx.strokeStyle = INK.cream;
      ctx.lineWidth = 20;
      ctx.lineJoin = 'round';
      ctx.stroke(outline);
      scraps.push({ canvas, side, part });
    }
  }
  return scraps;
}

// ----- Table tops -----
// Each one paints a canvas of width x height. "detail" is canvas pixels per
// screen pixel, so the texture has the same size on every screen.

const TABLES = { walnut: paintWalnut, felt: paintFelt, linen: paintLinen };
let tableTop = loadSetting('table', 'walnut');
if (!TABLES[tableTop]) tableTop = 'walnut';

function paintWalnut(ctx, width, height, detail) {
  const random = seededRandom(5);
  const plank = 168 * detail;
  const tones = ['#6a4329', '#5c3822', '#724a2e', '#553320', '#664027'];
  ctx.lineCap = 'round';
  for (let i = 0, top = -plank * 0.35; top < height; i++, top += plank) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, plank);
    ctx.clip();
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(0, top, width, plank);

    // Wide soft bands, then fine lines. Both bend around the same "heart" of
    // the tree, which gives the pointed arches of real walnut.
    const heartX = random() * width, heartY = top + plank * between(0.3, 0.7, random);
    const reach = between(260, 420, random) * detail, bend = between(0.2, 0.42, random) * plank;
    const phase = random() * 9;
    const drawGrain = (y, wave) => {
      const side = y < heartY ? -1 : 1;
      const near = Math.exp(-Math.abs(y - heartY) / (plank * 0.35));
      ctx.beginPath();
      for (let x = -20; x <= width + 20; x += 14 * detail) {
        const arch = Math.exp(-(((x - heartX) / reach) ** 2)) * bend * near * side;
        ctx.lineTo(x, y + arch + Math.sin(x / (210 * detail) + phase) * 5 * detail
          + Math.sin(x / (57 * detail) + y) * wave * detail);
      }
      ctx.stroke();
    };
    for (let n = 0; n < 16; n++) {
      ctx.strokeStyle = random() < 0.55 ? 'rgb(35 17 8 / .13)' : 'rgb(200 140 90 / .08)';
      ctx.lineWidth = between(5, 16, random) * detail;
      drawGrain(top + random() * plank, 1);
    }
    for (let n = 0; n < 85; n++) {
      ctx.strokeStyle = random() < 0.68 ? `rgb(28 13 6 / ${between(0.12, 0.38, random)})` : 'rgb(214 158 108 / .13)';
      ctx.lineWidth = between(0.5, 1.5, random) * detail;
      drawGrain(top + random() * plank, 0.7);
    }
    // Pores: tiny dark dashes along the grain
    ctx.fillStyle = 'rgb(24 11 5 / .42)';
    for (let n = 0; n < (width / detail) * 0.9; n++) {
      ctx.fillRect(random() * width, top + random() * plank, between(4, 17, random) * detail, 0.8 * detail);
    }
    // The groove between two planks: dark, with light catching its lower lip
    ctx.fillStyle = 'rgb(14 6 2 / .75)';
    ctx.fillRect(0, top, width, 1.8 * detail);
    ctx.fillStyle = 'rgb(255 214 165 / .2)';
    ctx.fillRect(0, top + 1.8 * detail, width, 1.2 * detail);
    ctx.restore();
  }
}

function paintFelt(ctx, width, height, detail) {
  const random = seededRandom(8);
  const size = Math.round(320 * detail);
  const tile = makeCanvas(size, size);
  const tileCtx = tile.getContext('2d');
  tileCtx.fillStyle = '#1d4238';
  tileCtx.fillRect(0, 0, size, size);
  tileCtx.lineWidth = 0.9 * detail;
  // Thousands of short wool fibres pointing everywhere
  for (let i = 0; i < 26000; i++) {
    const x = random() * size, y = random() * size;
    const angle = random() * Math.PI * 2, length = between(1, 3.5, random) * detail;
    tileCtx.strokeStyle = random() < 0.5 ? 'rgb(150 205 180 / .075)' : 'rgb(3 18 14 / .17)';
    // Fibres that cross an edge are drawn on the opposite side too.
    for (const ox of x < 8 * detail ? [0, size] : [0]) {
      for (const oy of y < 8 * detail ? [0, size] : [0]) {
        tileCtx.beginPath();
        tileCtx.moveTo(x + ox, y + oy);
        tileCtx.lineTo(x + ox + Math.cos(angle) * length, y + oy + Math.sin(angle) * length);
        tileCtx.stroke();
      }
    }
  }
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, width, height);
}

function paintLinen(ctx, width, height, detail) {
  const random = seededRandom(12);
  const threads = 130;                             // threads across one tile (an even number)
  const thread = Math.max(2, Math.round(2.4 * detail));
  const tile = makeCanvas(threads * thread, threads * thread);
  const tileCtx = tile.getContext('2d');
  tileCtx.fillStyle = '#b9ab92';
  tileCtx.fillRect(0, 0, tile.width, tile.height);
  // Every thread has its own shade, as in real linen.
  const shades = () => Array.from({ length: threads }, () => between(-9, 9, random) + (random() < 0.07 ? -13 : 0));
  const across = shades(), down = shades();
  for (let row = 0; row < threads; row++) {
    for (let col = 0; col < threads; col++) {
      const over = (row + col) % 2 === 0;          // which thread is on top here
      const light = (over ? 218 + across[row] : 203 + down[col]) + between(-6, 6, random);
      tileCtx.fillStyle = `rgb(${light} ${light - 9} ${light - 29})`;
      tileCtx.fillRect(col * thread, row * thread, over ? thread : thread * 0.8, over ? thread * 0.8 : thread);
    }
  }
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, width, height);
}

// Paint a table top, lit by one lamp at the top left.
function paintTable(canvas, name, width, height, detail) {
  canvas.width = Math.round(width * detail);
  canvas.height = Math.round(height * detail);
  const ctx = canvas.getContext('2d');
  TABLES[name](ctx, canvas.width, canvas.height, detail);
  const reach = Math.hypot(canvas.width, canvas.height);
  const light = ctx.createRadialGradient(canvas.width * 0.12, 0, 0, canvas.width * 0.12, 0, reach);
  light.addColorStop(0, 'rgb(255 236 200 / .2)');
  light.addColorStop(0.35, 'rgb(255 236 200 / .03)');
  light.addColorStop(1, name === 'linen' ? 'rgb(60 38 18 / .34)' : 'rgb(6 3 0 / .55)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

const surface = { width: 0, height: 0 };           // size of the table top now painted

function showTable() {
  // A phone's address bar changes the height all the time, so only paint
  // again when the painted table is too small or has the wrong width.
  if (window.innerWidth !== surface.width || window.innerHeight > surface.height) {
    surface.width = window.innerWidth;
    surface.height = window.innerHeight;
    paintTable(surfaceEl, tableTop, surface.width, surface.height, Math.min(window.devicePixelRatio || 1, 2));
    surfaceEl.style.width = surface.width + 'px';
    surfaceEl.style.height = surface.height + 'px';
  }
  document.body.dataset.table = tableTop;
  for (const button of tablePicker.children) {
    button.setAttribute('aria-pressed', button.dataset.table === tableTop);
  }
}

function chooseTable(name) {
  tableTop = name;
  saveSetting('table', name);
  surface.width = 0;                               // forces a new painting
  showTable();
}

// Paper grain: a small tile of soft speckles and fibres, light and dark.
function makeGrain() {
  const random = seededRandom(3);
  const tile = makeCanvas(256, 256);
  const ctx = tile.getContext('2d');
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgb(255 255 255 / .16)' : 'rgb(40 25 10 / .13)';
    ctx.fillRect(random() * 256, random() * 256, between(0.8, 2, random), between(0.8, 2, random));
  }
  for (let i = 0; i < 260; i++) {
    const x = random() * 250, y = random() * 250;
    drawLine(ctx, random() < 0.5 ? 'rgb(255 255 255 / .2)' : 'rgb(50 30 15 / .16)', 0.8,
      x, y, x + between(-9, 9, random), y + between(-9, 9, random));
  }
  return tile;
}
const paperGrain = makeGrain();


/* ---------- 4. Cutting the picture into pieces ----------

   A cut is a start point plus a list of bezier curves:
     { start: [x, y], curves: [[c1x, c1y, c2x, c2y, endX, endY], ...] }
   "direction" remembers which side the tab is on (0 for a straight cut).

   Each cut between two pieces is made ONCE and used by both. One piece
   follows it forwards, the other backwards, so they always fit exactly.  */

// A random cut with a tab, running from (0, 0) to (1, 0). The tab points
// towards +y when direction is 1 and towards -y when direction is -1.
function makeTabCut(direction, random) {
  const centre = between(0.44, 0.56, random);      // position along the edge
  const height = between(0.2, 0.245, random);      // how far the tab sticks out
  const tilt = between(-0.17, 0.17, random);       // lean, in radians (about 10 degrees)
  const neckL = between(0.05, 0.072, random);      // half widths, different on each side
  const neckR = between(0.05, 0.072, random);
  const headL = between(0.095, 0.128, random);
  const headR = between(0.095, 0.128, random);
  const neckY = between(0.05, 0.075, random);      // height of the narrowest point
  const sideL = between(0.5, 0.64, random) * height;   // height of the widest points
  const sideR = between(0.5, 0.64, random) * height;
  const bendL = between(-0.045, 0.045, random);    // gentle wave before and after the tab
  const bendR = between(-0.045, 0.045, random);

  // Lean a tab point around the middle of the tab's base.
  const lean = (x, y) => [
    centre + x * Math.cos(tilt) - y * Math.sin(tilt),
    x * Math.sin(tilt) + y * Math.cos(tilt),
  ];
  const ROUND = 0.55;                      // makes a bezier close to a circle arc

  const curves = [
    // edge -> left side of the neck
    [centre * 0.5, bendL, ...lean(-neckL, neckY - 0.075), ...lean(-neckL, neckY)],
    // neck -> widest point on the left
    [...lean(-neckL, neckY + 0.03), ...lean(-headL, sideL - 0.045), ...lean(-headL, sideL)],
    // widest point -> top of the tab
    [...lean(-headL, sideL + (height - sideL) * ROUND), ...lean(-headL * ROUND, height), ...lean(0, height)],
    // the same again down the right side
    [...lean(headR * ROUND, height), ...lean(headR, sideR + (height - sideR) * ROUND), ...lean(headR, sideR)],
    [...lean(headR, sideR - 0.045), ...lean(neckR, neckY + 0.03), ...lean(neckR, neckY)],
    [...lean(neckR, neckY - 0.075), 1 - (1 - centre) * 0.5, bendR, 1, 0],
  ];
  return {
    direction,
    start: [0, 0],
    curves: curves.map(c => c.map((n, i) => (i % 2 ? n * direction : n))),
  };
}

// A straight cut for the outside of the puzzle, written as a bezier too.
const makeStraightCut = () => ({ direction: 0, start: [0, 0], curves: [[1 / 3, 0, 2 / 3, 0, 1, 0]] });

// Move a 0..1 cut to its real place. Vertical cuts swap x and y.
function placeCut(cut, x, y, vertical) {
  const place = points => {
    const out = [];
    for (let i = 0; i < points.length; i += 2) {
      const along = points[i] * cell, across = points[i + 1] * cell;
      out.push(x + (vertical ? across : along), y + (vertical ? along : across));
    }
    return out;
  };
  return { start: place(cut.start), curves: cut.curves.map(place), direction: cut.direction };
}

// The same curve travelled in the opposite direction.
function reverseCut(cut) {
  const ends = [cut.start, ...cut.curves.map(c => c.slice(4))];
  const curves = cut.curves.map((c, i) => [c[2], c[3], c[0], c[1], ...ends[i]]);
  return { start: ends[ends.length - 1], curves: curves.reverse() };
}

function cutPieces() {
  const random = seededRandom(cutSeed);
  const makeCut = isBorder => (isBorder ? makeStraightCut() : makeTabCut(random() < 0.5 ? 1 : -1, random));

  // across[row][col] is the cut above that cell; down[row][col] is on its left.
  const across = [], down = [];
  for (let row = 0; row <= grid; row++) {
    across[row] = [];
    down[row] = [];
    for (let col = 0; col <= grid; col++) {
      across[row][col] = placeCut(makeCut(row === 0 || row === grid), col * cell, row * cell, false);
      down[row][col] = placeCut(makeCut(col === 0 || col === grid), col * cell, row * cell, true);
    }
  }

  const list = [];
  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      // Walk clockwise: top, right, bottom (backwards), left (backwards).
      const edges = {
        top: across[row][col],
        right: down[row][col + 1],
        bottom: reverseCut(across[row + 1][col]),
        left: reverseCut(down[row][col]),
      };
      const outline = Object.values(edges);
      const path = new Path2D();
      path.moveTo(...outline[0].start);
      for (const cut of outline) for (const curve of cut.curves) path.bezierCurveTo(...curve);
      path.closePath();
      // How far this piece's own tabs stick out on each side (part of a cell).
      const reach = {
        top: across[row][col].direction === -1 ? TAB_REACH : 0,
        right: down[row][col + 1].direction === 1 ? TAB_REACH : 0,
        bottom: across[row + 1][col].direction === 1 ? TAB_REACH : 0,
        left: down[row][col].direction === -1 ? TAB_REACH : 0,
      };
      list.push({
        row, col, path, edges, reach,
        face: makeCanvas(1, 1), side: makeCanvas(1, 1), shadow: makeCanvas(1, 1), soft: makeCanvas(1, 1),
      });
    }
  }
  return list;
}


/* ---------- 5. Rendering pieces to canvases ----------
   Each piece is painted once. Dragging then only moves the finished
   canvas, which the browser can do very quickly.                    */

const sharpness = () => Math.min(window.devicePixelRatio || 1, 3);

// Shrinking a big picture is slow, so do it once instead of for every piece.
function shrinkPicture() {
  const pixels = Math.ceil(UNITS * view.scale * sharpness());
  boardPicture = makeCanvas(pixels, pixels);
  const ctx = boardPicture.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, pixels, pixels);
  ctx.globalCompositeOperation = 'soft-light';     // grain tints the picture but keeps its colours
  ctx.fillStyle = ctx.createPattern(paperGrain, 'repeat');
  ctx.fillRect(0, 0, pixels, pixels);
}

// How thick the cardboard looks, in screen pixels.
const thickness = () => clamp(cell * view.scale * 0.024, 1.4, 3.4);

// "angle" is how far the piece is turned. The light always comes from the top
// left of the screen, so a turned piece needs its bright edges elsewhere.
function renderPiece(piece, angle) {
  const left = (piece.col - MARGIN) * cell;        // in units
  const top = (piece.row - MARGIN) * cell;
  const size = (1 + MARGIN * 2) * cell;
  const cssSize = size * view.scale;

  placeCanvas(piece.face, piece, MARGIN);

  // --- Face: the picture cut to shape, with a cardboard edge ---
  const pixels = Math.ceil(cssSize * sharpness());
  piece.face.width = piece.face.height = pixels;   // this also clears the canvas
  let ctx = piece.face.getContext('2d');
  const zoom = pixels / size;
  const onePixel = 1 / view.scale;                 // one CSS pixel in units
  ctx.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom);
  ctx.clip(piece.path);

  // Copy only the part of the picture this piece can show.
  const x1 = Math.max(0, left), y1 = Math.max(0, top);
  const w = Math.min(UNITS, left + size) - x1, h = Math.min(UNITS, top + size) - y1;
  const p = boardPicture.width / UNITS;
  ctx.drawImage(boardPicture, x1 * p, y1 * p, w * p, h * p, x1, y1, w, h);

  // Bevel: a stroke pushed away from the light shows up as a bright line along
  // the edges facing it, and a stroke pushed towards it as a dark line on the
  // far side. Wide faint strokes under thin ones make the edge look rounded.
  const turned = (-angle * Math.PI) / 180;
  const lightX = Math.cos(turned) - Math.sin(turned), lightY = Math.sin(turned) + Math.cos(turned);
  const strokeShifted = (shift, colour, width) => {
    ctx.save();
    ctx.translate(shift * lightX * onePixel, shift * lightY * onePixel);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width * onePixel;
    ctx.stroke(piece.path);
    ctx.restore();
  };
  const bevel = clamp(cell * view.scale * 0.012, 0.7, 1.6);
  strokeShifted(-bevel * 1.5, 'rgb(30 15 5 / .2)', bevel * 3.4);
  strokeShifted(bevel * 1.5, 'rgb(255 247 225 / .22)', bevel * 3.4);
  strokeShifted(-bevel * 0.6, 'rgb(28 14 5 / .45)', bevel * 1.5);
  strokeShifted(bevel * 0.6, 'rgb(255 250 235 / .7)', bevel * 1.4);

  // --- Side: the same shape in plain cardboard. It shows below the face ---
  placeCanvas(piece.side, piece, MARGIN);
  piece.side.width = piece.side.height = pixels;
  ctx = piece.side.getContext('2d');
  ctx.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom);
  ctx.fillStyle = '#8d7350';
  ctx.fill(piece.path);

  const cellPixels = cell * view.scale;
  renderShadow(piece.shadow, piece, MARGIN, clamp(cellPixels * 0.09, 5, 14), 1);
  // The wide shadow is so blurry that half the resolution looks the same.
  renderShadow(piece.soft, piece, SOFT_MARGIN, clamp(cellPixels * 0.17, 9, 28), 0.5);
}

// Paint the bevels of a turned group again. Big groups take several frames, so
// that turning them never makes the game stutter.
function relight(group) {
  const angle = group.angle;
  const waiting = [...group.pieces];
  const paintSome = () => {
    if (group.angle !== angle || !groups.includes(group)) return;   // turned again or joined
    for (const piece of waiting.splice(0, 6)) renderPiece(piece, angle);
    if (waiting.length) requestAnimationFrame(paintSome);
  };
  paintSome();
}

// Place a piece's canvas inside its group, with some room around the cell.
function placeCanvas(canvas, piece, margin) {
  const size = cell * view.scale;
  canvas.style.left = (piece.col - margin) * size + 'px';
  canvas.style.top = (piece.row - margin) * size + 'px';
  canvas.style.width = canvas.style.height = (1 + margin * 2) * size + 'px';
}

// A blurred copy of the piece's shape. "detail" is canvas pixels per screen pixel.
function renderShadow(canvas, piece, margin, blur, detail) {
  placeCanvas(canvas, piece, margin);
  const size = (1 + margin * 2) * cell;            // in units
  const pixels = Math.ceil(size * view.scale * detail);
  const zoom = pixels / size;
  const away = pixels * 2;
  canvas.width = canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  // Draw the shape outside the canvas so that only its shadow lands inside.
  ctx.shadowColor = '#140a02';
  ctx.shadowBlur = blur * detail;
  ctx.shadowOffsetX = away;
  ctx.setTransform(zoom, 0, 0, zoom, -(piece.col - margin) * cell * zoom - away, -(piece.row - margin) * cell * zoom);
  ctx.fill(piece.path);
}


/* ---------- 6. Layout: sizing the frame and scattering pieces ----------

   A group's x and y say where the top-left corner of the WHOLE PICTURE
   would be if it were built around that group. So a group is in its
   correct place exactly when its x and y equal the frame's x and y.   */

function makeGroup(piece) {
  const el = document.createElement('div');
  el.className = 'group';
  el.innerHTML = '<div class="lift"><div class="soft"></div>'
    + '<div class="shadows"></div><div class="sides"></div><div class="faces"></div></div>';
  const [liftEl, softEl, shadowsEl, sidesEl, facesEl] = el.querySelectorAll('div');
  softEl.append(piece.soft);
  shadowsEl.append(piece.shadow);
  sidesEl.append(piece.side);
  facesEl.append(piece.face);
  tableEl.append(el);
  // angle is in degrees: 0, 90, 180, ... It may pass 360 so that the turning
  // animation always goes clockwise.
  return {
    el, liftEl, softEl, shadowsEl, sidesEl, facesEl,
    pieces: [piece], x: 0, y: 0, z: 0, angle: 0, widest: 1, locked: false, inTray: false, slot: -1,
    motion: {
      held: false,
      lift: 0, liftSpeed: 0, liftFrom: 0, heldFor: 0,   // lift: 0 on the table, 1 in the hand
      tilt: 0, tiltSpeed: 0, dragSpeed: 0, lastX: 0,    // degrees and pixels per second
      turn: 0, turnSpeed: 0,                            // the angle now on screen
      glideX: 0, glideY: 0, glideAge: 0, glideTime: GLIDE_TIME,   // distance still to glide
      size: 1, sizeSpeed: 0,                            // smaller than 1 in the tray
    },
  };
}

// Add one more piece to a group.
function addPiece(group, piece) {
  group.softEl.append(piece.soft);
  group.shadowsEl.append(piece.shadow);
  group.sidesEl.append(piece.side);
  group.facesEl.append(piece.face);
  group.pieces.push(piece);
}

function bringToFront(group) {
  group.z = ++topZ;
  group.el.style.zIndex = group.z;
}

const isUpright = group => group.angle % 360 === 0;

// The rectangle around a group before it is turned, in pixels, measured from
// group.x / group.y. Tabs are only counted when withTabs is true.
function uprightBox(group, withTabs = false) {
  const size = cell * view.scale;
  const tab = withTabs ? 1 : 0;
  const list = group.pieces;
  return {
    left: Math.min(...list.map(p => p.col - p.reach.left * tab)) * size,
    top: Math.min(...list.map(p => p.row - p.reach.top * tab)) * size,
    right: Math.max(...list.map(p => p.col + 1 + p.reach.right * tab)) * size,
    bottom: Math.max(...list.map(p => p.row + 1 + p.reach.bottom * tab)) * size,
  };
}

// The point a group turns around, measured from group.x / group.y.
function groupMiddle(group) {
  const box = uprightBox(group);
  return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
}

// The rectangle around a group as it lies on the table, turned or not.
function groupBox(group, withTabs = false) {
  const mid = groupMiddle(group);
  let box = uprightBox(group, withTabs);
  for (let angle = group.angle % 360; angle > 0; angle -= 90) {
    // A quarter turn moves the bottom side to the left, the left side to the top, ...
    box = {
      left: mid.x - (box.bottom - mid.y),
      top: mid.y + (box.left - mid.x),
      right: mid.x - (box.top - mid.y),
      bottom: mid.y + (box.right - mid.x),
    };
  }
  return box;
}

// Tell the browser which point a group lifts, tilts and turns around.
function styleGroup(group) {
  const box = uprightBox(group), mid = groupMiddle(group);
  group.widest = Math.max(box.right - box.left, box.bottom - box.top) / (cell * view.scale);
  for (const el of [group.liftEl, group.softEl, group.shadowsEl, group.sidesEl, group.facesEl]) {
    el.style.transformOrigin = `${mid.x}px ${mid.y}px`;
  }
}

// Stop a group leaving the table.
function keepOnTable(group, withTabs = false) {
  const box = groupBox(group, withTabs);
  group.x = clamp(group.x, -box.left, view.width - box.right);
  group.y = clamp(group.y, -box.top, view.height - box.bottom);
}

// Choose the frame's size and place. Wide screens keep it in the middle with
// pieces on both sides; tall screens keep it at the top with pieces below.
// Small screens keep the loose pieces in a tray, so the frame can be bigger.
function measure() {
  view.width = tableEl.clientWidth;
  view.height = tableEl.clientHeight;
  view.landscape = view.width > view.height;
  const isSmall = Math.min(view.width, view.height) < 520;

  const rim = clamp(Math.min(view.width, view.height) * 0.025, 8, 18);
  const board = Math.floor(view.landscape
    ? Math.min(view.height * (isSmall ? 0.94 : 0.86) - rim * 2, view.width * 0.4)
    : Math.min(view.width * (isSmall ? 0.96 : 0.88) - rim * 2, view.height * (isSmall ? 0.54 : 0.5)));

  view.scale = board / UNITS;
  view.boardX = Math.round(isSmall && view.landscape ? rim + 14 : (view.width - board) / 2);
  view.boardY = Math.round(view.landscape ? (view.height - board) / 2 : rim + 10);

  frameEl.style.borderWidth = rim + 'px';
  frameEl.style.left = view.boardX - rim - FRAME_GAP + 'px';
  frameEl.style.top = view.boardY - rim - FRAME_GAP + 'px';
  frameEl.style.width = frameEl.style.height = board + FRAME_GAP * 2 + 'px';
  frameLightEl.style.left = view.boardX + 'px';
  frameLightEl.style.top = view.boardY + 'px';
  view.rim = rim + FRAME_GAP;
  view.tray = null;
  view.trayScale = 1;
  if (isSmall) measureTray(view.landscape ? view.width - view.boardX - board - view.rim : view.height - view.boardY - board - view.rim);
  styleTray();
}

// Spread the loose pieces over the empty parts of the table. The space is
// divided into slots, one per piece, so that no piece hides another. Groups
// the player has already joined stay where they are, and slots avoid them.
function scatter() {
  const all = groups.filter(g => !g.locked);
  const loose = shuffle(all.filter(g => g.pieces.length === 1));
  if (view.tray) {                                 // pieces from the table go behind those in the tray
    const waiting = loose.filter(g => !g.inTray);
    const last = Math.max(-1, ...all.map(g => g.slot));
    waiting.forEach((group, i) => enterTray(group, last + 1 + i));
    fillTray();
    return;
  }
  if (!loose.length) return;
  const size = cell * view.scale;
  const board = UNITS * view.scale;
  const gap = view.rim + 4;
  const areas = view.landscape
    ? [
      { x: 0, y: 0, w: view.boardX - gap, h: view.height },
      { x: view.boardX + board + gap, y: 0, w: view.width - view.boardX - board - gap, h: view.height },
    ]
    : [{ x: 0, y: view.boardY + board + gap, w: view.width, h: view.height - view.boardY - board - gap }];

  const taken = all.filter(g => g.pieces.length > 1).map(group => {
    const box = groupBox(group);
    return { left: group.x + box.left, top: group.y + box.top, right: group.x + box.right, bottom: group.y + box.bottom };
  });
  const isFree = slot => !taken.some(box =>
    slot.x > box.left - size * 0.5 && slot.x < box.right + size * 0.5
    && slot.y > box.top - size * 0.5 && slot.y < box.bottom + size * 0.5);

  // Start with roomy slots and shrink them until every piece has one. If big
  // groups cover nearly all the space, stop avoiding them.
  let slots = [];
  for (let spacing = size * 1.5; slots.length < loose.length; spacing *= 0.95) {
    slots = [];
    for (const area of areas) {
      const cols = Math.max(1, Math.floor(area.w / spacing));
      const rows = Math.max(1, Math.floor(area.h / spacing));
      for (let i = 0; i < cols * rows; i++) {
        slots.push({
          x: area.x + (i % cols + 0.5) * (area.w / cols),
          y: area.y + (Math.floor(i / cols) + 0.5) * (area.h / rows),
        });
      }
    }
    if (spacing > size * 0.6) slots = slots.filter(isFree);
  }

  shuffle(slots);
  loose.forEach((group, i) => {
    const box = groupBox(group, true);
    const wobble = size * 0.04;                    // so the rows do not look too neat
    group.x = slots[i].x - (box.left + box.right) / 2 + between(-wobble, wobble);
    group.y = slots[i].y - (box.top + box.bottom) / 2 + between(-wobble, wobble);
    keepOnTable(group, true);
    drawGroup(group);
  });
}

// The "Tidy up" button: scatter again, and let the pieces slide to their places.
function tidyUp() {
  const before = new Map(groups.map(g => [g, g.el.style.transform]));
  scatter();
  saveGame();
  for (const [group, from] of before) {
    const to = group.el.style.transform;
    if (from === to || group.el.hidden) continue;
    if (reducedMotion.matches) fadeIn([group.el]);
    else group.el.animate([{ transform: from }, { transform: to }], { duration: 450, easing: 'cubic-bezier(.3, .7, .2, 1)' });
  }
}

// The "Edges only" switch: hide loose groups that have no border piece.
const isEdgePiece = p => p.row === 0 || p.col === 0 || p.row === grid - 1 || p.col === grid - 1;

function showEdgesOnly(on) {
  edgesOnly = on;
  edgesButton.setAttribute('aria-checked', on);
  for (const group of groups) {
    group.el.hidden = on && !group.locked && !group.pieces.some(isEdgePiece);
  }
  if (view.tray) fillTray();
}

// Fit everything to the current screen size. Runs at the start and on resize.
function layout() {
  if (tableEl.hidden || !level) return;            // nothing to measure behind the level map
  endIntro();
  const old = { ...view };
  measure();
  const isSameSize = old.width === view.width && old.height === view.height;
  shrinkPicture();
  for (const group of groups) for (const piece of group.pieces) renderPiece(piece, group.angle);

  for (const group of groups) {
    if (group.inTray && !view.tray) leaveTray(group);
    styleGroup(group);
    if (group.inTray) continue;                    // fillTray() finds its place
    if (group.locked) {
      group.x = view.boardX;
      group.y = view.boardY;
    } else if (old.width && !isSameSize) {
      // Keep the middle of the group at the same relative spot on the table.
      const grow = view.scale / old.scale;
      const mid = groupMiddle(group);
      group.x = (group.x + mid.x / grow) * (view.width / old.width) - mid.x;
      group.y = (group.y + mid.y / grow) * (view.height / old.height) - mid.y;
      keepOnTable(group, true);
    }
    drawGroup(group);
  }

  // At the start, or when the screen is turned, the empty space is somewhere new.
  if (!old.width || old.landscape !== view.landscape || Boolean(old.tray) !== Boolean(view.tray)) scatter();
  else if (view.tray && isSameSize) placeTray();
  else if (view.tray) fillTray();
  if (finished) placeFinishedPicture();
}


/* ---------- 7. Motion: lifting, tilting, springs and light ----------

   A group's x, y and angle change at once, and the game rules only use those.
   group.motion says how the group LOOKS on its way there. That is why the
   player never has to wait: a piece can be picked up in the middle of any
   animation.

   All moving groups are updated by one loop, stepMotion. It stops by itself
   when everything on the table is still.                                    */

const LIFT_TIME = 0.12;         // seconds to pick a piece up
const GLIDE_TIME = 0.1;         // seconds to glide into place when snapping
const LAST_GLIDE_TIME = 0.55;   // the last piece of a puzzle takes its time
const LIFT_SCALE = 0.04;        // a held piece is 4% bigger
const MAX_TILT = 4;             // degrees
const FULL_TILT_SPEED = 1100;   // pixels per second that give the full tilt

const movingGroups = new Set();
let motionFrame = 0;
let motionTime = 0;

// If dragging is slow on this device, the wide soft shadows are switched off.
let simpleShadows = false;
let frameAverage = 16;
let framesDragged = 0;

function watchSpeed(milliseconds) {
  if (!drag || simpleShadows || milliseconds > 200) return;   // long gaps are not slow drawing
  frameAverage += (milliseconds - frameAverage) * 0.04;
  if (++framesDragged > 90 && frameAverage > 24) simpleShadows = true;
}

const easeOut = part => 1 - (1 - clamp(part, 0, 1)) ** 3;

function startMotion(group) {
  movingGroups.add(group);
  group.el.classList.add('moving');
  if (!motionFrame) {
    motionTime = performance.now();
    motionFrame = requestAnimationFrame(stepMotion);
  }
}

function stepMotion(now) {
  watchSpeed(now - motionTime);
  const seconds = clamp((now - motionTime) / 1000, 0.001, 0.05);
  motionTime = now;
  for (const group of movingGroups) {
    if (reducedMotion.matches) fadeMotion(group.motion, group, seconds);
    else moveMotion(group.motion, group, seconds);
    if (isStill(group)) {
      movingGroups.delete(group);
      group.el.classList.remove('moving');
      stopMotion(group);
    }
    drawGroup(group);
  }
  motionFrame = movingGroups.size ? requestAnimationFrame(stepMotion) : 0;
}

/* A spring pulls a value towards its target. More stiffness means faster, and
   less damping means more bounce. Small steps keep it smooth on slow phones. */
function spring(motion, name, target, stiffness, damping, seconds) {
  const speed = name + 'Speed';
  const steps = Math.ceil(seconds / 0.006);
  const step = seconds / steps;
  for (let i = 0; i < steps; i++) {
    motion[speed] += ((target - motion[name]) * stiffness - motion[speed] * damping) * step;
    motion[name] += motion[speed] * step;
  }
}

function moveMotion(motion, group, seconds) {
  if (motion.held) {
    motion.heldFor += seconds;
    motion.lift = motion.liftFrom + (1 - motion.liftFrom) * easeOut(motion.heldFor / LIFT_TIME);
    // Average the speed over a few frames, because fingers move unevenly.
    const speed = (group.x - motion.lastX) / seconds;
    motion.dragSpeed += (speed - motion.dragSpeed) * Math.min(1, seconds * 14);
    motion.lastX = group.x;
  } else {
    motion.dragSpeed = 0;
    spring(motion, 'lift', 0, 460, 26, seconds);   // the tiny bounce when dropped
  }
  // Big groups tilt less, or their far ends would swing about.
  const tilt = clamp(motion.dragSpeed / FULL_TILT_SPEED, -1, 1) * MAX_TILT / group.widest;
  spring(motion, 'tilt', tilt, 260, 25, seconds);
  spring(motion, 'turn', group.angle, 520, 34, seconds);
  spring(motion, 'size', group.inTray ? view.trayScale : 1, 420, 36, seconds);
  motion.glideAge += seconds;
}

// With reduced motion nothing moves by itself; only the shadow fades.
function fadeMotion(motion, group, seconds) {
  const target = motion.held ? 1 : 0;
  const step = seconds / LIFT_TIME;
  motion.lift += clamp(target - motion.lift, -step, step);
  motion.tilt = motion.tiltSpeed = motion.liftSpeed = motion.turnSpeed = 0;
  motion.turn = group.angle;
  motion.size = group.inTray ? view.trayScale : 1;
  motion.glideAge = motion.glideTime;
}

function isStill(group) {
  const m = group.motion;
  return !m.held && m.glideAge >= m.glideTime && Math.abs(m.size - (group.inTray ? view.trayScale : 1)) < 0.003
    && Math.abs(m.lift) < 0.004 && Math.abs(m.liftSpeed) < 0.05
    && Math.abs(m.tilt) < 0.02 && Math.abs(m.tiltSpeed) < 0.3
    && Math.abs(m.turn - group.angle) < 0.05 && Math.abs(m.turnSpeed) < 1;
}

// Put a group exactly where it belongs, without any animation left.
function stopMotion(group) {
  Object.assign(group.motion, {
    lift: 0, liftSpeed: 0, tilt: 0, tiltSpeed: 0, dragSpeed: 0,
    turn: group.angle, turnSpeed: 0, glideX: 0, glideY: 0, size: group.inTray ? view.trayScale : 1, sizeSpeed: 0,
  });
}

// Show a group on the screen. Light comes from the top left, so shadows fall
// to the lower right, and further away when the group is lifted.
function drawGroup(group) {
  const { lift, tilt, turn, glideX, glideY, glideAge, glideTime, size } = group.motion;
  const calm = reducedMotion.matches;
  const left = 1 - easeOut(glideAge / glideTime);   // part of the glide still to go
  const height = clamp(lift, 0, 1);
  const slide = calm ? 1 : height;
  const scale = size * (calm ? 1 : 1 + (LIFT_SCALE * lift) / group.widest);

  group.el.style.transform = `translate(${group.x + glideX * left}px, ${group.y + glideY * left}px)`;
  group.liftEl.style.transform = `rotate(${tilt}deg) scale(${scale})`;
  const spin = ` rotate(${turn}deg)`;
  const move = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)${spin}`; };
  const thick = thickness();
  move(group.facesEl, 0, 0);
  move(group.sidesEl, thick * 0.75, thick);
  if (group.locked) {
    // Pressed into the frame: only a thin shadow close to the edge
    move(group.shadowsEl, thick * 0.9, thick * 1.2);
    group.shadowsEl.style.opacity = 0.42 * (1 - height);
  } else {
    move(group.shadowsEl, thick * 0.75 + 3.5 + slide * 5, thick + 5 + slide * 8);
    group.shadowsEl.style.opacity = simpleShadows ? 0.6 : 0.62 * (1 - height);
  }
  move(group.softEl, 5 + 9 * slide, 7 + 14 * slide);
  group.softEl.style.opacity = simpleShadows ? 0 : 0.58 * height;
}

function pickUp(group) {
  for (const animation of group.el.getAnimations()) animation.cancel();   // still being tidied up
  Object.assign(group.motion, { held: true, liftFrom: group.motion.lift, liftSpeed: 0, heldFor: 0, lastX: group.x });
  startMotion(group);
}

function putDown(group) {
  group.motion.held = false;
  startMotion(group);
}

// Move a group to a new place at once, but let it glide there on the screen.
function glideTo(group, x, y, seconds = GLIDE_TIME) {
  const { motion } = group;
  motion.glideX = group.x - x;
  motion.glideY = group.y - y;
  motion.glideAge = 0;
  motion.glideTime = seconds;
  group.x = x;
  group.y = y;
  if (reducedMotion.matches) fadeIn([group.facesEl]);
  startMotion(group);
}

const fadeIn = elements => elements.forEach(el =>
  el.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' }));

// Glide pieces that have just moved into another group. The first keyframe
// puts each canvas exactly where it was seen in its old group.
function glidePieces(group, target, seconds) {
  const { tilt, turn, lift, size: shrink } = group.motion;
  const degrees = tilt + turn - group.angle;
  const angle = (degrees * Math.PI) / 180;
  const scale = shrink * (1 + (LIFT_SCALE * lift) / group.widest);
  const mid = groupMiddle(group);
  const size = cell * view.scale;

  for (const piece of group.pieces) {
    if (reducedMotion.matches) {
      fadeIn([piece.face]);
      continue;
    }
    const dx = (piece.col + 0.5) * size - mid.x, dy = (piece.row + 0.5) * size - mid.y;
    const x = group.x - target.x + (dx * Math.cos(angle) - dy * Math.sin(angle)) * scale - dx;
    const y = group.y - target.y + (dx * Math.sin(angle) + dy * Math.cos(angle)) * scale - dy;
    const from = `translate(${x}px, ${y}px) rotate(${degrees}deg) scale(${scale})`;
    const timing = { duration: seconds * 1000, easing: 'cubic-bezier(.2, .7, .3, 1)' };
    for (const canvas of [piece.face, piece.side]) {
      canvas.animate([{ transform: from }, { transform: 'none' }], timing);
    }
    piece.shadow.animate([{ transform: from, opacity: 0 }, { transform: 'none', opacity: 1 }], timing);
  }
}

// ----- Light along a joined edge -----

const SIDES = [
  { side: 'top', row: -1, col: 0 },
  { side: 'right', row: 0, col: 1 },
  { side: 'bottom', row: 1, col: 0 },
  { side: 'left', row: 0, col: -1 },
];

// The cuts where pieces of one list touch pieces of another list.
function sharedEdges(list, others) {
  const taken = new Set(others.map(p => p.row * grid + p.col));
  const edges = [];
  for (const piece of list) {
    for (const { side, row, col } of SIDES) {
      const r = piece.row + row, c = piece.col + col;
      if (c >= 0 && c < grid && taken.has(r * grid + c)) edges.push(piece.edges[side]);
    }
  }
  return edges;
}

// Run a faint light along some cuts. "parent" is the element it moves with.
function shineAlong(edges, parent) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'seam-light');
  const lines = edges.slice(0, 16).map(cut => {
    const curves = cut.curves.map(c => 'C' + c.map(n => n * view.scale).join(' ')).join('');
    return `M${cut.start.map(n => n * view.scale).join(' ')}${curves}`;
  });
  // A wide dim line under a thin bright one looks like a glow.
  svg.innerHTML = [[7, 0.28], [2.2, 0.85]].map(([width, opacity]) => lines.map(line =>
    `<path d="${line}" pathLength="100" stroke-width="${width}" stroke-opacity="${opacity}"/>`).join('')).join('');
  parent.append(svg);

  if (reducedMotion.matches) {
    svg.animate([{ opacity: 0 }, { opacity: 0.6 }, { opacity: 0 }], 400).onfinish = () => svg.remove();
    return;
  }
  for (const path of svg.children) {
    path.style.strokeDasharray = '26 200';         // one short dash, then a long gap
    path.animate([{ strokeDashoffset: 30 }, { strokeDashoffset: -104 }],
      { duration: 480, delay: 70, easing: 'ease-in-out', fill: 'both' });
  }
  setTimeout(() => svg.remove(), 600);
}

// A short buzz, on phones that can do it.
function buzz(milliseconds) {
  if (navigator.vibrate) navigator.vibrate(milliseconds);
}


/* ---------- 8. The tray for loose pieces on small screens ----------

   On a phone there is no room to spread the pieces out, so single pieces wait
   in a tray that scrolls: along the bottom, or down the right side when the
   phone lies on its side. view.tray describes it, and is null on big screens.

   group.slot is the piece's place in the tray, counted down the first line of
   the tray, then down the next one. The tray element moves as a whole when it
   scrolls, so group.x and group.y are positions for a tray that has not been
   scrolled. trayShift() gives the difference.                              */

const TRAY_EDGE = 7;            // pixels of rim around the pieces
let trayScroll = 0;             // pixels scrolled
let trayTouch = null;           // a finger on the tray that may scroll or pick up
let trayFrame = 0;

const trayShift = () => (view.tray.across ? { x: trayScroll, y: 0 } : { x: 0, y: trayScroll });
const lineOf = group => Math.floor(group.slot / view.tray.lanes);
const visibleTray = () => groups.filter(g => g.inTray && !g.el.hidden).sort((a, b) => a.slot - b.slot);

// Work out the tray's size. "space" is the room beside or below the frame.
function measureTray(space) {
  const size = cell * view.scale;
  view.trayScale = clamp(64 / size, 0.62, 1);      // big pieces wait at a smaller size
  const step = size * view.trayScale * 1.47;       // room for a piece with tabs on both sides
  const lanes = Math.max(1, Math.floor((space * 0.6 - TRAY_EDGE * 2) / step));
  const thick = Math.round(lanes * step + TRAY_EDGE * 2);
  view.tray = view.landscape
    ? { across: false, x: view.width - thick, y: 0, w: thick, h: view.height, step, lanes }
    : { across: true, x: 0, y: view.height - thick, w: view.width, h: thick, step, lanes };
}

function styleTray() {
  const { tray } = view;
  trayEl.hidden = !tray;
  hintEl.style.bottom = (tray?.across ? tray.h : 0) + 14 + 'px';
  if (!tray) return;
  trayEl.classList.toggle('across', tray.across);
  trayEl.style.left = tray.x + 'px';
  trayEl.style.top = tray.y + 'px';
  trayEl.style.width = tray.w + 'px';
  trayEl.style.height = tray.h + 'px';
  trayPiecesEl.style.left = -tray.x + 'px';        // so pieces inside still use table positions
  trayPiecesEl.style.top = -tray.y + 'px';
}

const isOverTray = point => Boolean(view.tray) && (view.tray.across ? point.y > view.tray.y : point.x > view.tray.x);

function enterTray(group, slot) {
  group.inTray = true;
  group.slot = slot;
  trayPiecesEl.append(group.el);
}

function leaveTray(group) {
  group.inTray = false;
  group.slot = -1;
  tableEl.append(group.el);
}

// Give every visible piece in the tray a place, one after another without gaps.
function fillTray(glide = false) {
  visibleTray().forEach((group, i) => { group.slot = i; });
  placeTray(glide);
}

// Move the pieces to the places their slots stand for.
function placeTray(glide) {
  const { tray } = view, size = cell * view.scale;
  for (const group of visibleTray()) {
    const along = TRAY_EDGE + (lineOf(group) + 0.5) * tray.step;
    const down = TRAY_EDGE + (group.slot % tray.lanes + 0.5) * tray.step;
    const [piece] = group.pieces;
    const x = tray.x + (tray.across ? along : down) - (piece.col + 0.5) * size;
    const y = tray.y + (tray.across ? down : along) - (piece.row + 0.5) * size;
    if (!glide) {
      Object.assign(group, { x, y });
      stopMotion(group);
      drawGroup(group);
    } else if (Math.hypot(group.x - x, group.y - y) > 0.5) {
      glideTo(group, x, y, 0.2);
    }
  }
  scrollTray(trayScroll);
}

// Take away lines that have become empty. Other pieces keep their lane.
function closeTrayGaps() {
  const lines = [...new Set(visibleTray().map(lineOf))];
  for (const group of visibleTray()) group.slot += (lines.indexOf(lineOf(group)) - lineOf(group)) * view.tray.lanes;
  placeTray(true);
}

function takeFromTray(group) {
  const shift = trayShift();
  group.x -= shift.x;
  group.y -= shift.y;
  leaveTray(group);
  closeTrayGaps();
}

// Put a dropped piece into the nearest free place, or make a new line for it.
function putInTray(group) {
  const { tray } = view, mid = groupMiddle(group), shift = trayShift();
  group.x += shift.x;
  group.y += shift.y;
  const across = group.x + mid.x - tray.x - TRAY_EDGE, down = group.y + mid.y - tray.y - TRAY_EDGE;
  const [along, side] = tray.across ? [across, down] : [down, across];
  const others = visibleTray();
  const lines = others.length ? Math.max(...others.map(lineOf)) + 1 : 0;
  const lane = clamp(Math.floor(side / tray.step), 0, tray.lanes - 1);
  const line = clamp(Math.floor(along / tray.step), 0, lines);
  const used = others.filter(g => lineOf(g) === line).map(g => g.slot % tray.lanes);
  const free = Array.from({ length: tray.lanes }, (_, i) => i).filter(i => !used.includes(i))
    .sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane));
  if (free.length) {
    enterTray(group, line * tray.lanes + free[0]);
  } else {
    const fresh = clamp(Math.round(along / tray.step), 0, lines);
    for (const other of others) if (lineOf(other) >= fresh) other.slot += tray.lanes;
    enterTray(group, fresh * tray.lanes + lane);
  }
  placeTray(true);
  startMotion(group);                              // it shrinks to the size used in the tray
}

function scrollTray(distance) {
  const { tray } = view, inside = visibleTray();
  const length = inside.length ? (lineOf(inside.at(-1)) + 1) * tray.step + TRAY_EDGE * 2 : 0;
  const room = tray.across ? tray.w : tray.h;
  const furthest = Math.max(0, length - room);
  trayScroll = clamp(distance, 0, furthest);
  const shift = trayShift();
  trayPiecesEl.style.transform = `translate(${-shift.x}px, ${-shift.y}px)`;

  // The brass line that shows how far the tray is scrolled
  trayBar.hidden = furthest < 1;
  const bar = Math.max(36, (room - 16) * room / Math.max(length, 1));
  const place = 8 + (room - 16 - bar) * (furthest ? trayScroll / furthest : 0);
  trayBar.style.width = tray.across ? bar + 'px' : '';
  trayBar.style.height = tray.across ? '' : bar + 'px';
  trayBar.style.transform = tray.across ? `translateX(${place}px)` : `translateY(${place}px)`;
}

// Let the tray roll on after a swipe, slower and slower.
function rollTray(speed) {
  if (reducedMotion.matches) return;
  let last = performance.now();
  const step = now => {
    const seconds = Math.min(0.05, (now - last) / 1000), before = trayScroll;
    last = now;
    scrollTray(trayScroll + speed * seconds);
    speed *= Math.exp(-seconds * 3.6);
    trayFrame = Math.abs(speed) > 12 && trayScroll !== before ? requestAnimationFrame(step) : 0;
  };
  trayFrame = requestAnimationFrame(step);
}

/* A finger on the tray can mean three things. A swipe along the tray scrolls
   it, pulling a piece out of the tray picks it up, and so does holding still. */
function touchTray(event, point, group) {
  cancelAnimationFrame(trayFrame);
  tableEl.setPointerCapture(event.pointerId);
  trayTouch = {
    group, point, last: point, pointerId: event.pointerId, time: performance.now(), lastTime: performance.now(),
    scroll: trayScroll, speed: 0, scrolling: false,
    holdTimer: group && setTimeout(() => liftFromTray(trayTouch.last), 230),
  };
}

function liftFromTray(point) {
  const { group, pointerId, holdTimer } = trayTouch;
  clearTimeout(holdTimer);
  trayTouch = null;
  startDrag(group, point, pointerId);
}

function moveOnTray(point) {
  const touch = trayTouch;
  const [along, side] = view.tray.across ? ['x', 'y'] : ['y', 'x'];
  const moved = point[along] - touch.point[along], pulled = touch.point[side] - point[side];
  if (!touch.scrolling) {
    if (Math.hypot(moved, pulled) < 7) return;
    if (touch.group && pulled > Math.abs(moved) * 0.8) {
      liftFromTray(point);
      return;
    }
    clearTimeout(touch.holdTimer);
    touch.scrolling = true;
  }
  const now = performance.now(), seconds = Math.max(0.001, (now - touch.lastTime) / 1000);
  touch.speed += ((touch.last[along] - point[along]) / seconds - touch.speed) * 0.4;
  touch.last = point;
  touch.lastTime = now;
  scrollTray(touch.scroll - moved);
}

function leaveTrayTouch(event) {
  const { group, scrolling, speed, time, lastTime, holdTimer } = trayTouch;
  clearTimeout(holdTimer);
  trayTouch = null;
  if (scrolling) {
    if (performance.now() - lastTime < 80) rollTray(speed);
  } else if (group && event.type === 'pointerup') {
    tapGroup(group, time);
  }
}


/* ---------- 9. Dragging, turning and snapping ---------- */

const hitTester = makeCanvas(1, 1).getContext('2d');

// Find the top group under a point, using the real curved shape of each piece.
function groupAt(x, y) {
  const loose = groups.filter(g => !g.locked && !g.el.hidden).sort((a, b) => a.inTray - b.inTray || b.z - a.z);
  return loose.find(group => {
    // Turn the point backwards instead of turning every piece forwards.
    const mid = groupMiddle(group);
    const angle = (-group.angle * Math.PI) / 180;
    const shift = group.inTray ? trayShift() : { x: 0, y: 0 };
    const shrink = group.inTray ? view.trayScale : 1;
    const dx = (x + shift.x - group.x - mid.x) / shrink, dy = (y + shift.y - group.y - mid.y) / shrink;
    const unitX = (mid.x + dx * Math.cos(angle) - dy * Math.sin(angle)) / view.scale;
    const unitY = (mid.y + dx * Math.sin(angle) + dy * Math.cos(angle)) / view.scale;
    return group.pieces.some(piece => hitTester.isPointInPath(piece.path, unitX, unitY));
  });
}

// Fingers are less exact than a mouse, so also look a little way around them.
function groupNearFinger(x, y) {
  for (const reach of [0, 8, 16]) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
      const group = groupAt(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      if (group) return group;
    }
  }
}

function tablePoint(event) {
  const rect = tableEl.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

let mousePoint = null;      // last mouse position on the table, for the R key
let lastTap = null;         // the previous quick tap, to recognise a double-tap

function onPointerDown(event) {
  if (drag || trayTouch || finished || event.button !== 0) return;   // one piece at a time
  const point = tablePoint(event);
  const isMouse = event.pointerType === 'mouse';
  const group = isMouse ? groupAt(point.x, point.y) : groupNearFinger(point.x, point.y);
  if (isOverTray(point) && (group ? group.inTray && !isMouse : true)) {
    event.preventDefault();
    touchTray(event, point, group);
    return;
  }
  if (!group) return;
  event.preventDefault();
  startDrag(group, point, event.pointerId);
}

function startDrag(group, point, pointerId) {
  if (!clockStart) clockStart = performance.now(); // the clock starts with the first piece
  tableEl.setPointerCapture(pointerId);            // keep getting events off the table
  if (group.inTray) takeFromTray(group);
  bringToFront(group);
  pickUp(group);
  playPickUp(group.pieces.length);
  tableEl.classList.add('grabbing');
  document.body.classList.add('dragging');
  drag = {
    group,
    pointerId,
    grabX: point.x - group.x,                      // where on the piece it was picked up
    grabY: point.y - group.y,
    start: { ...point, time: performance.now() },
    moved: false,
  };
}

function onPointerMove(event) {
  const point = tablePoint(event);
  mousePoint = event.pointerType === 'mouse' ? point : null;
  if (trayTouch) {
    if (event.pointerId === trayTouch.pointerId) moveOnTray(point);
    return;
  }
  if (!drag) {
    if (event.pointerType === 'mouse') {
      tableEl.classList.toggle('can-grab', Boolean(groupAt(point.x, point.y)));
    }
    return;
  }
  if (event.pointerId !== drag.pointerId) return;

  const { group, start } = drag;
  // Ignore the tiny shake of a tap, so that a tap never moves a piece.
  if (!drag.moved && Math.hypot(point.x - start.x, point.y - start.y) < 4) return;
  drag.moved = true;
  group.x = point.x - drag.grabX;
  group.y = point.y - drag.grabY;
  keepOnTable(group);                              // stepMotion shows it on the next frame
}

function onPointerUp(event) {
  if (trayTouch && event.pointerId === trayTouch.pointerId) {
    leaveTrayTouch(event);
    return;
  }
  if (!drag || event.pointerId !== drag.pointerId) return;
  const { group, start, moved } = drag;
  dropGroup();
  if (moved || event.type === 'pointercancel') lastTap = null;
  else tapGroup(group, start.time);
}

// Two quick taps on the same group turn it.
function tapGroup(group, time) {
  if (lastTap && lastTap.group === group && time - lastTap.time < 400) {
    lastTap = null;
    turnGroup(group);
  } else {
    lastTap = { group, time };
  }
}

// Turn a group a quarter turn clockwise.
function turnGroup(group) {
  if (!level.turned || group.locked) return;
  group.angle += 90;
  hintEl.hidden = true;
  if (!group.inTray) {
    keepOnTable(group);
    bringToFront(group);
  }
  if (reducedMotion.matches) fadeIn([group.facesEl]);
  startMotion(group);
  relight(group);
  playTurn(group.pieces.length);
  if (drag) {
    // The piece may have been pushed back onto the table, so hold it from there.
    if (mousePoint) {
      drag.grabX = mousePoint.x - group.x;
      drag.grabY = mousePoint.y - group.y;
    }
  } else {
    trySnap(group);                                // it may be upright and in place now
    saveGame();
  }
}

function onKeyDown(event) {
  if (event.key.toLowerCase() !== 'r' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (tableEl.hidden || finished || document.querySelector('dialog[open]')) return;
  // Turn the piece being held, or else the one under the mouse.
  const group = drag ? drag.group : mousePoint && groupAt(mousePoint.x, mousePoint.y);
  if (group) turnGroup(group);
}

function dropGroup() {
  const { group, moved } = drag;
  drag = null;
  tableEl.classList.remove('grabbing');
  document.body.classList.remove('dragging');
  group.x = Math.round(group.x);                   // whole pixels keep the picture sharp
  group.y = Math.round(group.y);
  putDown(group);
  if (!trySnap(group)) {
    if (moved) playDrop(group.pieces.length);
    const mid = groupMiddle(group), middle = { x: group.x + mid.x, y: group.y + mid.y };
    if (isOverTray(middle)) {
      if (group.pieces.length === 1) putInTray(group);
      else if (view.tray.across) glideTo(group, group.x, view.tray.y - mid.y, 0.2);   // too big for the tray
      else glideTo(group, view.tray.x - mid.x, group.y, 0.2);
    }
  }
  saveGame();
}

// Snap a group into the frame or onto its neighbours, if it is close enough.
// Returns true when something snapped.
function trySnap(group) {
  if (!isUpright(group) || group.inTray) return false;
  if (snapToFrame(group)) return true;
  const joined = joinNeighbours(group);
  if (joined) snapToFrame(joined);                 // joining may have moved it into place
  return Boolean(joined);
}

// True when two positions are close enough to snap.
const isNear = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
  <= Math.max(cell * view.scale * SNAP_DISTANCE, SNAP_MINIMUM);

// Do any pieces of these two groups sit side by side in the finished picture?
function areNeighbours(a, b) {
  return a.pieces.some(p => b.pieces.some(q =>
    Math.abs(p.row - q.row) + Math.abs(p.col - q.col) === 1));
}

// Join a dropped group to every matching group it touches. Because x and y
// describe the whole picture's position, two groups fit together exactly
// when their x and y are the same. Returns the joined group, or null.
function joinNeighbours(group) {
  const seams = [];
  let joined = null;
  let match;
  while ((match = groups.find(other => other !== group && !other.locked && !other.inTray && !other.el.hidden && isUpright(other)
      && isNear(group, other) && areNeighbours(group, other)))) {
    seams.push(...sharedEdges(group.pieces, match.pieces));
    mergeInto(match, group);
    group = joined = match;
  }
  if (joined) {
    styleGroup(joined);
    bringToFront(joined);
    keepOnTable(joined);
    drawGroup(joined);
    playSnap(false, joined.pieces.length);
    buzz(10);
    shineAlong(seams, joined.facesEl);
  }
  return joined;
}

// Move all pieces of "group" into "target". The target stays where it is and
// the moved pieces glide the last little bit.
function mergeInto(target, group, seconds = GLIDE_TIME) {
  glidePieces(group, target, seconds);
  for (const piece of group.pieces) addPiece(target, piece);
  movingGroups.delete(group);
  group.el.remove();
  groups = groups.filter(g => g !== group);
}

// Lock a group into the frame if it is close to its correct place.
function snapToFrame(group) {
  if (!isNear(group, { x: view.boardX, y: view.boardY })) return false;

  const count = group.pieces.length;
  const placed = groups.find(g => g.locked);       // all placed pieces form one group
  const seams = placed ? sharedEdges(group.pieces, placed.pieces) : [];
  // A piece with nothing beside it gets the light around its own outline.
  shineAlong(seams.length ? seams : group.pieces.flatMap(p => Object.values(p.edges)), frameLightEl);

  const isLast = groups.every(g => g === group || g.locked);
  const seconds = isLast ? LAST_GLIDE_TIME : GLIDE_TIME;
  if (placed) {
    mergeInto(placed, group, seconds);
  } else {
    glideTo(group, view.boardX, view.boardY, seconds);
    group.locked = true;
    group.z = 1;                                   // placed pieces lie under loose ones
    group.el.style.zIndex = 1;
  }
  playSnap(true, count);
  buzz(16);
  updateCounter();
  if (isLast) finishPuzzle();
  return true;
}

function updateCounter() {
  const placed = groups.find(g => g.locked)?.pieces.length ?? 0;
  counterEl.textContent = placed === pieces.length ? 'Finished' : `${placed} of ${pieces.length}`;
  progressBar.style.transform = `scaleX(${placed / pieces.length})`;

  // Once every edge piece is in the frame, bring the middle pieces back.
  if (edgesOnly && groups.every(g => g.locked || !g.pieces.some(isEdgePiece))) {
    showEdgesOnly(false);
    if (placed < pieces.length) showHint('All the edges are in place', 2500);
  }
}


/* ---------- 10. Sound effects ----------
   Every sound is made from oscillators (tones) and noise (hiss).
   Browsers only allow sound after the player has touched the page.   */

let audio = null;           // the AudioContext, made on the first touch
let output = null;          // everything is played through this
let effects = null;         // the sound effects, with a touch of room echo
let noise = null;           // two seconds of hiss, reused by many sounds
let soundOn = loadSetting('sound', true);
let musicOn = loadSetting('music', false);

function wakeAudio() {
  if (!audio) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;                // very old browser: play silently
    audio = new AudioContextClass();
    connectAudio();
    if (musicOn) startMusic();
  }
  if (audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});
}

function connectAudio() {
  output = audio.createDynamicsCompressor();       // stops loud moments from crackling
  output.connect(audio.destination);

  // Taking off the sharpest highs makes every effect softer. The short echo
  // makes them sound as if they happen in a quiet room.
  effects = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 5200, Q: 0.3 });
  const room = new ConvolverNode(audio, { buffer: makeRoomEcho(0.35) });
  effects.connect(output);
  effects.connect(room).connect(makeGain(0.22)).connect(output);

  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
}

const makeGain = value => new GainNode(audio, { gain: value });

// A volume that rises quickly and then fades away.
function fadingGain(time, volume, length, attack = 0.002) {
  const gain = makeGain(0);
  gain.gain.setValueAtTime(0, time);
  gain.gain.linearRampToValueAtTime(volume, time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  return gain;
}

// A tone that can slide from one pitch to another.
function playTone(target, { time, from, to = from, volume, length, type = 'sine', attack }) {
  const tone = new OscillatorNode(audio, { type, frequency: from });
  tone.frequency.setValueAtTime(from, time);
  tone.frequency.exponentialRampToValueAtTime(to, time + length * 0.6);
  tone.connect(fadingGain(time, volume, length, attack)).connect(target);
  tone.start(time);
  tone.stop(time + length + 0.05);
}

// A short burst of filtered hiss.
function playNoise(target, { time, filter, frequency, volume, length, attack }) {
  const source = new AudioBufferSourceNode(audio, { buffer: noise });
  source.connect(new BiquadFilterNode(audio, { type: filter, frequency, Q: 0.9 }))
    .connect(fadingGain(time, volume, length, attack))
    .connect(target);
  source.start(time, Math.random() * 1.5, length + 0.05);
}

/* Every effect changes a little each time, as real ones do: up to 6% in pitch
   and 12% in loudness. Bigger groups sound slightly deeper and fuller.
   Returns null when effects are switched off.                              */
function effectSettings(pieceCount = 1) {
  if (!audio || !soundOn) return null;
  const weight = Math.min(1, Math.log2(pieceCount) / 5);     // 0 for one piece, 1 for 32 or more
  return {
    time: audio.currentTime,
    pitch: between(0.94, 1.06) * (1 - weight * 0.22),
    loudness: between(0.88, 1.12) * (1 + weight * 0.3),
  };
}

// The table decides how a piece sounds when it lands on it.
const TABLE_SOUNDS = {
  walnut: { knock: 290, thud: 0.3, brush: 1500 },
  felt: { knock: 190, thud: 0.3, brush: 700 },
  linen: { knock: 235, thud: 0.3, brush: 1000 },
};

// Cardboard sliding off the table: a quick breath of paper.
function playPickUp(pieceCount) {
  const sound = effectSettings(pieceCount);
  if (!sound) return;
  const { time, pitch, loudness } = sound;
  playNoise(effects, { time, filter: 'bandpass', frequency: 1500 * pitch, volume: 0.3 * loudness, length: 0.09, attack: 0.018 });
  playTone(effects, { time, from: 250 * pitch, to: 330 * pitch, volume: 0.08 * loudness, length: 0.07, attack: 0.01 });
}

// A soft landing on the table.
function playDrop(pieceCount) {
  const sound = effectSettings(pieceCount);
  if (!sound) return;
  const { time, pitch, loudness } = sound;
  const table = TABLE_SOUNDS[tableTop];
  playTone(effects, { time, from: table.knock * pitch, to: table.knock * pitch * 0.62, volume: table.thud * loudness, length: 0.13, attack: 0.004 });
  playNoise(effects, { time, filter: 'lowpass', frequency: table.brush * pitch, volume: 0.42 * loudness, length: 0.07, attack: 0.004 });
}

// Two pieces pressed together: the tab goes in, then the edges meet.
// Landing in the wooden frame adds a round, woody note.
function playSnap(inFrame, pieceCount) {
  const sound = effectSettings(pieceCount);
  if (!sound) return;
  const { time, pitch, loudness } = sound;
  playNoise(effects, { time, filter: 'bandpass', frequency: 1750 * pitch, volume: 0.3 * loudness, length: 0.035 });
  playNoise(effects, { time: time + 0.028, filter: 'bandpass', frequency: 1150 * pitch, volume: 0.42 * loudness, length: 0.05 });
  playTone(effects, { time: time + 0.028, from: 340 * pitch, to: 225 * pitch, volume: 0.2 * loudness, length: 0.1, attack: 0.003 });
  if (inFrame) {
    playTone(effects, { time: time + 0.03, from: 165 * pitch, to: 118 * pitch, volume: 0.34 * loudness, length: 0.2, attack: 0.004 });
    playTone(effects, { time: time + 0.03, from: 494 * pitch, volume: 0.045 * loudness, length: 0.24, attack: 0.004 });
  }
}

// A soft brush of cardboard being turned.
function playTurn(pieceCount) {
  const sound = effectSettings(pieceCount);
  if (!sound) return;
  const { time, pitch, loudness } = sound;
  playNoise(effects, { time, filter: 'bandpass', frequency: 900 * pitch, volume: 0.34 * loudness, length: 0.13, attack: 0.03 });
}

// Paper tearing: a run of short crackles that gets faster and lighter.
function playTear() {
  const sound = effectSettings();
  if (!sound) return;
  for (let i = 0; i < 26; i++) {
    const part = i / 26;
    playNoise(effects, {
      time: sound.time + 0.62 * part ** 0.8 + between(0, 0.012), filter: 'bandpass', frequency: between(1700, 3000) + part * 1500,
      volume: between(0.1, 0.26) * (1 - part * 0.55), length: between(0.03, 0.07), attack: 0.003,
    });
  }
}

// The picture falling into pieces: a soft patter of small cardboard taps.
function playBreak() {
  const sound = effectSettings();
  if (!sound) return;
  for (let i = 0; i < 14; i++) {
    playNoise(effects, {
      time: sound.time + (i / 14) ** 1.3 * 0.7 + between(0, 0.03), filter: 'bandpass', frequency: between(900, 1900),
      volume: between(0.08, 0.2) * (1 - i / 22), length: between(0.03, 0.06), attack: 0.002,
    });
  }
}

// A warm, slowly strummed chord. Each note is two tones that are slightly out
// of tune with each other, which gives a gentle shimmer.
function playWinChord() {
  if (!audio || !soundOn) return;
  const start = audio.currentTime + 0.2;
  const warmth = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 1500, Q: 0.3 });
  const hall = new ConvolverNode(audio, { buffer: makeRoomEcho(2.4) });
  warmth.connect(output);
  warmth.connect(hall).connect(makeGain(0.5)).connect(output);
  warmth.frequency.setValueAtTime(700, start);     // opens up, then closes again
  warmth.frequency.linearRampToValueAtTime(2100, start + 0.9);
  warmth.frequency.linearRampToValueAtTime(600, start + 4.5);

  [41, 48, 55, 60, 64, 67, 76].forEach((note, i) => {
    for (const detune of [0.9985, 1.0015]) {
      playTone(warmth, {
        time: start + i * 0.07, from: pitchOf(note) * detune,
        volume: 0.048 - i * 0.0035, length: 5 - i * 0.25, attack: 0.06, type: 'triangle',
      });
    }
  });
  if (music) {                                     // let the chord be heard over the music
    music.volume.gain.setTargetAtTime(AMBIENCE_VOLUME * 0.25, start, 0.15);
    music.volume.gain.setTargetAtTime(AMBIENCE_VOLUME, start + 4, 1);
  }
}


/* ---------- 11. Ambience: lo-fi music ----------
   The tune is made up as it plays, one bar at a time: slow jazzy chords on
   a soft electric piano, a bass, lazy drums, and now and then a few melody
   notes. Vinyl crackle and a slightly wobbly pitch give the "old tape" sound.
   Notes are written as MIDI numbers, where 60 is middle C.                 */

const AMBIENCE_VOLUME = 0.36;                      // quiet enough to sit behind the effects
const TEMPO = 74;                                  // beats per minute
const EIGHTH = 60 / TEMPO / 2;                     // length of half a beat in seconds
const BAR = EIGHTH * 8;

const CHORDS = {
  F:  { bass: 41, notes: [57, 60, 64, 67] },
  Em: { bass: 40, notes: [55, 59, 62, 64] },
  Dm: { bass: 38, notes: [53, 57, 60, 64] },
  C:  { bass: 36, notes: [52, 55, 59, 62] },
  Am: { bass: 45, notes: [55, 59, 60, 64] },
  G:  { bass: 43, notes: [53, 57, 59, 64] },
  A7: { bass: 45, notes: [55, 58, 61, 64] },
};
const PROGRESSIONS = [
  ['F', 'Em', 'Dm', 'C'],
  ['Dm', 'G', 'C', 'Am'],
  ['F', 'G', 'Em', 'A7'],
  ['Dm', 'G', 'Em', 'Am'],
];
const MELODY_NOTES = [72, 74, 76, 79, 81];         // these fit over all the chords

let music = null;                                  // the music now playing, or null

const pitchOf = note => 440 * 2 ** ((note - 69) / 12);

function startMusic() {
  if (!audio || music) return;
  const now = audio.currentTime;

  // instruments -> soft filter -> wobble -> volume -> output
  const instruments = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 2700, Q: 0.4 });
  const wobble = new DelayNode(audio, { delayTime: 0.02, maxDelayTime: 0.1 });
  const wobbleSpeed = new OscillatorNode(audio, { frequency: 0.55 });
  const volume = makeGain(0);
  volume.gain.setValueAtTime(0, now);
  volume.gain.linearRampToValueAtTime(AMBIENCE_VOLUME, now + 3);
  wobbleSpeed.connect(makeGain(0.0011)).connect(wobble.delayTime);
  wobbleSpeed.start();
  instruments.connect(wobble).connect(volume).connect(output);

  // Echo of a small room, for the piano and melody
  const room = new ConvolverNode(audio, { buffer: makeRoomEcho(1.6) });
  room.connect(makeGain(0.35)).connect(volume);

  const crackle = new AudioBufferSourceNode(audio, { buffer: makeCrackle(), loop: true });
  crackle.connect(volume);
  crackle.start();

  music = {
    instruments, room, volume, loops: [crackle, wobbleSpeed],
    nextBar: now + 0.15, barNumber: 0, chords: PROGRESSIONS[0], timer: 0,
  };
  // Timers are not exact, so bars are always planned well ahead of time.
  const planAhead = () => {
    while (music.nextBar < audio.currentTime + 1.5) {
      playBar(music.nextBar);
      music.nextBar += BAR;
    }
  };
  planAhead();
  music.timer = setInterval(planAhead, 400);
}

function stopMusic() {
  if (!music) return;
  const { volume, loops, timer } = music;
  const now = audio.currentTime;
  clearInterval(timer);
  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(0, now, 0.12);       // quick fade instead of a hard stop
  loops.forEach(loop => loop.stop(now + 1));
  setTimeout(() => volume.disconnect(), 1000);
  music = null;
}

function playBar(start) {
  const { instruments, barNumber } = music;
  const barInPhrase = barNumber % 4;
  if (barInPhrase === 0 && barNumber > 0) music.chords = pick(PROGRESSIONS);
  const chord = CHORDS[music.chords[barInPhrase]];
  // Off-beats come a little late. This "swing" makes the rhythm relaxed.
  const at = step => start + step * EIGHTH + (step % 2 ? EIGHTH * 0.2 : 0) + Math.random() * 0.008;

  // Piano: a slow strum, often followed by a quieter one
  chord.notes.forEach((note, i) => playPiano(note, at(0) + i * 0.018, 3, 0.085));
  if (Math.random() < 0.65) {
    const step = pick([3, 5]);
    chord.notes.slice(1).forEach((note, i) => playPiano(note, at(step) + i * 0.012, 1.6, 0.05));
  }

  // Bass
  const bass = pitchOf(chord.bass);
  playTone(instruments, { time: at(0), from: bass, volume: 0.3, length: 1.3, type: 'triangle', attack: 0.015 });
  playTone(instruments, { time: at(5), from: bass * pick([1, 1, 1.5]), volume: 0.2, length: 0.7, type: 'triangle', attack: 0.015 });

  // Drums join after two bars, and sometimes rest at the end of a phrase
  const resting = barInPhrase === 3 && Math.random() < 0.25;
  if (barNumber >= 2 && !resting) {
    for (const step of pick([[0, 5], [0, 3, 5], [0, 4.5]])) {
      playTone(instruments, { time: at(step), from: 120, to: 48, volume: 0.42, length: 0.24 });
    }
    for (const step of [2, 6]) {
      playNoise(instruments, { time: at(step), filter: 'bandpass', frequency: 1700, volume: 0.2, length: 0.16 });
      playTone(instruments, { time: at(step), from: 210, to: 150, volume: 0.08, length: 0.1 });
    }
    for (let step = 0; step < 8; step++) {
      playNoise(instruments, {
        time: at(step), filter: 'highpass', frequency: 6500, volume: step % 2 ? 0.05 : 0.09, length: 0.05,
      });
    }
  }

  // A few melody notes that wander up and down
  if (barNumber >= 4 && Math.random() < 0.55) {
    let index = Math.floor(Math.random() * MELODY_NOTES.length);
    for (const step of pick([[1, 2, 4], [2, 3, 5, 6], [3, 4], [4, 5, 7]])) {
      playPiano(MELODY_NOTES[index], at(step), 1.8, 0.06);
      index = clamp(index + pick([-1, -1, 1, 1, 2]), 0, MELODY_NOTES.length - 1);
    }
  }
  music.barNumber++;
}

// Electric piano: one tone gently shakes the pitch of another. The shaking
// fades quickly, so a note starts bright and becomes mellow.
function playPiano(note, time, length, loudness) {
  const pitch = pitchOf(note);
  const tone = new OscillatorNode(audio, { frequency: pitch });
  const shaker = new OscillatorNode(audio, { frequency: pitch * 2 });
  const gain = fadingGain(time, loudness * between(0.8, 1.1), length, 0.008);
  shaker.connect(fadingGain(time, pitch * 1.3, length * 0.4)).connect(tone.frequency);
  tone.connect(gain);
  gain.connect(music.instruments);
  gain.connect(music.room);
  for (const part of [tone, shaker]) {
    part.start(time);
    part.stop(time + length + 0.05);
  }
}

// A room echo is hiss that fades out.
function makeRoomEcho(seconds) {
  const length = Math.floor(audio.sampleRate * seconds);
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let side = 0; side < 2; side++) {
    const samples = buffer.getChannelData(side);
    for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

// Old record: a very quiet hiss with tiny random pops.
function makeCrackle() {
  const length = audio.sampleRate * 7;
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  let pop = 0;
  for (let i = 0; i < length; i++) {
    if (Math.random() < 9 / audio.sampleRate) pop = between(-0.12, 0.12);
    samples[i] = pop + (Math.random() * 2 - 1) * 0.0035;
    pop *= 0.93;
  }
  return buffer;
}

function showSoundButtons() {
  musicButton.setAttribute('aria-checked', musicOn);
  soundButton.setAttribute('aria-checked', soundOn);
}


/* ---------- 12. Starting and finishing a puzzle ---------- */

let confettiFrame = 0;

function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function stopClock() {
  if (clockStart) playedTime += performance.now() - clockStart;
  clockStart = 0;
  saveGame();
}

// ----- The start: the finished picture breaks into pieces -----

let intro = null;               // the animations of the start while they run

/* The pieces already lie in their places on the table. These animations only
   show them coming out of the frame. A click, touch or key ends them at once. */
function playIntro() {
  const calm = reducedMotion.matches, wait = calm ? 900 : 950;
  placeFinishedPicture();
  finishedEl.classList.add('intro');
  const parts = [finishedEl.animate([{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: wait + 150, fill: 'both' })];

  for (const { el, liftEl, angle } of groups) {
    if (calm) {
      parts.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: wait, fill: 'backwards' }));
      continue;
    }
    const timing = { duration: between(560, 760), delay: wait + Math.random() * 330, easing: 'cubic-bezier(.45, .05, .2, 1)', fill: 'backwards' };
    parts.push(
      el.animate([{ transform: `translate(${view.boardX}px, ${view.boardY}px)` }, { transform: el.style.transform }], timing),
      // Turned pieces start upright and turn on their way.
      liftEl.animate([{ transform: `rotate(${-angle % 360}deg)` }, { transform: liftEl.style.transform }], timing),
    );
  }
  const mine = intro = { parts, soundTimer: setTimeout(playBreak, wait) };
  Promise.all(parts.map(part => part.finished)).then(() => { if (intro === mine) endIntro(); }, () => {});
}

function endIntro() {
  if (!intro) return;
  const { parts, soundTimer } = intro;
  intro = null;
  clearTimeout(soundTimer);
  finishedEl.classList.remove('intro');
  for (const part of parts) part.cancel();
}

// ----- The end: light, picture, confetti, and a place on the wall -----

// Wait a moment. A click or touch makes the wait end early.
let skipPause = () => {};

function pause(milliseconds) {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, milliseconds);
    skipPause = () => { clearTimeout(timer); resolve(); };
  });
}

function finishPuzzle() {
  // Everything that matters is saved first; the rest is only for the eyes.
  finished = true;
  peek(false);
  peekButton.hidden = pauseButton.hidden = true;
  stopClock();
  saveSetting('game', null);
  hintEl.hidden = true;

  const isPhoto = level.id === PHOTO_BOX.id;
  const timeKey = level.key ?? level.id;
  const oldBest = bestTimes[timeKey];
  const isBest = !oldBest || playedTime < oldBest;
  if (isBest && !isPhoto) {
    bestTimes[timeKey] = Math.round(playedTime);
    saveSetting('bestTimes', bestTimes);           // this also unlocks the next level
  }
  winTimeEl.textContent = formatTime(playedTime);
  winBestEl.textContent = isPhoto ? `${pieces.length} pieces` : isBest ? 'New best time!' : 'Best: ' + formatTime(oldBest);
  const hasNext = LEVELS.includes(level) && level !== LEVELS.at(-1);
  const hasPresents = isJourneyDone() && PRESENTS.some(isWrapped);
  nextButton.textContent = isPhoto ? 'Choose another photo' : hasNext ? 'Next puzzle' : hasPresents ? 'Open the bonus boxes' : 'Choose another puzzle';
  winMapButton.hidden = !isPhoto && !hasNext;      // the big button already leads to the shelf
  celebrate(addToGallery());
}

async function celebrate(entry) {
  const calm = reducedMotion.matches, visit = lastChange;
  const isOver = () => !finished || lastChange !== visit;    // the player has already moved on

  await pause(calm ? 150 : LAST_GLIDE_TIME * 1000);          // the last piece slides home
  if (isOver()) return;
  placeFinishedPicture();
  finishedEl.classList.add('show');                          // the cut lines fade away
  if (!calm) sweepEl.classList.add('run');
  playWinChord();
  await pause(calm ? 0 : 900);
  if (isOver()) return;
  startConfetti();
  await pause(calm ? 900 : 1500);
  if (isOver()) return;
  await hangPicture(entry);
  if (isOver()) return;
  winPanel.hidden = false;
  nextButton.focus({ preventScroll: true });
}

// Lay the uncut picture over the pieces.
function placeFinishedPicture() {
  finishedEl.width = finishedEl.height = boardPicture.width;
  finishedEl.getContext('2d').drawImage(boardPicture, 0, 0);
  for (const el of [finishedEl, sweepEl]) {
    el.style.left = view.boardX + 'px';
    el.style.top = view.boardY + 'px';
    el.style.width = el.style.height = UNITS * view.scale + 'px';
  }
}

// Show the finished picture while its button is held down.
let peekStart = 0;

function peek(on) {
  if (on) {
    if (finished || peekStart) return;
    placeFinishedPicture();
    peekStart = performance.now();
  } else {
    // A quick click only gives a flash, so explain the button.
    if (peekStart && performance.now() - peekStart < 250) showHint('Keep holding to see the finished picture', 2500);
    peekStart = 0;
  }
  finishedEl.classList.toggle('peek', on);
}

// Show a short message at the bottom of the table.
let hintTimer = 0;

function showHint(text, milliseconds) {
  clearTimeout(hintTimer);
  hintEl.textContent = text;
  hintEl.hidden = false;
  hintTimer = setTimeout(() => { hintEl.hidden = true; }, milliseconds);
}

function startConfetti() {
  if (reducedMotion.matches) return;
  const sharpness = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth, height = window.innerHeight;
  confettiEl.width = width * sharpness;
  confettiEl.height = height * sharpness;
  const ctx = confettiEl.getContext('2d');
  const colours = ['#1d3f31', '#56806a', '#9db8a3', '#c39a4a', '#e2c581', '#f7efde', '#fffaf0'];
  const bits = Array.from({ length: 170 }, () => ({
    x: Math.random() * width,
    y: between(-height * 0.9, -10),                // start at different heights above the table
    fall: between(130, 260),                       // pixels per second
    sway: between(15, 45),
    phase: between(0, 6),
    spin: between(-5, 5),
    size: between(6, 11),
    colour: pick(colours),
  }));

  const begin = performance.now();
  const draw = now => {
    const time = Math.max(0, now - begin) / 1000;
    let falling = false;
    ctx.setTransform(sharpness, 0, 0, sharpness, 0, 0);
    ctx.clearRect(0, 0, width, height);
    for (const bit of bits) {
      const y = bit.y + bit.fall * time;
      if (y > height + 20) continue;
      falling = true;
      ctx.save();
      ctx.translate(bit.x + Math.sin(time * 2 + bit.phase) * bit.sway, y);
      ctx.rotate(bit.phase + bit.spin * time);
      ctx.scale(1, Math.cos(time * 5 + bit.phase)); // looks like paper turning over
      ctx.fillStyle = bit.colour;
      ctx.fillRect(-bit.size / 2, -bit.size / 3, bit.size, bit.size * 0.66);
      ctx.restore();
    }
    if (falling) confettiFrame = requestAnimationFrame(draw);
  };
  confettiFrame = requestAnimationFrame(draw);
}

// Clear everything the last win left behind.
function clearWin() {
  finished = false;
  skipPause = () => {};
  cancelAnimationFrame(confettiFrame);
  confettiEl.width = confettiEl.width;             // setting the size wipes a canvas
  finishedEl.classList.remove('show');
  sweepEl.classList.remove('run');
  winPanel.hidden = true;
}


/* ---------- 13. The gallery of finished puzzles ----------
   One entry per picture: { key, id, name, count, turned, time, date }. Bonus
   puzzles have one for every size they were finished in. Photos also keep a
   small copy of themselves in "image". The newest hangs first.     */

// Puzzles finished before the gallery existed have a best time but no date.
const gallery = loadSetting('gallery', null)
  ?? LEVELS.filter(item => bestTimes[item.id]).map(item => (
    { key: item.id, id: item.id, name: item.name, count: item.grid ** 2, time: bestTimes[item.id], date: null }));

// Add the puzzle that was just finished. A level keeps its best time.
function addToGallery() {
  const key = level.key ?? level.id;
  const old = gallery.find(entry => entry.key === key);
  if (old && old.date && old.time <= playedTime) return old;
  const entry = { key, id: level.id, name: level.name, count: pieces.length, turned: level.turned, time: Math.round(playedTime), date: new Date().toISOString() };
  if (level.id === PHOTO_BOX.id) entry.image = copyPicture(picture, 700).toDataURL('image/jpeg', 0.82);
  if (old) gallery.splice(gallery.indexOf(old), 1);
  gallery.unshift(entry);
  if (!saveSetting('gallery', gallery)) winBestEl.textContent = 'This browser has no room to keep the picture';
  return entry;
}

function copyPicture(source, pixels) {
  const canvas = makeCanvas(pixels, pixels), ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, pixels, pixels);
  return canvas;
}

// The picture of an entry as an element: a photo, or a level painted by code.
function makeArt(entry, pixels) {
  if (entry.image) {
    const image = new Image();
    image.src = entry.image;
    image.alt = '';
    return image;
  }
  const item = PUZZLES.find(one => one.id === entry.id);
  return item.preview && pixels <= 500 ? copyPicture(item.preview, pixels) : makePicture(item.draw ?? (ctx => drawStandIn(ctx, item)), pixels);
}

const describePieces = entry => `${entry.count} ${entry.turned ? 'turned ' : ''}pieces in ${formatTime(entry.time)}`;
const describeDate = entry => (entry.date
  ? new Date(entry.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Finished earlier');

function drawGallery() {
  galleryEmptyEl.hidden = gallery.length > 0;
  galleryListEl.replaceChildren(...gallery.map(entry => {
    const button = document.createElement('button');
    button.className = 'hung';
    button.type = 'button';
    button.innerHTML = '<span class="wire"></span><span class="picture-frame"></span><span class="plate"><span class="name"></span><span></span><span></span></span>';
    const [name, facts, date] = button.querySelector('.plate').children;
    name.textContent = entry.name;
    facts.textContent = describePieces(entry);
    date.textContent = describeDate(entry);
    const art = makeArt(entry, 500);
    art.classList.add('art');
    button.querySelector('.picture-frame').append(art);
    button.addEventListener('click', () => openViewer(entry));
    const place = document.createElement('li');
    place.append(button);
    return place;
  }));
}

function showGallery() {
  peek(false);
  if (drag) dropGroup();
  stopClock();
  showScreen('gallery');
  drawGallery();
}

/* Carry the finished picture from the table to its frame on the gallery wall.
   The wall already shows the empty frame; a copy of the picture flies to it. */
async function hangPicture(entry) {
  const from = finishedEl.getBoundingClientRect();
  const flying = copyPicture(boardPicture, boardPicture.width);
  flying.className = 'flying';
  document.body.append(flying);
  showGallery();
  galleryEl.classList.add('celebrating');          // keeps room for the win panel
  galleryEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });

  const place = galleryListEl.children[gallery.indexOf(entry)];
  place.scrollIntoView({ block: 'nearest' });
  const art = place.querySelector('.art'), to = art.getBoundingClientRect();
  Object.assign(flying.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
  const calm = reducedMotion.matches;
  if (!calm) {
    art.style.visibility = 'hidden';
    const start = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;
    await flying.animate([{ transform: start }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.5, 0, .2, 1)' }).finished.catch(() => {});
    art.style.visibility = '';
  }
  flying.remove();
  if (galleryEl.hidden) return;
  if (!calm) {                                     // the frame swings a little on its nail
    const swing = [0, 1.6, -1, 0.5, 0].map(angle => ({ transform: `rotate(${angle}deg)` }));
    place.firstElementChild.animate(swing, { duration: 700, easing: 'ease-out' });
  }
  playSnap(true, 4);
}

// ----- Looking at one picture up close -----

function openViewer(entry) {
  const pixels = Math.ceil(Math.min(window.innerWidth, window.innerHeight, 760) * Math.min(sharpness(), 2));
  viewerArtEl.replaceChildren(makeArt(entry, pixels));
  document.getElementById('viewerName').textContent = entry.name;
  document.getElementById('viewerFacts').textContent = `${describePieces(entry)}. ${describeDate(entry)}`;
  removeButton.hidden = !entry.image;
  removeButton.onclick = async () => {
    if (!await askPlayer('Remove this photo?', 'It is taken out of your gallery and out of this browser.', 'Remove', 'Keep it')) return;
    gallery.splice(gallery.indexOf(entry), 1);
    saveSetting('gallery', gallery);
    forgetPhoto(entry.key);
    drawGallery();
    closeDialog(viewerDialog);
  };
  openDialog(viewerDialog);
}


/* ---------- 14. Dialogs, menu and moving between screens ----------
   The dialogs are <dialog> elements: the browser keeps the keyboard inside
   them and closes them with Escape, and the CSS gives them our own look.   */

function openDialog(dialog) {
  if (drag) dropGroup();
  stopClock();                                     // it runs again when a piece is picked up
  dialog.classList.remove('closing');
  dialog.showModal();
  const from = reducedMotion.matches ? 'none' : dialog === menuDialog ? 'translateX(60px)' : 'translateY(16px)';
  dialog.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
}

async function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains('closing')) return;
  dialog.classList.add('closing');
  const to = !reducedMotion.matches && dialog === menuDialog ? 'translateX(40px)' : 'none';
  const animation = dialog.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], { duration: 140, fill: 'forwards' });
  await animation.finished;
  dialog.close();
  animation.cancel();
}

for (const dialog of [menuDialog, pauseDialog, questionDialog, photoDialog, bonusDialog, viewerDialog]) {
  dialog.addEventListener('cancel', event => {     // the Escape key
    if (event.target !== dialog) return;           // closing the file window also says "cancel"
    event.preventDefault();
    closeDialog(dialog);
  });
  dialog.addEventListener('click', event => {      // a click beside the dialog, or on a close button
    if (event.target === dialog || event.target.closest('[data-close]')) closeDialog(dialog);
  });
}

function openMenu() {
  puzzleOptions.hidden = tableEl.hidden;
  edgesButton.hidden = tidyButton.hidden = finished;
  openDialog(menuDialog);
}

function openPause() {
  openDialog(pauseDialog);
  document.getElementById('pauseLevel').textContent = level.name;
  document.getElementById('pauseTime').textContent = formatTime(playedTime);
  document.getElementById('pauseCount').textContent = counterEl.textContent + ' pieces placed';
}

// Ask a yes or no question. Use it with await; closing the dialog means no.
function askPlayer(title, text, yes, no = 'Keep playing') {
  document.getElementById('questionTitle').textContent = title;
  document.getElementById('questionText').textContent = text;
  const yesButton = document.getElementById('questionYes');
  yesButton.textContent = yes;
  document.getElementById('questionNo').textContent = no;
  openDialog(questionDialog);
  return new Promise(resolve => {
    let answer = false;
    yesButton.onclick = () => { answer = true; closeDialog(questionDialog); };
    document.getElementById('questionNo').onclick = () => closeDialog(questionDialog);
    questionDialog.onclose = () => resolve(answer);
  });
}

// Fade out what is on the screen, make a change, and fade the result in.
// If the player chooses something else during the fade, only that happens.
let lastChange = 0;

const shownScreen = () => [mapEl, tableEl, galleryEl].find(screen => !screen.hidden);

async function changeScreen(change) {
  const mine = ++lastChange;
  const old = shownScreen();
  const fadeOut = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
  await fadeOut.finished.catch(() => {});
  if (mine === lastChange) {
    change();
    const now = shownScreen();
    const rise = now !== tableEl && !reducedMotion.matches ? 'translateY(12px)' : 'none';
    now.animate([{ opacity: 0, transform: rise }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
  }
  fadeOut.cancel();
}

async function restartLevel() {
  await closeDialog(menuDialog);
  if (isInProgress() && !await askPlayer('Start again?', 'The pieces go back on the table and the clock returns to zero.', 'Start again')) return;
  changeScreen(() => startLevel(level));
}


/* ---------- 15. The shelf and saved progress ----------
   Two rows of puzzle boxes: the journey, and the bonus collection with "My
   puzzle" at its end. A locked level is wrapped in brown paper; a locked
   bonus box is wrapped as a present. The paper tears open the first time the
   shelf shows the box unlocked. */

// For testing, adding #unlock to the page address opens every box.
const everythingOpen = () => location.hash === '#unlock';

const levelsDone = () => LEVELS.filter(item => bestTimes[item.id]).length;

// Ids of the boxes whose paper is already off. Players from before the shelf
// was added start with all their unlocked boxes open.
const openedBoxes = loadSetting('openedBoxes', null)
  ?? LEVELS.filter((item, index) => index === 0 || bestTimes[LEVELS[index - 1].id]).map(item => item.id);

// Players who finished the last level before the bonus row existed get the
// whole row open straight away. This is decided once, on their first visit.
let hadFinished = loadSetting('hadFinished', null);
if (hadFinished === null) {
  hadFinished = Boolean(bestTimes[LEVELS.at(-1).id]);
  saveSetting('hadFinished', hadFinished);
  if (hadFinished) openedBoxes.push(...PRESENTS.map(item => item.id));
}
saveSetting('openedBoxes', openedBoxes);

const isJourneyDone = () => hadFinished || levelsDone() === LEVELS.length;

// A level opens when the one before it is finished. All presents open
// together, when the whole journey is finished.
function isUnlocked(item) {
  if (everythingOpen()) return true;
  const index = LEVELS.indexOf(item);
  if (index < 0) return isJourneyDone();
  return index === 0 || Boolean(bestTimes[LEVELS[index - 1].id]);
}

const isWrapped = item => !everythingOpen() && (!isUnlocked(item) || !openedBoxes.includes(item.id));

// True when a puzzle on the table has been started but not finished.
const isInProgress = () => Boolean(level) && !finished && (playedTime > 0 || clockStart > 0);

const LOCK_ICON = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-lock"/></svg>';
const BOX_DEPTHS = [11, 15, 9, 13, 17, 12];        // how thick the bonus boxes are, in pixels
const BOX_HEIGHTS = [1350, 1290, 1390, 1320, 1370, 1300, 1400];    // for a box that is 1000 wide

const findBox = item => mapEl.querySelector(`.level[data-id="${item.id}"]`);

function drawMap() {
  const columns = Math.max(LEVELS.length, PRESENTS.length);
  cupboardEl.style.setProperty('--columns', columns);
  cupboardEl.classList.toggle('many', columns > 6);                // then the rows scroll on every screen
  for (const [rowEl, items] of [[journeyRowEl, LEVELS], [bonusRowEl, PRESENTS]]) {
    rowEl.replaceChildren(...items.map((item, index) => {
      const place = document.createElement('li');
      place.append(drawBox(item, index));
      return place;
    }));
    if (items.length < columns) {                                  // something nice in the empty place
      const place = document.createElement('li');
      place.className = 'ornament';
      place.setAttribute('aria-hidden', 'true');
      place.append(shelfOrnament ??= makeOrnament());
      rowEl.append(place);
    }
  }
  bonusNoteEl.textContent = isJourneyDone() || everythingOpen() ? '' : `Opens after the journey: ${levelsDone()} of ${LEVELS.length} done`;
  if (level) findBox(level).scrollIntoView({ block: 'nearest', inline: 'center' });
}

// One box as a button, with its label on the front of the shelf.
function drawBox(item, index) {
  const isLevel = LEVELS.includes(item), unlocked = isUnlocked(item);
  const hasWon = !isLevel && wonSizes(item).length > 0;
  const best = bestTimes[item.id];
  let count = isLevel ? `${item.grid ** 2} pieces` : `${BONUS_SIZES[0] ** 2} to ${BONUS_SIZES.at(-1) ** 2} pieces`;
  let status = best ? 'Best: ' + formatTime(best) : hasWon ? 'Finished' : 'Not finished yet';
  if (item === PHOTO_BOX) [count, status] = ['Your own photo', 'Choose a photo'];
  if (item.id === level?.id && isInProgress()) status = 'In progress';
  if (isLevel && !unlocked) status = `Finish level ${index}`;

  const button = document.createElement('button');
  button.className = 'level';
  button.type = 'button';
  button.dataset.id = item.id;
  button.style.setProperty('--spine', INK[item.spine]);
  button.style.setProperty('--depth', (isLevel ? 9 + index * 2 : BOX_DEPTHS[index % BOX_DEPTHS.length]) + 'px');
  button.style.setProperty('--tall', BOX_HEIGHTS[(index + (isLevel ? 0 : 3)) % BOX_HEIGHTS.length]);
  button.innerHTML = `
    <span class="box">
      <span class="preview"></span>
      <span class="lid"><span class="name">${item.name}</span><span>${count}${item.turned ? ', turned' : ''}</span></span>
    </span>
    <span class="best">${status}</span>`;
  const box = button.firstElementChild;
  if (item.preview) box.querySelector('.preview').append(item.preview);
  if (hasWon) box.insertAdjacentHTML('beforeend', '<span class="badge"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-done"/></svg></span>');
  if (isWrapped(item)) box.append(isLevel ? wrapLevel(item, index, count) : wrapPresent(item, index));

  if (isLevel) {
    button.disabled = !unlocked;
    button.setAttribute('aria-label', `Level ${index + 1}, ${item.name}, ${count}. ${unlocked ? status : 'Locked. ' + status + ' to open it'}`);
  } else if (unlocked) {
    button.setAttribute('aria-label', `${item.name}, ${count}. ${status}`);
  } else {
    // Not really disabled, because a click explains how to open the box.
    button.classList.add('locked');
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-label', `${item.name}. Locked. ${howToOpen()}`);
  }
  button.addEventListener('click', () => (unlocked ? openLevel(item) : refuse(button)));
  return button;
}

const howToOpen = () => `Finish all ${LEVELS.length} journey levels to open this. ${levelsDone()} of ${LEVELS.length} done.`;

// A click on a locked present: it wobbles and says how to open it.
function refuse(button) {
  showShelfMessage(howToOpen());
  if (reducedMotion.matches) return;
  const wobble = [0, -2.2, 1.8, -1.2, 0.7, 0].map(angle => ({ transform: `rotate(${angle}deg)` }));
  button.firstElementChild.animate(wobble, { duration: 480, easing: 'ease-in-out' });
}

let messageTimer = 0;

function showShelfMessage(text) {
  clearTimeout(messageTimer);
  shelfMessageEl.textContent = text;
  shelfMessageEl.hidden = false;
  messageTimer = setTimeout(() => { shelfMessageEl.hidden = true; }, 5000);
}

/* Find the picture of a puzzle: the file named under "image" if it exists,
   or else its "draw" function, or else a plain stand-in. */
function findPicture(item) {
  item.ready ??= (async () => {
    if (item.image) {
      try {
        const image = new Image();
        image.src = item.image;
        await image.decode();
        const side = Math.min(image.naturalWidth, image.naturalHeight);      // the middle square
        item.draw = ctx => ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, UNITS, UNITS);
      } catch { /* there is no such file */ }
    }
    item.draw ??= ctx => drawStandIn(ctx, item);
  })();
  return item.ready;
}

// Paint the small pictures one at a time, so the page appears straight away.
async function drawPreviews() {
  for (const item of PUZZLES) {
    await findPicture(item);
    item.preview ??= makePicture(item.draw, 500);
    if (!mapEl.hidden) findBox(item).querySelector('.preview').append(item.preview);
    await new Promise(done => setTimeout(done));
  }
}

// The wood of the shelves
function paintShelf() {
  const wood = makeCanvas(1, 1);
  paintTable(wood, 'walnut', 2600, 64, 1);
  mapEl.style.setProperty('--wood', `url(${wood.toDataURL('image/jpeg', 0.9)})`);
}

// ----- Wrapping and unwrapping -----

function wrapLevel(item, index, count) {
  const paper = document.createElement('span');
  paper.className = 'wrapping';
  paper.innerHTML = `<span class="tag">${LOCK_ICON}${count}</span>`;
  paper.prepend(item.wrapping ??= makeWrapping(index));
  return paper;
}

// A present shows only its name.
function wrapPresent(item, index) {
  const paper = document.createElement('span');
  paper.className = 'wrapping present';
  paper.style.setProperty('--paper', INK[PRESENT_PAPERS[index % PRESENT_PAPERS.length].paper]);
  paper.innerHTML = `<span class="ribbon"></span><span class="tag">${item.name}</span>`;
  item.wrapping ??= makePresentPaper(index);
  item.ribbon ??= makeRibbon(index);
  paper.prepend(item.wrapping);
  paper.querySelector('.ribbon').append(item.ribbon);
  return paper;
}

let unwrapping = Promise.resolve();                 // done when no paper is being torn

// Tear the paper off every box that was unlocked since the shelf was last shown.
async function openNewBoxes() {
  const isNew = item => isUnlocked(item) && isWrapped(item);
  const newLevels = LEVELS.filter(isNew), newPresents = PRESENTS.filter(isNew);
  openedBoxes.push(...[...newLevels, ...newPresents].map(item => item.id));
  saveSetting('openedBoxes', openedBoxes);         // saved first, so it never plays twice
  for (const item of newLevels) await unwrap(findBox(item).querySelector('.wrapping'), item);
  if (newPresents.length) await openPresents(newPresents);
}

async function unwrap(paper, item) {
  paper.closest('li').scrollIntoView({ block: 'center', inline: 'center' });
  const scraps = reducedMotion.matches ? [] : tearWrapping(item.wrapping);
  await new Promise(done => setTimeout(done, 550));           // let the shelf fade in first
  if (reducedMotion.matches) {
    await paper.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished.catch(() => {});
    paper.remove();
    return;
  }
  const box = paper.parentElement;
  const wiggle = ['none', 'rotate(-1.2deg)', 'rotate(1.2deg)', 'rotate(-.6deg)', 'none'].map(transform => ({ transform }));
  await box.animate(wiggle, { duration: 260 }).finished.catch(() => {});

  playTear();
  buzz(12);
  paper.replaceChildren(...scraps.map(scrap => scrap.canvas));
  await Promise.all(dropScraps(scraps, 1050, 130).map(fall => fall.finished.catch(() => {})));
  paper.remove();
}

// The scraps part at the rip, then fall to both sides.
function dropScraps(scraps, duration, pause) {
  return scraps.map(({ canvas, side, part }) => canvas.animate([
    { transform: 'none', opacity: 1, easing: 'ease-out' },
    { transform: `translate(${side * 7}%, ${-2 + part}%) rotate(${side * between(2, 5)}deg)`, opacity: 1, offset: 0.28, easing: 'ease-in' },
    { opacity: 1, offset: 0.75 },
    { transform: `translate(${side * between(45, 80)}%, ${between(55, 85)}%) rotate(${side * between(30, 75)}deg)`, opacity: 0 },
  ], { duration: duration * between(0.92, 1.08), delay: part * pause, fill: 'both' }));
}

/* The journey is finished: the ribbons fall and the paper tears, one box after
   the other from left to right. A click, touch or key jumps to the end. */
let skipPresents = null;                           // a function while the presents are opening

async function openPresents(items) {
  const papers = items.map(item => findBox(item).querySelector('.wrapping'));
  const calm = reducedMotion.matches;
  const scraps = calm ? [] : items.map(item => tearWrapping(item.wrapping));
  const running = [], timers = [];
  let skipped = false, wake;
  const stopped = new Promise(done => { wake = done; });
  const wait = milliseconds => Promise.race([stopped, new Promise(done => timers.push(setTimeout(done, milliseconds)))]);
  const play = async animations => {
    running.push(...animations);
    await Promise.all(animations.map(animation => animation.finished.catch(() => {})));
  };
  const skip = skipPresents = () => {
    skipped = true;
    skipPresents = null;
    timers.forEach(clearTimeout);
    running.forEach(animation => animation.finish());
    papers.forEach(paper => paper.remove());
    wake();
  };

  bonusRowEl.closest('section').scrollIntoView({ block: 'nearest' });
  bonusRowEl.scrollLeft = 0;
  await wait(calm ? 300 : 250);                    // let the shelf fade in first
  if (calm && !skipped) {
    await play(papers.map(paper => paper.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' })));
  } else if (!skipped) {
    await Promise.all(papers.map(async (paper, i) => {
      await wait(i * 1900 / Math.max(5, papers.length - 1));
      if (skipped) return;
      const place = paper.closest('li');           // on a phone, the row follows along
      bonusRowEl.scrollTo({ left: place.offsetLeft - (bonusRowEl.clientWidth - place.offsetWidth) / 2, behavior: 'smooth' });
      play([paper.querySelector('.ribbon').animate([
        { transform: 'none', opacity: 1, easing: 'ease-in' },
        { transform: `translateY(38%) rotate(${i % 2 ? -7 : 7}deg)`, opacity: 1, offset: 0.7, easing: 'linear' },
        { transform: `translateY(62%) rotate(${i % 2 ? -11 : 11}deg)`, opacity: 0 },
      ], { duration: 460, fill: 'forwards' })]);
      await wait(270);
      if (skipped) return;
      if (i % 2 === 0) playTear();                 // every second one, or it gets too loud
      buzz(8);
      paper.classList.add('torn');
      paper.querySelector('.tag').remove();
      paper.querySelector('canvas').replaceWith(...scraps[i].map(scrap => scrap.canvas));
      await play(dropScraps(scraps[i], 850, 70));
    }));
  }
  if (skipPresents === skip) skipPresents = null;
  papers.forEach(paper => paper.remove());
  if (!mapEl.hidden) showShelfMessage('The bonus collection is open. Play in any order you like.');
}

// ----- Moving on -----

function showScreen(name) {
  mapEl.hidden = name !== 'map';
  tableEl.hidden = name !== 'table';
  galleryEl.hidden = name !== 'gallery';
  gameTitle.hidden = name === 'table';
  gameTitle.textContent = name === 'gallery' ? 'My gallery' : 'Tabletop Jigsaw';
  gameTitle.classList.toggle('on-wall', name === 'gallery');
  galleryButton.hidden = name !== 'map';
  shelfButton.hidden = name !== 'gallery';
  progressEl.hidden = name !== 'table';
  peekButton.hidden = pauseButton.hidden = name !== 'table' || finished;
  galleryEl.classList.remove('celebrating');
  shelfMessageEl.hidden = true;
  if (name !== 'gallery') winPanel.hidden = true;
}

function showMap() {
  peek(false);
  if (drag) dropGroup();
  stopClock();                                     // it runs again when a piece is picked up
  skipPresents?.();
  showScreen('map');
  drawMap();
  unwrapping = openNewBoxes();
}

// The big button after a win. Levels lead to the next level, which is
// unwrapped on the shelf first if it is new. Other puzzles lead to the shelf.
async function openNextLevel() {
  const next = LEVELS.includes(level) && LEVELS[LEVELS.indexOf(level) + 1];
  if (level.id === PHOTO_BOX.id) {
    await changeScreen(showMap);
    if (!mapEl.hidden) openPhotoSetup();
    return;
  }
  if (!next) {
    changeScreen(showMap);
    return;
  }
  if (!isWrapped(next)) {
    changeScreen(() => startLevel(next));
    return;
  }
  await changeScreen(showMap);
  const visit = lastChange;
  await unwrapping;
  await new Promise(done => setTimeout(done, 700));                // a moment to see the picture
  const playerIsBusy = lastChange !== visit || mapEl.hidden || document.querySelector('dialog[open]');
  if (!playerIsBusy) changeScreen(() => startLevel(next));
}

// Go back to the puzzle on the table.
function continuePuzzle() {
  changeScreen(() => {
    showScreen('table');
    if (tableEl.clientWidth !== view.width || tableEl.clientHeight !== view.height) layout();
  });
}

async function startNewPuzzle(newLevel) {
  if (isInProgress() && !await askPlayer('Start a new puzzle?', `Your progress in ${level.name} will be lost.`, 'Start new puzzle')) return;
  changeScreen(() => startLevel(newLevel));
}

function openLevel(item) {
  if (BONUS.includes(item)) openBonusPanel(item);
  else if (isInProgress() && item.id === level.id) continuePuzzle();
  else if (item === PHOTO_BOX) openPhotoSetup();
  else startNewPuzzle(item);
}

// ----- The panel of a bonus puzzle -----

const BONUS_SIZES = [3, 4, 5, 6, 8];               // pieces per side: 9 to 64 pieces
let bonusItem = null;                              // the puzzle shown in the panel
let bonusGrid = 4;
let bonusTurned = false;

// Every size, turned or not, is a puzzle of its own with its own best time.
const bonusKey = (item, size, turned) => `${item.id}-${size ** 2}${turned ? '-turned' : ''}`;
const makeBonusLevel = (item, size, turned) => ({ ...item, key: bonusKey(item, size, turned), grid: size, turned });
const wonSizes = item => BONUS_SIZES.flatMap(size => [false, true].filter(turned => bestTimes[bonusKey(item, size, turned)]));

async function openBonusPanel(item) {
  await findPicture(item);
  bonusItem = item;
  if (isInProgress() && level.id === item.id) [bonusGrid, bonusTurned] = [level.grid, level.turned];
  document.getElementById('bonusName').textContent = item.name;
  const art = copyPicture(item.preview ??= makePicture(item.draw, 500), 500);
  art.setAttribute('role', 'img');
  art.setAttribute('aria-label', 'The finished picture');
  document.getElementById('bonusArt').replaceChildren(art);
  showBonusChoices();
  openDialog(bonusDialog);
}

const isBonusOnTable = () => isInProgress() && level.key === bonusKey(bonusItem, bonusGrid, bonusTurned);

function showBonusChoices() {
  for (const button of bonusSizesEl.children) button.setAttribute('aria-checked', Number(button.dataset.grid) === bonusGrid);
  bonusTurnButton.setAttribute('aria-checked', bonusTurned);
  const best = bestTimes[bonusKey(bonusItem, bonusGrid, bonusTurned)];
  document.getElementById('bonusBest').textContent = best ? 'Best time: ' + formatTime(best) : 'No best time yet';
  playBonusButton.textContent = isBonusOnTable() ? 'Continue' : 'Play';
}

async function playBonus() {
  const isBack = isBonusOnTable(), newLevel = makeBonusLevel(bonusItem, bonusGrid, bonusTurned);
  await closeDialog(bonusDialog);
  if (isBack) continuePuzzle(); else startNewPuzzle(newLevel);
}

// Fill an element with one round choice per puzzle size.
function addSizeButtons(element, sizes, choose) {
  element.replaceChildren(...sizes.map(size => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.dataset.grid = size;
    button.textContent = size ** 2;
    button.addEventListener('click', () => choose(size));
    return button;
  }));
}


/* ---------- 16. My puzzle: a photo of the player's own ----------
   The photo stays in the browser and is never sent anywhere. It is read
   straight from the chosen file, cut to a square, and kept in localStorage
   so that an unfinished puzzle can be continued later.                    */

const PHOTO_SIZES = [3, 4, 5, 6, 8, 10];           // pieces per side: 9 to 100 pieces
const LARGEST_ZOOM = 4;

let crop = null;                // { source, x, y, zoom }: x and y are the middle, in source pixels
let photoGrid = 4;
let photoTurned = false;
let photoRequest = 0;           // counts chosen files, so a slow one cannot replace a newer one

const makePhotoLevel = (square, { key, grid, turned }) => ({
  id: PHOTO_BOX.id, name: PHOTO_BOX.name, key, grid, turned,
  draw: ctx => ctx.drawImage(square, 0, 0, UNITS, UNITS),
});

function openPhotoSetup() {
  sayAboutPhoto('');
  showPhotoSetup();
  openDialog(photoDialog);
  drawCrop();
}

function sayAboutPhoto(text) {
  photoMessage.textContent = text;
  photoMessage.hidden = !text;
}

// Show the part of the dialog that fits: choosing a photo, or cropping it.
function showPhotoSetup() {
  photoSettings.hidden = !crop;
  choosePhotoButton.classList.toggle('main-button', !crop);
  choosePhotoButton.classList.toggle('plain-button', Boolean(crop));
  choosePhotoButton.lastChild.textContent = crop ? 'Choose another photo' : 'Choose a photo';
  for (const button of photoSizesEl.children) button.setAttribute('aria-checked', Number(button.dataset.grid) === photoGrid);
  photoTurnButton.setAttribute('aria-checked', photoTurned);
}

async function readPhoto(file) {
  if (!file) return;
  const mine = ++photoRequest;
  sayAboutPhoto('');
  if (file.type && !file.type.startsWith('image/')) {
    sayAboutPhoto('That file is not an image. Please choose a photo, such as a JPG or PNG file.');
    return;
  }
  const image = new Image();
  const url = URL.createObjectURL(file);           // an address inside this browser only
  let opened = false;
  try {
    image.src = url;
    await image.decode();
    opened = image.naturalWidth > 0 && image.naturalHeight > 0;
  } catch { /* broken, or a kind of image this browser does not know */ }

  if (mine === photoRequest) {
    if (opened) {
      // Very large photos are made smaller first, to save memory.
      const shrink = Math.min(1, 2600 / Math.max(image.naturalWidth, image.naturalHeight));
      const source = makeCanvas(Math.max(1, Math.round(image.naturalWidth * shrink)), Math.max(1, Math.round(image.naturalHeight * shrink)));
      const ctx = source.getContext('2d');
      ctx.fillStyle = '#ffffff';                   // for pictures with see-through parts
      ctx.fillRect(0, 0, source.width, source.height);
      ctx.drawImage(image, 0, 0, source.width, source.height);
      crop = { source, x: source.width / 2, y: source.height / 2, zoom: 1 };
      zoomSlider.value = 1;
      showPhotoSetup();
      drawCrop();
      if (Math.min(source.width, source.height) < 300) sayAboutPhoto('This photo is quite small, so the pieces may look blurry.');
    } else {
      sayAboutPhoto('This file could not be opened as an image. Please try a JPG or PNG file.');
    }
  }
  URL.revokeObjectURL(url);
}

// ----- Choosing the square -----

const cropSide = () => Math.min(crop.source.width, crop.source.height) / crop.zoom;

function drawCrop() {
  if (!crop || photoSettings.hidden) return;
  const pixels = Math.round(cropCanvas.clientWidth * Math.min(sharpness(), 2)) || 560;
  cropCanvas.width = cropCanvas.height = pixels;
  const ctx = cropCanvas.getContext('2d');
  drawSquare(ctx, pixels);
  // Faint lines show how big the pieces will be.
  for (let i = 1; i < photoGrid; i++) {
    const place = pixels * i / photoGrid;
    drawLine(ctx, 'rgb(10 20 15 / .3)', pixels / 180, place, 0, place, pixels);
    drawLine(ctx, 'rgb(10 20 15 / .3)', pixels / 180, 0, place, pixels, place);
    drawLine(ctx, 'rgb(255 250 235 / .75)', pixels / 400, place, 0, place, pixels);
    drawLine(ctx, 'rgb(255 250 235 / .75)', pixels / 400, 0, place, pixels, place);
  }
}

function drawSquare(ctx, pixels) {
  const side = cropSide();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(crop.source, crop.x - side / 2, crop.y - side / 2, side, side, 0, 0, pixels, pixels);
}

// Move or zoom the photo, but never past its edges.
function setCrop(x, y, zoom) {
  crop.zoom = clamp(zoom, 1, LARGEST_ZOOM);
  const half = cropSide() / 2;
  crop.x = clamp(x, half, crop.source.width - half);
  crop.y = clamp(y, half, crop.source.height - half);
  zoomSlider.value = crop.zoom;
  drawCrop();
}

const cropPointers = new Map();                    // fingers on the photo

function onCropMove(event) {
  const before = cropPointers.get(event.pointerId);
  if (!before || !crop) return;
  const now = { x: event.clientX, y: event.clientY };
  const perPixel = cropSide() / cropCanvas.clientWidth;
  const other = [...cropPointers].find(([id]) => id !== event.pointerId)?.[1];
  const zoom = other                               // two fingers zoom
    ? crop.zoom * Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y))
    : crop.zoom;
  const share = other ? 0.5 : 1;
  setCrop(crop.x - (now.x - before.x) * perPixel * share, crop.y - (now.y - before.y) * perPixel * share, zoom);
  cropPointers.set(event.pointerId, now);
}

function onCropKey(event) {
  const step = cropSide() * 0.05;
  const [x, y] = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key] ?? [0, 0];
  if (!x && !y) return;
  event.preventDefault();
  setCrop(crop.x + x, crop.y + y, crop.zoom);
}

// ----- Making the puzzle -----

async function makePhotoPuzzle() {
  if (isInProgress() && !await askPlayer('Start a new puzzle?', `Your progress in ${level.name} will be lost.`, 'Start new puzzle')) return;
  const square = makeCanvas(PICTURE_PIXELS, PICTURE_PIXELS);
  drawSquare(square.getContext('2d'), PICTURE_PIXELS);
  const settings = { key: 'photo-' + Date.now(), grid: photoGrid, turned: photoTurned };
  const isSaved = saveSetting('photo', { ...settings, image: copyPicture(square, 1400).toDataURL('image/jpeg', 0.86) });
  if (!isSaved) saveSetting('photo', null);        // an older photo must not come back instead
  PHOTO_BOX.preview = copyPicture(square, 500);
  crop = null;                                     // the next puzzle starts with a new choice
  closeDialog(photoDialog);
  await changeScreen(() => startLevel(makePhotoLevel(square, settings)));
  if (!isSaved) showHint('This browser has no room to keep the photo, so finish this puzzle before you close the game', 7000);
}

// The photo of the last puzzle, as a level that can be played. Null if there is none.
async function loadPhotoLevel() {
  const saved = loadSetting('photo', null);
  if (!saved) return null;
  const image = new Image();
  image.src = saved.image;
  await image.decode();
  const square = copyPicture(image, 1400);
  PHOTO_BOX.preview = copyPicture(square, 500);
  return makePhotoLevel(square, saved);
}

function forgetPhoto(key) {
  if (loadSetting('photo', null)?.key !== key || (isInProgress() && level.key === key)) return;
  saveSetting('photo', null);
  PHOTO_BOX.preview = makePicture(PHOTO_BOX.draw, 500);
}

// The lid of the box before the player has chosen a photo: prints on a table.
function drawPhotoBoxPicture(ctx) {
  const random = seededRandom(71);
  paintBox(ctx, INK.teal, INK.pine, 0, 0, UNITS, UNITS);
  for (let i = 0; i < 60; i++) drawSprig(ctx, random() * UNITS, random() * UNITS, between(50, 90, random), random() * 6.3, mix(INK.teal, INK.pine, 0.6), random);
  const prints = [
    [330, 330, -0.2, () => { drawSun(ctx, -70, -60, 34, INK.cream, INK.gold); drawPeaks(ctx, 110, 190, 150, INK.blush, INK.lilac, random, INK.cream); }],
    [690, 400, 0.16, () => { drawTree(ctx, -20, 150, 6, INK.leaf, random); drawHouse(ctx, 40, 150, 110, 70, INK.cream, INK.coral); }],
    [480, 700, -0.05, () => { drawGlow(ctx, -60, -80, 260, INK.gold, 0.8); drawFox(ctx, 6, 150, 3.4); }],
  ];
  for (const [x, y, turn, draw] of prints) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.globalAlpha = 0.4;
    fillBox(ctx, INK.night, -196, -194, 420, 440, 6);
    ctx.globalAlpha = 1;
    fillBox(ctx, INK.cream, -210, -214, 420, 440, 6);
    ctx.beginPath();
    ctx.rect(-185, -190, 370, 340);
    ctx.clip();
    ctx.fillStyle = verticalGradient(ctx, -190, 150, [INK.blue, INK.sky, INK.blush]);
    ctx.fillRect(-185, -190, 370, 340);
    draw();
    ctx.restore();
  }
}


/* ---------- 17. Saving an unfinished puzzle ----------
   The save is written after every move. The cuts are not stored: the same
   seed makes the same cuts again.                                        */

function saveGame() {
  if (!isInProgress()) return;
  saveSetting('game', {
    id: level.id, key: level.key, grid, seed: cutSeed, edgesOnly, turned: level.turned,
    time: Math.round(playedTime + (clockStart ? performance.now() - clockStart : 0)),
    view: { width: view.width, height: view.height, scale: view.scale, landscape: view.landscape, tray: Boolean(view.tray) },
    groups: groups.map(group => ({
      pieces: group.pieces.map(piece => pieces.indexOf(piece)),
      x: group.x, y: group.y, z: group.z, angle: group.angle % 360, locked: group.locked, inTray: group.inTray, slot: group.slot,
    })),
  });
}

// Put the saved puzzle back on the table. Returns false if there is none.
async function resumeGame() {
  const saved = loadSetting('game', null);
  if (!saved) return false;
  try {
    const photo = saved.id === PHOTO_BOX.id ? await loadPhotoLevel() : null;
    const bonus = BONUS.find(item => item.id === saved.id);
    if (bonus) await findPicture(bonus);
    const savedLevel = bonus ? makeBonusLevel(bonus, saved.grid, saved.turned)
      : photo?.key === saved.key && photo ? photo : LEVELS.find(item => item.id === saved.id);
    const numbers = saved.groups.flatMap(group => group.pieces);
    const isComplete = savedLevel?.grid === saved.grid && numbers.length === saved.grid ** 2 && new Set(numbers).size === numbers.length;
    if (!isComplete) throw new Error('This save does not fit the puzzle');

    setUpLevel(savedLevel, saved.seed);
    playedTime = saved.time;
    groups = saved.groups.map(old => {
      const [first, ...others] = old.pieces.map(number => pieces[number]);
      const group = makeGroup(first);
      for (const piece of others) addPiece(group, piece);
      Object.assign(group, { x: old.x, y: old.y, z: old.z, angle: old.angle, locked: old.locked });
      group.motion.turn = old.angle;
      group.el.style.zIndex = old.z;
      if (old.inTray) enterTray(group, old.slot);
      return group;
    });
    topZ = Math.max(...groups.map(group => group.z));
    showScreen('table');
    Object.assign(view, saved.view);               // layout() moves everything if the screen is different now
    layout();
    showEdgesOnly(saved.edgesOnly);
    updateCounter();
    showHint('Welcome back. Your puzzle is just as you left it.', 3500);
    return true;
  } catch (problem) {
    console.warn('The saved puzzle could not be opened.', problem);
    saveSetting('game', null);
    for (const group of groups) group.el.remove();
    groups = [];
    level = null;
    playedTime = 0;
    return false;
  }
}


/* ---------- 18. Start ---------- */

// Clear the table and cut a picture into pieces.
function setUpLevel(newLevel, seed) {
  endIntro();
  if (level !== newLevel) picture = makePicture(newLevel.draw);
  level = newLevel;
  playedTime = clockStart = 0;
  lastTap = null;
  clearWin();
  for (const group of groups) group.el.remove();
  movingGroups.clear();
  frameLightEl.replaceChildren();
  grid = level.grid;
  cell = UNITS / grid;
  cutSeed = seed;
  pieces = cutPieces();
}

function startLevel(newLevel) {
  setUpLevel(newLevel, Math.floor(Math.random() * 2 ** 31));
  saveSetting('game', null);                       // the new puzzle is saved after its first move
  groups = pieces.map(makeGroup);
  for (const group of shuffle([...groups])) bringToFront(group);
  if (level.turned) for (const group of groups) group.angle = group.motion.turn = pick([0, 90, 180, 270]);

  showScreen('table');
  view.width = 0;                                  // tells layout() this is a fresh start
  trayScroll = 0;
  layout();
  showEdgesOnly(false);
  updateCounter();
  playIntro();

  hintEl.hidden = true;
  const touchOnly = window.matchMedia('(hover: none)').matches;
  const tips = [];
  if (view.tray && touchOnly) tips.push('Swipe the tray to see more pieces. Pull a piece out to use it.');
  if (level.turned) tips.push(touchOnly ? 'Double-tap a piece to turn it.' : 'Double-click a piece or press R to turn it.');
  if (tips.length) showHint(tips.join(' '), 8000);
}

tableEl.addEventListener('pointerdown', onPointerDown);
tableEl.addEventListener('pointermove', onPointerMove);
tableEl.addEventListener('pointerup', onPointerUp);
tableEl.addEventListener('pointercancel', onPointerUp);
tableEl.addEventListener('pointerleave', () => { mousePoint = null; });
window.addEventListener('keydown', onKeyDown);

tableEl.addEventListener('wheel', event => {
  if (!view.tray || !isOverTray(tablePoint(event))) return;
  event.preventDefault();
  cancelAnimationFrame(trayFrame);
  scrollTray(trayScroll + (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY));
}, { passive: false });

// The player never has to wait for the start or the end of a puzzle.
for (const type of ['pointerdown', 'keydown']) {
  window.addEventListener(type, () => {
    endIntro();
    skipPause();
  }, { capture: true });
}

againButton.addEventListener('click', () => changeScreen(() => startLevel(level)));
nextButton.addEventListener('click', openNextLevel);
winMapButton.addEventListener('click', () => changeScreen(showMap));

menuButton.addEventListener('click', openMenu);
pauseButton.addEventListener('click', openPause);
restartButton.addEventListener('click', restartLevel);
mapButton.addEventListener('click', () => {
  closeDialog(menuDialog);
  changeScreen(showMap);
});
edgesButton.addEventListener('click', () => {
  showEdgesOnly(!edgesOnly);
  saveGame();
});
tidyButton.addEventListener('click', () => {
  closeDialog(menuDialog);
  tidyUp();
});
for (const button of tablePicker.children) {
  button.addEventListener('click', () => chooseTable(button.dataset.table));
  paintTable(button.firstElementChild, button.dataset.table, 112, 112, 1);
}
window.addEventListener('hashchange', () => { if (!mapEl.hidden) showMap(); });

peekButton.addEventListener('pointerdown', event => { if (event.button === 0) peek(true); });
peekButton.addEventListener('keydown', event => { if (event.key === ' ' || event.key === 'Enter') peek(true); });
peekButton.addEventListener('contextmenu', event => event.preventDefault());
// Letting go anywhere hides the picture again.
for (const type of ['pointerup', 'pointercancel', 'keyup', 'blur']) {
  window.addEventListener(type, () => { if (peekStart) peek(false); });
}

galleryButton.addEventListener('click', () => changeScreen(showGallery));
shelfButton.addEventListener('click', () => changeScreen(showMap));

// ----- Bonus puzzles -----
addSizeButtons(bonusSizesEl, BONUS_SIZES, size => {
  bonusGrid = size;
  showBonusChoices();
});
bonusTurnButton.addEventListener('click', () => {
  bonusTurned = !bonusTurned;
  showBonusChoices();
});
playBonusButton.addEventListener('click', playBonus);

// A touch while the presents open only jumps to the end. It must not also
// press the box under the finger.
let ignoreClick = false;
window.addEventListener('pointerdown', event => {
  ignoreClick = Boolean(skipPresents) && mapEl.contains(event.target);
  skipPresents?.();
}, { capture: true });
window.addEventListener('keydown', event => {
  if (skipPresents && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  skipPresents?.();
}, { capture: true });
window.addEventListener('click', event => {
  if (ignoreClick) event.stopPropagation();
  ignoreClick = false;
}, { capture: true });

// ----- My puzzle -----
addSizeButtons(photoSizesEl, PHOTO_SIZES, size => {
  photoGrid = size;
  showPhotoSetup();
  drawCrop();
});
choosePhotoButton.addEventListener('click', () => photoInput.click());
photoInput.addEventListener('change', () => {
  readPhoto(photoInput.files[0]);
  photoInput.value = '';                           // so the same file can be chosen again
});
photoTurnButton.addEventListener('click', () => {
  photoTurned = !photoTurned;
  showPhotoSetup();
});
makePhotoButton.addEventListener('click', makePhotoPuzzle);
zoomSlider.addEventListener('input', () => setCrop(crop.x, crop.y, Number(zoomSlider.value)));
cropCanvas.addEventListener('pointerdown', event => {
  cropCanvas.setPointerCapture(event.pointerId);
  cropPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
cropCanvas.addEventListener('pointermove', onCropMove);
for (const type of ['pointerup', 'pointercancel']) {
  cropCanvas.addEventListener(type, event => cropPointers.delete(event.pointerId));
}
cropCanvas.addEventListener('wheel', event => {
  event.preventDefault();
  setCrop(crop.x, crop.y, crop.zoom * Math.exp(-event.deltaY * 0.0015));
}, { passive: false });
cropCanvas.addEventListener('keydown', onCropKey);
// A photo can also be dropped onto the dialog. Anywhere else nothing happens.
window.addEventListener('dragover', event => event.preventDefault());
window.addEventListener('drop', event => {
  event.preventDefault();
  if (photoDialog.open) readPhoto(event.dataTransfer.files[0]);
});

musicButton.addEventListener('click', () => {
  musicOn = !musicOn;
  saveSetting('music', musicOn);
  if (musicOn) startMusic(); else stopMusic();
  showSoundButtons();
});

soundButton.addEventListener('click', () => {
  soundOn = !soundOn;
  saveSetting('sound', soundOn);
  showSoundButtons();
  playSnap(false);                                 // a quick example when switched on
});

// The first touch allows sound. Later ones wake it again after an interruption.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
  window.addEventListener(type, wakeAudio, { capture: true, passive: true });
}

// Be quiet while the player is in another tab or app.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (drag) dropGroup();
    stopClock();                                   // this also saves the puzzle
  }
  if (!audio) return;
  if (document.hidden) audio.suspend(); else audio.resume().catch(() => {});
});

window.addEventListener('pagehide', stopClock);

// Wait until resizing pauses, because every piece has to be painted again.
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    showTable();
    if (drag) dropGroup();
    layout();
    drawCrop();
  }, 120);
});

showSoundButtons();
// Plain backing board: paper grain under a see-through layer of its own colour
frameEl.style.backgroundImage = `linear-gradient(rgb(191 169 131 / .62), rgb(191 169 131 / .62)), url(${paperGrain.toDataURL()})`;
frameEl.style.backgroundSize = 'auto, 128px';
showTable();
paintShelf();
openGame();

// Go back to an unfinished puzzle, or else show the shelf.
async function openGame() {
  const isBack = await resumeGame();
  await loadPhotoLevel().catch(() => {});          // for the picture on the lid of "My puzzle"
  if (!isBack) showMap();
  drawPreviews();
}
