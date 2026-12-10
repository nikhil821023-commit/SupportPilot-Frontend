import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, BookOpen, CheckCircle2, Clock, Eye, FileText, Layers, Loader2, RefreshCw,
  Search, Sparkles, Trash2, Upload, X,
} from 'lucide-react';
import { api } from './api.js';
import { useCountUp, useLoad, timeAgo } from './hooks.js';
import {
  MAX_UPLOAD_BYTES, fileKind, fmtBytes, friendlyDocError, highlight, isGarbled, matchPct,
  splitDuplicates, validateFile,
} from './lib.js';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'READY', label: 'Ready' },
  { id: 'PROCESSING', label: 'Processing' },
  { id: 'FAILED', label: 'Failed' },
];
const SUGGESTIONS = ['What is your refund policy?', 'How long does delivery take?', 'Do you offer cash on delivery?'];

const groupOf = (s) => (s === 'READY' ? 'READY' : s === 'FAILED' ? 'FAILED' : 'PROCESSING');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);

/* ================================================================== page */

export default function Knowledge({ notify }) {
  const docs = useLoad(() => api.documents(), []);
  const usage = useLoad(() => api.usage(), []);
  const cfg = useLoad(() => api.knowledgeConfig().catch(() => null), []);

  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(null);       // { done, total, name }
  const [errors, setErrors] = useState([]);
  const [dupAsk, setDupAsk] = useState(null);             // { fresh, dups, bad }
  const [viewing, setViewing] = useState(null);
  const [leaving, setLeaving] = useState(() => new Set());
  const [gone, setGone] = useState(() => new Set());
  const [busyId, setBusyId] = useState(null);

  const list = useMemo(() => (docs.data ?? []).filter((d) => !gone.has(d.id)), [docs.data, gone]);
  const counts = useMemo(() => {
    const c = { ALL: list.length, READY: 0, PROCESSING: 0, FAILED: 0 };
    for (const d of list) c[groupOf(d.status)]++;
    return c;
  }, [list]);
  const sections = useMemo(
    () => list.reduce((n, d) => n + (d.status === 'READY' ? d.chunkCount : 0), 0), [list]);
  const needle = query.trim().toLowerCase();
  const shown = list.filter((d) =>
    (filter === 'ALL' || groupOf(d.status) === filter) && d.filename.toLowerCase().includes(needle));

  const limit = usage.data?.documentsLimit ?? null;
  const used = usage.data?.documentsUsed ?? list.length;
  const remaining = limit == null ? null : Math.max(0, limit - used);
  const threshold = cfg.data?.minScore ?? null;

  // poll while something is being processed
  const processing = counts.PROCESSING > 0;
  useEffect(() => {
    if (!processing) return undefined;
    const t = setInterval(docs.reload, 2000);
    return () => clearInterval(t);
  }, [processing, docs.reload]);

  // tell the user when processing finishes
  const prev = useRef(null);
  useEffect(() => {
    if (!docs.data) return;
    const now = Object.fromEntries(docs.data.map((d) => [d.id, d.status]));
    if (prev.current) {
      const ready = [];
      const failed = [];
      for (const d of docs.data) {
        const was = prev.current[d.id];
        if (was && was !== d.status) {
          if (d.status === 'READY') ready.push(d);
          else if (d.status === 'FAILED') failed.push(d);
        }
      }
      if (ready.length === 1 && !failed.length) {
        notify(`${ready[0].filename} is ready (${plural(ready[0].chunkCount, 'section')})`);
      } else if (ready.length || failed.length) {
        const bits = [];
        if (ready.length) bits.push(`${plural(ready.length, 'document')} ready`);
        if (failed.length) bits.push(`${failed.length} failed`);
        notify(bits.join(', '));
      }
    }
    prev.current = now;
  }, [docs.data, notify]);

  // dropping a file outside the drop zone would make the browser open it and leave the app
  useEffect(() => {
    const stop = (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); };
    window.addEventListener('dragover', stop);
    window.addEventListener('drop', stop);
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop); };
  }, []);

  /* ---- uploading ---- */
  const startUpload = useCallback(async (files, prior = []) => {
    const errs = [...prior];
    let queue = files;
    if (remaining != null && queue.length > remaining) {
      queue.slice(remaining).forEach((f) => errs.push({ name: f.name, message: 'Skipped: your plan document limit is reached' }));
      queue = queue.slice(0, remaining);
    }
    let ok = 0;
    for (let i = 0; i < queue.length; i++) {
      setUploading({ done: i, total: queue.length, name: queue[i].name });
      try {
        await api.upload(queue[i]);
        ok++;
      } catch (e) {
        errs.push({ name: queue[i].name, message: e.message || 'Upload failed' });
        if (e.status === 402) {
          queue.slice(i + 1).forEach((f) => errs.push({ name: f.name, message: 'Skipped: your plan document limit is reached' }));
          break;
        }
      }
    }
    setUploading(null);
    setErrors(errs);
    if (ok) notify(ok === 1 ? 'Uploaded. Processing has started.' : `Uploaded ${ok} documents. Processing has started.`);
    docs.reload();
    usage.reload();
  }, [remaining, notify, docs.reload, usage.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  function onFiles(fileList) {
    if (uploading) return;
    const files = Array.from(fileList ?? []);
    if (!files.length) return;
    const bad = [];
    const good = [];
    for (const f of files) {
      const err = validateFile(f);
      if (err) bad.push({ name: f.name, message: err });
      else good.push(f);
    }
    setErrors(bad);
    if (!good.length) return;
    const { fresh, dups } = splitDuplicates(good, list.map((d) => d.filename));
    if (dups.length) { setDupAsk({ fresh, dups, bad }); return; }
    startUpload(fresh, bad);
  }

  /* ---- row actions ---- */
  async function remove(d) {
    setBusyId(d.id);
    try {
      await api.deleteDocument(d.id);
      notify(`Deleted ${d.filename}`);
      setLeaving((s) => new Set(s).add(d.id));
      setViewing((v) => (v?.id === d.id ? null : v));
      setTimeout(() => {
        setGone((s) => new Set(s).add(d.id));
        setLeaving((s) => { const n = new Set(s); n.delete(d.id); return n; });
        docs.reload();
        usage.reload();
      }, 420);
    } catch (e) {
      notify(e.message || 'Could not delete');
    } finally {
      setBusyId(null);
    }
  }

  async function reprocess(d) {
    setBusyId(d.id);
    try {
      await api.reprocessDocument(d.id);
      notify(`Reprocessing ${d.filename}…`);
      docs.reload();
    } catch (e) {
      notify(e.message || 'Could not reprocess');
    } finally {
      setBusyId(null);
    }
  }

  const closeViewer = useCallback(() => setViewing(null), []);
  const loading = docs.initial;

  return (
    <div className="kn">
      <div className="page-head reveal">
        <div>
          <h1>Knowledge Base</h1>
          <p>The documents your AI assistant learns from. Keep them current and it stays accurate.</p>
        </div>
      </div>

      <section className="kn-stats">
        <MiniStat index={1} icon={FileText} tone="purple" label="Documents" value={counts.ALL} loading={loading} />
        <MiniStat index={2} icon={CheckCircle2} tone="green" label="Ready" value={counts.READY} loading={loading} />
        <MiniStat index={3} icon={Layers} tone="blue" label="Searchable sections" value={sections} loading={loading} />
        <MiniStat index={4} icon={Clock} tone="orange" label="Processing" value={counts.PROCESSING} loading={loading} />
      </section>

      <UploadZone onFiles={onFiles} uploading={uploading}
                  blocked={remaining === 0 ? "Your plan's document limit is reached. Delete a document to add another." : ''}
                  used={used} limit={limit} />

      {dupAsk && (
        <div className="kn-alert warn reveal">
          <AlertTriangle size={20} />
          <div>
            <b>{plural(dupAsk.dups.length, 'file')} already {dupAsk.dups.length === 1 ? 'exists' : 'exist'}</b>
            <p>{dupAsk.dups.map((f) => f.name).join(', ')}. Two versions of the same document can make the AI contradict itself.</p>
            <div className="kn-alert-actions">
              <button className="btn-soft" onClick={() => { const a = dupAsk; setDupAsk(null); startUpload([...a.fresh, ...a.dups], a.bad); }}>Upload anyway</button>
              {dupAsk.fresh.length > 0 && (
                <button className="btn-soft" onClick={() => { const a = dupAsk; setDupAsk(null); startUpload(a.fresh, a.bad); }}>Skip duplicates</button>
              )}
              <button className="btn-soft" onClick={() => setDupAsk(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {errors.length > 0 && (
        <div className="kn-alert bad reveal" role="alert">
          <AlertTriangle size={20} />
          <div>
            <b>{plural(errors.length, 'file')} could not be uploaded</b>
            <ul>{errors.map((e, i) => <li key={i}><strong>{e.name}</strong>: {e.message}</li>)}</ul>
          </div>
          <button className="icon-btn" onClick={() => setErrors([])} aria-label="Dismiss"><X size={18} /></button>
        </div>
      )}

      <div className="kn-main">
        <div className="card kn-docs reveal" style={{ '--d': 6 }}>
          <div className="card-head">
            <h3><BookOpen size={22} className="ic-blue" /> Documents</h3>
            <label className="kn-search">
              <Search size={16} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search documents"
                     aria-label="Search documents" />
            </label>
          </div>
          <div className="kn-filters" role="tablist">
            {FILTERS.map((f) => (
              <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''}
                      onClick={() => setFilter(f.id)}>
                {f.label}{counts[f.id] > 0 && f.id !== 'ALL' ? <em>{counts[f.id]}</em> : null}
              </button>
            ))}
          </div>

          <div className="kn-list">
            {docs.error && !docs.data && <div className="error-banner">Could not load documents: {docs.error.message}</div>}
            {loading && [0, 1, 2].map((i) => <div key={i} className="skeleton sk-doc" />)}
            {!loading && !docs.error && list.length === 0 && (
              <div className="kn-empty">
                <div className="ph-icon"><BookOpen size={38} /></div>
                <h4>Teach your assistant</h4>
                <p>Upload your return policy, delivery information and FAQs. The assistant answers only from what you upload.</p>
              </div>
            )}
            {!loading && list.length > 0 && shown.length === 0 && (
              <div className="empty">No documents match.</div>
            )}
            {shown.map((d, i) => (
              <DocRow key={d.id} d={d} index={i} leaving={leaving.has(d.id)} busy={busyId === d.id}
                      onView={() => setViewing(d)} onReprocess={() => reprocess(d)} onDelete={() => remove(d)} />
            ))}
          </div>
        </div>

        <TestPanel threshold={threshold} readyCount={counts.READY} />
      </div>

      {viewing && <ChunkDrawer doc={viewing} onClose={closeViewer} />}
    </div>
  );
}

/* ============================================================= small pieces */

function MiniStat({ index, icon: Icon, tone, label, value, loading }) {
  const v = useCountUp(value ?? 0, 900);
  return (
    <div className="card kn-stat reveal" style={{ '--d': index }}>
      <div className={`stat-icon ${tone}`}><Icon size={24} /></div>
      <div>
        {loading ? <div className="skeleton sk-num" /> : <div className="stat-value">{Math.round(v).toLocaleString('en-IN')}</div>}
        <div className="stat-label">{label}</div>
      </div>
    </div>
  );
}

function UploadZone({ onFiles, uploading, blocked, used, limit }) {
  const inputRef = useRef(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const disabled = !!uploading || !!blocked;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  const open = () => { if (!disabled) inputRef.current?.click(); };

  return (
    <>
      <div
        className={`kn-zone reveal ${over ? 'over' : ''} ${disabled ? 'disabled' : ''}`} style={{ '--d': 5 }}
        role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled}
        aria-label="Upload documents. Click, or drop files here."
        onClick={open}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}
        onDragEnter={(e) => { e.preventDefault(); if (!disabled) { depth.current++; setOver(true); } }}
        onDragOver={(e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; }}
        onDragLeave={() => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); }}
        onDrop={(e) => { e.preventDefault(); depth.current = 0; setOver(false); if (!disabled) onFiles(e.dataTransfer.files); }}
      >
        <div className="kn-zone-icon">{uploading ? <Loader2 size={30} className="spin" /> : <Upload size={30} />}</div>
        <div className="kn-zone-text">
          {uploading ? (
            <>
              <h3>Uploading {uploading.name}</h3>
              <p>File {uploading.done + 1} of {uploading.total}</p>
              <div className="kn-upbar"><span style={{ '--w': `${Math.max(8, ((uploading.done + 0.5) / uploading.total) * 100)}%` }} /></div>
            </>
          ) : blocked ? (
            <><h3>Document limit reached</h3><p>{blocked}</p></>
          ) : (
            <>
              <h3>{over ? 'Drop to upload' : 'Drop files here, or click to browse'}</h3>
              <p>PDF, TXT or Markdown, up to {fmtBytes(MAX_UPLOAD_BYTES)} each. Text-based PDFs only (not scans).</p>
            </>
          )}
        </div>
        {limit != null && (
          <div className="kn-quota">
            <div className="kn-meter" style={{ '--w': `${pct}%` }}><span /></div>
            <small>{used} of {limit} documents used</small>
          </div>
        )}
      </div>
      <input ref={inputRef} type="file" hidden multiple accept=".pdf,.txt,.md"
             onClick={(e) => e.stopPropagation()}
             onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ''; onFiles(files); }} />
    </>
  );
}

