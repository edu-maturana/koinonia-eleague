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

// Plantillas de formación. Cada hueco es [puesto, x, y] en coordenadas de cancha 0–100
// (y chica = ataque). El portero va siempre en el mismo lugar.
const GK_SLOT = ['PT', 50, 90];
const line = (y, ...slots) => slots.map(([position, x, yOverride]) => [position, x, yOverride ?? y]);

export const FORMATIONS = [
  { key: '4-4-2', slots: [GK_SLOT, ...line(68, ['LI', 15], ['DEC', 38], ['DEC', 62], ['LD', 85]), ...line(42, ['MDI', 15], ['MC', 38], ['MC', 62], ['MDD', 85]), ...line(14, ['DC', 36], ['DC', 64])] },
  { key: '4-3-3', slots: [GK_SLOT, ...line(68, ['LI', 15], ['DEC', 38], ['DEC', 62], ['LD', 85]), ...line(42, ['MC', 28], ['MO', 50], ['MC', 72]), ['EXI', 18, 16], ['DC', 50, 12], ['EXD', 82, 16]] },
  { key: '4-2-3-1', slots: [GK_SLOT, ...line(68, ['LI', 15], ['DEC', 38], ['DEC', 62], ['LD', 85]), ...line(50, ['MCD', 36], ['MCD', 64]), ['EXI', 18, 30], ['MO', 50, 30], ['EXD', 82, 30], ['DC', 50, 12]] },
  { key: '4-1-4-1', slots: [GK_SLOT, ...line(68, ['LI', 15], ['DEC', 38], ['DEC', 62], ['LD', 85]), ['MCD', 50, 54], ...line(34, ['MDI', 14], ['MC', 38], ['MC', 62], ['MDD', 86]), ['DC', 50, 12]] },
  { key: '4-5-1', slots: [GK_SLOT, ...line(68, ['LI', 15], ['DEC', 38], ['DEC', 62], ['LD', 85]), ...line(40, ['MDI', 12], ['MC', 32], ['MO', 50], ['MC', 68], ['MDD', 88]), ['DC', 50, 12]] },
  { key: '3-5-2', slots: [GK_SLOT, ...line(70, ['DEC', 25], ['DEC', 50], ['DEC', 75]), ['LI', 9, 46], ['MC', 32, 42], ['MO', 50, 38], ['MC', 68, 42], ['LD', 91, 46], ...line(14, ['DC', 36], ['DC', 64])] },
  { key: '3-4-3', slots: [GK_SLOT, ...line(70, ['DEC', 25], ['DEC', 50], ['DEC', 75]), ['LI', 12, 46], ['MC', 38, 44], ['MC', 62, 44], ['LD', 88, 46], ['EXI', 18, 16], ['DC', 50, 12], ['EXD', 82, 16]] },
  { key: '5-3-2', slots: [GK_SLOT, ['LI', 10, 62], ['DEC', 30, 70], ['DEC', 50, 72], ['DEC', 70, 70], ['LD', 90, 62], ...line(42, ['MC', 28], ['MO', 50], ['MC', 72]), ...line(14, ['DC', 36], ['DC', 64])] },
];

