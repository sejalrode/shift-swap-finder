import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownUp, ArrowRight, CalendarDays, Check, ChevronRight, Clock3, History, Plus, X } from 'lucide-react'
import './style.css'

const date = (value, options) => new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' })
  .format(new Date(value))
const day = value => date(value, { weekday: 'short', month: 'short', day: 'numeric' })
const people = ['Asha', 'Neha', 'Riya', 'Dev', 'Mira']
const tabs = [
  { label: 'Roster', Icon: CalendarDays },
  { label: 'Requests', Icon: ArrowDownUp },
  { label: 'Swap history', Icon: History },
]

async function api(path, method = 'GET', body) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json()
  if (!response.ok) {
    throw Object.assign(new Error(data.error ?? 'The request failed.'), { status: response.status })
  }
  return data
}

function Avatar({ name }) {
  return <span aria-hidden="true" className={`avatar tone-${Math.max(0, people.indexOf(name))}`}>{name[0]}</span>
}

function Modal({ title, onClose, children }) {
  const dialog = useRef(null)
  useEffect(() => {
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

function RequestForm({ shifts, requests, onSubmit, busy, error }) {
  const available = shifts.filter(shift => !requests.some(request => request.offeredShiftId === shift.id))
  const [offered, setOffered] = useState(available[0]?.id ?? '')
  const [choices, setChoices] = useState([])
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
        {available.map(shift => <option key={shift.id} value={shift.id}>{shift.employee} · {day(shift.date)}</option>)}
      </select>
    </label>
    <fieldset>
      <legend>Shifts this person can work</legend>
      {shifts.filter(shift => shift.id !== offered).map(shift => <label className="check-row" key={shift.id}>
        <input type="checkbox" checked={choices.includes(shift.id)} onChange={event => setChoices(
          event.target.checked ? [...choices, shift.id] : choices.filter(id => id !== shift.id),
        )} />
        <span>{day(shift.date)}</span>
        <span className="muted">{shift.employee}</span>
      </label>)}
    </fieldset>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary full" disabled={!offered || !choices.length || busy}>{busy ? 'Saving…' : 'Create request'}</button>
  </form>
}

function Moves({ moves, shifts }) {
  const label = id => day(shifts.find(shift => shift.id === id).date)
  return <ul className="moves">
    {moves.map(move => <li key={move.from}>
      <Avatar name={move.employee} />
      <strong>{move.employee}</strong>
      <span>{label(move.from)}</span>
      <ArrowRight size={15} aria-hidden="true" />
      <span>{label(move.to)}</span>
    </li>)}
  </ul>
}

function App() {
  const [roster, setRoster] = useState(null)
  const [tab, setTab] = useState('Roster')
  const [dialog, setDialog] = useState(null)
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function refresh() {
    setRoster(await api('roster'))
  }

  useEffect(() => {
    refresh().catch(failure => setError(failure.message))
  }, [])

  async function change(path, method, body, message) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const updated = await api(path, method, body)
      setRoster(updated)
      setDialog(null)
      setNotice(message)
    } catch (failure) {
      setError(failure.message)
      if (failure.status === 409) {
        setDialog(null)
        try { await refresh() } catch { /* Keep the original conflict visible. */ }
      }
    } finally {
      setBusy(false)
    }
  }

  function openDialog(next) {
    setError('')
    setConfirmed(false)
    setDialog(next)
  }

  const matches = roster?.matches ?? []
  const shift = id => roster.shifts.find(item => item.id === id)
  return <>
    <header className="top"><div className="wrap top-inner">
      <div className="brand"><span className="brand-icon"><ArrowDownUp size={20} /></span>Shift Swap Finder</div>
      <span className="team">Juniper Café <span>·</span> Demo roster</span>
    </div></header>
    <main className="wrap">
      <div className="page-heading">
        <div><h1>Weekly roster</h1>
          <p className="subheading"><CalendarDays size={16} /> January 11–17, 2027</p></div>
        <button className="primary" disabled={!roster || busy || roster.requests.length === roster.shifts.length}
          onClick={() => openDialog('request')}><Plus size={18} /> New request</button>
      </div>

      {notice && <p className="notice" role="status"><Check size={17} />{notice}</p>}
      {error && !dialog && <p className="error" role="alert">{error}</p>}
      {!roster ? <p role="status">{error ? 'Roster unavailable.' : 'Loading roster…'}</p> : <>
        <div className="stats">
          <div><span>Scheduled shifts</span><strong>{roster.shifts.length}</strong></div>
          <div><span>Open requests</span><strong>{roster.requests.length}</strong></div>
          <div><span>Available swaps</span><strong>{matches.length}</strong></div>
        </div>
        <div className="workspace">
          <section className="card">
            <nav aria-label="Roster views" className="tabs">
              {tabs.map(({ label, Icon }) => <button key={label}
                aria-pressed={tab === label} onClick={() => setTab(label)}><Icon size={17} />{label}</button>)}
            </nav>

            {tab === 'Roster' && <table>
              <thead><tr><th>Shift</th><th>Assigned to</th><th>Status</th></tr></thead>
              <tbody>{roster.shifts.map(item => <tr key={item.id}>
                <td><strong>{day(item.date)}</strong><small>{item.time} · {item.role}</small></td>
                <td><div className="person"><Avatar name={item.employee} />{item.employee}</div></td>
                <td>{roster.requests.some(request => request.offeredShiftId === item.id)
                  ? <span className="pill pending">Swap requested</span>
                  : <span className="pill"><span className="dot" /> Scheduled</span>}</td>
              </tr>)}</tbody>
            </table>}

            {tab === 'Requests' && <div className="card-body">
              {roster.requests.length === 0 && <p className="muted">Open requests will appear here.</p>}
              {roster.requests.map(request => <div className="request" key={request.id}>
                <Avatar name={shift(request.offeredShiftId).employee} />
                <div><strong>{shift(request.offeredShiftId).employee} · {day(shift(request.offeredShiftId).date)}</strong>
                  <small>Can work {request.acceptableShiftIds.map(id => day(shift(id).date)).join(' or ')}</small></div>
                <button className="secondary" disabled={busy} onClick={() => change(
                  `requests/${request.id}`, 'DELETE', undefined, 'Request withdrawn.',
                )}>Withdraw</button>
              </div>)}
            </div>}

            {tab === 'Swap history' && <div className="card-body">
              {roster.history.length === 0 && <p className="muted">Applied swaps will appear here.</p>}
              {roster.history.map(entry => <div className="history" key={entry.id}>
                <h3>{entry.moves.length}-person swap</h3>
                <small><time dateTime={entry.appliedAt}>{new Date(entry.appliedAt).toLocaleString()}</time></small>
                <Moves moves={entry.moves} shifts={roster.shifts} />
              </div>)}
            </div>}
          </section>

          <aside className="card matches">
            <div className="aside-heading"><span className="aside-icon"><ArrowDownUp size={19} /></span><h2>Available swaps</h2></div>
            {matches.length ? matches.map(match => <div key={match.id} className="proposal">
              <h3>{match.moves.length}-person swap</h3>
              <Moves moves={match.moves} shifts={roster.shifts} />
              <button className="secondary full" disabled={busy} onClick={() => openDialog({ ...match, revision: roster.revision })}>
                Review swap <ChevronRight size={16} />
              </button>
            </div>) : <div className="empty">
              <Clock3 size={23} />
              <strong>No matches yet</strong>
              <p>A match appears when everyone in a swap can work the shift they’d receive.</p>
            </div>}
          </aside>
        </div>
      </>}
    </main>
    {dialog === 'request' && <Modal title="New swap request" onClose={() => setDialog(null)}>
      <RequestForm shifts={roster.shifts} requests={roster.requests} busy={busy} error={error}
        onSubmit={data => change('requests', 'POST', data, 'Swap request created.')} />
    </Modal>}
    {dialog && dialog !== 'request' && <Modal title="Review swap" onClose={() => setDialog(null)}>
      <Moves moves={dialog.moves} shifts={roster.shifts} />
      <label className="check-row confirm"><input type="checkbox" checked={confirmed}
        onChange={event => setConfirmed(event.target.checked)} />Everyone in this swap has agreed.</label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary full" disabled={!confirmed || busy} onClick={() => change(
        'swaps', 'POST', { matchId: dialog.id, revision: dialog.revision, confirmed }, 'Swap applied. The roster has been updated.',
      )}>{busy ? 'Applying…' : 'Apply swap'}</button>
    </Modal>}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
