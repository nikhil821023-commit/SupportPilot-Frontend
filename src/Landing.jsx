import { useState } from 'react';

const DEMO = [
  { q: 'Can I get my money back?', line: 0, a: 'Yes. You can ask for a refund within 30 days of delivery.' },
  { q: 'When will my order arrive?', line: 1, a: 'Orders usually arrive in 3 to 5 working days.' },
  { q: 'Can I pay cash on delivery?', line: 2, a: 'Yes, cash on delivery is available on orders under ₹5,000.' },
  { q: 'My parcel arrived broken', line: null, a: "I'm sorry about that. This isn't covered in our policy, so I'm passing you to our support team." },
];

const POLICY = [
  ['Refunds', 'You may request a refund within 30 days of delivery.'],
  ['Delivery', 'Orders usually arrive in 3 to 5 working days.'],
  ['Payment', 'Cash on delivery is available on orders under ₹5,000.'],
];

// Illustrative scores that show how the minimum-match rule works
const CHECKS = [
  { q: 'How long do refunds take to request?', score: 86 },
  { q: 'Is delivery possible this week?', score: 68 },
  { q: 'Do you repair old furniture?', score: 21 },
];
const MINIMUM = 55;

const NEVER = [
  ['Send a weak match as an answer', 'Below the minimum match, the question goes to your team.'],
  ['Borrow another business\'s files', 'Each workspace answers from its own knowledge base.'],
  ['Keep using a deleted document', 'Delete it and it is removed from what the assistant searches.'],
  ['Hide where an answer came from', 'Replies can point to the document they used.'],
];

const STEPS = [
  ['Register your business', 'Create an account and a workspace for your team.'],
  ['Upload your documents', 'Add your FAQs, product details and policies.'],
  ['We prepare the knowledge', 'The text is extracted, split into sections and indexed for search.'],
  ['Customers ask', 'The assistant finds the relevant sections and writes a reply from them.'],
  ['People take over', 'When it cannot answer confidently, your support team gets the conversation.'],
];

const AUDIENCE = [
  ['Online stores', 'Order, refund and exchange questions'],
  ['Institutes', 'Admission and course queries'],
  ['Travel agencies', 'Booking and cancellation questions'],
  ['SaaS companies', 'Repeated technical questions'],
  ['Small businesses', 'Too few people to answer every message'],
];

const FAQ = [
  ['Does this replace my support team?', 'No. It handles repetitive questions so your team can spend time on the problems that need them.'],
  ['What happens if the answer is not in my documents?', 'The conversation is passed to a person instead of being answered with a guess.'],
  ['Do I need technical skills?', 'No. You set up the assistant by uploading documents and testing its answers.'],
  ['Which files can I upload?', 'PDF, TXT and Markdown. PDFs need to contain real text, so scanned pages will not work.'],
];

