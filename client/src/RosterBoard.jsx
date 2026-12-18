import React from 'react'
import {
  ArrowLeftRight, ArrowRight, CalendarDays, Check, ChevronRight, Clock3, Plus, X,
} from 'lucide-react'

const dateFormat = new Intl.DateTimeFormat('en', {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
})
const weekdayFormat = new Intl.DateTimeFormat('en', { weekday: 'long', timeZone: 'UTC' })
const weekFormat = new Intl.DateTimeFormat('en', {
  month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})

export const day = value => dateFormat.format(new Date(value))

export function RosterBoard({ roster, preview, busy, onRequest }) {
  const requested = new Set(roster.requests.map(request => request.offeredShiftId))
  const proposed = new Map(preview?.moves.map(move => [move.to, move.employee]))
  const firstDay = new Date(roster.weekStart)
  const lastDay = new Date(firstDay)
  lastDay.setUTCDate(lastDay.getUTCDate() + 6)

  return <section className="roster-board" aria-labelledby="week-heading">
    <div className="board-heading">
      <h2 id="week-heading"><CalendarDays size={18} aria-hidden="true" />{weekFormat.formatRange(firstDay, lastDay)}</h2>
      <span>{roster.shifts.length} scheduled shifts</span>
    </div>
    <ul className="day-grid">
      {roster.shifts.map(shift => {
        const replacement = proposed.get(shift.id)
        const openRequest = requested.has(shift.id)
        const weekday = weekdayFormat.format(new Date(shift.date))

        return <li key={shift.id} className={replacement ? 'day-slot proposed' : 'day-slot'}>
          <h3 className="day-heading">
            <span>{weekday}</span>
            <time dateTime={shift.date}>{Number(shift.date.slice(-2))}</time>
          </h3>
          <div className="shift-block">
            <div className="shift-time"><Clock3 size={15} aria-hidden="true" /><span>{shift.time}</span></div>
            <div className="shift-role">{shift.role}</div>
            {replacement
              ? <div className="shift-assignment">
                  <span className="current-name">Current · {shift.employee}</span>
                  <strong className="incoming-name">{replacement}</strong>
                </div>
              : <strong className="shift-assignment">{shift.employee}</strong>}
            {replacement
              ? <span className="shift-label proposal-label"><ArrowRight size={14} aria-hidden="true" />Proposed</span>
              : openRequest
                ? <span className="shift-label request-label">Swap requested</span>
                : <button type="button" className="offer" disabled={busy}
                    aria-label={`Offer shift for ${shift.employee} on ${weekday}`}
                    onClick={() => onRequest(shift.id)}>
                    <Plus size={16} aria-hidden="true" /> Offer shift
                  </button>}
          </div>
        </li>
      })}
    </ul>
  </section>
}

export function SwapMatches({ roster, preview, busy, confirmed, onConfirm, onPreview, onCancel, onApply }) {
  if (preview) {
    return <section className="swap-panel active-panel" aria-labelledby="preview-heading">
      <div className="swap-heading">
        <span className="swap-icon"><ArrowLeftRight size={22} aria-hidden="true" /></span>
        <div>
          <h2 id="preview-heading">{preview.moves.length}-person swap preview</h2>
          <p>Check the proposed assignments on the roster.</p>
        </div>
        <button type="button" className="icon-button close-preview" aria-label="Close swap preview"
          disabled={busy} onClick={onCancel}><X size={20} aria-hidden="true" /></button>
      </div>
      <div className="approval">
        <label className="check-row">
          <input type="checkbox" checked={confirmed} disabled={busy}
            onChange={event => onConfirm(event.target.checked)} />
          Everyone in this swap has agreed.
        </label>
        <button type="button" className="primary" disabled={!confirmed || busy} onClick={onApply}>
          <Check size={17} aria-hidden="true" />{busy ? 'Applying…' : 'Apply swap'}
        </button>
      </div>
    </section>
  }

  return <section className="swap-panel" aria-labelledby="swaps-heading">
    <div className="swap-heading">
      <span className="swap-icon"><ArrowLeftRight size={22} aria-hidden="true" /></span>
      <div>
        <h2 id="swaps-heading">Available swaps</h2>
        {roster.matches.length === 0 && <p>No matches yet. A match appears when everyone can work the shift they’d receive.</p>}
      </div>
    </div>
    {roster.matches.length > 0 && <ul className="match-list">
      {roster.matches.map(match => <li key={match.id}>
        <button type="button" className="match-row" disabled={busy}
          aria-label={`Preview ${match.moves.length}-person swap for ${match.moves.map(move => move.employee).join(', ')}`}
          onClick={() => onPreview(match.id)}>
          <span><strong>{match.moves.length}-person swap</strong><small>{match.moves.map(move => move.employee).join(' · ')}</small></span>
          <span className="match-action">Preview on roster <ChevronRight size={17} aria-hidden="true" /></span>
        </button>
      </li>)}
    </ul>}
  </section>
}
