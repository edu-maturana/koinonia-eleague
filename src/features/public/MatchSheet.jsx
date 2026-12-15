import { useState } from 'react';
import { endpoints } from '../../api/endpoints.js';
import { useAuth } from '../../app/AuthGate.jsx';
import { EntityLink } from '../../components/EntityLink.jsx';
import { TeamMark } from '../../components/TeamMark.jsx';
import { Modal } from '../../ui/Modal.jsx';
import { defaultFormationPositions, pitchPositionFor } from '../../utils/formationPositions.js';
import { FormFeedback } from '../admin/FormFeedback.jsx';
import { useApiMutation } from '../admin/useApiMutation.js';
import { PitchBoard } from '../teams/PitchBoard.jsx';
import { useApiQuery } from './useApiQuery.js';

// Nómina del partido en la ficha. Cada presi arma el once y el dibujo de SU club para este partido (la cancha del club no
// cambia): antes del pitazo libremente; en vivo mueve a los que están en cancha y hace los cambios con su minuto. Al
// terminar quedan los minutos jugados de cada uno. El rival y los demás la ven sin poder tocarla.

const minuteLabel = (minute, addedTime) => (minute == null ? '' : addedTime ? `${minute}+${addedTime}'` : `${minute}'`);

// La carta de la cancha del club (media, media por puesto, foto) con el lugar y el puesto que tiene en ESTE partido.
function useCards(teamId) {
  const squad = useApiQuery(signal => teamId ? endpoints.teamSquad(teamId, signal) : Promise.resolve({ data: [] }), [teamId]);
  const byId = new Map((Array.isArray(squad.data) ? squad.data : []).map(player => [player.id, player]));
  const cardOf = row => {
    const card = byId.get(row.playerId) ?? { id: row.playerId, name: row.name, position: row.naturalPosition ?? row.position, faceUrl: row.faceUrl };
    return { ...card, id: row.playerId, jerseyNumber: row.jerseyNumber ?? card.jerseyNumber, pitchX: row.pitchX, pitchY: row.pitchY, chosenPosition: row.fieldPosition ?? null };
  };
  return { loading: squad.loading, cardOf };
}

function SubstitutionModal({ match, team, pending, names, onClose, onDone }) {
  const [minute, setMinute] = useState('');
  const [addedTime, setAddedTime] = useState('0');
  const save = useApiMutation((body, signal) => endpoints.addSubstitutions(match.id, [body], signal), { onSuccess: () => { onDone(); onClose(); } });
  // No fue un cambio: el once inicial estaba mal anotado (el que "entra" jugó desde el minuto 0).
  const fix = useApiMutation(signal => endpoints.swapMatchLineup(match.id, { starterId: pending.outId, benchId: pending.inId }, signal), { onSuccess: () => { onDone(); onClose(); } });
  const submit = event => {
    event.preventDefault();
    save.execute({ teamId: team.id, outId: pending.outId, inId: pending.inId, minute: Number(minute), addedTime: Number(addedTime) || 0 });
  };
  return <Modal title="CAMBIO" onClose={onClose}>
    <form className="match-sub-form" onSubmit={submit}>
      <p><span className="sub-out">↓ {names.get(pending.outId)}</span> <span className="sub-in">↑ {names.get(pending.inId)}</span></p>
      <label>MINUTO<input type="number" min="0" max="130" required autoFocus value={minute} onChange={event => setMinute(event.target.value)}/></label>
      <label>+ DESCUENTO<input type="number" min="0" max="30" value={addedTime} onChange={event => setAddedTime(event.target.value)}/></label>
      <button type="submit" disabled={save.loading || minute === ''}>{save.loading ? 'ANOTANDO…' : 'ANOTAR CAMBIO'}</button>
      <FormFeedback mutation={save}/>
      {pending.canFixLineup && <>
        <p className="match-sheet-hint">¿No fue un cambio? Si {names.get(pending.inId)} jugó desde el inicio en lugar de {names.get(pending.outId)}, corrige el once:</p>
        <button type="button" className="ghost" disabled={fix.loading} onClick={() => fix.execute()}>{fix.loading ? 'CORRIGIENDO…' : 'CORREGIR EL ONCE INICIAL'}</button>
        <FormFeedback mutation={fix}/>
      </>}
    </form>
  </Modal>;
}

