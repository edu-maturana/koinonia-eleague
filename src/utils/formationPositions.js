const BAND_Y = { att: 14, mid: 42, def: 68, gk: 90 };

export const bandFor = position => {
  if (['DC', 'SD', 'EXD', 'EXI'].includes(position)) return 'att';
  if (['MO', 'MC', 'MCD', 'MDI', 'MDD'].includes(position)) return 'mid';
  if (['LD', 'DEC', 'LI'].includes(position)) return 'def';
  return position === 'PT' ? 'gk' : 'mid';
};

export function defaultFormationPositions(starters) {
  const byBand = { att: [], mid: [], def: [], gk: [] };
  starters.forEach(player => byBand[bandFor(player.position)].push(player));
  const positions = {};
  Object.entries(byBand).forEach(([band, players]) => {
    players.forEach((player, index) => {
      positions[player.id] = { x: (100 / (players.length + 1)) * (index + 1), y: BAND_Y[band] };
    });
  });
  return positions;
}

export function pitchPositionFor(player, defaults) {
  if (player.pitchX != null && player.pitchY != null) return { x: player.pitchX, y: player.pitchY };
  return defaults[player.id] ?? { x: 50, y: 50 };
}

// Plantillas de formación. Cada hueco es [puesto, x, y] en coordenadas de cancha 0–100 (y chica = ataque, x chica =
// izquierda). El portero va siempre en el mismo lugar. Es la MISMA lista del servidor (cheeto src/core/formations.js):
// un test del servidor las compara. group: línea defensiva (4, 3 o 5 atrás) para agrupar el selector.
const GK_SLOT = ['PT', 50, 90];
const line = (y, ...slots) => slots.map(([position, x, yOverride]) => [position, x, yOverride ?? y]);
const BACK4 = line(68, ['LI', 15], ['DEC', 38], ['DEC', 62], ['LD', 85]);
const BACK3 = line(70, ['DEC', 25], ['DEC', 50], ['DEC', 75]);
const BACK5 = [['LI', 10, 62], ['DEC', 30, 70], ['DEC', 50, 72], ['DEC', 70, 70], ['LD', 90, 62]];
const MID4 = line(42, ['MDI', 15], ['MC', 38], ['MC', 62], ['MDD', 85]);
const WINGS3 = [['EXI', 18, 16], ['DC', 50, 12], ['EXD', 82, 16]];
const TWO_DC = line(14, ['DC', 36], ['DC', 64]);

