import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowLeftRight, ArrowRight, CalendarDays, Check, Coffee, History, Plus, X } from 'lucide-react'
import { api } from './api.js'
import { day, shiftHours, shiftRole, RosterBoard, SwapMatches } from './RosterBoard.jsx'
import './style.css'

const people = ['Asha', 'Neha', 'Riya', 'Dev', 'Mira']
const tabs = [
  { label: 'Roster', Icon: CalendarDays },
  { label: 'Requests', Icon: ArrowLeftRight },
  { label: 'Swap history', Icon: History },
]

function Avatar({ name }) {
  return <span aria-hidden="true" className={`avatar tone-${Math.max(0, people.indexOf(name))}`}>{name[0]}</span>
}

function Modal({ title, onClose, children }) {
  const dialog = useRef(null)
  useLayoutEffect(() => {
    dialog.current.showModal()
  }, [])
  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={onClose}>
    <div className="modal-title">
      <h2 id="dialog-title">{title}</h2>
      <button type="button" className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={20} /></button>
    </div>
    {children}
  </dialog>
}

function RequestForm({ shifts, staff, requests, initialShift, onSubmit, busy, error }) {
  const available = shifts.filter(shift => !requests.some(request => request.offeredShiftId === shift.id))
  const [offered, setOffered] = useState(initialShift || available[0]?.id || '')
  const [choices, setChoices] = useState([])
  const employee = shifts.find(shift => shift.id === offered)?.employee
  const qualifications = staff?.find(person => person.name === employee)?.qualifications
  return <form onSubmit={event => {
    event.preventDefault()
    onSubmit({ offeredShiftId: offered, acceptableShiftIds: choices })
  }}>
    <label className="field">
      Shift to offer
      <select value={offered} onChange={event => {
        setOffered(event.target.value)
        setChoices([])
      }}>
        {available.map(shift => <option key={shift.id} value={shift.id}>{shift.employee} · {day(shift.date)} · {shiftHours(shift)}</option>)}
      </select>
    </label>
    {qualifications && <p className="qualifications">Qualified for {qualifications.join(' · ')}</p>}
    <fieldset>
      <legend>Shifts this person is willing to take</legend>
      {shifts.filter(shift => shift.employee !== employee).map(shift => <label className="check-row" key={shift.id}>
        <input type="checkbox" checked={choices.includes(shift.id)} onChange={event => setChoices(
          event.target.checked ? [...choices, shift.id] : choices.filter(id => id !== shift.id),
        )} />
        <span>{day(shift.date)} <small>{shiftHours(shift)} · {shiftRole(shift)}</small></span>
        <span className="muted">{shift.employee}</span>
      </label>)}
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary full" disabled={!offered || !choices.length || busy}>{busy ? 'Saving…' : 'Create request'}</button>
  </form>
}

function Moves({ moves, shifts }) {
  const label = id => {
    const shift = shifts.find(item => item.id === id)
    return <span>{day(shift.date)}<small>{shiftRole(shift)} · {shiftHours(shift)}</small></span>
  }
  return <ul className="moves">
    {moves.map(move => <li key={move.from}>
      <Avatar name={move.employee} />
      <strong>{move.employee}</strong>
      {label(move.from)}
      <ArrowRight size={15} aria-hidden="true" />
      {label(move.to)}
    </li>)}
  </ul>
}

