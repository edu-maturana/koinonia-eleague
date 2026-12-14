import { useMemo, useState } from 'react';
import { endpoints } from '../../api/endpoints.js';
import { useAuth } from '../../app/AuthGate.jsx';
import { EntityLink } from '../../components/EntityLink.jsx';
import { TeamMark } from '../../components/TeamMark.jsx';
import { Button, Card, Chip, ConfirmStep, HowItWorks, Notice } from '../../ui/index.js';
import { useApiMutation } from '../admin/useApiMutation.js';
import { DataState, gp } from './DataStates.jsx';
import { MatchCard } from './PreseasonPanel.jsx';
import { useApiQuery } from './useApiQuery.js';

const upper = text => String(text ?? '').toUpperCase();
const ROUND_NAME = { 1: 'FINAL', 2: 'SEMIFINALES', 4: 'CUARTOS DE FINAL', 8: 'OCTAVOS DE FINAL' };

/** La Supercopa: el partido entre el campeón de la Copa Liga y el de la Copa GG y, al terminar, el campeón. */
export function SupercopaView({ supercopa, teams = [] }) {
  const { canOperateMatches } = useAuth();
  const teamIndex = Object.fromEntries(teams.map(team => [team.id, team]));
  const name = teamId => teamIndex[teamId]?.name ?? '';
  const champion = supercopa.standings?.[0]?.teamId ?? null;
  return <>
    <p className="club-life-hint">CAMPEÓN DE LA COPA LIGA ({upper(supercopa.sourceName ?? '')}): <b>{upper(name(supercopa.copaLigaChampionId))}</b> · CAMPEÓN DE LA {upper(supercopa.cupName ?? 'COPA GG')}: <b>{upper(name(supercopa.cupChampionId))}</b></p>
    <div className="preseason-bracket"><div className="preseason-rounds"><section className="preseason-round round-F"><h4>FINAL · PARTIDO ÚNICO{supercopa.matches[0]?.calendarDay ? ` · DÍA ${supercopa.matches[0].calendarDay}` : ''}</h4>
      {supercopa.matches.map(match => <MatchCard key={match.id} match={match} teamIndex={teamIndex} canOperateMatches={canOperateMatches}/>)}
    </section></div></div>
    {champion && <div className="playoff-champion" role="status"><span aria-hidden="true">🏆</span><TeamMark team={teamIndex[champion] ?? { id: champion, name: name(champion) }}/><strong>CAMPEÓN: {name(champion)}</strong></div>}
    {supercopa.standings && <p className="club-life-hint">Premios: {supercopa.standings.map(row => `${row.place === 'champion' ? 'campeón' : 'finalista'} ${name(row.teamId)} ${gp(row.prize)}`).join(' · ')}.</p>}
  </>;
}

/** Pestaña Supercopa: las jugadas y la que está por jugarse. */
export function SupercopaPanel({ teams = [] }) {
  const query = useApiQuery(signal => endpoints.supercopas(signal), []);
  const list = Array.isArray(query.data) ? query.data : null;
  if (!list) return <DataState query={query}/>;
  return <Card title="SUPERCOPA" className="preseason-panel">
    <p className="club-life-hint">El duelo de campeones: el campeón de la Copa Liga (los playoffs del torneo anterior) contra el campeón de la Copa Grande Giocatore. Se arma sola apenas se juega la final de la copa y va al final del torneo. Partido único, de local el campeón de la Copa Liga; si empatan, penales. Es oficial (cuenta para la forma, el cara a cara y las rojas), con taquilla y premio, y el campeón suma un título a la vitrina (SC1, SC2…).</p>
    {!list.length && <p className="trophy-empty">TODAVÍA NO SE JUEGA NINGUNA SUPERCOPA: LA PRIMERA SALE DE LA COPA GG DEL V21.</p>}
    {list.map(supercopa => <section key={supercopa.id} className="preseason-item">
      <header><b>{upper(supercopa.name)}</b><Chip tone={supercopa.status === 'completed' ? 'green' : 'yellow'}>{supercopa.status === 'completed' ? 'TERMINADA' : 'POR JUGARSE'}</Chip></header>
      <SupercopaView supercopa={supercopa} teams={teams}/>
    </section>)}
  </Card>;
}