export default function Landing({ onStart }) {
  const [pick, setPick] = useState(0);
  const cur = DEMO[pick];
  const [check, setCheck] = useState(0);
  const { score } = CHECKS[check];
  const passes = score >= MINIMUM;

  return (
    <div className="ld">
      <div className="ld-hero">
        <nav className="ld-wrap ld-nav" aria-label="Main">
          <a className="ld-logo" href="#top">SupportPilot<span>AI</span></a>
          <a className="ld-jump" href="#how">How it works</a>
          <a className="ld-jump" href="#who">Who it's for</a>
          <a className="ld-jump" href="#pricing">Pricing</a>
          <button type="button" className="ld-text" onClick={onStart}>Log in</button>
          <button type="button" className="ld-btn ld-sun" onClick={onStart}>Get started</button>
        </nav>

        <header className="ld-wrap ld-head" id="top">
          <h1>Answers straight from your own documents</h1>
          <p>SupportPilot AI replies to your customers' repeat questions using your policies and product information, and brings in your team when it can't.</p>
          <div className="ld-actions">
            <button type="button" className="ld-btn ld-sun" onClick={onStart}>Start for free</button>
            <a className="ld-btn ld-line" href="#how">See how it works</a>
          </div>
          <ul className="ld-proof">
            <li>Shows its source</li>
            <li>Hands over when unsure</li>
            <li>Free for 50 conversations a month</li>
          </ul>
        </header>

        <div className="ld-wrap ld-demo">
          <div className="ld-paper">
            <div className="ld-file">store-policy.pdf</div>
            {POLICY.map(([title, text], i) => (
              <div key={title}>
                <h4>{title}</h4>
                <p><span className={cur.line === i ? 'ld-hit' : ''}>{text}</span></p>
              </div>
            ))}
          </div>

          <div className="ld-talk">
            <p className="ld-hint">Pick a customer question</p>
            <div className="ld-picks">
              {DEMO.map((d, i) => (
                <button type="button" key={d.q} aria-pressed={i === pick} onClick={() => setPick(i)}>{d.q}</button>
              ))}
            </div>
            <div className="ld-thread" key={pick} aria-live="polite">
              <div className="ld-ask">{cur.q}</div>
              <div className={`ld-reply ${cur.line === null ? 'ld-human' : ''}`}>
                {cur.a}
                <small>{cur.line === null ? 'Sent to your team' : `From store-policy.pdf, ${POLICY[cur.line][0]}`}</small>
              </div>
            </div>
            <p className="ld-hint">Sample store and policy, for illustration.</p>
          </div>
        </div>
      </div>

      <section className="ld-wrap ld-same">
        <div>
          <h2>Different words, same question</h2>
          <p>Keyword chatbots stumble when customers phrase things their own way. SupportPilot AI searches by meaning, so these can all lead to your refund policy.</p>
        </div>
        <div className="ld-merge">
          <ul>
            <li>"Can I get my money back?"</li>
            <li>"How do I receive a refund?"</li>
            <li>"I don't want this any more. Can I return it?"</li>
          </ul>
          <div className="ld-one">One answer, from your refund policy</div>
        </div>
      </section>

      <section className="ld-wrap ld-sure">
        <div>
          <h2>It knows when to stop</h2>
          <p>Every question is matched against your documents. Only a strong enough match gets an AI answer. Try one.</p>
          <div className="ld-checks">
            {CHECKS.map((c, i) => (
              <button type="button" key={c.q} aria-pressed={i === check} onClick={() => setCheck(i)}>{c.q}</button>
            ))}
          </div>
        </div>
        <div className="ld-gauge" aria-live="polite">
          <div className="ld-score">{score}%<span>match with your documents</span></div>
          <div className="ld-meter">
            <span className={passes ? '' : 'ld-weak'} style={{ width: `${score}%` }} />
            <i style={{ left: `${MINIMUM}%` }} />
          </div>
          <small style={{ marginLeft: `${MINIMUM}%` }}>Minimum to answer</small>
          <div className={`ld-verdict ${passes ? 'ld-yes' : 'ld-no'}`}>
            {passes ? 'The assistant answers' : 'A person takes over'}
          </div>
          <p className="ld-fine">Example figures for illustration.</p>
        </div>
      </section>

      <section className="ld-wrap">
        <h2>What it is built not to do</h2>
        <ul className="ld-never">
          {NEVER.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}
        </ul>
        <p className="ld-honest">AI can still get things wrong. Test your assistant with real questions before customers use it, and review its conversations.</p>
      </section>

      <section className="ld-band" id="how">
        <div className="ld-wrap">
          <h2>From a folder of files to a working assistant</h2>
          <ol className="ld-steps">
            {STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="ld-wrap ld-control">
        <h2>You stay in control</h2>
        <div className="ld-bento">
          <div className="ld-tile ld-wide ld-violet">
            <h3>A person when it matters</h3>
            <p>Unresolved questions are flagged for your team, with the conversation history attached. Agents see only the tickets they need to handle.</p>
          </div>
          <div className="ld-tile">
            <h3>See what's happening</h3>
            <p>Track queries, the share answered by AI and response time.</p>
          </div>
          <div className="ld-tile">
            <h3>Test before customers do</h3>
            <p>Try questions and check which sections the AI finds.</p>
          </div>
          <div className="ld-tile ld-wide ld-yellow">
            <h3>Your knowledge stays yours</h3>
            <p>Each business has its own workspace and knowledge base. Delete a document and the assistant stops using it.</p>
          </div>
        </div>
      </section>

      <section className="ld-wrap" id="who">
        <h2>Built for teams buried in repeat questions</h2>
        <ul className="ld-who">
          {AUDIENCE.map(([n, p]) => <li key={n}><b>{n}</b><span>{p}</span></li>)}
        </ul>
      </section>

      <section className="ld-wrap" id="pricing">
        <h2>Start small</h2>
        <div className="ld-plans">
          <div className="ld-tile">
            <h3>Free</h3>
            <p>50 conversations a month, with your own documents.</p>
            <button type="button" className="ld-btn" onClick={onStart}>Start for free</button>
          </div>
          <div className="ld-tile ld-dark">
            <h3>Pro</h3>
            <p>Higher limits and advanced features. Paid billing is coming later.</p>
            <span className="ld-soon">Coming soon</span>
          </div>
        </div>
      </section>

      <section className="ld-wrap ld-faq">
        <h2>Questions you might have</h2>
        <div>
          {FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <section className="ld-wrap">
        <div className="ld-end">
          <h2>Give your team their time back</h2>
          <button type="button" className="ld-btn ld-sun" onClick={onStart}>Create your workspace</button>
        </div>
      </section>

      <footer className="ld-wrap ld-foot">
        <span>© 2026 SupportPilot AI</span>
        <span>Smart support. Happier customers.</span>
      </footer>
    </div>
  );
}