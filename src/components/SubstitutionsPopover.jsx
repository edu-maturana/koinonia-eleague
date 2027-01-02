import { useState } from 'react';
import { endpoints } from '../api/endpoints.js';
import { useApiMutation } from '../features/admin/useApiMutation.js';

// Varios cambios de una ("salen Osimhen, João Pedro y Rogers; entran Kean, Gittens y Gibbs-White al 85"), como en el juego:
// se tocan los que salen, después los que entran (se emparejan en el orden en que se tocaron), un solo minuto y listo.
// Se usa en el marcador (botón CAMBIOS, junto a goles y rojas) y en la nómina de la ficha (tocando las cartas).

const shortName = name => String(name ?? '').trim();

/** Minuto + descuento y el botón que anota todos los cambios juntos (todo o nada en el servidor). */
export function SubstitutionSubmit({ match, teamId, pairs, onDone, className = '' }) {
  const [minute, setMinute] = useState('');
  const [addedTime, setAddedTime] = useState('');
  const save = useApiMutation((body, signal) => endpoints.addSubstitutions(match.id, body, signal), { onSuccess: () => { setMinute(''); setAddedTime(''); onDone?.(); } });
  const ready = pairs.length > 0 && minute !== '' && !save.loading;
  const submit = event => {
    event.preventDefault();
    if (!ready) return;
    save.execute(pairs.map(pair => ({ teamId, outId: pair.outId, inId: pair.inId, minute: Number(minute), addedTime: Number(addedTime) || 0 })));
  };
  return <form className={`subs-submit ${className}`} onSubmit={submit}>
    <div className="subs-minute">
      <label>MINUTO<input type="number" inputMode="numeric" min="0" max="130" required value={minute} onChange={event => setMinute(event.target.value)} placeholder="MIN"/></label>
      <label>+ DESC.<input type="number" inputMode="numeric" min="0" max="30" value={addedTime} onChange={event => setAddedTime(event.target.value)} placeholder="0"/></label>
    </div>
    <button type="submit" className="subs-confirm" disabled={!ready}>{save.loading ? 'ANOTANDO…' : pairs.length > 1 ? `ANOTAR ${pairs.length} CAMBIOS` : 'ANOTAR CAMBIO'}</button>
    {save.error && <p className="subs-error">{save.error.message}</p>}
  </form>;
}

/** Cambios que le quedan a un club: `left` en los 90 y `max` contando el extra de la prórroga (solo en eliminación directa). */
export function subsLeftOf(team, maxSubs = 5) {
  const left = team.subsLeft ?? Math.max(0, maxSubs - (team.subsUsed ?? 0));
  return { left, max: Math.max(left, team.subsLeftExtraTime ?? left) };
}

/** Aviso del cambio extra: aparece cuando lo armado ya no cabe en los 90 minutos. */
export function ExtraTimeSubHint({ left, max, count }) {
  if (max <= left || (left > 0 && count <= left)) return null;
  return <p className="subs-hint">⏱️ El cambio extra es solo en la prórroga: anótalo desde el minuto 91.</p>;
}

/** La lista de cambios armados: ↓ sale ↑ entra, con ✕ para sacar uno. */
export function SubstitutionPairs({ pairs, names, onRemove }) {
  if (!pairs.length) return null;
  return <ol className="subs-pairs">{pairs.map((pair, index) => <li key={`${pair.outId}-${pair.inId ?? 'x'}`}>
    <b>{index + 1}</b>
    <span className="sub-out">↓ {shortName(names.get(pair.outId))}</span>
    <span className="sub-in">{pair.inId ? `↑ ${shortName(names.get(pair.inId))}` : '↑ …'}</span>
    {onRemove && <button type="button" aria-label="Quitar este cambio" onClick={() => onRemove(index)}>✕</button>}
  </li>)}</ol>;
}

/** Empareja en orden: el 1.º que sale con el 1.º que entra, etc. Tocar de nuevo a uno lo saca de la lista. */
export function pairsOf(outs, ins) {
  return outs.map((outId, index) => ({ outId, inId: ins[index] ?? null }));
}

