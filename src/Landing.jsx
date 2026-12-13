import { useCallback, useEffect, useRef, useState } from 'react';
import Intro from './Intro.jsx';
import {
  Bot, UserRound, Inbox, FileText, BarChart3, Users, UploadCloud, MessageSquare, Check, ArrowRight,
} from 'lucide-react';

export function Logo() {
  return (
    <svg className="nx-mark" viewBox="0 0 40 32" aria-hidden="true">
      <path d="M3 29V7q0-6 6-4l22 18V5q0-3 3-3t3 3v20q0 6-6 4L9 11v18q0 3-3 3t-3-3Z" fill="#8b6cff" />
    </svg>
  );
}

export function Robot({ className = '' }) {
  return <img className={`nx-robot ${className}`} src="/robot.png" alt="Friendly support robot at a laptop" width="834" height="846" />;
}

const DEMO = [
  { tab: 'Refund request', q: 'How many days do I have to request a refund?', a: 'You can request a refund within 30 days of receiving your product.', src: 'Refunds', text: 'Customers may request a refund within 30 days of receiving the product.' },
  { tab: 'Cash on delivery', q: 'Do you offer cash on delivery?', a: 'Yes, cash on delivery is available on orders under ₹5,000.', src: 'Payments', text: 'Cash on delivery is available on orders under ₹5,000.' },
  { tab: 'Damaged parcel', q: 'My parcel arrived damaged.', a: "I'm sorry about that. I'm passing you to our support team." },
];

const STEPS = [
  [Users, 'Create your workspace', 'Register your business and sign in.'],
  [UploadCloud, 'Upload your documents', 'Add your policies, FAQs and product details.'],
  [MessageSquare, 'Test the assistant', 'Ask questions and check the answers and sources.'],
  [UserRound, 'Handle the rest', 'Your team picks up the conversations that need a person.'],
];

const FREE = ['50 conversations a month', 'Answers from your documents', 'Human handoff'];
const PRO = ['Higher conversation limits', 'More advanced features'];

function Head({ icon: Icon, title, text }) {
  return (
    <div className="nz-fhead">
      <span className="nz-icon"><Icon size={22} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

// The opening plays once per browser tab, and never for people who turn off motion.
function shouldPlay() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return !sessionStorage.getItem('nx-intro'); } catch { return true; }
}

