import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard, BookOpen, MessageSquare, MessagesSquare, BarChart3, Settings as SettingsIcon,
  CreditCard, Bell, Menu, LogOut, Rocket,
} from 'lucide-react';
import { api, auth } from './api.js';
import { useLoad } from './hooks.js';
import { initials } from './lib.js';
import Landing, { Logo } from './Landing.jsx';
import Assistant from './Assistant.jsx';
import Subscription from './Subscription.jsx';
import Analytics from './Analytics.jsx';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import Inbox from './Inbox.jsx';
import SettingsPage from './Settings.jsx';
import KnowledgeBase from './KnowledgeBase.jsx';
const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'playground', label: 'Chat Playground', icon: MessageSquare },
  { id: 'conversations', label: 'Conversations', icon: MessagesSquare },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
];

// The backend only lets agents use tickets, so that is all they see.
const AGENT_PAGES = new Set(['conversations']);
const TABS = ['dashboard', 'conversations', 'analytics', 'settings'];

export default function App() {
  const [authed, setAuthed] = useState(auth.isLoggedIn());

  const [showLogin, setShowLogin] = useState(false);

  useEffect(() => {
    const out = () => { setAuthed(false); setShowLogin(true); };
    window.addEventListener('sp-logout', out);
    return () => window.removeEventListener('sp-logout', out);
  }, []);

  if (!authed && !showLogin) return <Landing onStart={() => setShowLogin(true)} />;
if (!authed) return <Login onDone={() => setAuthed(true)} onBack={() => setShowLogin(false)} />;  return <Shell onLogout={() => { auth.clear(); setAuthed(false); setShowLogin(false); }} />;
}

function Shell({ onLogout }) {
  const [rawPage, setRawPage] = useState('dashboard');
  const [days, setDays] = useState(30);
  const [closed, setClosed] = useState(() => window.innerWidth < 960);
  const [toast, setToast] = useState(null);

  const me = useLoad(() => api.me(), []);
  const role = me.data?.role;
  const isAgent = role === 'AGENT';
  const page = isAgent && !AGENT_PAGES.has(rawPage) ? 'conversations' : rawPage;

  const usage = useLoad(() => (role && !isAgent ? api.usage() : Promise.resolve(null)), [role]);
  const tickets = useLoad(() => api.openTickets(), []);

  const notify = useCallback((message) => setToast({ message, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // keep the bell fresh and announce new tickets when you are on another screen
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) tickets.reload(); }, 30000);
    return () => clearInterval(t);
  }, [tickets.reload]);

  const prevOpen = useRef(null);
  useEffect(() => {
    const n = tickets.data?.length;
    if (n == null) return;
    if (prevOpen.current != null && n > prevOpen.current && page !== 'conversations') {
      const d = n - prevOpen.current;
      notify(`${d} new ticket${d > 1 ? 's' : ''} need${d > 1 ? '' : 's'} attention`);
    }
    prevOpen.current = n;
  }, [tickets.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (id) => {
    setRawPage(id);
    if (window.innerWidth < 960) setClosed(true);
  };

  const name = me.data?.fullName || 'there';
  const openCount = tickets.data?.length ?? 0;
  const navItems = isAgent ? NAV.filter((n) => AGENT_PAGES.has(n.id)) : NAV;
  const current = NAV.find((n) => n.id === page);

  let content;
  if (!me.data) {
    content = me.error
      ? <div className="error-banner">Could not load your profile: {me.error.message}{' '}
          <button className="link" onClick={me.reload}>Retry</button></div>
      : <div className="page-loading"><span className="spinner" /></div>;
  } else if (page === 'dashboard') {
    content = <Dashboard name={name.split(' ')[0]} days={days} onDays={setDays} go={go} notify={notify} />;
  } else if (page === 'conversations') {
    content = <Inbox me={me.data} onChanged={tickets.reload} notify={notify} />;
  } else if (page === 'settings') {
    content = <SettingsPage me={me.data} notify={notify} />;
  } else if (page === 'knowledge') {
    content = <KnowledgeBase notify={notify} />;
  } else if (page === 'analytics') {
    content = <Analytics days={days} onDays={setDays} />;
  } else if (page === 'playground') {
    content = <Assistant />;
  } else if (page === 'subscription') {
    content = <Subscription />;
  } else {
    content = <Placeholder item={current} />;
  }

  return (
    <div className={`app ${closed ? 'closed' : ''}`}>
      <Sidebar items={navItems} page={page} go={go} me={me.data} usage={usage.data}
               showUpgrade={!isAgent} onLogout={onLogout}
               onUpgrade={() => notify('Billing is not built yet. Plans are changed by an admin for now.')} />
      <div className="backdrop" onClick={() => setClosed(true)} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setClosed((c) => !c)} aria-label="Toggle menu">
            <Menu size={22} />
          </button>
          <div className="topbar-right">
            <button className={`icon-btn bell ${openCount ? 'ring' : ''}`} onClick={() => go('conversations')}
                    aria-label={`${openCount} open tickets`}>
              <Bell size={22} />
              {openCount > 0 && <span className="badge" key={openCount}>{openCount > 99 ? '99+' : openCount}</span>}
            </button>
            <div className="avatar">{initials(name)}</div>
          </div>
        </header>

        <main className={`content ${page === 'conversations' ? 'wide' : ''}`} key={page}>
          {content}
        </main>
      </div>

      <nav className="tabbar" aria-label="Quick navigation">
        {navItems.filter((n) => TABS.includes(n.id)).map(({ id, label, icon: Icon }) => (
          <button key={id} className={page === id ? 'active' : ''} onClick={() => go(id)}>
            <Icon size={20} /><span>{label.split(' ')[0]}</span>
          </button>
        ))}
      </nav>

      {toast && <div className="toast" key={toast.id}>{toast.message}</div>}
    </div>
  );
}

