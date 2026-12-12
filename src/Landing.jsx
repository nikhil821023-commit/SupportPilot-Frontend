import { useState } from 'react';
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
  return (
    <svg className={`nx-robot ${className}`} viewBox="0 0 360 320" role="img" aria-label="Friendly support robot at a laptop">
      <ellipse cx="180" cy="296" rx="165" ry="18" fill="#7c5cff" opacity=".35" />
      <g className="nx-float">
        <rect x="14" y="62" width="70" height="46" rx="14" fill="#c9bcff" />
        <path d="M28 78h42M28 92h28" stroke="#4a32d4" strokeWidth="6" strokeLinecap="round" />
        <rect x="288" y="28" width="58" height="38" rx="12" fill="#e58bff" />
        <circle cx="304" cy="47" r="4" fill="#fff" /><circle cx="317" cy="47" r="4" fill="#fff" /><circle cx="330" cy="47" r="4" fill="#fff" />
      </g>
      <path d="M120 180q60-30 120 0l14 90H106Z" fill="#eef0ff" />
      <path d="M128 76q52-30 104 0" stroke="#7c5cff" strokeWidth="12" fill="none" />
      <rect x="112" y="68" width="136" height="104" rx="48" fill="#fff" />
      <rect x="128" y="88" width="104" height="66" rx="30" fill="#14104a" />
      <path d="M150 118q10-14 20 0M192 118q10-14 20 0M168 134q12 10 24 0" stroke="#5ee7ff" strokeWidth="6" fill="none" strokeLinecap="round" />
      <rect x="100" y="100" width="20" height="44" rx="10" fill="#7c5cff" />
      <rect x="240" y="100" width="20" height="44" rx="10" fill="#7c5cff" />
      <path d="M180 68V46" stroke="#fff" strokeWidth="6" /><circle cx="180" cy="40" r="9" fill="#5ee7ff" />
      <path d="M92 206h150l18 76H110Z" fill="#2a2370" />
      <circle cx="176" cy="244" r="16" fill="#8b6cff" />
      <rect x="76" y="280" width="210" height="12" rx="6" fill="#4a3fb0" />
    </svg>
  );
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

export default function Landing({ onStart }) {
  const [pick, setPick] = useState(0);
  const cur = DEMO[pick];

  return (
    <div className="nx">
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

      <footer className="nx-wrap nx-foot">© 2026 NexaDesk</footer>
    </div>
  );
}