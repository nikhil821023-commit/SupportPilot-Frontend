import { useEffect, useState } from 'react';
import {
  Bot, Check, Code, Copy, Globe, MessageCircle, Plus, RefreshCw, Trash2, UserPlus, Users, X, KeyRound,
} from 'lucide-react';
import { api } from './api.js';
import { useLoad, timeAgo } from './hooks.js';
import {
  WIDGET_DEFAULTS, buildSnippet, genPassword, initials, isEmail, isHex, mix, onColor, parseOrigins,
} from './lib.js';

/* ============================================================== helpers */

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* not allowed */ }
    ta.remove();
    return ok;
  }
}

function CopyButton({ text, label = 'Copy', notify, iconOnly }) {
  const [done, setDone] = useState(false);
  async function click() {
    if (await copyText(text)) {
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } else {
      notify('Copy failed. Select the text and copy it by hand.');
    }
  }
  return (
    <button type="button" className={iconOnly ? 'icon-copy' : 'btn-soft'} onClick={click} aria-label={label}>
      {done ? <><Check size={16} />{!iconOnly && ' Copied!'}</> : <><Copy size={16} />{!iconOnly && ` ${label}`}</>}
    </button>
  );
}

/** Where the widget script is served from. In development the admin app runs on another port. */
function useApiBase() {
  const [base, setBase] = useState(() => {
    try {
      const v = localStorage.getItem('sp_api_base');
      if (v) return v;
    } catch { /* storage blocked */ }
    return ['3000', '5173'].includes(window.location.port) ? 'http://localhost:8080' : window.location.origin;
  });
  const update = (v) => {
    setBase(v);
    try { localStorage.setItem('sp_api_base', v); } catch { /* storage blocked */ }
  };
  return [base, update];
}

/* ================================================================== page */

export default function SettingsPage({ me, notify }) {
  const [tab, setTab] = useState('widget');
  return (
    <div className="settings">
      <div className="page-head reveal">
        <div>
          <h1>Settings</h1>
          <p>Install the chat widget on your website and manage your team.</p>
        </div>
      </div>

      <div className="tabs reveal" style={{ '--d': 1 }} role="tablist">
        <button role="tab" aria-selected={tab === 'widget'} className={tab === 'widget' ? 'on' : ''}
                onClick={() => setTab('widget')}><Globe size={18} /> Website widget</button>
        <button role="tab" aria-selected={tab === 'team'} className={tab === 'team' ? 'on' : ''}
                onClick={() => setTab('team')}><Users size={18} /> Team</button>
      </div>

      <div key={tab} className="tab-body">
        {tab === 'widget' ? <WidgetTab notify={notify} /> : <TeamTab me={me} notify={notify} />}
      </div>
    </div>
  );
}

/* ========================================================= website widget */

