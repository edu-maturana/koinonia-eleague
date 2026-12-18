import { useState } from 'react';
import { endpoints } from '../../api/endpoints.js';
import { EntityLink } from '../../components/EntityLink.jsx';
import { PlayerFace } from '../../components/PlayerFace.jsx';
import { TeamMark } from '../../components/TeamMark.jsx';
import { DataState } from './DataStates.jsx';
import { useApiQuery } from './useApiQuery.js';

/**
 * Tabla de goleadores de un torneo: puesto, cara del jugador, su nombre con el escudo y el club con que marcó, y los goles.
 * No muestra partidos jugados: la liga no registra quién jugó cada partido.
 */
export function ScorersList({ query, resolveTeam = team => team, title = 'GOLEADORES', empty = 'AÚN NO HAY GOLES.' }) {
  const rows = Array.isArray(query.data) ? query.data : [];
  return <section className="workspace-panel tournament-scorers"><h3>{title}</h3><DataState query={query} empty={null}/>
    {!query.loading && !query.error && (rows.length ? <ol className="tournament-scorer-list">{rows.map((row, index) => {
      const team = row.teamId ? resolveTeam({ id: row.teamId, name: row.teamName }) : null;
      // Puesto compartido: con los mismos goles que el de arriba se repite el número.
      const rank = index > 0 && rows[index - 1].goals === row.goals ? null : index + 1;
      return <li key={row.playerId ?? row.name}>
        <b aria-label={rank ? `Puesto ${rank}` : 'Mismo puesto que el anterior'}>{rank ?? '='}</b>
        <PlayerFace src={row.faceUrl} name={row.playerName ?? row.name} className="scorer-face"/>
        <span className="scorer-identity">
          <EntityLink to="player" id={row.playerId}>{row.playerName ?? row.name}</EntityLink>
          {team && <EntityLink to="team" id={team.id} className="scorer-club"><TeamMark team={team}/><span>{team.name}</span></EntityLink>}
        </span>
        <strong aria-label={`${row.goals ?? 0} ${row.goals === 1 ? 'gol' : 'goles'}`}>{row.goals ?? 0}</strong>
      </li>;
    })}</ol> : <p className="empty-copy">{empty}</p>)}
  </section>;
}

/** Goleadores de un torneo por su id (la copa es un torneo propio: sus goles no se mezclan con los de la liga). */
export function TournamentScorers({ tournamentId, resolveTeam, title, empty }) {
  const query = useApiQuery(signal => endpoints.scorers(tournamentId, signal), [tournamentId]);
  return <ScorersList query={query} resolveTeam={resolveTeam} title={title} empty={empty}/>;
}

const num = value => String(value).replace('.', ',');

/**
 * Minutos del torneo (solo partidos con la nómina llevada): cuántos llevó cada club (y filtro por club), tres destacados y
 * el ranking con barra de minutos. Sin partidos llevados no se muestra nada.
 */
export function TournamentMinutes({ tournamentId, resolveTeam = team => team }) {
  const query = useApiQuery(signal => endpoints.tournamentMinutes(tournamentId, signal), [tournamentId]);
  const [clubId, setClubId] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const data = query.data;
  if (!data?.matches || !data.players?.length) return null;
  const teams = data.teams ?? [];
  const teamOf = entry => entry.teamId ? resolveTeam({ id: entry.teamId, name: entry.teamName }) : null;
  const matchesOf = teamId => teams.find(team => team.teamId === teamId)?.matches ?? 0;
  const { pulmon, revelacion, goleadorPor90 } = data.highlights ?? {};
  const rows = clubId ? data.players.filter(entry => entry.teamId === clubId) : data.players;
  const visible = showAll ? rows : rows.slice(0, 10);
  const highlight = (label, entry, detail) => entry && <li key={label}>
    <PlayerFace src={entry.faceUrl} name={entry.name} className="minutes-hl-face"/>
    <span><small>{label}</small><EntityLink to="player" id={entry.playerId}><b>{entry.name}</b></EntityLink>
      <em>{teamOf(entry) && <TeamMark team={teamOf(entry)}/>}{detail(entry)}</em></span>
  </li>;
  return <section className="workspace-panel tournament-minutes"><h3>MINUTOS</h3>
    <p className="minutes-lead">Solo cuentan los partidos en que el club llevó la nómina, así que compara dentro de cada club.</p>
    <div className="minutes-clubs" role="group" aria-label="Filtrar por club">
      <button type="button" className={clubId ? '' : 'is-active'} onClick={() => setClubId(null)}>TODOS <b>{data.matches}</b></button>
      {teams.map(team => <button type="button" key={team.teamId} className={clubId === team.teamId ? 'is-active' : ''} onClick={() => setClubId(clubId === team.teamId ? null : team.teamId)} title={`${team.matches} ${team.matches === 1 ? 'partido llevado' : 'partidos llevados'}`}>
        <TeamMark team={resolveTeam({ id: team.teamId, name: team.name })}/><span>{team.name}</span><b>{team.matches}</b>
      </button>)}
    </div>
    {!clubId && <ul className="minutes-highlights">
      {highlight('PULMÓN', pulmon, entry => `${entry.minutes}' en ${entry.played} PJ`)}
      {highlight('GOLES CADA 90', goleadorPor90, entry => `${num(entry.goalsPer90)} · un gol cada ${entry.minutesPerGoal}'`)}
      {highlight('REVELACIÓN', revelacion, entry => `${entry.goals} goles en ${entry.minutes}'`)}
    </ul>}
    <ol className="minutes-list">
      <li className="minutes-list-head" aria-hidden="true"><span>#</span><span>JUGADOR</span><span>MINUTOS</span><span title="Partidos jugados / titular">PJ · TIT</span><span>G</span><span title="Goles cada 90 minutos">G/90</span></li>
      {visible.map((entry, index) => {
        const team = teamOf(entry);
        const possible = matchesOf(entry.teamId) * 90;
        const share = possible ? Math.min(100, Math.round(entry.minutes / possible * 100)) : 0;
        return <li key={entry.playerId}>
          <b className="minutes-rank">{index + 1}</b>
          <span className="minutes-player">
            <PlayerFace src={entry.faceUrl} name={entry.name} className="minutes-face"/>
            <span><EntityLink to="player" id={entry.playerId}>{entry.name}</EntityLink>
              <small>{team && <TeamMark team={team}/>}{entry.position && <i>{entry.position}</i>}{team?.name}</small></span>
          </span>
          <span className="minutes-bar" title={`${share}% de los minutos que pudo jugar`}><strong>{entry.minutes}'</strong><span><span style={{ width: `${share}%` }}/></span></span>
          <span className="minutes-pj">{entry.played} · {entry.starts}</span>
          <span className="minutes-goals">{entry.goals || '–'}</span>
          <span className="minutes-rate">{entry.goals ? num(entry.goalsPer90) : '–'}</span>
        </li>;
      })}
    </ol>
    {rows.length > 10 && <button type="button" className="minutes-more" onClick={() => setShowAll(!showAll)}>{showAll ? 'VER MENOS' : `VER LOS ${rows.length}`}</button>}
  </section>;
}