function StatusPill({ status }) {
  if (status === 'READY') return <b className="chip green kn-pill"><CheckCircle2 size={14} /> Ready</b>;
  if (status === 'FAILED') return <b className="chip red kn-pill"><AlertTriangle size={14} /> Failed</b>;
  if (status === 'UPLOADED') return <b className="chip blue kn-pill"><Clock size={14} /> Queued</b>;
  return <b className="chip orange kn-pill"><Loader2 size={14} className="spin" /> Processing</b>;
}

function DocRow({ d, index, leaving, busy, onView, onReprocess, onDelete }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return undefined;
    const t = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(t);
  }, [confirm]);

  const kind = fileKind(d.filename) ?? 'txt';
  const working = d.status === 'UPLOADED' || d.status === 'PROCESSING';
  const err = d.status === 'FAILED' ? friendlyDocError(d.errorMessage) : null;

  return (
    <div className={`kn-row ${leaving ? 'leaving' : ''}`} style={{ '--d': Math.min(index, 8) }}>
      <div className="kn-row-main">
        <div className={`kn-ficon ${kind}`}><FileText size={21} /><em>{kind}</em></div>
        <div className="kn-info">
          <b className="kn-name" title={d.filename}>{d.filename}</b>
          <span className="kn-meta">
            {fmtBytes(d.sizeBytes)} · {timeAgo(d.createdAt)}
            {d.status === 'READY' ? ` · ${plural(d.chunkCount, 'section')}` : ''}
          </span>
        </div>
        <StatusPill status={d.status} />
        {confirm ? (
          <div className="kn-confirm">
            <span>Delete this and forget what it taught the AI?</span>
            <button className="btn-soft btn-danger" onClick={onDelete} disabled={busy}>Delete</button>
            <button className="btn-soft" onClick={() => setConfirm(false)}>Keep</button>
          </div>
        ) : (
          <div className="kn-actions">
            <button className="icon-btn" onClick={onView} disabled={d.status !== 'READY'}
                    aria-label={`View sections of ${d.filename}`}
                    title={d.status === 'READY' ? 'View sections' : 'Sections appear when the document is ready'}>
              <Eye size={19} />
            </button>
            {d.status === 'FAILED' && (
              <button className="icon-btn" onClick={onReprocess} disabled={busy} aria-label="Reprocess" title="Try again">
                <RefreshCw size={19} />
              </button>
            )}
            <button className="icon-btn" onClick={() => setConfirm(true)} disabled={busy}
                    aria-label={`Delete ${d.filename}`} title="Delete">
              <Trash2 size={19} />
            </button>
          </div>
        )}
      </div>

      {working && (
        <div className="kn-pipe" role="status">
          <div className="kn-bar"><span /></div>
          <small>{d.status === 'UPLOADED' ? 'Waiting in the queue…' : 'Reading, splitting and indexing…'}</small>
        </div>
      )}
      {err && (
        <div className="kn-fail">
          <AlertTriangle size={17} />
          <div><b>{err.title}</b><p>{err.hint}</p></div>
        </div>
      )}
    </div>
  );
}

