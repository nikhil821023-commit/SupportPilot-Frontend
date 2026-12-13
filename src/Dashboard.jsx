import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle, CheckCircle2, Clock, User, ArrowUp, ArrowDown, ArrowRight, Calendar,
  ChevronDown, Upload, Send, FileText, Bot, Users, BarChart3, MessageSquare, Loader2,
} from 'lucide-react';
import { api } from './api.js';
import { useCountUp, useLoad, timeAgo } from './hooks.js';

const fmtInt = (v) => Math.round(v).toLocaleString('en-IN');
const fmtPct = (v) => `${v.toFixed(1)}%`;
const fmtSec = (v) => (v < 10 ? `${v.toFixed(1)}s` : `${Math.round(v)}s`);

function dayLabel(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  return days <= 7
    ? d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/* ================================================================ page */






export default function Dashboard({ name, days, onDays, go, notify }) {
  const s1 = useLoad(() => api.summary(days), [days]);
  const s2 = useLoad(() => api.summary(days * 2), [days]);     // used only to work out the trend arrows
  const ts = useLoad(() => api.timeseries(days), [days]);
  const docs = useLoad(() => api.documents(), []);
  const recent = useLoad(async () => {
    const list = await api.conversations();
    return Promise.all(list.slice(0, 4).map(async (c) => {
      let question = '—';
      try {
        const msgs = await api.messages(c.id);
        question = msgs.find((m) => m.role === 'CUSTOMER')?.content ?? '—';
      } catch { /* keep the dash */ }
      return { id: c.id, question, status: c.status, updatedAt: c.updatedAt };
    }));
  }, []);

  const fileRef = useRef(null);
  const chatInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const processing = (docs.data ?? []).some((d) => d.status === 'UPLOADED' || d.status === 'PROCESSING');
  useEffect(() => {
    if (!processing) return undefined;
    const t = setInterval(docs.reload, 2000);
    return () => clearInterval(t);
  }, [processing, docs.reload]);

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      await api.upload(file);
      notify(`Uploaded ${file.name}. Processing…`);
      docs.reload();
    } catch (err) {
      notify(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  const stats = useMemo(() => {
    const a = s1.data;
    const b = s2.data;
    if (!a) return null;
    const prev = (f) => (b ? f(b) - f(a) : null);
    const pct = (cur, p) => (p != null && p > 0 ? Math.round(((cur - p) / p) * 100) : null);
    const pa = prev((x) => x.ai.answered);
    const pu = prev((x) => x.ai.unanswered);
    const prevRate = pa != null && pa + pu > 0 ? (pa / (pa + pu)) * 100 : null;
    const rate = a.ai.answerRate * 100;
    return {
      total: a.conversations.total,
      totalDelta: pct(a.conversations.total, prev((x) => x.conversations.total)),
      rate,
      rateDelta: pct(rate, prevRate),
      latency: a.ai.avgLatencyMs / 1000,
      escalated: a.conversations.escalated,
      escDelta: pct(a.conversations.escalated, prev((x) => x.conversations.escalated)),
    };
  }, [s1.data, s2.data]);

  const series = useMemo(
    () => (ts.data ?? []).map((p) => ({
      label: dayLabel(p.day, days), total: p.answered + p.handedOff, ai: p.answered,
    })),
    [ts.data, days]
  );

  const loading = s1.initial;

  return (
    <div className="dash">
      <div className="page-head reveal" style={{ '--d': 0 }}>
        <div>
          <h1>Welcome back, <span className="grad">{name}</span>! <span className="wave">👋</span></h1>
          <p>Here's how your AI support assistant is performing.</p>
        </div>
        <DateRange days={days} onChange={onDays} />
      </div>

      {s1.error && <div className="error-banner">Could not load data: {s1.error.message}</div>}

      <section className="stats">
        <StatCard index={1} icon={MessageCircle} tone="purple" label="Total Conversations" loading={loading}
                  target={stats?.total} format={fmtInt} delta={stats?.totalDelta} />
        <StatCard index={2} icon={CheckCircle2} tone="green" label="Answered by AI" loading={loading}
                  target={stats?.rate} format={fmtPct} delta={stats?.rateDelta} />
        <StatCard index={3} icon={Clock} tone="orange" label="Avg Response Time" loading={loading}
                  target={stats?.latency} format={(v) => (stats?.latency > 0 ? fmtSec(v) : '—')} />
        <StatCard index={4} icon={User} tone="blue" label="Escalated to Human" loading={loading}
                  target={stats?.escalated} format={fmtInt} delta={stats?.escDelta} goodWhen="down" />
      </section>

      <section className="row-2">
        <div className="card reveal" style={{ '--d': 5 }}>
          <div className="card-head">
            <h3><BarChart3 size={22} className="ic-blue" /> Performance Overview</h3>
            <div className="legend">
              <span><i style={{ background: '#2f6bff' }} /> Total Queries</span>
              <span><i style={{ background: '#14b8a6' }} /> AI Answered</span>
            </div>
          </div>
          {ts.loading ? <div className="skeleton sk-chart" />
            : series.length > 1 ? <PerformanceChart key={days} series={series} />
            : <div className="empty">No data yet</div>}
        </div>

        <div className="card reveal" style={{ '--d': 6 }}>
          <Assistant inputRef={chatInputRef} notify={notify} />
        </div>
      </section>

      <section className="row-3">
        <div className="card reveal" style={{ '--d': 7 }}>
          <div className="card-head">
            <h3>Recent Conversations</h3>
            <button className="link" onClick={() => go('conversations')}>View All <ArrowRight size={16} /></button>
          </div>
          <RecentTable state={recent} />
        </div>

        <div className="card reveal" style={{ '--d': 8 }}>
          <div className="card-head">
            <h3>Knowledge Base</h3>
            <button className="link" onClick={() => go('knowledge')}>View All <ArrowRight size={16} /></button>
          </div>
          <KnowledgeCard docs={docs} uploading={uploading} onUpload={() => fileRef.current?.click()} />
        </div>

        <div className="card reveal" style={{ '--d': 9 }}>
          <div className="card-head"><h3>Quick Actions</h3></div>
          <div className="qa-list">
            <button className="qa" onClick={() => fileRef.current?.click()}><Upload size={20} /> Upload PDF</button>
            <button className="qa" onClick={() => {
              chatInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              chatInputRef.current?.focus({ preventScroll: true });
            }}><MessageSquare size={20} /> Test Chatbot</button>
            <button className="qa" onClick={() => go('analytics')}><BarChart3 size={20} /> View Analytics</button>
            <button className="qa" onClick={() => go('settings')}><Users size={20} /> Manage Team</button>
          </div>
        </div>
      </section>

      <input ref={fileRef} type="file" hidden accept=".pdf,.txt,.md" onChange={handleFile} />
    </div>
  );
}

/* ======================================================= small pieces */

export function DateRange({ days, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  return (
    <div className="dropdown" ref={ref}>
      <button className="select" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Calendar size={18} /> Last {days} Days <ChevronDown size={16} className={open ? 'flip' : ''} />
      </button>
      {open && (
        <ul className="menu">
          {[7, 30, 90].map((d) => (
            <li key={d}>
              <button className={d === days ? 'sel' : ''} onClick={() => { onChange(d); setOpen(false); }}>
                Last {d} Days
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function StatCard({ index, icon: Icon, tone, label, target, format, delta, goodWhen = 'up', loading }) {
  const v = useCountUp(target ?? 0);
  const good = delta == null ? null : goodWhen === 'up' ? delta >= 0 : delta <= 0;

  return (
    <div className="card stat reveal" style={{ '--d': index }}>
      <div className={`stat-icon ${tone}`}><Icon size={26} /></div>
      <div className="stat-body">
        {loading ? <div className="skeleton sk-num" /> : <div className="stat-value">{format(v)}</div>}
        <div className="stat-label">{label}</div>
      </div>
      {delta != null && !loading && (
        <div className={`trend ${good ? 'good' : 'bad'}`}>
          {delta >= 0 ? <ArrowUp size={14} /> : <ArrowDown size={14} />}{Math.abs(delta)}%
        </div>
      )}
    </div>
  );
}

/* ================================================================ chart */

function niceScale(v) {
  const raw = Math.max(v, 1) / 4;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw);
  return { max: step * 4, step };
}

const compact = (n) => {
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return n % 1 ? n.toFixed(1) : String(n);
};

/** Smooth curve through the points (Catmull-Rom converted to cubic Béziers). */
function smooth(pts, maxY) {
  if (pts.length < 2) return '';
  const t = 0.18;
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1y = Math.min(p1[1] + (p2[1] - p0[1]) * t, maxY);
    const c2y = Math.min(p2[1] - (p3[1] - p1[1]) * t, maxY);
    d += ` C ${p1[0] + (p2[0] - p0[0]) * t} ${c1y}, ${p2[0] - (p3[0] - p1[0]) * t} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function PerformanceChart({ series }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 270;
  const pad = { l: 46, r: 18, t: 16, b: 34 };
  const iw = width - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const base = pad.t + ih;
  const { max, step } = niceScale(Math.max(...series.map((s) => s.total)));

  const x = (i) => pad.l + (i / (series.length - 1)) * iw;
  const y = (v) => pad.t + ih - (v / max) * ih;
  const totalPts = series.map((s, i) => [x(i), y(s.total)]);
  const aiPts = series.map((s, i) => [x(i), y(s.ai)]);
  const area = (pts) => `${smooth(pts, base)} L ${pts[pts.length - 1][0]} ${base} L ${pts[0][0]} ${base} Z`;
  const every = Math.ceil(series.length / 7);
  const showDots = series.length <= 14;

  function onMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left - pad.l) / iw) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, i)));
  }

  return (
    <div className="chart-wrap" ref={wrapRef}>
      <svg width={width} height={H} onPointerMove={onMove} onPointerLeave={() => setHover(null)}
           role="img" aria-label="Total queries and AI answered per day">
        <defs>
          <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2f6bff" stopOpacity=".22" />
            <stop offset="100%" stopColor="#2f6bff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="gAi" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity=".22" />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line className="grid" x1={pad.l} x2={width - pad.r} y1={y(k * step)} y2={y(k * step)} />
            <text className="axis" x={pad.l - 10} y={y(k * step) + 4} textAnchor="end">{compact(k * step)}</text>
          </g>
        ))}
        {series.map((s, i) => (i % every === 0 ? (
          <text key={i} className="axis" x={x(i)} y={H - 10} textAnchor="middle">{s.label}</text>
        ) : null))}

        <path className="area" d={area(totalPts)} fill="url(#gTotal)" />
        <path className="area a2" d={area(aiPts)} fill="url(#gAi)" />
        <path className="line" d={smooth(totalPts, base)} stroke="#2f6bff" pathLength="1" />
        <path className="line l2" d={smooth(aiPts, base)} stroke="#14b8a6" pathLength="1" />

        {showDots && series.map((s, i) => (
          <g key={i} style={{ '--i': i }}>
            <circle className="dot" cx={x(i)} cy={y(s.total)} r="5" fill="#2f6bff" />
            <circle className="dot" cx={x(i)} cy={y(s.ai)} r="5" fill="#14b8a6" />
          </g>
        ))}

        {hover != null && (
          <g className="hover">
            <line className="guide" x1={x(hover)} x2={x(hover)} y1={pad.t} y2={base} />
            <circle cx={x(hover)} cy={y(series[hover].total)} r="6" fill="#fff" stroke="#2f6bff" strokeWidth="3" />
            <circle cx={x(hover)} cy={y(series[hover].ai)} r="6" fill="#fff" stroke="#14b8a6" strokeWidth="3" />
          </g>
        )}
      </svg>

      {hover != null && (
        <div className="tip" style={{ left: Math.min(Math.max(x(hover), 84), width - 84) }}>
          <strong>{series[hover].label}</strong>
          <span><i style={{ background: '#2f6bff' }} />Total queries: {series[hover].total.toLocaleString('en-IN')}</span>
          <span><i style={{ background: '#14b8a6' }} />AI answered: {series[hover].ai.toLocaleString('en-IN')}</span>
        </div>
      )}
    </div>
  );
}

/* ======================================================== AI assistant */

function Assistant({ inputRef, notify }) {
  const [msgs, setMsgs] = useState([{ from: 'bot', text: 'Hello! How can I help you today?' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const convRef = useRef(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, busy]);

  async function send(e) {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    setMsgs((m) => [...m, { from: 'user', text: q }]);
    setBusy(true);
    try {
      const res = await api.chat(q, convRef.current);
      convRef.current = res.conversationId ?? convRef.current;
      setMsgs((m) => [...m, { from: 'bot', text: res.answer, source: res.sources?.[0], handoff: res.handoff }]);
    } catch (err) {
      setMsgs((m) => [...m, { from: 'bot', error: true, text: err.message || "Sorry, I couldn't reach the server." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="card-head">
        <h3>Your AI Assistant <span className="active-pill"><i /> Active</span></h3>
      </div>

      <div className="chat-body" ref={bodyRef}>
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.from}`}>
            <div className="msg-avatar">{m.from === 'bot' ? <Bot size={20} /> : <User size={20} />}</div>
            <div className={`bubble ${m.error ? 'err' : ''}`}>
              {m.text}
              {m.handoff && <div className="handoff">Passed to a human agent</div>}
              {m.source && (
                <button className="source" onClick={() => notify(`${m.source.filename}, page ${m.source.page}`)}>
                  <FileText size={15} /> View Source ({m.source.filename})
                </button>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="msg bot">
            <div className="msg-avatar"><Bot size={20} /></div>
            <div className="bubble typing"><span /><span /><span /></div>
          </div>
        )}
      </div>

      <form className="chat-input" onSubmit={send}>
        <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)}
               placeholder="Ask a question..." maxLength={1000} />
        <button disabled={busy || !text.trim()} aria-label="Send"><Send size={20} /></button>
      </form>
    </>
  );
}

/* ================================================== tables and lists */

function RecentTable({ state }) {
  if (state.initial) {
    return <div className="tbl">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton sk-row" />)}</div>;
  }
  const rows = state.data ?? [];
  if (!rows.length) return <div className="empty">No conversations yet. Try the chat above.</div>;

  const chip = (s) => (s === 'NEEDS_HUMAN' ? ['Needs Human', 'orange'] : s === 'RESOLVED' ? ['Resolved', 'blue'] : ['Answered', 'green']);
  return (
    <div className="tbl">
      <div className="tbl-head"><span>Customer Question</span><span>Status</span><span>Time</span></div>
      {rows.map((r, i) => {
        const [label, tone] = chip(r.status);
        return (
          <div key={r.id} className="tbl-row" style={{ '--d': i }}>
            <span className="q"><MessageCircle size={16} /><em>{r.question}</em></span>
            <span><b className={`chip ${tone}`}>{label}</b></span>
            <span className="time">{timeAgo(r.updatedAt)}</span>
          </div>
        );
      })}
    </div>
  );
}



function KnowledgeCard({ docs, uploading, onUpload }) {
  const list = docs.data ?? [];
  const failed = list.some((d) => d.status === 'FAILED');
  const busy = list.some((d) => d.status === 'UPLOADED' || d.status === 'PROCESSING');
  const count = useCountUp(list.length, 900);

  return (
    <>
      <div className="kb">
        <div className="kb-icon"><FileText size={34} /></div>
        <div className="kb-count">
          {docs.initial ? <div className="skeleton sk-num" /> : <strong>{Math.round(count)}</strong>}
          <span>Documents</span>
        </div>
        <div className={`kb-status ${failed ? 'bad' : busy ? 'wait' : 'ok'}`}>
          {failed ? 'Needs attention' : busy ? <><Loader2 size={18} className="spin" /> Processing</> : <><CheckCircle2 size={20} /> Ready</>}
        </div>
      </div>
      <button className="btn-primary wide" onClick={onUpload} disabled={uploading}>
        {uploading ? <span className="spinner" /> : <><Upload size={18} /> Upload Document</>}
      </button>
    </>
  );
}