function Sidebar({ items, page, go, me, usage, showUpgrade, onLogout, onUpgrade }) {
  const pct = usage?.conversationsLimit
    ? Math.min(100, Math.round((usage.conversationsUsed / usage.conversationsLimit) * 100))
    : 0;

  return (
    <aside className="sidebar" aria-label="Main navigation">
      <div className="brand">
        <div className="brand-logo"><Logo /></div>
        <div>
          <div className="brand-name">NexaDesk</div>
          <div className="brand-tag">Smart answers. Happier customers.</div>
        </div>
      </div>

      <nav className="nav">
        {items.map(({ id, label, icon: Icon }, i) => (
          <button key={id} style={{ '--i': i }} className={`nav-item ${page === id ? 'active' : ''}`}
                  onClick={() => go(id)}>
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
      </nav>

      {showUpgrade ? (
        <div className="upgrade">
          <div className="rocket"><Rocket size={34} /></div>
          <h4>Upgrade to Pro</h4>
          <p>Unlock advanced features and higher limits.</p>
          {usage && (
            <div className="usage">
              <div className="usage-bar"><span style={{ '--w': `${pct}%` }} /></div>
              <small>{usage.conversationsUsed} / {usage.conversationsLimit} conversations this month</small>
            </div>
          )}
          <button className="btn-light" onClick={onUpgrade}>Upgrade Plan</button>
        </div>
      ) : <div style={{ marginTop: 'auto' }} />}

      <div className="user-pill">
        <div className="avatar">{initials(me?.fullName)}</div>
        <div className="user-meta">
          <strong>{me?.fullName || '...'}</strong>
          <small>{me?.role ? me.role.charAt(0) + me.role.slice(1).toLowerCase() : ''}</small>
        </div>
        <button className="icon-btn dark" onClick={onLogout} aria-label="Sign out" title="Sign out">
          <LogOut size={18} />
        </button>
      </div>
    </aside>
  );
}

function Placeholder({ item }) {
  const Icon = item.icon;
  return (
    <div className="placeholder reveal">
      <div className="ph-icon"><Icon size={40} /></div>
      <h2>{item.label}</h2>
      <p>This screen comes in the next step.</p>
    </div>
  );
}