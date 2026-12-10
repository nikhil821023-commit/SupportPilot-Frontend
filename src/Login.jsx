import { useState } from 'react';
import { Bot, Building2, User, Mail, Lock, ArrowRight, Sparkles } from 'lucide-react';
import { api, auth } from './api.js';

export default function Login({ onDone }) {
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
    <div className="login">
      <span className="blob b1" /><span className="blob b2" /><span className="blob b3" />

      <form className="login-card reveal" onSubmit={submit}>
        <div className="login-logo"><Bot size={30} /></div>
        <h1>{register ? 'Create your workspace' : 'Welcome back'}</h1>
        <p className="login-sub">
          {register ? 'Set up your AI support assistant in minutes.' : 'Sign in to SupportPilot AI'}
        </p>

        {register && (
          <>
            <label className="field"><Building2 size={18} />
              <input placeholder="Business name" value={form.businessName} onChange={set('businessName')} required />
            </label>
            <label className="field"><User size={18} />
              <input placeholder="Your name" value={form.fullName} onChange={set('fullName')} required />
            </label>
          </>
        )}
        <label className="field"><Mail size={18} />
          <input type="email" placeholder="Email" value={form.email} onChange={set('email')} required />
        </label>
        <label className="field"><Lock size={18} />
          <input type="password" placeholder="Password (min 8 characters)" minLength={8}
                 value={form.password} onChange={set('password')} required />
        </label>

        {error && <div className="form-error">{error}</div>}

        <button className="btn-primary" disabled={busy}>
          {busy ? <span className="spinner" /> : <>{register ? 'Create account' : 'Sign in'} <ArrowRight size={18} /></>}
        </button>
        <button type="button" className="btn-ghost" onClick={demo}>
          <Sparkles size={16} /> Try the demo (no backend needed)
        </button>
        <p className="switch">
          {register ? 'Already have an account?' : 'New business?'}{' '}
          <button type="button" onClick={() => { setMode(register ? 'login' : 'register'); setError(''); }}>
            {register ? 'Sign in' : 'Create a workspace'}
          </button>
        </p>
      </form>
    </div>
  );
}