function Hl({ text, query }) {
  return highlight(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>));
}

/* ======================================================= sections viewer */

const PAGE = 20;

function ChunkDrawer({ doc, onClose }) {
  const [chunks, setChunks] = useState([]);
  const [state, setState] = useState({ loading: true, error: null, done: false });
  const [find, setFind] = useState('');
  const ver = useRef(0);
  const closeRef = useRef(null);

  const load = useCallback(async (offset, v) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const rows = await api.documentChunks(doc.id, PAGE, offset);
      if (v !== ver.current) return;
      setChunks((prev) => (offset === 0 ? rows : [...prev, ...rows]));
      setState({ loading: false, error: null, done: rows.length < PAGE });
    } catch (e) {
      if (v === ver.current) setState((s) => ({ ...s, loading: false, error: e }));
    }
  }, [doc.id]);

  useEffect(() => {
    ver.current += 1;
    setChunks([]);
    setState({ loading: true, error: null, done: false });
    load(0, ver.current);
  }, [load]);

  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [onClose]);

  const needle = find.trim().toLowerCase();
  const shown = needle ? chunks.filter((c) => c.content.toLowerCase().includes(needle)) : chunks;
  const garbled = chunks.some((c) => isGarbled(c.content));

  return (
    <>
      <div className="kn-overlay" onClick={onClose} />
      <aside className="kn-drawer" role="dialog" aria-modal="true" aria-label={`Sections of ${doc.filename}`}>
        <header className="kn-dh">
          <div className="kn-dtitle">
            <h3 title={doc.filename}>{doc.filename}</h3>
            <span>{plural(doc.chunkCount, 'section')} · {fmtBytes(doc.sizeBytes)}</span>
          </div>
          <button ref={closeRef} className="icon-btn" onClick={onClose} aria-label="Close"><X size={22} /></button>
        </header>

        <div className="kn-dinfo">
          These are the exact pieces of text the AI can use to answer. If they look wrong or cut off,
          the document was not read correctly.
        </div>
        {garbled && (
          <div className="kn-alert bad kn-dwarn">
            <AlertTriangle size={20} />
            <div>
              <b>Some text looks garbled</b>
              <p>Some Hindi and Bengali PDFs use fonts that cannot be read as text. Try exporting the file again, or upload it as a .txt file.</p>
            </div>
          </div>
        )}

        <label className="kn-search kn-dfind">
          <Search size={16} />
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find in loaded sections"
                 aria-label="Find in sections" />
        </label>

        <div className="kn-dbody">
          {state.error && <div className="error-banner">Could not load sections: {state.error.message}</div>}
          {shown.map((c, i) => <ChunkCard key={c.id} c={c} find={find} index={i % PAGE} />)}
          {state.loading && [0, 1, 2].map((i) => <div key={i} className="skeleton sk-chunk" />)}
          {!state.loading && !state.error && chunks.length === 0 && <div className="empty">No sections yet.</div>}
          {!state.loading && chunks.length > 0 && shown.length === 0 && (
            <div className="empty">No loaded section contains “{find.trim()}”.{!state.done && ' Load more to search further.'}</div>
          )}
        </div>

        <footer className="kn-dfoot">
          <small>Showing {chunks.length} of {doc.chunkCount}</small>
          {!state.done && (
            <button className="btn-soft" onClick={() => load(chunks.length, ver.current)} disabled={state.loading}>
              {state.loading ? <span className="spinner dark" /> : 'Load more'}
            </button>
          )}
        </footer>
      </aside>
    </>
  );
}