function TeamSheet({ match, team, sheetTeam, maxSubs, onChanged }) {
  const { canEditTeam } = useAuth();
  const { loading, cardOf } = useCards(team?.id);
  const [pendingSub, setPendingSub] = useState(null);
  const status = match.status;
  const editable = Boolean(team?.id && canEditTeam(team.id) && ['pending', 'live'].includes(status) && !match.simulated);
  const reset = useApiMutation(signal => endpoints.resetMatchLineup(match.id, team.id, signal), { onSuccess: onChanged });
  if (!sheetTeam) return <div className="match-lineup"><h3>{team?.name ?? 'CLUB'}</h3><p className="empty-copy">SIN NÓMINA.</p></div>;
  const live = status === 'live';
  const starters = (live ? sheetTeam.onPitch ?? [] : sheetTeam.starters).map(cardOf);
  const bench = sheetTeam.bench.filter(row => !live || row.state === 'bench').map(cardOf);
  const names = new Map([...sheetTeam.starters, ...sheetTeam.bench].map(row => [row.playerId, row.name]));

  const spotOf = (player, list) => pitchPositionFor(player, defaultFormationPositions(list));
  const fullLineup = (list, rest, signal) => endpoints.prepareMatchLineup(match.id, team.id, {
    starters: list.map(player => { const at = spotOf(player, list); return { playerId: player.id, pitchX: at.x, pitchY: at.y, fieldPosition: player.chosenPosition ?? null }; }),
    bench: rest.map(player => player.id),
  }, signal);
  const moveTo = (moves, signal) => endpoints.moveMatchLineup(match.id, team.id, moves, signal);
  const handlers = {
    move: (updates, signal) => moveTo(updates.map(({ id, x, y, ...rest }) => ({ playerId: id, pitchX: x, pitchY: y, fieldPosition: 'chosenPosition' in rest ? rest.chosenPosition : null })), signal),
    choose: ({ id, chosenPosition }, signal) => {
      const at = spotOf(starters.find(player => player.id === id), starters);
      return moveTo([{ playerId: id, pitchX: at.x, pitchY: at.y, fieldPosition: chosenPosition }], signal);
    },
    // Antes del partido: el suplente toma el lugar y el puesto del titular. En vivo es un cambio: pide el minuto.
    swap: ({ starterId, substituteId }, signal) => {
      if (live) {
        // Corregir el once solo tiene sentido si el que sale era titular y el que entra estaba en el banco desde el inicio.
        const canFixLineup = sheetTeam.starters.some(row => row.playerId === starterId) && sheetTeam.bench.some(row => row.playerId === substituteId);
        setPendingSub({ outId: starterId, inId: substituteId, canFixLineup });
        return Promise.resolve(null);
      }
      const out = starters.find(player => player.id === starterId);
      const comes = bench.find(player => player.id === substituteId);
      const at = spotOf(out, starters);
      return fullLineup(starters.map(player => (player.id === starterId ? { ...comes, pitchX: at.x, pitchY: at.y, chosenPosition: out.chosenPosition } : player)),
        bench.map(player => (player.id === substituteId ? out : player)), signal);
    },
    reorder: (list, signal) => (live ? Promise.resolve(null) : fullLineup(starters, list, signal)),
  };

  const suspended = sheetTeam.starters.filter(row => row.suspended);
  // Solo se marca lo que no es obvio: un once armado para este partido, o los cambios usados en vivo.
  const tag = status === 'pending' ? (sheetTeam.prepared ? 'PREPARADA' : null) : live ? `CAMBIOS ${sheetTeam.subsUsed ?? 0}/${maxSubs}` : null;
  const actions = editable && status === 'pending' && sheetTeam.prepared
    ? <button type="button" className="pitch-board-link" disabled={reset.loading} onClick={() => reset.execute()}>↺ VOLVER A LA DEL CLUB</button> : null;
  const hint = !editable ? '' : live
    ? 'Cambio: toca al que sale y después al que entra.'
    : '';

  if (status === 'finished' || status === 'cancelled') return <div className="match-lineup"><div className="match-lineup-watermark" aria-hidden="true"><TeamMark team={team}/></div>
    <h3>{team?.name ?? 'CLUB'}</h3><MinutesList sheetTeam={sheetTeam}/></div>;

  return <div className="match-lineup match-sheet-team"><div className="match-lineup-watermark" aria-hidden="true"><TeamMark team={team}/></div>
    <h3>{team?.name ?? 'CLUB'}{tag && <small className="match-sheet-tag">{tag}</small>}</h3>
    {suspended.length > 0 && <p className="match-sheet-warning">🟥 {suspended.map(row => row.name).join(', ')} {suspended.length === 1 ? 'está suspendido' : 'están suspendidos'}: al iniciar entra el primero del banco.</p>}
    {loading ? <p className="empty-copy">CARGANDO…</p>
      : <PitchBoard team={team} starters={starters} substitutes={bench} readOnly={!editable} handlers={handlers} onChanged={onChanged} title={live ? 'EN CANCHA' : 'ONCE DEL PARTIDO'} hintText={hint} actions={actions} className="match-sheet-board"/>}
    {live && <GoneList sheetTeam={sheetTeam}/>}
    <FormFeedback mutation={reset}/>
    {pendingSub && <SubstitutionModal match={match} team={team} pending={pendingSub} names={names} onClose={() => setPendingSub(null)} onDone={onChanged}/>}
  </div>;
}

