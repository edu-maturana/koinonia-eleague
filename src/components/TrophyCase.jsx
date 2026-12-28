import { useState } from 'react';
import { endpoints } from '../api/endpoints.js';
import { useApiQuery } from '../features/public/useApiQuery.js';
import { EntityLink } from './EntityLink.jsx';
import { TeamMark } from './TeamMark.jsx';
import { GG_TROPHY_ICON, HAMBRE_STAR_ICON, LEAGUE_TROPHY_ICON, SUPERCOPA_TROPHY_ICON } from './TrophyIcons.jsx';

// "Koinonia E-League v6" -> "v6"; "Liga de Transición" -> "LT"; "Copa Grande Giocatore 2" -> "GG2" (va con el trofeo plateado de la copa);
// "Supercopa 1" -> "SC1"; "Hambre y Sed de Gol 1" -> "HS1" (la estrella); otro torneo -> iniciales. `kind` dice en qué trofeo se cuenta.
export function starLabel(name = '') {
  const cup = /grande\s+giocatore\s*(\d+)/i.exec(name);
  if (cup) return { text: `GG${cup[1]}`, order: 2000 + Number(cup[1]), cup: true, kind: 'gg' };
  const supercopa = /^supercopa\s*(\d+)/i.exec(name);
  if (supercopa) return { text: `SC${supercopa[1]}`, order: 3000 + Number(supercopa[1]), kind: 'sc' };
  const hambre = /hambre\s+y\s+sed(?:\s+de\s+gol)?\s*(\d+)/i.exec(name);
  if (hambre) return { text: `HS${hambre[1]}`, order: 4000 + Number(hambre[1]), kind: 'hysg' };
  const edition = /\bv\s*(\d+)\s*$/i.exec(name);
  if (edition) return { text: `v${edition[1]}`, order: Number(edition[1]), kind: 'koi' };
  if (/transici[oó]n/i.test(name)) return { text: 'LT', order: 0, kind: 'koi' };
  const initials = name.split(/\s+/).filter(Boolean).map(word => word[0]).join('').slice(0, 3).toUpperCase();
  return { text: initials || '★', order: 1000, kind: 'koi' };
}

// "Koinonia E-League v11" -> "v11" (la temporada en que se jugó una gira); "Gira por Yokohama" -> "Yokohama".
export const seasonTag = name => (name ? starLabel(name).text : '');
export const tourShortName = name => String(name ?? '').replace(/^gira\s+(por|de|a|en)\s+/i, '').trim() || String(name ?? '');

const latest = row => Math.max(...row.stars.map(star => star.order >= 1000 ? -1 : star.order));

/** Campeones de gira por club: más giras primero; a igual cantidad, la más reciente (las giras llegan de la más nueva a la más vieja). */
export function buildTourShowcase(clubs, titles) {
  const byClub = new Map(clubs.map(club => [club.id, { club, cups: [], recent: Infinity }]));
  titles.forEach((title, index) => {
    const row = byClub.get(title.teamId);
    if (!row) return;
    row.cups.push({ id: title.id, name: title.name, season: title.season });
    row.recent = Math.min(row.recent, index);
  });
  return [...byClub.values()].filter(row => row.cups.length)
    .map(row => ({ ...row, cups: [...row.cups].reverse() }))
    .sort((a, b) => b.cups.length - a.cups.length || a.recent - b.recent || a.club.name.localeCompare(b.club.name));
}

/**
 * Doblete: liga y Copa GG de la misma temporada (GG1 se juega dentro de v15). Esa liga y su copa quedan juntas, en el lugar de la liga.
 * Devuelve una lista de { star } o { double: [liga, copa] }; el orden cronológico se mantiene.
 */
export function groupDoubles(stars) {
  const leagueByName = new Map(stars.filter(star => star.kind === 'koi').map(star => [star.name, star]));
  const pairedCups = new Map(stars.filter(star => star.cup && leagueByName.has(star.seasonName)).map(cup => [cup.seasonName, cup]));
  const pairedIds = new Set([...pairedCups.values()].map(cup => cup.id));
  return stars.filter(star => !pairedIds.has(star.id)).map(star => {
    const cup = star.kind === 'koi' ? pairedCups.get(star.name) : null;
    return cup ? { double: [star, cup] } : { star };
  });
}

// Orden cronológico por temporada: la liga y, después, la Copa GG que se jugó dentro de ella (GG2 de la v16 queda entre v16 y
// v17). La Supercopa es la del arranque de su temporada (SC1 se juega en la v21, antes de que la v21 tenga campeón): va antes
// de esa liga y después de la copa anterior. Sin liga conocida, al final como antes.
const SEASON_OFFSET = { gg: 0.5, sc: -0.25 };
const chronoOrder = star => {
  if (star.kind === 'koi') return star.order;
  const season = star.seasonName && star.seasonName !== star.name ? starLabel(star.seasonName) : null;
  return season?.kind === 'koi' && season.order < 1000 ? season.order + (SEASON_OFFSET[star.kind] ?? 0.5) : star.order;
};

export function buildShowcase(clubs, titleLists) {
  return clubs.map((club, index) => ({
    club,
    stars: (titleLists[index] ?? []).map(title => ({ id: title.id, name: title.name, seasonName: title.seasonName ?? title.name, ...starLabel(title.name) }))
      .sort((a, b) => chronoOrder(a) - chronoOrder(b) || String(a.name).localeCompare(b.name)),
  })).filter(row => row.stars.length).map(row => ({ ...row, items: groupDoubles(row.stars) }))
    // Más títulos primero; a igual cantidad, gana el campeón más reciente (mayor edición).
    .sort((a, b) => b.stars.length - a.stars.length || latest(b) - latest(a) || a.club.name.localeCompare(b.club.name));
}