export const FORMATIONS = [
  // 4 atrás
  { key: '4-4-2', label: '4-4-2', group: 4, slots: [GK_SLOT, ...BACK4, ...MID4, ...TWO_DC] },
  { key: '4-4-2-sd', label: '4-4-2 con SD', group: 4, slots: [GK_SLOT, ...BACK4, ...MID4, ['SD', 36, 20], ['DC', 62, 12]] },
  { key: '4-1-2-1-2', label: '4-4-2 rombo', group: 4, slots: [GK_SLOT, ...BACK4, ['MCD', 50, 54], ['MC', 28, 42], ['MC', 72, 42], ['MO', 50, 28], ...TWO_DC] },
  { key: '4-4-1-1', label: '4-4-1-1 (con SD)', group: 4, slots: [GK_SLOT, ...BACK4, ...MID4, ['SD', 50, 24], ['DC', 50, 12]] },
  { key: '4-2-2-2', label: '4-2-2-2', group: 4, slots: [GK_SLOT, ...BACK4, ['MCD', 36, 52], ['MCD', 64, 52], ['MO', 30, 30], ['MO', 70, 30], ...TWO_DC] },
  { key: '4-3-1-2', label: '4-3-1-2', group: 4, slots: [GK_SLOT, ...BACK4, ['MC', 26, 46], ['MCD', 50, 50], ['MC', 74, 46], ['MO', 50, 28], ...TWO_DC] },
  // 4-3-3: doble pivote (2 MCD), un MO y los tres de arriba bien adelantados.
  { key: '4-3-3', label: '4-3-3', group: 4, slots: [GK_SLOT, ...BACK4, ['MCD', 36, 52], ['MCD', 64, 52], ['MO', 50, 34], ['EXI', 16, 10], ['DC', 50, 7], ['EXD', 84, 10]] },
  { key: '4-1-2-3', label: '4-1-2-3', group: 4, slots: [GK_SLOT, ...BACK4, ['MCD', 50, 54], ['MC', 32, 40], ['MC', 68, 40], ...WINGS3] },
  { key: '4-3-2-1', label: '4-3-2-1 (árbol)', group: 4, slots: [GK_SLOT, ...BACK4, ['MC', 28, 46], ['MCD', 50, 52], ['MC', 72, 46], ['SD', 34, 24], ['SD', 66, 24], ['DC', 50, 12]] },
  { key: '4-2-3-1', label: '4-2-3-1', group: 4, slots: [GK_SLOT, ...BACK4, ...line(50, ['MCD', 36], ['MCD', 64]), ['EXI', 18, 30], ['MO', 50, 30], ['EXD', 82, 30], ['DC', 50, 12]] },
  { key: '4-1-4-1', label: '4-1-4-1', group: 4, slots: [GK_SLOT, ...BACK4, ['MCD', 50, 54], ...line(34, ['MDI', 14], ['MC', 38], ['MC', 62], ['MDD', 86]), ['DC', 50, 12]] },
  { key: '4-5-1', label: '4-5-1', group: 4, slots: [GK_SLOT, ...BACK4, ...line(40, ['MDI', 12], ['MC', 32], ['MO', 50], ['MC', 68], ['MDD', 88]), ['DC', 50, 12]] },
  { key: '4-2-4', label: '4-2-4', group: 4, slots: [GK_SLOT, ...BACK4, ['MC', 36, 46], ['MC', 64, 46], ['EXI', 16, 18], ['DC', 38, 12], ['DC', 62, 12], ['EXD', 84, 18]] },
  // 3 atrás
  { key: '3-5-2', label: '3-5-2', group: 3, slots: [GK_SLOT, ...BACK3, ['LI', 9, 46], ['MC', 32, 42], ['MO', 50, 38], ['MC', 68, 42], ['LD', 91, 46], ...TWO_DC] },
  { key: '3-5-2-sd', label: '3-5-2 con SD', group: 3, slots: [GK_SLOT, ...BACK3, ['LI', 9, 46], ['MC', 32, 42], ['MO', 50, 38], ['MC', 68, 42], ['LD', 91, 46], ['SD', 36, 20], ['DC', 62, 12]] },
  { key: '3-5-1-1', label: '3-5-1-1 (con SD)', group: 3, slots: [GK_SLOT, ...BACK3, ['LI', 9, 46], ['MC', 32, 44], ['MCD', 50, 52], ['MC', 68, 44], ['LD', 91, 46], ['SD', 50, 24], ['DC', 50, 12]] },
  { key: '3-4-3', label: '3-4-3', group: 3, slots: [GK_SLOT, ...BACK3, ['LI', 12, 46], ['MC', 38, 44], ['MC', 62, 44], ['LD', 88, 46], ...WINGS3] },
  { key: '3-4-2-1', label: '3-4-2-1', group: 3, slots: [GK_SLOT, ...BACK3, ['LI', 12, 46], ['MC', 38, 44], ['MC', 62, 44], ['LD', 88, 46], ['MO', 32, 26], ['MO', 68, 26], ['DC', 50, 12]] },
  { key: '3-4-1-2', label: '3-4-1-2', group: 3, slots: [GK_SLOT, ...BACK3, ['LI', 12, 46], ['MC', 38, 44], ['MC', 62, 44], ['LD', 88, 46], ['MO', 50, 28], ...TWO_DC] },
  { key: '3-1-4-2', label: '3-1-4-2', group: 3, slots: [GK_SLOT, ...BACK3, ['MCD', 50, 54], ...line(40, ['MDI', 12], ['MC', 36], ['MC', 64], ['MDD', 88]), ...TWO_DC] },
  // 5 atrás
  { key: '5-3-2', label: '5-3-2', group: 5, slots: [GK_SLOT, ...BACK5, ...line(42, ['MC', 28], ['MO', 50], ['MC', 72]), ...TWO_DC] },
  { key: '5-4-1', label: '5-4-1', group: 5, slots: [GK_SLOT, ...BACK5, ...line(42, ['MDI', 15], ['MC', 38], ['MC', 62], ['MDD', 85]), ['DC', 50, 12]] },
  { key: '5-2-3', label: '5-2-3', group: 5, slots: [GK_SLOT, ...BACK5, ['MC', 36, 46], ['MC', 64, 46], ...WINGS3] },
  { key: '5-2-1-2', label: '5-2-1-2', group: 5, slots: [GK_SLOT, ...BACK5, ['MC', 36, 48], ['MC', 64, 48], ['MO', 50, 30], ...TWO_DC] },
];