/** Una llave de Hambre y Sed: los dos clubes, el global y sus partidos (uno o ida y vuelta). Con bye, el club pasa directo. */
function TieCard({ tie, teamIndex, canOperateMatches }) {
  if (tie.bye) {
    const team = tie.home ?? tie.away;
    return <article className="preseason-match is-placeholder"><div className="preseason-side is-winner">
      <EntityLink to="team" id={team.id} className="table-team-link"><TeamMark team={teamIndex[team.id] ?? team}/>{upper(team.name)}</EntityLink><b>PASA DIRECTO</b>
    </div></article>;
  }
  if (!tie.home || !tie.away) {
    return <article className="preseason-match is-placeholder"><div className="preseason-side"><span>{tie.home ? upper(tie.home.name) : 'POR DEFINIRSE'}</span></div>
      <div className="preseason-side"><span>{tie.away ? upper(tie.away.name) : 'POR DEFINIRSE'}</span></div></article>;
  }
  const asMatch = match => ({ ...match, homeName: match.homeTeamId === tie.home.id ? tie.home.name : tie.away.name, awayName: match.awayTeamId === tie.home.id ? tie.home.name : tie.away.name,
    // El ganador de una ida y vuelta lo dice el global; el aviso de penales va en la llave.
    winnerTeamId: tie.legs === 2 ? null : match.winnerTeamId, needsWinner: tie.legs === 1 && match.status === 'finished' && !match.winnerTeamId });
  return <div className="hambre-tie">
    {tie.legs === 2 && <small className="hambre-tie-head">{upper(tie.home.name)} VS {upper(tie.away.name)}{tie.aggregate ? ` · GLOBAL ${tie.aggregate.home}–${tie.aggregate.away}` : ' · IDA Y VUELTA'}{tie.winnerTeamId ? ` · PASA ${upper(tie.winnerTeamId === tie.home.id ? tie.home.name : tie.away.name)}` : ''}</small>}
    {tie.matches.map(match => <MatchCard key={match.id} match={asMatch(match)} teamIndex={teamIndex} canOperateMatches={canOperateMatches}/>)}
    {tie.legs === 2 && tie.needsShootout && <small className="preseason-penalties">GLOBAL EMPATADO: ANOTA LOS PENALES EN LA FICHA DE LA VUELTA</small>}
  </div>;
}

/** El cuadro de una edición de Hambre y Sed por rondas. */
export function HambreEditionView({ edition, teams = [] }) {
  const { canOperateMatches } = useAuth();
  const teamIndex = Object.fromEntries(teams.map(team => [team.id, team]));
  const rounds = [...new Set(edition.ties.map(tie => tie.round))];
  const champion = edition.championId;
  const entrants = edition.ties.filter(tie => tie.round === 1).flatMap(tie => [tie.home, tie.away]).filter(Boolean).length;
  return <>
    <p className="club-life-hint">{entrants} CLUBES · {edition.legs === 2 ? 'IDA Y VUELTA' : 'PARTIDO ÚNICO'}{edition.finalLegs !== edition.legs ? ` · FINAL ${edition.finalLegs === 2 ? 'IDA Y VUELTA' : 'A PARTIDO ÚNICO'}` : ''}</p>
    <div className="preseason-bracket"><div className="preseason-rounds">{rounds.map(round => {
      const ties = edition.ties.filter(tie => tie.round === round);
      return <section key={round} className="preseason-round"><h4>{ROUND_NAME[ties.length] ?? `RONDA ${round}`}</h4>
        {ties.map(tie => <TieCard key={tie.slot} tie={tie} teamIndex={teamIndex} canOperateMatches={canOperateMatches}/>)}</section>;
    })}</div></div>
    {champion && <div className="playoff-champion" role="status"><span aria-hidden="true">{edition.starTeamId ? '⭐' : '🏆'}</span><TeamMark team={teamIndex[champion] ?? { id: champion }}/><strong>{edition.starTeamId ? 'ESTRELLA' : 'CAMPEÓN'}: {teamIndex[champion]?.name ?? ''}</strong></div>}
  </>;
}

