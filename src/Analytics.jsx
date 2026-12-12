import { useMemo } from 'react';
import {
  MessageCircle, CheckCircle2, Clock, User, BarChart3, PieChart, Download,
} from 'lucide-react';
import { api } from './api.js';
import { useLoad } from './hooks.js';
import { StatCard, DateRange, PerformanceChart } from './Dashboard.jsx';

const fmtInt = (v) => Math.round(v).toLocaleString('en-IN');
const fmtPct = (v) => `${v.toFixed(1)}%`;
const fmtSec = (v) => (v < 10 ? `${v.toFixed(1)}s` : `${Math.round(v)}s`);
const fmtDay = (iso) => new Date(`${iso}T00:00:00Z`)
  .toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function Analytics({ days, onDays }) {
  const summary = useLoad(() => api.summary(days), [days]);
  const ts = useLoad(() => api.timeseries(days), [days]);

  const rows = useMemo(
    () => (ts.data ?? []).map((p) => ({
      day: p.day, label: fmtDay(p.day), ai: p.answered, human: p.handedOff, total: p.answered + p.handedOff,
    })),
    [ts.data]
  );
  const active = rows.filter((r) => r.total > 0).reverse();   // newest first
  const busiest = active.reduce((best, r) => (!best || r.total > best.total ? r : best), null);

  const a = summary.data;
  const loading = summary.initial;
  const latency = a ? a.ai.avgLatencyMs / 1000 : 0;
  const answered = a?.ai.answered ?? 0;
  const unanswered = a?.ai.unanswered ?? 0;
  const share = answered + unanswered > 0 ? (answered / (answered + unanswered)) * 100 : 0;

  function exportCsv() {
    const csv = ['Date,Total queries,AI answered,Passed to human',
      ...rows.map((r) => `${r.day},${r.total},${r.ai},${r.human}`)].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `analytics-last-${days}-days.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="dash">
      <div className="page-head reveal" style={{ '--d': 0 }}>
        <div>
          <h1>Analytics</h1>
          <p>See how much your AI assistant handles and when your team has to step in.</p>
        </div>
        <DateRange days={days} onChange={onDays} />
      </div>

      {(summary.error || ts.error) && (
        <div className="error-banner">Could not load analytics: {(summary.error || ts.error).message}</div>
      )}

      <section className="stats">
        <StatCard index={1} icon={MessageCircle} tone="purple" label="Total Conversations" loading={loading}
                  target={a?.conversations.total} format={fmtInt} />
        <StatCard index={2} icon={CheckCircle2} tone="green" label="Answered by AI" loading={loading}
                  target={a ? a.ai.answerRate * 100 : 0} format={fmtPct} />
        <StatCard index={3} icon={Clock} tone="orange" label="Avg Response Time" loading={loading}
                  target={latency} format={(v) => (latency > 0 ? fmtSec(v) : '—')} />
        <StatCard index={4} icon={User} tone="blue" label="Escalated to Human" loading={loading}
                  target={a?.conversations.escalated} format={fmtInt} />
      </section>

      <section className="row-2">
        <div className="card reveal" style={{ '--d': 5 }}>
          <div className="card-head">
            <h3><BarChart3 size={22} className="ic-blue" /> Queries over time</h3>
            <div className="legend">
              <span><i style={{ background: '#2f6bff' }} /> Total Queries</span>
              <span><i style={{ background: '#8b5cf6' }} /> AI Answered</span>
            </div>
          </div>
          {ts.loading ? <div className="skeleton sk-chart" />
            : rows.length > 1 ? <PerformanceChart key={days} series={rows} />
            : <div className="empty">No data yet</div>}
        </div>

        <div className="card reveal" style={{ '--d': 6 }}>
          <div className="card-head">
            <h3><PieChart size={22} className="ic-blue" /> Who answered</h3>
          </div>
          {loading ? <div className="skeleton sk-chart" />
            : answered + unanswered === 0 ? <div className="empty">No questions in this period.</div>
            : (
              <>
                <div className="an-donut" style={{ '--p': `${share}%` }}>
                  <div><strong>{Math.round(share)}%</strong><span>by AI</span></div>
                </div>
                <ul className="an-split">
                  <li><i style={{ background: '#8b5cf6' }} /> AI answered <b>{fmtInt(answered)}</b></li>
                  <li><i style={{ background: '#f5a524' }} /> Not answered by AI <b>{fmtInt(unanswered)}</b></li>
                </ul>
              </>
            )}
        </div>
      </section>

      <div className="card reveal" style={{ '--d': 7 }}>
        <div className="card-head">
          <h3>Daily breakdown</h3>
          <button className="btn-soft" onClick={exportCsv} disabled={!rows.length}>
            <Download size={16} /> Export CSV
          </button>
        </div>
        {busiest && (
          <p className="an-note">Busiest day: <b>{busiest.label}</b>, with {fmtInt(busiest.total)} {busiest.total === 1 ? 'query' : 'queries'}.</p>
        )}
        {ts.loading ? <div className="skeleton sk-row" />
          : !active.length ? <div className="empty">No activity in this period.</div>
          : (
            <div className="an-scroll">
              <table className="an-table">
                <thead><tr><th>Date</th><th>Total</th><th>AI answered</th><th>Passed to human</th><th>AI share</th></tr></thead>
                <tbody>
                  {active.map((r) => (
                    <tr key={r.day}>
                      <td>{r.label}</td><td>{fmtInt(r.total)}</td><td>{fmtInt(r.ai)}</td><td>{fmtInt(r.human)}</td>
                      <td>{Math.round((r.ai / r.total) * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
}