// Las 8 de siempre: sus huecos (y el del SD) deciden el puesto automático de cada titular. Las nuevas se arman con esos
// mismos puestos, pero no se suman al cálculo para no cambiarle el puesto (y la media) a nadie que ya estaba en la cancha.
export const CLASSIC_KEYS = ['4-4-2', '4-2-3-1', '4-1-4-1', '4-5-1', '3-5-2', '3-4-3', '5-3-2'];
// Huecos del puesto automático: las clásicas, la 4-3-3 de antes (MC-MO-MC; la de ahora fija sus puestos) y el SD.
const OLD_433 = [GK_SLOT, ...BACK4, ...line(42, ['MC', 28], ['MO', 50], ['MC', 72]), ...WINGS3];
export const AUTO_SLOTS = [...FORMATIONS.filter(formation => CLASSIC_KEYS.includes(formation.key)).flatMap(formation => formation.slots), ...OLD_433, ['SD', 50, 21]];

// Reparte los titulares en los huecos de la formación: primero por puesto exacto, luego por
// línea y al final cualquiera. Dentro de cada grupo se respeta el orden izquierda → derecha actual.
export function applyFormation(starters, formation, positionOf) {
  const slots = formation.slots.map(([position, x, y]) => ({ position, x, y })).sort((a, b) => a.x - b.x);
  const players = [...starters].sort((a, b) => positionOf(a).x - positionOf(b).x);
  const result = {};
  const assign = (matches) => {
    for (const slot of slots.filter(item => !item.taken)) {
      const player = players.find(item => !result[item.id] && matches(item, slot));
      if (player) { result[player.id] = { x: slot.x, y: slot.y, position: slot.position }; slot.taken = true; }
    }
  };
  assign((player, slot) => player.position === slot.position);
  assign((player, slot) => bandFor(player.position) === bandFor(slot.position));
  assign(() => true);
  return result;
}

// Devuelve la formación cuyos huecos coinciden con las posiciones actuales (o null si es personalizada).
export function detectFormation(starters, positionOf) {
  if (starters.length !== 11) return null;
  const points = starters.map(positionOf);
  return FORMATIONS.find(({ slots }) => points.every(point => slots.some(([, x, y]) => Math.hypot(point.x - x, point.y - y) < 1.5))
    && slots.every(([, x, y]) => points.some(point => Math.hypot(point.x - x, point.y - y) < 1.5)))?.key ?? null;
}

// Puesto EN LA CANCHA de un titular: el del hueco de formación más cercano a donde está (el mismo cálculo del servidor).
// Un EI puesto de 10 pasa a MP; ante un empate de distancia gana su puesto natural.
// El SD no sale en ninguna formación: tiene su hueco propio entre el DC y el MO. El servidor usa la misma lista.
// Solo las 8 clásicas: las nuevas se arman con el puesto del hueco elegido (chosenPosition), para no cambiarle el
// puesto automático (y la media) a nadie que ya estaba en la cancha.
const ALL_SLOTS = AUTO_SLOTS;
export function fieldPositionAt(point, natural) {
  let best = null;
  for (const [slot, x, y] of ALL_SLOTS) {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (!best || distance < best.distance - 1e-9 || (Math.abs(distance - best.distance) < 1e-9 && slot === natural)) best = { slot, distance };
  }
  return best?.slot ?? natural;
}

