import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, Bot, CheckCircle2, Inbox as InboxIcon, Mail, MessagesSquare, Send, Sparkles, User, UserCheck,
} from 'lucide-react';
import { api } from './api.js';
import { useLoad, timeAgo } from './hooks.js';
import { titleOf, parseSummary, fmtTime, isEmail } from './lib.js';

const FILTERS = [
  { id: 'OPEN', label: 'Needs reply' },
  { id: 'PENDING', label: 'Waiting' },
  { id: 'RESOLVED', label: 'Resolved' },
  { id: 'ALL', label: 'All' },
];

const STATUS = {
  OPEN: { label: 'Needs reply', tone: 'orange' },
  PENDING: { label: 'Waiting on customer', tone: 'blue' },
  RESOLVED: { label: 'Resolved', tone: 'green' },
};

const REASON = {
  LOW_CONFIDENCE: 'No answer found',
  MODEL_NOT_SURE: 'AI was unsure',
  SERVICE_UNAVAILABLE: 'AI unavailable',
  CUSTOMER_REQUESTED: 'Asked for a human',
  QUOTA_EXCEEDED: 'Plan limit reached',
};

const EMPTY = {
  OPEN: ["You're all caught up", 'No conversations are waiting for a reply.'],
  PENDING: ['Nothing waiting on customers', 'Tickets appear here after you reply.'],
  RESOLVED: ['No resolved conversations yet', 'Resolved tickets will be listed here.'],
  ALL: ['No conversations yet', "When the AI can't answer, or a customer asks for a person, it shows up here."],
};

/* ================================================================== page */