// Reparte los titulares en los huecos de la formación: primero por puesto exacto, luego por
// línea y al final cualquiera. Dentro de cada grupo se respeta el orden izquierda → derecha actual.
export function applyFormation(starters, formation, positionOf) {
  const slots = formation.slots.map(([position, x, y]) => ({ position, x, y })).sort((a, b) => a.x - b.x);
  const players = [...starters].sort((a, b) => positionOf(a).x - positionOf(b).x);
  const result = {};
  const assign = (matches) => {
    for (const slot of slots.filter(item => !item.taken)) {
      const player = players.find(item => !result[item.id] && matches(item, slot));
      if (player) { result[player.id] = { x: slot.x, y: slot.y }; slot.taken = true; }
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
const EXTRA_SLOTS = [['SD', 50, 21]];
const ALL_SLOTS = [...FORMATIONS.flatMap(({ slots }) => slots), ...EXTRA_SLOTS];
export function fieldPositionAt(point, natural) {
  let best = null;
  for (const [slot, x, y] of ALL_SLOTS) {
    const distance = Math.hypot(point.x - x, point.y - y);
    if (!best || distance < best.distance - 1e-9 || (Math.abs(distance - best.distance) < 1e-9 && slot === natural)) best = { slot, distance };
  }
  return best?.slot ?? natural;
}

// Para elegir el puesto tocando al jugador (como en el PES): cada punto de una grilla de la cancha con el puesto que le
// toca, solo si lo gana con holgura (1 unidad), para que el redondeo al guardar o el desempate no lo cambien.
let positionGrid = null;
function getPositionGrid() {
  if (positionGrid) return positionGrid;
  positionGrid = [];
  for (let x = 5; x <= 95; x += 1) for (let y = 6; y <= 94; y += 1) {
    let best = null;
    let second = null;
    for (const [slot, sx, sy] of ALL_SLOTS) {
      const distance = Math.hypot(x - sx, y - sy);
      if (!best || distance < best.distance) { if (best && best.slot !== slot) second = best; best = { slot, distance }; }
      else if (slot !== best.slot && (!second || distance < second.distance)) second = { slot, distance };
    }
    if (second && second.distance - best.distance < 1) continue;
    positionGrid.push({ x, y, slot: best.slot });
  }
  return positionGrid;
}

// Elegir el puesto tocando al jugador, como en el PES: la cancha se divide en franjas (y chica = ataque; la mitad de
// cancha es y = 50) y carriles, y cada zona ofrece solo sus puestos lógicos: al medio MC o MCD, un poco más arriba
// MO o MC, atrás DEC. Elegido uno, la carta va al punto más cercano donde el servidor ya la lee en ese puesto, sin salir
// de la franja del puesto: un DEC no queda cerca de la mitad, un MCD no pasa a campo rival y un MO no queda detrás de ella.
const PICK_BANDS = { DC: [0, 26], SD: [16, 27], EXI: [0, 34], EXD: [0, 34], MO: [24, 40], MC: [36, 52], MDI: [30, 56], MDD: [30, 56], MCD: [52, 64], LI: [40, 100], LD: [40, 100], DEC: [64, 100] };
const ZONE_ROWS = [['ataque', 27], ['media-alta', 46], ['media', 56], ['media-baja', 64], ['defensa', 101]];
const ZONE_CHOICES = {
  ataque: { izq: ['EXI'], centro: ['DC', 'SD', 'MO'], der: ['EXD'] },
  'media-alta': { izq: ['EXI', 'MDI'], centro: ['SD', 'MO', 'MC'], der: ['EXD', 'MDD'] },
  media: { izq: ['MDI', 'LI'], centro: ['MC', 'MCD'], der: ['MDD', 'LD'] },
  'media-baja': { izq: ['LI', 'MDI'], centro: ['MCD', 'DEC'], der: ['LD', 'MDD'] },
  defensa: { izq: ['LI', 'DEC'], centro: ['DEC', 'MCD'], der: ['LD', 'DEC'] },
};
export function pitchZoneAt(point) {
  const row = ZONE_ROWS.find(([, limit]) => point.y < limit)[0];
  const lane = point.x < 24 ? 'izq' : point.x > 76 ? 'der' : 'centro';
  return { row, lane };
}

// Opciones de puesto para un titular donde está parado: las de su zona más el puesto en el que ya juega (marcado), cada
// una con el punto adonde iría. Ordenadas de ataque a defensa, como se ven en la cancha. El arquero no tiene menú.
export function positionChoices(point, natural) {
  const current = fieldPositionAt(point, natural);
  if (current === 'PT') return [];
  const { row, lane } = pitchZoneAt(point);
  const wanted = [...new Set([current, ...ZONE_CHOICES[row][lane]])];
  const choices = [];
  for (const position of wanted) {
    if (position === current) { choices.push({ position, x: point.x, y: point.y, current: true }); continue; }
    const [from, to] = PICK_BANDS[position] ?? [0, 100];
    let best = null;
    for (const cell of getPositionGrid()) {
      if (cell.slot !== position || cell.y < from || cell.y > to) continue;
      const distance = Math.hypot(cell.x - point.x, cell.y - point.y);
      if (!best || distance < best.distance) best = { position, x: cell.x, y: cell.y, distance };
    }
    if (best) choices.push(best);
  }
  return choices.sort((a, b) => a.y - b.y || a.x - b.x);
}

// El jugador tal como rinde donde está parado: su puesto de cancha y la media que le da eFootballDB en ese puesto
// (con DT si el club lo tiene). Sin media por puesto (carta sin stats) queda con la de siempre.
export function playerAtPosition(player, point) {
  const slot = fieldPositionAt(point, player.position);
  const overall = player.overallByPosition?.[slot];
  if (overall == null) return { ...player, fieldPosition: player.position, naturalPosition: player.position };
  return { ...player, fieldPosition: slot, naturalPosition: player.position, position: slot, overall, overallWithCoach: player.overallWithCoachByPosition?.[slot] ?? overall };
}

// Dónde se pinta cada puesto cuando se arrastra un jugador (coordenadas de cancha 0–100, y chica = ataque).
export const ZONE_SPOTS = [
  ['DC', 50, 9], ['SD', 50, 21], ['EXI', 17, 16], ['EXD', 83, 16], ['MO', 50, 33], ['MDI', 13, 42], ['MDD', 87, 42],
  ['MC', 50, 46], ['MCD', 50, 58], ['LI', 14, 70], ['LD', 86, 70], ['DEC', 50, 72], ['PT', 50, 90],
];
