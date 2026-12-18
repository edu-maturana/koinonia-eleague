import { useAuth } from '../../app/AuthGate.jsx';
import { endpoints } from '../../api/endpoints.js';
import { TeamMark } from '../../components/TeamMark.jsx';
import { DataState } from '../public/DataStates.jsx';
import { useApiQuery } from '../public/useApiQuery.js';
import { nicknameTitle } from './ClubNicknames.jsx';

// Equipos › Hinchadas: cuánta gente sigue a cada club, cómo anda su ánimo, cuántos van al estadio y hacia dónde va,
// sin entrar a la ficha de cada uno.

const people = value => Number(value ?? 0).toLocaleString('es-CL');
// 33.816.224 → "33,8 M"; 950.520 → "951 mil".
const short = value => {
  const n = Math.abs(Number(value ?? 0));
  const sign = Number(value) < 0 ? '−' : '';
  if (n >= 1_000_000) return `${sign}${(n / 1_000_000).toLocaleString('es-CL', { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000) return `${sign}${Math.round(n / 1_000).toLocaleString('es-CL')} mil`;
  return `${sign}${people(n)}`;
};
const MOOD_TONE = { eufórica: 'hot', ilusionada: 'good', tranquila: 'calm', inquieta: 'warn', molesta: 'bad', furiosa: 'bad' };

function FanRow({ row, rank, top, team, mine }) {
  const tone = MOOD_TONE[row.moodLabel] ?? 'calm';
  const share = top ? Math.max(2, Math.round(row.followers / top * 100)) : 0;
  return <a className={`fans-row ${mine ? 'is-mine' : ''}`} href={`#/equipos/${encodeURIComponent(row.teamId)}?tab=estadio`}>
    <span className="fans-rank">{rank}</span>
    <TeamMark team={team ?? row} className="fans-crest"/>
    <span className="fans-club"><b>{row.name}</b>{team?.nickname && <i>{nicknameTitle(team.nickname)}</i>}</span>
    <span className="fans-count" title={`${people(row.followers)} hinchas`}>
      <strong>{short(row.followers)}</strong><small>HINCHAS</small>
      <span className="fans-bar" aria-hidden="true"><span style={{ width: `${share}%` }}/></span>
    </span>
    <span className={`fans-mood is-${tone}`} title={`Ánimo ${row.mood} / 100`}>
      <strong>{String(row.moodLabel ?? '').toUpperCase()}</strong><small>ÁNIMO {row.mood}</small>
    </span>
    <span className="fans-stadium" title={row.venue ?? ''}>
      {row.avgAttendance != null
        ? <><strong>{people(row.avgAttendance)}</strong><small>PROMEDIO · {row.occupancy}% LLENO</small></>
        : <><strong>—</strong><small>SIN PARTIDOS DE LOCAL</small></>}
    </span>
    <span className="fans-season"><strong>{row.seasonTickets != null ? people(row.seasonTickets) : '—'}</strong><small>ABONADOS</small></span>
    <span className={`fans-trend ${row.trend > 0 ? 'up' : row.trend < 0 ? 'down' : ''}`} title={row.lastMove?.reason ?? ''}>
      <strong>{row.trend > 0 ? '▲ +' : row.trend < 0 ? '▼ ' : ''}{short(row.trend)}</strong><small>ÚLTIMOS 5 MOVIMIENTOS</small>
    </span>
  </a>;
}

export function FansRankingPage({ teams = [] }) {
  const { teamId: myTeamId } = useAuth();
  const query = useApiQuery(signal => endpoints.fanRanking(signal), []);
  const rows = Array.isArray(query.data) ? query.data : [];
  if (!rows.length) return <DataState query={query} empty="Todavía no hay hinchadas."/>;
  const byId = new Map(teams.map(team => [team.id, team]));
  const total = rows.reduce((sum, row) => sum + (row.followers ?? 0), 0);
  const top = rows[0]?.followers ?? 0;
  return <section className="fans-ranking">
    <p className="fans-ranking-lead">{short(total)} hinchas en toda la liga · asistencia y abonos del {rows.find(row => row.tournament)?.tournament ?? 'torneo actual'}. Toca un club para ver su estadio y su hinchada.</p>
    <div className="fans-head" aria-hidden="true"><span>#</span><span/><span>CLUB</span><span>HINCHAS</span><span>ÁNIMO</span><span>ESTADIO</span><span>ABONOS</span><span>TENDENCIA</span></div>
    <div className="fans-list">{rows.map((row, index) => <FanRow key={row.teamId} row={row} rank={index + 1} top={top} team={byId.get(row.teamId)} mine={row.teamId === myTeamId}/>)}</div>
  </section>;
}