export default function Landing({ onStart }) {
  const [intro, setIntro] = useState(shouldPlay);
  const root = useRef(null);

  const endIntro = useCallback(() => {
    try { sessionStorage.setItem('nx-intro', '1'); } catch { /* storage blocked */ }
    setIntro(false);
  }, []);

  // reveal each section as it scrolls into view
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const sections = root.current.querySelectorAll('section');
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('fx-in'); io.unobserve(e.target); }
    }), { threshold: 0.12 });
    sections.forEach((el) => { el.classList.add('fx'); io.observe(el); });
    return () => io.disconnect();
  }, []);

  const [pick, setPick] = useState(0);
  const cur = DEMO[pick];

  return (
    <div className={`nx ${intro ? 'nx-wait' : 'nx-go'}`} ref={root}>
      {intro && <Intro onDone={endIntro} />}
      <div className="nx-hero">
        <nav className="nx-wrap nx-nav" aria-label="Main">
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
          <button type="button" className="nx-btn" onClick={onStart}>Get Started →</button>
        </nav>
        <header className="nx-wrap nx-split">
          <div>
            <div className="nx-brand"><Logo /> NexaDesk</div>
            <h1>AI-Powered Customer Support Platform</h1>
            <p>Smart answers. Happier customers.</p>
            <div className="nx-actions">
              <a className="nx-btn" href="#demo">Try Demo →</a>
              <button type="button" className="nx-btn nx-ghost" onClick={onStart}>Admin Login</button>
            </div>
            <ul className="nx-perks">
              <li>Instant AI responses</li><li>Manage tickets easily</li><li>Grow your business</li>
            </ul>
          </div>
          <Robot />
        </header>
      </div>

      <section className="nx-wrap" id="demo">
        <div className="nz-title">
          <h2>Ask it like a customer would</h2>
          <p>Choose a question to see the reply and where it came from.</p>
        </div>
        <div className="nz-stage">
          <div className="nz-list" role="group" aria-label="Sample questions">
            {DEMO.map((d, i) => (
              <button type="button" key={d.tab} aria-pressed={i === pick} onClick={() => setPick(i)}>
                <b>{d.tab}</b><span>{d.q}</span>
              </button>
            ))}
          </div>
          <div className="nz-chat" key={pick} aria-live="polite">
            <div className="nz-chead"><Bot size={22} /> NexaDesk Assistant <small>Sample demo</small></div>
            <div className="nz-msg nz-me">{cur.q}</div>
            <div className="nz-msg">{cur.a}</div>
          </div>
          <div className={`nz-source ${cur.src ? '' : 'nz-alert'}`}>
            {cur.src ? (
              <>
                <FileText size={26} />
                <b>store-policy.pdf</b>
                <small>Section: {cur.src}</small>
                <p><mark>{cur.text}</mark></p>
              </>
            ) : (
              <>
                <UserRound size={26} />
                <b>Sent to your team</b>
                <small>Needs a person</small>
                <p>The conversation is waiting in the ticket inbox.</p>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="nx-wrap" id="features">
        <div className="nz-title"><h2>Everything your support desk needs</h2></div>
        <div className="nz-bento">
          <article className="nz-card nz-w4 nz-deep">
            <Head icon={Bot} title="Instant AI answers" text="Replies to repeat questions using the documents you upload." />
            <div className="nz-art nz-bubbles"><span>Where is my order?</span><span>Here is what our delivery policy says.</span></div>
          </article>
          <article className="nz-card nz-w2">
            <Head icon={UserRound} title="Human handoff" text="Questions the assistant cannot answer go to your team." />
            <div className="nz-art nz-pill">Needs Human</div>
          </article>
          <article className="nz-card nz-w2">
            <Head icon={Inbox} title="Ticket inbox" text="See open conversations and reply from one place." />
            <ul className="nz-art nz-rows"><li><i>S</i>Refund after 20 days?</li><li><i>R</i>Delivery time?</li></ul>
          </article>
          <article className="nz-card nz-w2">
            <Head icon={FileText} title="Knowledge base" text="Upload PDF, TXT or Markdown files and check what was read." />
            <div className="nz-art nz-files"><span>PDF</span><span>TXT</span><span>MD</span></div>
          </article>
          <article className="nz-card nz-w2">
            <Head icon={BarChart3} title="Analytics" text="Follow total queries, AI-answered share and response time." />
            <div className="nz-art nz-bars" aria-hidden="true">{[35, 55, 45, 70, 60, 90].map((h) => <span key={h} style={{ height: `${h}%` }} />)}</div>
          </article>
          <article className="nz-card nz-w6 nz-team">
            <Head icon={Users} title="Team roles" text="Owners manage the workspace and agents handle tickets." />
            <div className="nz-art nz-roles"><span><i>O</i>Owner</span><span><i>A</i>Agent</span></div>
          </article>
        </div>
      </section>

      <section className="nx-wrap" id="how">
        <div className="nz-title"><h2>Start in four steps</h2></div>
        <ol className="nz-line">
          {STEPS.map(([Icon, t, d], i) => (
            <li key={t}>
              <span className="nz-node"><Icon size={26} /></span>
              <div><small>Step {i + 1}</small><h3>{t}</h3><p>{d}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="nx-wrap" id="pricing">
        <div className="nz-title"><h2>Simple pricing</h2><p>Start free and see how it works with your own documents.</p></div>
        <div className="nz-plans">
          <article className="nz-plan nz-main">
            <h3>Free</h3>
            <div className="nz-price">₹0 <span>/ month</span></div>
            <ul>{FREE.map((f) => <li key={f}><Check size={18} />{f}</li>)}</ul>
            <button type="button" className="nx-btn nx-white" onClick={onStart}>Start free <ArrowRight size={16} /></button>
          </article>
          <article className="nz-plan">
            <h3>Pro</h3>
            <div className="nz-price">Coming soon</div>
            <ul>{PRO.map((f) => <li key={f}><Check size={18} />{f}</li>)}</ul>
            <span className="nz-wait">Not available yet</span>
          </article>
        </div>
      </section>

      <section className="nx-wrap">
        <div className="nz-end">
          <div>
            <h2>Ready when your customers are</h2>
            <p>Upload your first document and test the answers yourself.</p>
            <button type="button" className="nx-btn nx-white" onClick={onStart}>Create your workspace <ArrowRight size={16} /></button>
          </div>
          <Robot />
        </div>
      </section>

      <footer className="nx-wrap nx-foot">
        <span>© 2026 NexaDesk</span>
        <button type="button" className="nx-replay" onClick={() => { window.scrollTo(0, 0); setIntro(true); }}>Replay intro</button>
      </footer>
    </div>
  );
}