function Chip({ row, order, kind, disabled, onClick }) {
  return <button type="button" className={`subs-chip ${order ? `picked ${kind}` : ''}`} disabled={disabled && !order} onClick={onClick} aria-pressed={Boolean(order)}>
    <small>{row.position ?? '—'}</small><span>{shortName(row.name)}</span>{order ? <b>{order}</b> : null}
  </button>;
}

/** Popover del marcador: club, los que salen, los que entran, minuto. */
export function SubstitutionsPopover({ match, teamIds, onClose, onChanged }) {
  const teams = (match.sheet?.teams ?? []).filter(team => teamIds.includes(team.teamId));
  const [teamId, setTeamId] = useState(teams[0]?.teamId ?? null);
  const [outs, setOuts] = useState([]);
  const [ins, setIns] = useState([]);
  const team = teams.find(entry => entry.teamId === teamId);
  const teamName = id => (id === match.homeTeam?.id ? match.homeTeam?.name : match.awayTeam?.name);
  const chooseTeam = id => { setTeamId(id); setOuts([]); setIns([]); };
  if (!team) return <div className="scoreboard-popover"><p>CAMBIOS</p><p className="scoreboard-player-empty">Todavía no hay nómina para este partido.</p>
    <button type="button" className="scoreboard-btn-text" onClick={onClose}>CERRAR</button></div>;

  const onPitch = team.onPitch ?? [];
  const bench = (team.bench ?? []).filter(row => row.state === 'bench');
  const { left, max } = subsLeftOf(team, match.sheet?.maxSubs);
  const names = new Map([...onPitch, ...bench].map(row => [row.playerId, row.name]));
  const toggle = (list, setList) => playerId => setList(list.includes(playerId) ? list.filter(id => id !== playerId) : list.length < max ? [...list, playerId] : list);
  const pairs = pairsOf(outs, ins);
  const complete = pairs.filter(pair => pair.inId);
  const mismatch = outs.length !== ins.length;

  return <div className="scoreboard-popover subs-popover">
    <p>CAMBIOS <small>{left ? `QUEDAN ${left}${max > left ? ` · +${max - left} EN PRÓRROGA` : ''}` : max ? `QUEDA ${max}, SOLO EN PRÓRROGA` : 'SIN CAMBIOS DISPONIBLES'}</small></p>
    {teams.length > 1 && <div className="scoreboard-team-toggle">
      {teams.map(entry => <button key={entry.teamId} type="button" className={entry.teamId === teamId ? 'active' : ''} onClick={() => chooseTeam(entry.teamId)}>{teamName(entry.teamId)}</button>)}
    </div>}
    <p className="scoreboard-player-group-label">↓ SALEN {outs.length ? `(${outs.length})` : '· toca a los que salen'}</p>
    <div className="subs-grid">{onPitch.map(row => <Chip key={row.playerId} row={row} kind="out" order={outs.indexOf(row.playerId) + 1 || null}
      disabled={outs.length >= max} onClick={() => toggle(outs, setOuts)(row.playerId)}/>)}</div>
    <p className="scoreboard-player-group-label">↑ ENTRAN {ins.length ? `(${ins.length})` : '· en el mismo orden'}</p>
    <div className="subs-grid">{bench.length ? bench.map(row => <Chip key={row.playerId} row={row} kind="in" order={ins.indexOf(row.playerId) + 1 || null}
      disabled={ins.length >= max} onClick={() => toggle(ins, setIns)(row.playerId)}/>) : <p className="scoreboard-player-empty">No queda nadie en el banco.</p>}</div>
    <SubstitutionPairs pairs={pairs} names={names}/>
    {mismatch && outs.length > 0 && <p className="subs-hint">{outs.length > ins.length ? `Falta${outs.length - ins.length === 1 ? '' : 'n'} ${outs.length - ins.length} que entre${outs.length - ins.length === 1 ? '' : 'n'}.` : `Sobra${ins.length - outs.length === 1 ? '' : 'n'} ${ins.length - outs.length} que entra${ins.length - outs.length === 1 ? '' : 'n'}.`}</p>}
    <ExtraTimeSubHint left={left} max={max} count={outs.length}/>
    <SubstitutionSubmit match={match} teamId={teamId} pairs={mismatch ? [] : complete} onDone={() => { onChanged(); onClose(); }}/>
    <button type="button" className="scoreboard-btn-text" onClick={onClose}>CANCELAR</button>
  </div>;
}
