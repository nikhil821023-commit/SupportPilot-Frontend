import { useEffect, useState } from 'react';
import { Logo } from './Landing.jsx';

const LENGTH = 8400;   // length of the opening in milliseconds
const EXIT = 900;

export default function Intro({ onDone }) {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const end = setTimeout(() => setLeaving(true), LENGTH);
    const esc = (e) => { if (e.key === 'Escape') setLeaving(true); };
    window.addEventListener('keydown', esc);
    return () => {
      clearTimeout(end);
      window.removeEventListener('keydown', esc);
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (!leaving) return undefined;
    const t = setTimeout(onDone, EXIT);
    return () => clearTimeout(t);
  }, [leaving, onDone]);

  return (
    <div className={`film ${leaving ? 'film-out' : ''}`} role="dialog" aria-label="Opening animation">
      <div className="film-bar film-top" />
      <div className="film-bar film-bottom" />

      <div className="film-stage">
        <p className="film-scene" style={{ '--at': '.3s', '--for': '1.7s' }}>11:47 PM</p>
        <div className="film-scene" style={{ '--at': '2s', '--for': '2.1s' }}>
          <span className="film-bubble">Can I still get a refund?</span>
          <small>A customer is waiting.</small>
        </div>
        <p className="film-scene" style={{ '--at': '4.1s', '--for': '1.3s' }}>Your team has gone home.</p>
        <p className="film-scene" style={{ '--at': '5.4s', '--for': '1.3s' }}>Your documents haven't.</p>
        <div className="film-title">
          <div className="film-logo"><Logo /><span>NexaDesk</span></div>
          <small>Smart answers. Happier customers.</small>
        </div>
      </div>

      <div className="film-grain" />
      <div className="film-progress" />
      <button type="button" className="film-skip" onClick={() => setLeaving(true)}>Skip intro</button>
    </div>
  );
}