export default function Inbox({ me, onChanged, notify }) {
  const [filter, setFilter] = useState('OPEN');
  const [mine, setMine] = useState(false);
  const [selected, setSelected] = useState(null);
  const key = `${filter}|${mine}`;

  // the key travels with the data, so a slow answer for an old filter is never shown
  const list = useLoad(
    async () => ({ key, items: await api.tickets(filter === 'ALL' ? null : filter, mine) }),
    [key]
  );
  const team = useLoad(() => api.users(), []);
  const people = useMemo(() => Object.fromEntries((team.data ?? []).map((u) => [u.id, u])), [team.data]);
  const activeTeam = useMemo(() => (team.data ?? []).filter((u) => u.active), [team.data]);

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) list.reload(); }, 10000);
    return () => clearInterval(t);
  }, [list.reload]);

  const ready = list.data?.key === key;
  const items = ready ? list.data.items : [];
  const changed = () => { list.reload(); onChanged?.(); };

  return (
    <div className={`inbox reveal ${selected ? 'has-sel' : ''}`}>
      <aside className="card ib-list">
        <div className="ib-head">
          <h2><InboxIcon size={22} className="ic-blue" /> Conversations</h2>
        </div>
        <div className="ib-tabs" role="tablist">
          {FILTERS.map((f) => (
            <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''}
                    onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
        <label className="ib-mine">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Assigned to me
        </label>

        <div className="ib-items">
          {list.error && !list.data && <div className="error-banner">Could not load tickets: {list.error.message}</div>}
          {!ready && !list.error && [0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton sk-tk" />)}
          {ready && items.length === 0 && <EmptyList filter={filter} mine={mine} />}
          {ready && items.map((t, i) => (
            <TicketRow key={t.id} t={t} index={i} people={people} active={t.id === selected}
                       onClick={() => setSelected(t.id)} />
          ))}
        </div>
      </aside>

      <section className="card ib-pane">
        {selected ? (
          <TicketPane key={selected} id={selected} me={me} people={people} team={activeTeam}
                      onBack={() => setSelected(null)} onChanged={changed} notify={notify} />
        ) : (
          <div className="pane-empty">
            <div className="ph-icon"><MessagesSquare size={40} /></div>
            <h3>Select a conversation</h3>
            <p>Pick a ticket on the left to read it and reply.</p>
          </div>
        )}
      </section>
    </div>
  );
}

function EmptyList({ filter, mine }) {
  const [title, text] = EMPTY[filter];
  return (
    <div className="ib-empty">
      <CheckCircle2 size={44} />
      <h4>{title}{mine ? ' (for you)' : ''}</h4>
      <p>{text}</p>
    </div>
  );
}

function TicketRow({ t, index, people, active, onClick }) {
  const st = STATUS[t.status] ?? STATUS.OPEN;
  const assignee = t.assignedAgentId ? people[t.assignedAgentId] : null;
  return (
    <button className={`ib-row ${active ? 'active' : ''}`} style={{ '--d': Math.min(index, 8) }} onClick={onClick}>
      <span className={`dot ${st.tone}`} />
      <span className="ib-row-main">
        <span className="ib-row-top">
          <b>{titleOf(t.summary)}</b>
          <time>{timeAgo(t.updatedAt)}</time>
        </span>
        <span className="ib-row-meta">
          <em className={`tag ${st.tone}`}>{st.label}</em>
          <em className="tag plain">{REASON[t.reason] ?? t.reason}</em>
          {assignee && <em className="tag plain"><UserCheck size={12} /> {assignee.fullName.split(' ')[0]}</em>}
        </span>
      </span>
    </button>
  );
}

/* ============================================================ the open ticket */

function TicketPane({ id, me, people, team, onBack, onChanged, notify }) {
  const detail = useLoad(() => api.ticket(id), [id]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(false);
  const bodyRef = useRef(null);
  const stick = useRef(true);

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden && !busy) detail.reload(); }, 5000);
    return () => clearInterval(t);
  }, [detail.reload, busy]);

  const messages = detail.data?.messages ?? [];
  useEffect(() => {
    const el = bodyRef.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: messages.length > 3 ? 'smooth' : 'auto' });
  }, [messages.length, detail.initial]);

  const onScroll = () => {
    const el = bodyRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  };

  async function run(fn, okMessage) {
    setBusy(true);
    try {
      await fn();
      if (okMessage) notify(okMessage);
      detail.reload();
      onChanged();
      return true;
    } catch (e) {
      notify(e.message || 'Something went wrong');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const send = async () => {
    const m = text.trim();
    if (!m || busy) return;
    if (await run(() => api.replyTicket(id, m))) {
      setText('');
      stick.current = true;
    }
  };
  const resolve = async () => {
    if (await run(() => api.resolveTicket(id))) {
      setBurst(true);
      setTimeout(() => setBurst(false), 1700);
    }
  };
  const assignMe = () => run(() => api.assignTicket(id, null), 'Assigned to you');
  const assignTo = (agentId) => run(() => api.assignTicket(id, agentId), 'Ticket reassigned');

  /* ---- loading and error states (after every hook) ---- */
  if (detail.initial) {
    return (
      <div className="tp-loading">
        <button className="icon-btn back" onClick={onBack} aria-label="Back to list"><ArrowLeft size={20} /></button>
        <div className="skeleton" style={{ height: 26, width: '60%' }} />
        <div className="skeleton" style={{ height: 90 }} />
        <div className="skeleton" style={{ height: 60, width: '70%' }} />
        <div className="skeleton" style={{ height: 60, width: '55%', alignSelf: 'flex-end' }} />
      </div>
    );
  }
  const t = detail.data?.ticket;
  if (!t) {
    return (
      <div className="pane-empty">
        <h3>Could not load this ticket</h3>
        <p>{detail.error?.message || 'It may have been removed.'}</p>
        <button className="btn-soft" onClick={onBack}><ArrowLeft size={16} /> Back</button>
      </div>
    );
  }

  const st = STATUS[t.status] ?? STATUS.OPEN;
  const resolved = t.status === 'RESOLVED';
  const isAgent = me.role === 'AGENT';
  const mineTicket = t.assignedAgentId === me.id;
  const locked = isAgent && !!t.assignedAgentId && !mineTicket;   // the backend would answer 403
  const assignee = t.assignedAgentId ? people[t.assignedAgentId] : null;
  const sum = parseSummary(t.summary);

  return (
    <>
      <header className="tp-head">
        <button className="icon-btn back" onClick={onBack} aria-label="Back to list"><ArrowLeft size={20} /></button>
        <div className="tp-title">
          <h3>{titleOf(t.summary)}</h3>
          <div className="tp-chips">
            <b className={`chip ${st.tone}`}>{st.label}</b>
            <span className="tag plain">{REASON[t.reason] ?? t.reason}</span>
            <span className="tp-sub">Opened {timeAgo(t.createdAt)}</span>
            {assignee && <span className="tp-sub"><UserCheck size={13} /> {mineTicket ? 'You' : assignee.fullName}</span>}
            {t.contact && <Contact value={t.contact} />}
          </div>
        </div>
        <div className="tp-actions">
          {!resolved && !mineTicket && !locked && (
            <button className="btn-soft" onClick={assignMe} disabled={busy}><UserCheck size={16} /> Assign to me</button>
          )}
          {!isAgent && !resolved && (
            <select className="assign-select" value={t.assignedAgentId ?? ''} disabled={busy}
                    onChange={(e) => e.target.value && assignTo(e.target.value)} aria-label="Assign to">
              <option value="" disabled>Assign to…</option>
              {team.map((u) => (
                <option key={u.id} value={u.id}>{u.id === me.id ? `${u.fullName} (you)` : u.fullName}</option>
              ))}
            </select>
          )}
        </div>
      </header>

      {locked && (
        <div className="tp-note">
          Assigned to {assignee?.fullName ?? 'another agent'}. Only they or an admin can reply.
        </div>
      )}

      {(sum.ai || sum.details) && (
        <div className="tp-summary">
          <h4><Sparkles size={15} /> {sum.ai ? 'AI summary' : 'Handoff details'}</h4>
          {sum.ai && <p>{sum.ai}</p>}
          {sum.details && <pre>{sum.details}</pre>}
        </div>
      )}

      <div className="tp-body" ref={bodyRef} onScroll={onScroll}>
        {messages.map((m) => <Bubble key={m.seq} m={m} />)}
      </div>

      {resolved ? (
        <div className="tp-resolved">
          <CheckCircle2 size={20} />
          <span>
            Resolved{t.resolvedAt ? ` ${timeAgo(t.resolvedAt)}` : ''}. If the customer writes again,
            the AI assistant takes over.
          </span>
        </div>
      ) : (
        <div className="tp-compose">
          <textarea
            rows={2} maxLength={2000} value={text} disabled={locked}
            placeholder={locked ? 'This ticket is assigned to another agent'
              : 'Write a reply… (Enter to send, Shift+Enter for a new line)'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // isComposing: don't send while a Hindi or Bengali input method is still choosing a word
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <div className="tp-compose-row">
            <small>{text.length}/2000</small>
            <button className="btn-soft" onClick={resolve} disabled={busy || locked}>
              <CheckCircle2 size={16} /> Resolve
            </button>
            <button className="btn-primary" onClick={send} disabled={busy || locked || !text.trim()}>
              <Send size={16} /> Send reply
            </button>
          </div>
        </div>
      )}

      {burst && (
        <div className="burst" aria-hidden="true">
          <CheckCircle2 size={72} />
          <span>Resolved</span>
        </div>
      )}
    </>
  );
}

function Bubble({ m }) {
  const kind = m.role === 'AGENT' ? 'agent' : m.role === 'ASSISTANT' ? 'bot' : 'customer';
  const who = kind === 'agent' ? 'Support team' : kind === 'bot' ? 'AI assistant' : 'Customer';
  return (
    <div className={`tb ${kind}`}>
      <div className="tb-av">{kind === 'customer' ? <User size={18} /> : <Bot size={18} />}</div>
      <div className="tb-col">
        <span className="tb-who">{who}</span>
        <div className="tb-bub">{m.content}</div>
        <time>{fmtTime(m.createdAt)}</time>
      </div>
    </div>
  );
}

function Contact({ value }) {
  const v = String(value);
  return (
    <span className="tp-contact">
      <Mail size={14} />
      {isEmail(v) ? <a href={`mailto:${v}`}>{v}</a> : <span>{v}</span>}
    </span>
  );
}