// En vivo: los que ya salieron o fueron expulsados (no pueden volver).
function GoneList({ sheetTeam }) {
  const gone = [...sheetTeam.starters, ...sheetTeam.bench].filter(row => row.state === 'out' || row.state === 'red');
  if (!gone.length) return null;
  return <p className="match-sheet-gone">SALIERON: {gone.map(row => <span key={row.playerId}>{row.state === 'red' ? '🟥 ' : '↓ '}{row.name}{row.leftAt != null ? ` ${row.leftAt}'` : ''}</span>)}</p>;
}

// Terminado: el once inicial, los que entraron y los minutos de cada uno.
function MinutesList({ sheetTeam }) {
  const played = [...sheetTeam.starters, ...sheetTeam.bench.filter(row => row.entered)];
  const unused = sheetTeam.bench.filter(row => !row.entered);
  return <>
    <ol className="match-minutes">{played.map(row => <li key={row.playerId} className={row.started ? '' : 'entered'}>
      <b>{row.jerseyNumber ?? '–'}</b><EntityLink to="player" id={row.playerId}>{row.name}</EntityLink><small>{row.position ?? ''}</small>
      <span className="match-minutes-marks">{row.entered && <em className="sub-in">↑{row.enteredAt}'</em>}{row.red ? <em className="sub-red">🟥{row.leftAt}'</em> : row.leftAt != null && !row.finished && <em className="sub-out">↓{row.leftAt}'</em>}</span>
      <strong>{row.minutes ?? 0}'</strong>
    </li>)}</ol>
    {unused.length > 0 && <p className="match-sheet-gone">NO JUGARON: {unused.map(row => row.name).join(', ')}</p>}
  </>;
}

function SubstitutionTimeline({ match, sheet, onChanged }) {
  const { canEditTeam } = useAuth();
  const undo = useApiMutation((substitutionId, signal) => endpoints.removeSubstitution(match.id, substitutionId, signal), { onSuccess: onChanged });
  if (!sheet.substitutions?.length) return null;
  const teamName = teamId => (teamId === match.homeTeam?.id ? match.homeTeam?.name : match.awayTeam?.name);
  return <div className="match-sub-timeline"><h3>CAMBIOS</h3><ol>{sheet.substitutions.map(sub => <li key={sub.id}>
    <b>{sub.label}</b><small>{teamName(sub.teamId)}</small><span className="sub-out">↓ {sub.outName}</span><span className="sub-in">↑ {sub.inName}</span>
    {match.status === 'live' && canEditTeam(sub.teamId) && <button type="button" className="pitch-board-link" title="Deshacer este cambio" disabled={undo.loading} onClick={() => undo.execute(sub.id)}>↺ DESHACER</button>}
  </li>)}</ol><FormFeedback mutation={undo}/></div>;
}

// En vivo sin nadie llevando la nómina: los minutos de este partido no van a contar (ánimo, primas, estadísticas).
function UntrackedNotice({ match, onChanged }) {
  const { canEditTeam } = useAuth();
  const track = useApiMutation(signal => endpoints.trackMatchSheet(match.id, signal), { onSuccess: onChanged });
  if (match.status !== 'live' || match.sheet?.tracked || match.simulated) return null;
  const mine = [match.homeTeam?.id, match.awayTeam?.id].some(teamId => teamId && canEditTeam(teamId));
  return <div className="match-sheet-warning match-sheet-untracked">
    <p>⏱️ Nadie está llevando la nómina de este partido: si no se anotan los cambios, sus minutos no cuentan (ánimo, primas por partido ni estadísticas). Anótalos aquí o díctalos a cheeto en la llamada.</p>
    {mine && <button type="button" disabled={track.loading} onClick={() => track.execute()}>{track.loading ? 'MARCANDO…' : 'YO LLEVO LA NÓMINA (SIN CAMBIOS AÚN)'}</button>}
    <FormFeedback mutation={track}/>
  </div>;
}

export function MatchSheetPanel({ match, resolveTeam, onChanged }) {
  const sheet = match.sheet;
  const teams = [resolveTeam(match.homeTeam), resolveTeam(match.awayTeam)];
  const subtitle = match.status === 'pending' ? 'Vale solo para este partido'
    : match.status === 'live' ? `En cancha ahora · hasta ${sheet.maxSubs} cambios` : `Minutos jugados${sheet.length === 120 ? ' (con alargue)' : ''}`;
  return <section className="match-card-panel match-sheet"><h2>NÓMINA <small>{subtitle}</small></h2>
    <UntrackedNotice match={match} onChanged={onChanged}/>
    {sheet.problems?.length > 0 && <p className="match-sheet-warning">⚠️ {sheet.problems.join(' · ')}</p>}
    <div className="match-lineups">{teams.map(team => <TeamSheet key={team?.id} match={match} team={team} maxSubs={sheet.maxSubs} sheetTeam={sheet.teams?.find(entry => entry.teamId === team?.id)} onChanged={onChanged}/>)}</div>
    {match.status !== 'pending' && <SubstitutionTimeline match={match} sheet={sheet} onChanged={onChanged}/>}
  </section>;
}
