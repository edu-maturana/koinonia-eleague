import { endpoints } from '../../api/endpoints.js';
import { useAuth } from '../../app/AuthGate.jsx';
import { TeamMark } from '../../components/TeamMark.jsx';
import { Card, Chip } from '../../ui/index.js';
import { DataState, gp } from './DataStates.jsx';
import { MatchCard } from './PreseasonPanel.jsx';
import { useApiQuery } from './useApiQuery.js';

const upper = text => String(text ?? '').toUpperCase();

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
