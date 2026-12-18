import React from 'react'
import {
  ArrowLeftRight, ArrowRight, CalendarDays, Check, ChevronRight, Clock3, Plus, TriangleAlert,
} from 'lucide-react'

const dateFormat = new Intl.DateTimeFormat('en', {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
})
const weekdayFormat = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' })
const weekFormat = new Intl.DateTimeFormat('en', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})

export const day = value => dateFormat.format(new Date(value))
export const shiftHours = shift => shift.time ?? `${shift.startTime}–${shift.endTime}`
export const shiftRole = shift => shift.requiredRole ?? shift.role

export function RosterBoard({ roster, preview, busy, onRequest }) {
  const requested = new Set(roster.requests.map(request => request.offeredShiftId))
  const proposed = new Map(preview?.moves.map(move => [move.to, move.employee]))
  const blocked = new Set(preview?.blockers.map(blocker => blocker.shiftId))
  const firstDay = new Date(roster.weekStart)
  const lastDay = new Date(firstDay)
  lastDay.setUTCDate(lastDay.getUTCDate() + 6)

  const byDate = new Map()
  const ordered = [...roster.shifts].sort((left, right) =>
    left.date.localeCompare(right.date) || shiftHours(left).localeCompare(shiftHours(right)),
  )
  for (const shift of ordered) {
    if (!byDate.has(shift.date)) byDate.set(shift.date, [])
    byDate.get(shift.date).push(shift)
  }

  return <section className="roster-board" aria-labelledby="week-heading">
    <div className="board-heading">
      <h2 id="week-heading"><CalendarDays size={18} aria-hidden="true" />{weekFormat.formatRange(firstDay, lastDay)}</h2>
      <span>{roster.shifts.length} scheduled shifts</span>
    </div>
    <ul className="day-grid">
      {[...byDate].map(([date, shifts]) => {
        const weekday = weekdayFormat.format(new Date(date))
        return <li key={date} className="day-slot">
          <h3 className="day-heading">
            <span>{weekday}</span>
            <time dateTime={date}>{Number(date.slice(-2))}</time>
          </h3>
          <ul className="day-shifts">
            {shifts.map(shift => {
              const replacement = proposed.get(shift.id)
              const isBlocked = blocked.has(shift.id)
              return <li key={shift.id} className={`shift-block${replacement ? ' proposed' : ''}${isBlocked ? ' blocked-shift' : ''}`}>
                <div className="shift-time"><Clock3 size={15} aria-hidden="true" /><span>{shiftHours(shift)}</span></div>
                <div className="shift-role">{shiftRole(shift)}</div>
                {replacement
                  ? <div className="shift-assignment">
                      <span className="current-name">Current · {shift.employee}</span>
                      <strong className="incoming-name">{replacement}</strong>
                    </div>
                  : <strong className="shift-assignment">{shift.employee}</strong>}
                {replacement
                  ? <span className={`shift-label ${isBlocked ? 'blocked-label' : 'proposal-label'}`}>
                      {isBlocked ? <TriangleAlert size={14} aria-hidden="true" /> : <ArrowRight size={14} aria-hidden="true" />}
                      {isBlocked ? 'Blocked' : 'Proposed'}
                    </span>
                  : requested.has(shift.id)
                    ? <span className="shift-label request-label">Swap requested</span>
                    : <button type="button" className="offer" disabled={busy}
                        aria-label={`Offer ${shiftRole(shift)} shift for ${shift.employee} on ${weekday} at ${shiftHours(shift)}`}
                        onClick={() => onRequest(shift.id)}>
                        <Plus size={16} aria-hidden="true" /> Offer shift
                      </button>}
              </li>
            })}
          </ul>
        </li>
      })}
    </ul>
  </section>
}

export function SwapMatches({ roster, preview, busy, confirmed, onConfirm, onPreview, onCancel, onApply }) {
  if (preview) {
    const hasBlockers = preview.blockers.length > 0
    return <section className={`swap-panel active-panel${hasBlockers ? ' blocked-panel' : ''}`} aria-labelledby="preview-heading">
      <div className="swap-heading">
        <span className="swap-icon">
          {hasBlockers ? <TriangleAlert size={21} aria-hidden="true" /> : <ArrowLeftRight size={22} aria-hidden="true" />}
        </span>
        <div>
          <h2 id="preview-heading">{preview.moves.length}-person swap preview</h2>
          <p>{hasBlockers ? 'Coverage checks blocked this swap.' : 'Role and time checks passed for every proposed shift.'}</p>
        </div>
        <button type="button" className="secondary close-preview" disabled={busy} onClick={onCancel}>Back to options</button>
      </div>
      {hasBlockers ? <ul className="blocker-list">
        {preview.blockers.map(blocker => <li key={`${blocker.code}-${blocker.shiftId}`}>{blocker.message}</li>)}
      </ul> : <div className="approval">
        <label className="check-row">
          <input type="checkbox" checked={confirmed} disabled={busy}
            onChange={event => onConfirm(event.target.checked)} />
          Everyone in this swap has agreed.
        </label>
        <button type="button" className="primary" disabled={!confirmed || busy} onClick={onApply}>
          <Check size={17} aria-hidden="true" />{busy ? 'Applying…' : 'Apply swap'}
        </button>
      </div>}
    </section>
  }

  const options = [...roster.matches].sort((left, right) => Number(left.blockers.length > 0) - Number(right.blockers.length > 0))
  return <section className="swap-panel swap-options" aria-labelledby="swaps-heading">
    <div className="swap-heading">
      <span className="swap-icon"><ArrowLeftRight size={22} aria-hidden="true" /></span>
      <div>
        <h2 id="swaps-heading">Swap options</h2>
        {options.length === 0 && <p>Options appear when requests form a two- or three-person exchange.</p>}
      </div>
    </div>
    {options.length > 0 && <ul className="match-list">
      {options.map(match => {
        const blocked = match.blockers.length > 0
        const names = match.moves.map(move => move.employee).join(', ')
        return <li key={match.id}>
          <button type="button" className={`match-row ${blocked ? 'match-blocked' : 'match-ready'}`} disabled={busy}
            aria-label={`Preview ${match.moves.length}-person swap for ${names}, ${blocked ? 'blocked' : 'ready'}`}
            aria-describedby={`result-${match.id}`}
            onClick={() => onPreview(match.id)}>
            <span className="match-card-heading">
              <strong>{match.moves.length}-person swap</strong>
              <span className={`shift-label ${blocked ? 'blocked-label' : 'proposal-label'}`}>{blocked ? 'Blocked' : 'Ready'}</span>
            </span>
            <span className="match-people">{names}</span>
            <span id={`result-${match.id}`} className="match-result">
              {blocked ? match.blockers[0].message : 'Role and time checks passed.'}
            </span>
            <span className="match-action">Preview on roster <ChevronRight size={16} aria-hidden="true" /></span>
          </button>
        </li>
      })}
    </ul>}
  </section>
}