const CUP_ICON = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v4a6 6 0 0 1-12 0V3zM6 5H3v2a4 4 0 0 0 4 4M18 5h3v2a4 4 0 0 1-4 4M12 13v4M8 21h8M9 17h6v4H9z"/></svg>;

const TROPHIES = {
  koi: { label: 'Koinonia E-League', icon: LEAGUE_TROPHY_ICON, count: n => `${n} liga${n === 1 ? '' : 's'}` },
  gg: { label: 'Copa Grande Giocatore', icon: GG_TROPHY_ICON, count: n => `${n} Copa${n === 1 ? '' : 's'} GG` },
  sc: { label: 'Supercopa', icon: SUPERCOPA_TROPHY_ICON, count: n => `${n} Supercopa${n === 1 ? '' : 's'}` },
  hysg: { label: 'Hambre y Sed de Gol', icon: HAMBRE_STAR_ICON, count: n => `${n} estrella${n === 1 ? '' : 's'} de Hambre y Sed` },
};

/** Trofeo grande de una competición con cuántas veces la ganó el club; el detalle de cada título va en el title. */
function TrophyCount({ kind, stars }) {
  if (!stars.length) return null;
  const trophy = TROPHIES[kind];
  return <span className={`trophy-count trophy-count--${kind}`} title={`${trophy.label}: ${stars.map(star => star.text).join(', ')}`} aria-label={trophy.count(stars.length)}>
    {trophy.icon}<b aria-hidden="true">×{stars.length}</b></span>;
}

/** Las ediciones ganadas, en orden; el doblete (liga y copa de la misma temporada) va junto y en dorado. */
function Editions({ items }) {
  return <span className="trophy-editions">{items.map(item => item.double
    ? <i key={item.double[0].id} className="is-double" title={`DOBLETE: ${item.double[0].name} y ${item.double[1].name}`}>{item.double[0].text}+{item.double[1].text}</i>
    : <i key={item.star.id} className={item.star.kind === 'koi' ? '' : `is-cup is-${item.star.kind}`} title={item.star.name}>{item.star.text}</i>)}</span>;
}

// Vitrina del inicio: cada campeón con un trofeo grande por competición y cuántas veces la ganó (liga ×7, Copa GG ×4); debajo, a todo
// el ancho, las ediciones en orden (LT, v6…, GG1…) con el doblete en dorado. Escala a cualquier cantidad de títulos sin achicar nada.
export function TrophyCase({ teams = [] }) {
  const clubs = teams.filter(team => team.kind === 'club' || team.kind == null);
  const key = clubs.map(team => team.id).join(',');
  const titles = useApiQuery(signal => Promise.all(clubs.map(club =>
    endpoints.teamTitles(club.id, signal).then(response => response?.data ?? []).catch(() => []),
  )).then(data => ({ data })), [key]);
  const tours = useApiQuery(signal => endpoints.tourTitles(signal), []);
  const [tab, setTab] = useState('leagues');
  const rows = Array.isArray(titles.data) ? buildShowcase(clubs, titles.data) : [];
  const tourRows = buildTourShowcase(clubs, Array.isArray(tours.data) ? tours.data : []);
  if (!rows.length && !tourRows.length) return null;
  const shown = tab === 'tours' ? tourRows : rows;
  return <section className="score-panel trophy-panel"><h2>VITRINA <span className="trophy-tabs" role="tablist" aria-label="Qué campeones ver">
      <button type="button" role="tab" aria-selected={tab === 'leagues'} className={tab === 'leagues' ? 'active' : ''} onClick={() => setTab('leagues')}>CAMPEONATOS</button>
      <button type="button" role="tab" aria-selected={tab === 'tours'} className={tab === 'tours' ? 'active' : ''} onClick={() => setTab('tours')}>GIRAS</button>
    </span></h2>
    {tab === 'tours' && !tourRows.length && <p className="trophy-empty">AÚN NO HAY CAMPEONES DE GIRA.</p>}
    <ul className={`trophy-list${tab === 'tours' ? '' : ' is-titles'}`}>{tab === 'tours' ? tourRows.map(({ club, cups }) => <li key={club.id}>
      <EntityLink to="team" id={club.id} className="trophy-team"><TeamMark team={club}/><span>{club.name}</span></EntityLink>
      <span className="trophy-stars is-tours" aria-label={`${cups.length} gira${cups.length === 1 ? '' : 's'} ganada${cups.length === 1 ? '' : 's'}`}>{cups.map(cup =>
        <span key={cup.id} className="trophy-star trophy-cup" title={`${cup.name}${cup.season ? ` · ${cup.season}` : ''}`}>
          {CUP_ICON}
          <small>{tourShortName(cup.name)}</small></span>)}</span>
    </li>) : shown.map(({ club, stars, items }) => <li key={club.id}>
      <EntityLink to="team" id={club.id} className="trophy-team"><TeamMark team={club}/><b>{club.name}</b></EntityLink>
      <span className="trophy-counts" aria-label={`${stars.length} título${stars.length === 1 ? '' : 's'}`}>
        {Object.keys(TROPHIES).map(kind => <TrophyCount key={kind} kind={kind} stars={stars.filter(star => star.kind === kind)}/>)}
      </span>
      <Editions items={items}/>
    </li>)}</ul>
  </section>;
}
