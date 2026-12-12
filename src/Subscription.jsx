import { api } from './api.js';
import { useLoad } from './hooks.js';

function Meter({ label, used, limit }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="card sb-meter">
      <h3>{label}</h3>
      <strong>{used}{limit != null ? ` / ${limit}` : ''}</strong>
      <div className="sb-bar"><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export default function Subscription() {
  const usage = useLoad(() => api.usage(), []);
  const u = usage.data;

  return (
    <div className="sb reveal">
      <div className="page-head"><div><h1>Subscription</h1><p>Your current usage against your plan limits.</p></div></div>
      {usage.error && <div className="error-banner">Could not load usage: {usage.error.message}</div>}
      {u && (
        <div className="sb-grid">
          <Meter label="Conversations this month" used={u.conversationsUsed} limit={u.conversationsLimit} />
          <Meter label="Documents" used={u.documentsUsed} limit={u.documentsLimit} />
        </div>
      )}
      <div className="card sb-note">
        <h3>Need higher limits?</h3>
        <p>Online billing is not available yet. Plans are changed by an admin for now.</p>
      </div>
    </div>
  );
}