function App() {
  const [roster, setRoster] = useState(null)
  const [tab, setTab] = useState('Roster')
  const [requestShift, setRequestShift] = useState(null)
  const [previewId, setPreviewId] = useState(null)
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const boardView = useRef(null)
  const preview = roster?.matches.find(match => match.id === previewId)
  const blockedCount = roster?.matches.filter(match => match.blockers.length).length ?? 0
  const allShiftsRequested = roster?.requests.length === roster?.shifts.length

  async function refresh() {
    setRoster(await api('roster'))
  }

  useEffect(() => {
    refresh().catch(failure => setError(failure.message))
  }, [])

  useEffect(() => {
    if (previewId && tab === 'Roster') boardView.current?.focus()
  }, [previewId, tab])

  async function change(path, method, body, message) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await api(path, method, body)
      setRoster(updated)
      setRequestShift(null)
      setPreviewId(null)
      setNotice(message)
    } catch (failure) {
      setError(failure.message)
      if (failure.status === 409) {
        setRequestShift(null)
        setPreviewId(null)
        try { await refresh() } catch { /* Keep the original conflict visible. */ }
      }
    } finally {
      setBusy(false)
    }
  }

  function openRequest(shiftId = '') {
    setError('')
    setRequestShift(shiftId)
  }

  function openPreview(matchId) {
    setError('')
    setConfirmed(false)
    setPreviewId(matchId)
  }

  const shift = id => roster.shifts.find(item => item.id === id)

  return <>
    <header className="cafe-header">
      <div className="wrap cafe-header-inner">
        <div className="cafe-brand">
          <span className="cafe-mark"><Coffee size={31} strokeWidth={1.65} aria-hidden="true" /></span>
          <div>
            <p className="cafe-purpose">Staff scheduling</p>
            <h1>The Cozy Cup</h1>
          </div>
        </div>
        <span className="demo-label">Demo roster</span>
      </div>
    </header>

    <main className="wrap" aria-labelledby="roster-heading">
      <div className="page-heading">
        <div>
          <h2 id="roster-heading">Weekly roster</h2>
          <p className="subheading">Compare swaps for role coverage and scheduling conflicts.</p>
        </div>
        <button type="button" className="primary" disabled={!roster || busy || allShiftsRequested}
          onClick={() => openRequest()}><Plus size={19} aria-hidden="true" /> New request</button>
      </div>

      {notice && <p className="notice" role="status"><Check size={17} aria-hidden="true" />{notice}</p>}
      {error && requestShift === null && <p className="error" role="alert">{error}</p>}
      {!roster ? <p role="status">{error ? 'Roster unavailable.' : 'Loading roster…'}</p> : <>
        <div className="workspace-heading">
          <nav aria-label="Roster views" className="tabs">
            {tabs.map(({ label, Icon }) => <button type="button" key={label}
              aria-current={tab === label ? 'page' : undefined} onClick={() => setTab(label)}>
              <Icon size={17} aria-hidden="true" />{label}
              {label === 'Requests' && roster.requests.length > 0
                && <span className="request-count">{roster.requests.length}</span>}
            </button>)}
          </nav>
          {roster.matches.length > 0 && <span className="match-count" aria-live="polite">
            <ArrowLeftRight size={15} aria-hidden="true" />{roster.matches.length - blockedCount} ready · {blockedCount} blocked
          </span>}
        </div>

        {tab === 'Roster' && <div className="board-view" ref={boardView} tabIndex={-1} aria-label="Weekly shift board">
          {!preview && <SwapMatches roster={roster} busy={busy} onPreview={openPreview} />}
          <RosterBoard roster={roster} preview={preview} busy={busy} onRequest={openRequest} />
          {preview && <SwapMatches preview={preview} busy={busy} confirmed={confirmed}
            onConfirm={setConfirmed} onCancel={() => setPreviewId(null)}
            onApply={() => change('swaps', 'POST', {
              matchId: preview.id, revision: roster.revision, confirmed,
            }, 'Swap applied. The roster has been updated.')} />}
        </div>}

        {tab === 'Requests' && <section className="detail-panel" aria-labelledby="requests-heading">
          <h2 id="requests-heading">Open requests</h2>
          {roster.requests.length === 0 && <p className="muted">Requests from the roster will appear here.</p>}
          <ul className="request-list">{roster.requests.map(request => {
            const offered = shift(request.offeredShiftId)
            return <li className="request" key={request.id}>
              <Avatar name={offered.employee} />
              <div><strong>{offered.employee} · {day(offered.date)}</strong>
                <small>Willing to take {request.acceptableShiftIds.map(id => {
                  const option = shift(id)
                  return `${day(option.date)} ${shiftHours(option)} (${shiftRole(option)})`
                }).join(' or ')}</small></div>
              <button type="button" className="secondary" disabled={busy} onClick={() => change(
                `requests/${request.id}`, 'DELETE', undefined, 'Request withdrawn.',
              )}>Withdraw</button>
            </li>
          })}</ul>
        </section>}

        {tab === 'Swap history' && <section className="detail-panel" aria-labelledby="history-heading">
          <h2 id="history-heading">Swap history</h2>
          {roster.history.length === 0 && <p className="muted">Applied swaps will appear here.</p>}
          {roster.history.map(entry => <article className="history" key={entry.id}>
            <h3>{entry.moves.length}-person swap</h3>
            <small><time dateTime={entry.appliedAt}>{new Date(entry.appliedAt).toLocaleString()}</time></small>
            <Moves moves={entry.moves} shifts={roster.shifts} />
          </article>)}
        </section>}
      </>}
    </main>

    {requestShift !== null && <Modal title="New swap request" onClose={() => setRequestShift(null)}>
      <RequestForm shifts={roster.shifts} staff={roster.staff} requests={roster.requests} initialShift={requestShift}
        busy={busy} error={error} onSubmit={data => change(
          'requests', 'POST', data, 'Swap request created.',
        )} />
    </Modal>}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
