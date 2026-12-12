import { useEffect, useRef, useState } from 'react';
import { Send, CheckCircle2, FileText } from 'lucide-react';
import { api } from './api.js';
import { Robot } from './Landing.jsx';

const SUGGESTIONS = ['What is your refund policy?', 'How long does delivery take?', 'Do you offer cash on delivery?'];

export default function Assistant() {
  const [msgs, setMsgs] = useState([{ text: 'Hello! How can I help you today?' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const conv = useRef(null);
  const body = useRef(null);

  useEffect(() => { body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy]);

  async function send(value) {
    const q = value.trim();
    if (!q || busy) return;
    setText('');
    setMsgs((m) => [...m, { me: true, text: q }]);
    setBusy(true);
    try {
      const res = await api.chat(q, conv.current);
      conv.current = res.conversationId ?? conv.current;
      setMsgs((m) => [...m, { text: res.answer, source: res.sources?.[0], handoff: res.handoff }]);
    } catch (e) {
      setMsgs((m) => [...m, { text: e.message || "Sorry, I couldn't reach the server." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="as reveal">
      <div className="as-intro">
        <h1>Your AI Support Assistant</h1>
        <p>Ask a question the way a customer would and see how it answers.</p>
        <ul>
          <li><CheckCircle2 size={18} /> Answers from your documents</li>
          <li><CheckCircle2 size={18} /> Shows the source</li>
          <li><CheckCircle2 size={18} /> Human handoff</li>
        </ul>
        <Robot />
      </div>

      <div className="card as-chat">
        <div className="as-head"><Robot className="nx-mini" /><div><b>NexaDesk Assistant</b><small>Online</small></div></div>
        <div className="as-body" ref={body} aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`as-msg ${m.me ? 'me' : ''}`}>
              {m.text}
              {m.source && <small><FileText size={13} /> {m.source.filename}, page {m.source.page}</small>}
              {m.handoff && <small>Passed to a human agent</small>}
            </div>
          ))}
          {busy && <div className="as-msg">Typing…</div>}
        </div>
        <div className="as-sugg">
          {SUGGESTIONS.map((s) => <button type="button" key={s} disabled={busy} onClick={() => send(s)}>{s}</button>)}
        </div>
        <form className="as-form" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a message…" maxLength={1000} aria-label="Message" />
          <button className="btn-primary" disabled={busy || !text.trim()} aria-label="Send"><Send size={18} /></button>
        </form>
      </div>
    </div>
  );
}