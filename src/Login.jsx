import { useState } from 'react';
import { Building2, User, Mail, Lock, ArrowRight, ArrowLeft, Sparkles } from 'lucide-react';
import { api, auth } from './api.js';
import { Robot } from './Landing.jsx';

export default function Login({ onDone, onBack }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ businessName: '', fullName: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const email = form.email.trim();
      const res = mode === 'login'
        ? await api.login(email, form.password)
        : await api.register({ ...form, email });
      auth.set({ accessToken: res.accessToken, refreshToken: res.refreshToken });
      onDone();
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  function demo() {
    auth.startDemo();
    onDone();
  }

  const register = mode === 'register';

  return (
    <div className="lg">
      <aside className="lg-side">
        <h2>Smart answers. Happier customers.</h2>
        <p>Your AI assistant answers from your documents and hands over to your team when needed.</p>
        <Robot />
      </aside>

      <main className="lg-main">
        {onBack && (
          <button type="button" className="lg-back" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
        )}
        <form className="lg-card" onSubmit={submit}>
          <img src="/logo.svg" alt="NexaDesk" width="190" />
          <h1>{register ? 'Create your workspace' : 'Welcome back'}</h1>
          <p className="lg-sub">{register ? 'Set up your AI support assistant.' : 'Sign in to NexaDesk'}</p>

          {register && (
            <>
              <label className="lg-field"><Building2 size={18} />
                <input placeholder="Business name" aria-label="Business name" value={form.businessName} onChange={set('businessName')} required />
              </label>
              <label className="lg-field"><User size={18} />
                <input placeholder="Your name" aria-label="Your name" value={form.fullName} onChange={set('fullName')} required />
              </label>
            </>
          )}
          <label className="lg-field"><Mail size={18} />
            <input type="email" placeholder="Email" aria-label="Email" value={form.email} onChange={set('email')} required />
          </label>
          <label className="lg-field"><Lock size={18} />
            <input type="password" placeholder="Password (min 8 characters)" aria-label="Password" minLength={8}
                   value={form.password} onChange={set('password')} required />
          </label>

          {error && <div className="lg-error" role="alert">{error}</div>}

          <button className="lg-btn" disabled={busy}>
            {busy ? <span className="spinner" /> : <>{register ? 'Create account' : 'Sign in'} <ArrowRight size={18} /></>}
          </button>
          <button type="button" className="lg-demo" onClick={demo}>
            <Sparkles size={16} /> Explore Interactive Demo →)
          </button>
          <p className="lg-switch">
            {register ? 'Already have an account?' : 'New business?'}{' '}
            <button type="button" onClick={() => { setMode(register ? 'login' : 'register'); setError(''); }}>
              {register ? 'Sign in' : 'Create a workspace'}
            </button>
          </p>
        </form>
      </main>
    </div>
  );
}