import { endpoints } from '../../api/endpoints.js';
import { Card, Chip, Notice } from '../../ui/index.js';
import { DataState, gp } from './DataStates.jsx';
import { PreseasonBracket } from './PreseasonPanel.jsx';
import { useApiQuery } from './useApiQuery.js';
import { TournamentScorers } from './TournamentScorers.jsx';

const upper = text => String(text ?? '').toUpperCase();
const CUP_PLACES = { champion: 'CAMPEÓN', runnerUp: 'FINALISTA', semifinal: 'SEMIS', third: '3.º', fourth: '4.º', quarterfinal: 'CUARTOS' };

/** Cuadro de una Copa Grande Giocatore: cupos (tabla del torneo anterior), cruces y, al terminar, puestos y premios. */
export function CupBracketView({ cup, teams = [], onChanged }) {
  const names = Object.fromEntries(teams.map(team => [team.id, team.name]));
  const teamIndex = Object.fromEntries(teams.map(team => [team.id, team]));
  return <>
    {cup.thirdPlace
      ? <h3>CUADRO DE LA COPA <small>LOS 8 PRIMEROS DE {upper(cup.sourceName ?? 'la liga anterior')} · 1.º VS 2.º DE ENTRADA, EL RESTO POR SORTEO · PARTIDO ÚNICO, LOCAL EL MEJOR UBICADO</small></h3>
      : <h3>CUADRO DE LA COPA <small>{upper(cup.sourceName ?? 'la liga anterior')} SIN EL CAMPEÓN DE LA COPA LIGA · LOS 8 POR SORTEO · PARTIDO ÚNICO, LOCAL EL MEJOR UBICADO</small></h3>}
    {cup.seeds?.length > 0 && <p className="club-life-hint">CUPOS: {cup.seeds.map(seed => `${names[seed.teamId] ?? ''}${seed.teamId === cup.runnerUpId ? ' (subcampeón Copa Liga)' : ''}`).join(' · ')}{cup.copaLigaChampionId ? ` · AFUERA: ${names[cup.copaLigaChampionId] ?? ''}, CAMPEÓN DE LA COPA LIGA (VA A LA SUPERCOPA)` : ''}</p>}
    <PreseasonBracket bracket={{ ...cup, tree: true, noThird: !cup.thirdPlace, teamNames: names, teamIndex, placeLabels: CUP_PLACES }} onChanged={onChanged}/>
  </>;
}

/** Aviso de liga en pausa mientras se juega la copa (lo usan Partidos y la pestaña Copa). */
export function CupPauseNotice() {
  const flow = useApiQuery(signal => endpoints.seasonFlow(signal).catch(() => ({ data: null })), []);
  const cup = flow.data?.cup;
  if (!cup || cup.status !== 'active' || !cup.pausesLeague) return null;
  return <Notice tone="warning">{upper(flow.data.running?.name ?? 'La liga')} ESTÁ EN PAUSA: SE JUEGA LA {upper(cup.name)}. LA SEGUNDA VUELTA SIGUE CUANDO TERMINE LA FINAL.</Notice>;
}

/** Pestaña Copa: la Copa Grande Giocatore en juego y las ya jugadas. */
export function CupPanel({ teams = [] }) {
  const query = useApiQuery(signal => endpoints.cups(signal), []);
  const cups = Array.isArray(query.data) ? query.data : null;
  if (!cups) return <DataState query={query}/>;
  const prizes = cups[0]?.prizes;
  const teamIndex = new Map(teams.map(team => [team.id, team]));
  const resolveTeam = team => ({ ...team, ...(teamIndex.get(team.id) ?? {}) });
  return <Card title="COPA GRANDE GIOCATORE" className="preseason-panel">
    <CupPauseNotice/>
    <p className="club-life-hint">Se sortea al arrancar cada torneo con la tabla del torneo anterior y se juega en su día de copa, a mitad del torneo. Entran el subcampeón de la Copa Liga y los mejores de la tabla hasta el 9.º; el campeón de la Copa Liga no la juega porque va directo a la Supercopa. Los 8 se sortean en cuartos. Todo a partido único y eliminación directa, incluida la final (empate: penales), de local el mejor ubicado y sin partido por el 3.er puesto. El campeón suma un título a la vitrina (GG1, GG2…) y juega la Supercopa.{prizes?.semifinal ? ` Premios: campeón ${gp(prizes.champion)}, finalista ${gp(prizes.runnerUp)}, semifinalistas ${gp(prizes.semifinal)} y cuartofinalistas ${gp(prizes.quarterfinal)}.` : ''}</p>
    {!cups.length && <p className="trophy-empty">TODAVÍA NO SE JUEGA NINGUNA COPA: LA PRIMERA ARRANCA A MITAD DEL PRÓXIMO TORNEO.</p>}
    {cups.map(cup => <section key={cup.id} className="preseason-item">
      <header><b>{upper(cup.name)}</b><Chip tone={cup.status === 'completed' ? 'green' : 'yellow'}>{cup.status === 'completed' ? 'TERMINADA' : 'EN JUEGO'}</Chip></header>
      <CupBracketView cup={cup} teams={teams} onChanged={query.retry}/>
      {/* Goleadores de esta edición: la copa es su propio torneo, sus goles no se mezclan con los de la liga. */}
      <TournamentScorers tournamentId={cup.id} resolveTeam={resolveTeam} title={`GOLEADORES · ${upper(cup.name)}`} empty="TODAVÍA NO HAY GOLES EN ESTA COPA."/>
    </section>)}
  </Card>;
}