function ChunkCard({ c, find, index }) {
  const [open, setOpen] = useState(false);
  const long = c.content.length > 380;
  return (
    <article className="kn-chunk" style={{ '--d': index }}>
      <div className="kn-chunk-head">
        <b>Section {c.chunkIndex + 1}</b>
        <span>Page {c.pageNumber} · {c.content.length.toLocaleString('en-IN')} characters</span>
      </div>
      <p className={long && !open ? 'clamp' : ''}><Hl text={c.content} query={find} /></p>
      {long && <button className="link" onClick={() => setOpen((o) => !o)}>{open ? 'Show less' : 'Show more'}</button>}
    </article>
  );
}

/* ======================================================== test panel */

function TestPanel({ threshold, readyCount }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);       // { query, hits } or { query, error }
  const [busy, setBusy] = useState(false);
  const run = useRef(0);

  async function ask(text) {
    const query = text.trim();
    if (!query || !readyCount) return;
    const mine = ++run.current;
    setBusy(true);
    try {
      const hits = await api.searchKnowledge(query, 5);
      if (mine === run.current) setRes({ query, hits });
    } catch (e) {
      if (mine === run.current) setRes({ query, error: e.message || 'Search failed' });
    } finally {
      if (mine === run.current) setBusy(false);
    }
  }

  const top = res?.hits?.[0]?.score;
  const verdict = res && !res.error && threshold != null
    ? (res.hits.length && top >= threshold ? 'yes' : 'no')
    : null;

  return (
    <aside className="card kn-test reveal" style={{ '--d': 7 }}>
      <div className="card-head"><h3><Sparkles size={22} className="ic-blue" /> Test your knowledge</h3></div>
      <p className="kn-test-sub">
        Type a question a customer might ask. You will see which parts of your documents the AI finds,
        and whether it would answer.
      </p>

      <form className="kn-ask" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <input className="input" value={q} maxLength={1000} onChange={(e) => setQ(e.target.value)}
               placeholder="e.g. Can I get my money back?" aria-label="Test question" />
        <button className="btn-primary" disabled={busy || !q.trim() || !readyCount} aria-label="Search">
          {busy ? <span className="spinner" /> : <Search size={18} />}
        </button>
      </form>
      <div className="kn-sugg">
        {SUGGESTIONS.map((s) => (
          <button key={s} type="button" disabled={busy || !readyCount} onClick={() => { setQ(s); ask(s); }}>{s}</button>
        ))}
      </div>

      {!readyCount && <div className="kn-note">Upload a document and wait until it is Ready to test it.</div>}
      {busy && [0, 1].map((i) => <div key={i} className="skeleton sk-hit" />)}
      {!busy && res?.error && <div className="error-banner">{res.error}</div>}

      {!busy && res && !res.error && (
        <div className="kn-results">
          {verdict === 'yes' && (
            <div className="kn-verdict yes"><CheckCircle2 size={20} />
              <span>The assistant would answer this. Best match: <b>{matchPct(top)}%</b></span></div>
          )}
          {verdict === 'no' && (
            <div className="kn-verdict no"><AlertTriangle size={20} />
              <span>The match is too weak, so the assistant would pass this to a human. Add or update a document that covers it.</span></div>
          )}
          {verdict === null && res.hits.length > 0 && (
            <div className="kn-verdict"><Sparkles size={20} /><span>Best match: <b>{matchPct(top)}%</b></span></div>
          )}
          {res.hits.length === 0 && <div className="empty">Nothing found. There are no searchable sections yet.</div>}

          <ol className="kn-hits">
            {res.hits.map((h, i) => {
              const pct = matchPct(h.score);
              const cls = threshold == null ? '' : h.score >= threshold ? 'good' : 'weak';
              const style = { '--w': `${pct}%` };
              if (threshold != null) style['--t'] = `${Math.round(threshold * 100)}%`;
              return (
                <li key={h.chunkId} className="kn-hit" style={{ '--d': i }}>
                  <div className="kn-hit-top">
                    <b><FileText size={14} /> {h.filename} · page {h.page}</b>
                    <span>{pct}%</span>
                  </div>
                  <div className={`kn-meter ${cls}`} style={style}>
                    <span />{threshold != null && <i title="Minimum match needed to answer" />}
                  </div>
                  <p><Hl text={clip(h.content, 260)} query={res.query} /></p>
                </li>
              );
            })}
          </ol>
          {threshold != null && res.hits.length > 0 && (
            <small className="kn-legend"><i /> Minimum match needed to answer ({Math.round(threshold * 100)}%)</small>
          )}
        </div>
      )}
    </aside>
  );
}