function WidgetTab({ notify }) {
  const keys = useLoad(() => api.siteKeys(), []);
  const [apiBase, setApiBase] = useApiBase();
  const [creating, setCreating] = useState(false);
  const list = keys.data ?? [];
  const showCreate = creating || (!keys.initial && !keys.error && list.length === 0);
  const baseOk = /^https?:\/\/[^\s"'<>]+$/i.test(apiBase.trim());

  return (
    <div className="stack">
      <div className="card reveal">
        <div className="card-head"><h3><Code size={22} className="ic-blue" /> Install on your website</h3></div>
        <ol className="steps">
          <li>Create a site key and list the websites that may use it.</li>
          <li>Copy the embed code and paste it just before <code>&lt;/body&gt;</code> on your pages.</li>
          <li>Open your website. The chat bubble appears in the corner.</li>
        </ol>
        <label className="lbl">
          <span>Your API address <small>(where SupportPilot runs)</small></span>
          <input className="input" value={apiBase} spellCheck={false} onChange={(e) => setApiBase(e.target.value)} />
          {!baseOk && <small className="warn">Enter a full address such as https://api.yourdomain.com</small>}
        </label>
      </div>

      {keys.error && !keys.data && (
        <div className="error-banner">Could not load site keys: {keys.error.message}</div>
      )}
      {keys.initial && <div className="card"><div className="skeleton" style={{ height: 120 }} /></div>}

      {list.map((k, i) => (
        <KeyCard key={k.id} k={k} index={i} apiBase={baseOk ? apiBase : 'https://YOUR-API-ADDRESS'}
                 onChanged={keys.reload} notify={notify} />
      ))}

      {showCreate ? (
        <CreateKey first={list.length === 0} notify={notify}
                   onDone={() => { setCreating(false); keys.reload(); }}
                   onCancel={() => setCreating(false)} />
      ) : (
        !keys.initial && (
          <button className="btn-primary add-key" onClick={() => setCreating(true)}>
            <Plus size={18} /> Create site key
          </button>
        )
      )}
    </div>
  );
}

function CreateKey({ first, onDone, onCancel, notify }) {
  const [name, setName] = useState('');
  const [origins, setOrigins] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const { good, bad } = parseOrigins(origins);
    if (bad.length) { setError(`These are not valid website addresses: ${bad.join(', ')}. Use the form https://example.com`); return; }
    if (!good.length) { setError('Add at least one website address.'); return; }
    if (good.length > 10) { setError('A key can have at most 10 websites.'); return; }
    setBusy(true);
    setError('');
    try {
      await api.createSiteKey({ name: name.trim(), allowedOrigins: good });
      notify('Site key created');
      onDone();
    } catch (err) {
      setError(err.message || 'Could not create the key');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card reveal create-key" onSubmit={submit}>
      <div className="card-head"><h3><KeyRound size={22} className="ic-blue" /> {first ? 'Create your first site key' : 'New site key'}</h3></div>
      <label className="lbl">Name
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100}
               placeholder="e.g. Main website" />
      </label>
      <label className="lbl">
        <span>Websites allowed to use it <small>(one per line)</small></span>
        <textarea className="input" rows={3} value={origins} onChange={(e) => setOrigins(e.target.value)} required
                  spellCheck={false} placeholder={'https://yourshop.com\nhttps://www.yourshop.com'} />
        <small>Add the version with and without <code>www</code>. For testing use <code>http://localhost:3000</code>.</small>
      </label>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <button className="btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : <><Plus size={18} /> Create key</>}</button>
        {!first && <button type="button" className="btn-soft" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function KeyCard({ k, index, apiBase, onChanged, notify }) {
  const [cfg, setCfg] = useState({ ...WIDGET_DEFAULTS });
  const [newOrigin, setNewOrigin] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const code = buildSnippet(apiBase, k.publicKey, cfg);

  useEffect(() => {
    if (!confirm) return undefined;
    const t = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(t);
  }, [confirm]);

  const setField = (name) => (e) => setCfg((c) => ({ ...c, [name]: e.target.value }));

  async function change(body, okMessage) {
    setBusy(true);
    try {
      await api.updateSiteKey(k.id, body);
      if (okMessage) notify(okMessage);
      onChanged();
      return true;
    } catch (e) {
      notify(e.message || 'Could not save');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const toggle = () => change({ active: !k.active },
    k.active ? 'Key disabled. The widget stops on your websites.' : 'Key enabled');
  const removeOrigin = (o) => change({ allowedOrigins: k.allowedOrigins.filter((x) => x !== o) }, 'Website removed');

  async function addOrigin(e) {
    e.preventDefault();
    const { good, bad } = parseOrigins(newOrigin);
    if (bad.length || !good.length) { notify('Enter a valid address like https://example.com'); return; }
    const merged = [...new Set([...k.allowedOrigins, ...good])];
    if (merged.length > 10) { notify('A key can have at most 10 websites'); return; }
    if (await change({ allowedOrigins: merged }, 'Website added')) setNewOrigin('');
  }

  async function remove() {
    setBusy(true);
    try {
      await api.deleteSiteKey(k.id);
      notify('Site key deleted');
      onChanged();
    } catch (e) {
      notify(e.message || 'Could not delete');
      setBusy(false);
    }
  }

  return (
    <div className="card keycard reveal" style={{ '--d': index + 1 }}>
      <div className="kc-top">
        <div className="kc-icon"><KeyRound size={22} /></div>
        <div className="kc-name">
          <h3>{k.name} <b className={`chip ${k.active ? 'green' : 'orange'}`}>{k.active ? 'Active' : 'Disabled'}</b></h3>
          <div className="kc-key"><span>{k.publicKey}</span><CopyButton iconOnly text={k.publicKey} label="Copy key" notify={notify} /></div>
        </div>
        <button className={`toggle ${k.active ? 'on' : ''}`} role="switch" aria-checked={k.active}
                aria-label={k.active ? 'Disable key' : 'Enable key'} onClick={toggle} disabled={busy} />
        {confirm ? (
          <div className="confirm">
            <span>The widget stops immediately.</span>
            <button className="btn-soft btn-danger" onClick={remove} disabled={busy}>Delete</button>
            <button className="btn-soft" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        ) : (
          <button className="icon-btn" onClick={() => setConfirm(true)} aria-label="Delete key" title="Delete key" disabled={busy}>
            <Trash2 size={19} />
          </button>
        )}
      </div>

      <div>
        <h4 className="sub">Allowed websites</h4>
        <div className="origins">
          {k.allowedOrigins.map((o) => (
            <span key={o} className="origin-chip">
              {o}
              <button onClick={() => removeOrigin(o)} disabled={busy || k.allowedOrigins.length === 1}
                      aria-label={`Remove ${o}`} title={k.allowedOrigins.length === 1 ? 'A key needs at least one website' : 'Remove'}>
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
        <form className="add-origin" onSubmit={addOrigin}>
          <input className="input" value={newOrigin} onChange={(e) => setNewOrigin(e.target.value)}
                 placeholder="https://another-site.com" spellCheck={false} />
          <button className="btn-soft" disabled={busy || !newOrigin.trim()}><Plus size={16} /> Add</button>
        </form>
      </div>

      <div className="cfg-grid">
        <div className="cfg-main">
          <h4 className="sub">Embed code</h4>
          <pre className="code" tabIndex={0}>{code}</pre>
          <div className="cfg-actions"><CopyButton text={code} label="Copy embed code" notify={notify} /></div>

          <h4 className="sub">Customise</h4>
          <div className="cfg-fields">
            <label className="lbl">Brand colour
              <span className="color-row">
                <input type="color" value={isHex(cfg.color) ? cfg.color : '#4f46e5'} onChange={setField('color')} />
                <code>{cfg.color}</code>
              </span>
            </label>
            <label className="lbl">Position
              <select className="input" value={cfg.position} onChange={setField('position')}>
                <option value="right">Bottom right</option>
                <option value="left">Bottom left</option>
              </select>
            </label>
            <label className="lbl">Theme
              <select className="input" value={cfg.theme} onChange={setField('theme')}>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="auto">Match visitor's device</option>
              </select>
            </label>
            <label className="lbl">Title <small>(default: business name)</small>
              <input className="input" value={cfg.title} maxLength={40} onChange={setField('title')} />
            </label>
            <label className="lbl wide">First message
              <input className="input" value={cfg.greeting} maxLength={200} onChange={setField('greeting')}
                     placeholder="Hi! 👋 Ask me anything about our products, delivery or returns." />
            </label>
          </div>
        </div>
        <Preview cfg={cfg} name={k.name} />
      </div>

      <div className="created-at">Created {timeAgo(k.createdAt)}</div>
    </div>
  );
}

function Preview({ cfg, name }) {
  const c = isHex(cfg.color) ? cfg.color.trim().toLowerCase() : '#4f46e5';
  const style = { '--c': c, '--c2': mix(c, '#8b5cf6', 0.45), '--on': onColor(c) };
  return (
    <div className="wpv" style={style} data-pos={cfg.position} data-theme={cfg.theme} aria-label="Widget preview">
      <div className="wpv-panel">
        <div className="wpv-head"><Bot size={16} /> {cfg.title.trim() || name || 'Support'}</div>
        <div className="wpv-body">
          <div className="wpv-bub">{cfg.greeting.trim() || 'Hi! 👋 Ask me anything about our products, delivery or returns.'}</div>
          <div className="wpv-bub me">Can I return an item?</div>
        </div>
      </div>
      <div className="wpv-launcher"><MessageCircle size={22} /></div>
    </div>
  );
}

/* ================================================================== team */

function TeamTab({ me, notify }) {
  const users = useLoad(() => api.users(), []);
  const [form, setForm] = useState(() => ({ fullName: '', email: '', password: genPassword(), role: 'AGENT' }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const isOwner = me.role === 'OWNER';

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    if (!isEmail(form.email.trim())) { setError('Enter a valid email address.'); return; }
    if (form.password.length < 8) { setError('The password needs at least 8 characters.'); return; }
    setBusy(true);
    setError('');
    try {
      const body = { ...form, fullName: form.fullName.trim(), email: form.email.trim() };
      await api.createUser(body);
      setCreated({ name: body.fullName, email: body.email, password: body.password, role: body.role });
      setForm({ fullName: '', email: '', password: genPassword(), role: 'AGENT' });
      users.reload();
    } catch (err) {
      setError(err.message || 'Could not add this person');
    } finally {
      setBusy(false);
    }
  }

  const loginText = created
    ? `Hi ${created.name}, you can sign in to SupportPilot at ${window.location.origin}\nEmail: ${created.email}\nTemporary password: ${created.password}`
    : '';

  return (
    <div className="stack">
      <div className="card reveal">
        <div className="card-head"><h3><Users size={22} className="ic-blue" /> Your team</h3></div>
        {users.initial && <div className="skeleton" style={{ height: 150 }} />}
        {users.error && !users.data && <div className="error-banner">Could not load the team: {users.error.message}</div>}
        {(users.data ?? []).map((u, i) => (
          <div key={u.id} className="team-row" style={{ '--d': i }}>
            <div className="avatar">{initials(u.fullName)}</div>
            <div className="team-meta">
              <strong>{u.fullName}{u.id === me.id && <em className="you"> (you)</em>}</strong>
              <small>{u.email}</small>
            </div>
            <b className={`role ${u.role.toLowerCase()}`}>{u.role.charAt(0) + u.role.slice(1).toLowerCase()}</b>
            <span className={`chip ${u.active ? 'green' : 'orange'}`}>{u.active ? 'Active' : 'Inactive'}</span>
          </div>
        ))}
      </div>

      {created && (
        <div className="card created-box reveal">
          <h3><Check size={20} /> {created.name} was added</h3>
          <p>Share these login details with them privately. The password is shown only now.</p>
          <pre className="code">{loginText}</pre>
          <div className="form-actions">
            <CopyButton text={loginText} label="Copy login details" notify={notify} />
            <button className="btn-soft" onClick={() => setCreated(null)}>Done</button>
          </div>
        </div>
      )}

      <form className="card reveal" onSubmit={submit} style={{ '--d': 1 }}>
        <div className="card-head"><h3><UserPlus size={22} className="ic-blue" /> Add a team member</h3></div>
        <div className="form-grid">
          <label className="lbl">Full name
            <input className="input" value={form.fullName} onChange={set('fullName')} required maxLength={200} />
          </label>
          <label className="lbl">Email
            <input className="input" type="email" value={form.email} onChange={set('email')} required />
          </label>
          <label className="lbl">Temporary password
            <span className="pw-row">
              <input className="input mono" value={form.password} onChange={set('password')} required minLength={8} maxLength={72} spellCheck={false} />
              <button type="button" className="icon-btn" aria-label="Generate a new password" title="Generate a new password"
                      onClick={() => setForm((f) => ({ ...f, password: genPassword() }))}><RefreshCw size={18} /></button>
            </span>
          </label>
          <label className="lbl">Role
            <select className="input" value={form.role} onChange={set('role')}>
              <option value="AGENT">Agent: reads and replies to conversations</option>
              {isOwner && <option value="ADMIN">Admin: also manages documents, keys and analytics</option>}
            </select>
          </label>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="form-actions">
          <button className="btn-primary" disabled={busy}>{busy ? <span className="spinner" /> : <><UserPlus size={18} /> Add member</>}</button>
        </div>
      </form>
    </div>
  );
}