// Menú "Jugar de" al tocar un titular, como en el PES: cambia solo el puesto, el jugador no se mueve. La cancha se divide
// en franjas (y chica = ataque; la mitad de cancha es y = 50) y carriles, y cada zona ofrece solo sus puestos lógicos:
// al medio MC o MCD, un poco más arriba MO o MC, atrás DEC. El puesto elegido se guarda aparte (chosenPosition) y manda
// sobre el automático hasta que el jugador se mueva de lugar o salga a la banca.
const ZONE_ROWS = [['ataque', 27], ['media-alta', 46], ['media', 56], ['media-baja', 64], ['defensa', 101]];
const ZONE_CHOICES = {
  ataque: { izq: ['EXI', 'MDI'], centro: ['DC', 'SD', 'MO'], der: ['EXD', 'MDD'] },
  'media-alta': { izq: ['EXI', 'MDI'], centro: ['SD', 'MO', 'MC'], der: ['EXD', 'MDD'] },
  media: { izq: ['MDI', 'LI'], centro: ['MO', 'MC', 'MCD'], der: ['MDD', 'LD'] },
  'media-baja': { izq: ['LI', 'MDI'], centro: ['MC', 'MCD', 'DEC'], der: ['LD', 'MDD'] },
  defensa: { izq: ['LI', 'DEC'], centro: ['MCD', 'DEC'], der: ['LD', 'DEC'] },
};
// De ataque a defensa y de izquierda a derecha, como se leen en la cancha.
const PICK_ORDER = ['EXI', 'DC', 'SD', 'EXD', 'MO', 'MDI', 'MC', 'MDD', 'MCD', 'LI', 'DEC', 'LD', 'PT'];
export function pitchZoneAt(point) {
  const row = ZONE_ROWS.find(([, limit]) => point.y < limit)[0];
  const lane = point.x < 24 ? 'izq' : point.x > 76 ? 'der' : 'centro';
  return { row, lane };
}

// Opciones del menú para un titular parado en `point`: las de su zona, más el puesto automático (el de su ubicación) y
// el que tenga elegido. Cada una dice si es la actual y si es la automática. El arquero no tiene menú.
export function positionChoices(point, natural, chosen = null) {
  const auto = fieldPositionAt(point, natural);
  if (auto === 'PT') return [];
  const current = chosen ?? auto;
  const { row, lane } = pitchZoneAt(point);
  const codes = new Set([auto, current, ...ZONE_CHOICES[row][lane]]);
  return PICK_ORDER.filter(code => codes.has(code)).map(position => ({ position, current: position === current, auto: position === auto }));
}

// El jugador tal como rinde donde está parado: su puesto de cancha y la media que le da eFootballDB en ese puesto
// (con DT si el club lo tiene). Sin media por puesto (carta sin stats) queda con la de siempre.
export function playerAtPosition(player, point, chosen = player.chosenPosition) {
  const slot = chosen ?? fieldPositionAt(point, player.position);
  const overall = player.overallByPosition?.[slot];
  if (overall == null) return { ...player, fieldPosition: player.position, naturalPosition: player.position };
  return { ...player, fieldPosition: slot, naturalPosition: player.position, position: slot, overall, overallWithCoach: player.overallWithCoachByPosition?.[slot] ?? overall };
}

// Dónde se pinta cada puesto cuando se arrastra un jugador (coordenadas de cancha 0–100, y chica = ataque).
export const ZONE_SPOTS = [
  ['DC', 50, 9], ['SD', 50, 21], ['EXI', 17, 16], ['EXD', 83, 16], ['MO', 50, 33], ['MDI', 13, 42], ['MDD', 87, 42],
  ['MC', 50, 46], ['MCD', 50, 58], ['LI', 14, 70], ['LD', 86, 70], ['DEC', 50, 72], ['PT', 50, 90],
];