/** Formulario del admin: los clubes inscritos el día de la competición y cuántos partidos por llave. */
function HambreForm({ teams, next, onDone, onCancel }) {
  const clubs = useMemo(() => teams.filter(team => team.kind !== 'national_team' && !team.hidden), [teams]);
  const [chosen, setChosen] = useState([]);
  const [legs, setLegs] = useState(1);
  const [finalLegs, setFinalLegs] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const create = useApiMutation((body, signal) => endpoints.createHambreSedEdition(body, signal), { onSuccess: onDone });
  const toggle = teamId => setChosen(current => (current.includes(teamId) ? current.filter(item => item !== teamId) : [...current, teamId]));
  const size = 2 ** Math.ceil(Math.log2(Math.max(2, chosen.length)));
  const byes = chosen.length >= 2 ? size - chosen.length : 0;
  return <div className="preseason-form">
    <p className="club-life-hint">Ciclo {next.cycle} · {next.edition === 1 ? 'Edición 1' : 'Edición 2'}: marca los clubes inscritos hoy (de 2 a 16). El cuadro se sortea{byes ? ` y ${byes} pasa${byes === 1 ? '' : 'n'} directo la primera ronda` : ''}.</p>
    <div className="hambre-clubs" role="group" aria-label="Clubes inscritos">{clubs.map(team => <label key={team.id} className="hambre-club">
      <input type="checkbox" checked={chosen.includes(team.id)} onChange={() => toggle(team.id)}/><TeamMark team={team}/>{team.name}
    </label>)}</div>
    <div className="preseason-form-row">
      <div className="preseason-size" role="group" aria-label="Partidos por llave"><small>LLAVES</small>{[1, 2].map(value => <Button key={value} size="sm" variant={legs === value ? 'primary' : 'ghost'} onClick={() => { setLegs(value); setFinalLegs(value); }}>{value === 1 ? 'PARTIDO ÚNICO' : 'IDA Y VUELTA'}</Button>)}</div>
      <div className="preseason-size" role="group" aria-label="Partidos de la final"><small>FINAL</small>{[1, 2].map(value => <Button key={value} size="sm" variant={finalLegs === value ? 'primary' : 'ghost'} onClick={() => setFinalLegs(value)}>{value === 1 ? 'PARTIDO ÚNICO' : 'IDA Y VUELTA'}</Button>)}</div>
    </div>
    <div className="club-nickname-actions">
      <Button type="button" size="sm" variant="ghost" onClick={onCancel} disabled={create.loading}>Cancelar</Button>
      {!confirming && <Button type="button" size="sm" disabled={chosen.length < 2 || chosen.length > 16 || create.loading} onClick={() => setConfirming(true)}>Sortear y crear ({chosen.length})</Button>}
    </div>
    {confirming && <ConfirmStep message={`¿Crear la edición con ${chosen.length} clubes? El cuadro se sortea y los partidos quedan listos para jugarse.`} confirmLabel="SÍ, CREAR" busy={create.loading}
      onConfirm={() => create.execute({ teamIds: chosen, legs, finalLegs })} onCancel={() => setConfirming(false)}/>}
    {create.error && <Notice tone="error">{create.error.message}</Notice>}
  </div>;
}

/** Pestaña Hambre y Sed de Gol: ciclos de dos ediciones y Superfinal, y el formulario para crear la próxima edición (admin). */
export function HambrePanel({ teams = [] }) {
  const { isAdmin } = useAuth();
  const query = useApiQuery(signal => endpoints.hambreSed(signal), []);
  const [creating, setCreating] = useState(false);
  const data = query.data;
  if (!data) return <DataState query={query}/>;
  const teamIndex = Object.fromEntries(teams.map(team => [team.id, team]));
  return <Card title="COPA HAMBRE Y SED DE GOL" className="preseason-panel"
    aside={isAdmin && data.next && !creating ? <Button size="sm" icon="trophy" onClick={() => setCreating(true)}>NUEVA EDICIÓN</Button> : null}>
    {creating && data.next && <HambreForm teams={teams} next={data.next} onDone={() => { setCreating(false); query.retry(); }} onCancel={() => setCreating(false)}/>}
    {isAdmin && data.blocked && <p className="club-life-hint">{data.blocked}</p>}
    {!data.cycles.length && !creating && <p className="trophy-empty">TODAVÍA NO SE JUEGA NINGUNA EDICIÓN.</p>}
    {data.cycles.map(cycle => <section key={cycle.cycle} className="preseason-item">
      <header><b>{upper(cycle.name)}</b>{cycle.star
        ? <span className="preseason-champion"><TeamMark team={teamIndex[cycle.star.teamId] ?? { name: cycle.star.name }}/>⭐ ESTRELLA: {upper(cycle.star.name)}</span>
        : <Chip tone="yellow">EN JUEGO</Chip>}</header>
      {cycle.editions.map(edition => <details key={edition.id} className="preseason-finished-item" open={edition.status !== 'completed'}>
        <summary><b>{upper(edition.name)}</b>{edition.championId && <span className="preseason-champion"><TeamMark team={teamIndex[edition.championId] ?? {}}/>CAMPEÓN: {upper(teamIndex[edition.championId]?.name ?? '')}</span>}</summary>
        <HambreEditionView edition={edition} teams={teams}/>
      </details>)}
    </section>)}
    <HowItWorks><p>Una competición aparte para los que tengan tiempo y ganas de jugar más. Se inscriben el mismo día y el formato se adapta a cuántos son: eliminación directa por sorteo, a partido único o a ida y vuelta (la final puede ir distinta). Si no son 4, 8 o 16, algunos pasan directo la primera ronda.</p><p>Cada ciclo tiene dos ediciones. Los campeones de las dos se enfrentan en la Superfinal (partido único, de local el campeón de la 1.ª) y quien la gana se lleva la estrella. Si el mismo club gana las dos, la estrella es suya sin Superfinal.</p><p>Es oficial (cuenta para la forma, el cara a cara y las rojas, que se cumplen dentro de esta copa) pero sin plata: no hay taquilla ni premios, y no cuenta para la directiva ni los bonos.</p></HowItWorks>
  </Card>;
}
