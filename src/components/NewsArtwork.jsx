import { useEffect, useMemo, useState } from 'react';
import { getDominantColors } from '../utils/dominantColors.js';
import { hasConfiguredColors, resolveScenePalette } from '../features/news/newsSceneRenderer.js';
import { resolveNewsParticipants } from '../features/news/newsParticipants.js';
import { RecolorableNewsScene } from './RecolorableNewsScene.jsx';
import { TeamMark } from './TeamMark.jsx';

const fallbackPalettes = {
  victory: ['#07502A', '#FFD42A', '#031D58'], defeat: ['#8E0019', '#161B2D', '#E9DFC7'],
  draw: ['#A86F00', '#E9DFC7', '#063172'], sanction: ['#A90020', '#FFD42A', '#1A1020'],
  transfer: ['#07502A', '#72B4E3', '#031D58'], upcoming: ['#063172', '#72B4E3', '#FFD42A'],
};

const contextOf = item => {
  if (item.type === 'victory' || item.type === 'defeat' || item.type === 'draw') return item.type;
  if (item.sourceType === 'transfer') return 'transfer';
  if (item.sourceType === 'sanction' || item.sourceType === 'red_card' || item.type === 'red_card') return 'sanction';
  if (item.type === 'draw' || item.type === 'crazyDraw') return 'draw';
  if (item.type === 'defeat' || item.type === 'bigDefeat') return 'defeat';
  if (item.type === 'upcoming') return 'upcoming';
  return 'victory';
};

const contextLabels = { victory: 'VICTORIA', defeat: 'DERROTA', draw: 'EMPATE', sanction: 'SANCIÓN', transfer: 'FICHAJE', upcoming: 'PRÓXIMO' };
export function NewsArtwork({ item, teams = [] }) {
  const context = contextOf(item);
  // Un empate definido por penales no va como empate: la gráfica dice cómo se definió y con qué tanda.
  const shootout = item.original?.shootout ?? null;
  const contextLabel = shootout ? 'PENALES' : contextLabels[context];
  const homeWonShootout = shootout?.winnerId === item.original?.homeTeam?.id;
  const kicks = shootout?.winnerKicks != null ? (homeWonShootout ? `${shootout.winnerKicks}-${shootout.loserKicks}` : `${shootout.loserKicks}-${shootout.winnerKicks}`) : null;
  const homeScore = Number(item.original?.homeScore);
  const awayScore = Number(item.original?.awayScore);
  const { team: primary, opponent: secondary } = useMemo(
    () => resolveNewsParticipants(item, teams),
    [item, teams],
  );
  const teamIndex = useMemo(() => new Map(teams.map(team => [team.id ?? team.teamId ?? team.team_id, team])), [teams]);
  const resolveDisplayTeam = candidate => candidate ? { ...candidate, ...(teamIndex.get(candidate.id ?? candidate.teamId ?? candidate.team_id) ?? {}) } : null;
  const homeTeam = item.sourceType === 'match' ? resolveDisplayTeam(item.original?.homeTeam) : primary;
  const awayTeam = item.sourceType === 'match' ? resolveDisplayTeam(item.original?.awayTeam) : secondary;
  const fallback = fallbackPalettes[context];
  const [colors, setColors] = useState(fallback);

  useEffect(() => {
    let active = true;
    setColors(fallback);
    if (hasConfiguredColors(primary)) {
      const palette = resolveScenePalette(primary, secondary);
      setColors([palette.primary, palette.secondary, palette.accent]);
      return undefined;
    }
    if (primary?.imageUrl) getDominantColors(primary.imageUrl, 3)
      .then(result => { if (active && result.length) setColors([...result, ...fallback].slice(0, 3)); })
      .catch(() => {});
    return () => { active = false; };
  }, [primary, secondary, context, fallback]);

  const score = item.sourceType === 'match' && item.type !== 'upcoming'
    && Number.isFinite(homeScore) && Number.isFinite(awayScore)
    ? `${homeScore} - ${awayScore}`
    : null;
  const coverUrl = typeof item.imageUrl === 'string' && /^https?:\/\//i.test(item.imageUrl) ? item.imageUrl : null;
  const hasCover = Boolean(coverUrl);
  const style = { '--news-primary': colors[0], '--news-secondary': colors[1], '--news-accent': colors[2] };
  return <div className={`news-artwork news-artwork-${context}${hasCover ? ' has-persisted-cover' : ''}`} style={style} aria-label={`Gráfica ${contextLabel} de ${primary?.name ?? 'Koinonia e-League'}`}>
    {coverUrl ? <img src={coverUrl} alt="" className="news-artwork-scene"/> : <RecolorableNewsScene scene={item.image} team={primary} opponent={secondary} alt="" className="news-artwork-scene"/>}
    {!hasCover && <><span className="news-artwork-grid"/><span className="news-artwork-context">{contextLabel}</span></>}
    {score ? <div className="news-artwork-scoreline">{homeTeam && <TeamMark team={homeTeam} className="news-artwork-primary"/>}<strong>{score}{kicks && <em className="news-artwork-pens">PEN. {kicks}</em>}</strong>{awayTeam && <TeamMark team={awayTeam} className="news-artwork-secondary"/>}</div> : !hasCover && <><TeamMark team={homeTeam ?? {}} className="news-artwork-primary"/>{awayTeam && <TeamMark team={awayTeam} className="news-artwork-secondary"/>}</>}
    <small>{primary?.name ?? 'KOINONIA e-LEAGUE'}</small>
  </div>;
}
