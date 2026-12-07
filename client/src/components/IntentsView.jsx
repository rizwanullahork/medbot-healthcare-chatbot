import { useEffect, useState } from 'react';
import { Database, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../api';

export default function IntentsView() {
  const [intents, setIntents] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');
  const [category, setCategory] = useState('symptoms');
  const [patternsText, setPatternsText] = useState('');
  const [responseText, setResponseText] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function loadIntents() {
    try {
      const data = await api.listIntents();
      setIntents(data.intents || []);
      setStats(data.nlpStats || null);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadIntents();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setStatus('');
    const patterns = patternsText.split('\n').map((s) => s.trim()).filter(Boolean);
    const responses = responseText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (!tag.trim() || patterns.length === 0 || responses.length === 0) {
      setError('Tag, at least one pattern, and at least one response are required.');
      return;
    }

    try {
      const data = await api.createIntent({ tag, category, patterns, responses });
      setStats(data.nlpStats);
      setTag('');
      setPatternsText('');
      setResponseText('');
      setStatus(`Added "${data.intent.tag}" and retrained NLP engine.`);
      await loadIntents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      const data = await api.deleteIntent(id);
      setStats(data.nlpStats);
      await loadIntents();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRetrain() {
    setError('');
    try {
      const data = await api.retrainIntents();
      setStats(data.nlpStats);
      setStatus('NLP classifier retrained from MongoDB intents.');
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = intents.filter(
    (i) =>
      i.tag.toLowerCase().includes(search.toLowerCase()) ||
      i.patterns.some((p) => p.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="page-container">
      {error && <div className="error-banner">{error}</div>}
      {status && (
        <div
          style={{
            padding: '9px 12px',
            borderRadius: 8,
            border: '1px solid var(--accent)',
            background: 'var(--surface-alt)',
            marginBottom: 12,
            fontSize: '0.86rem'
          }}
        >
          {status}
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={20} /> MongoDB Intents ({intents.length})
            </h2>
            <button className="btn" type="button" onClick={handleRetrain}>
              <RefreshCw size={15} /> Retrain NLP
            </button>
          </div>

          {stats && (
            <div className="conv-sub" style={{ marginBottom: 10 }}>
              Vocab: {stats.vocabSize} features · Patterns: {stats.patternCount} · Training Acc: {Math.round(stats.trainingAccuracy * 100)}%
            </div>
          )}

          <div className="field" style={{ marginBottom: 12 }}>
            <input
              placeholder="Filter intents by tag or symptom pattern..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 520, overflowY: 'auto' }}>
            {filtered.map((intent) => (
              <div
                key={intent._id}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: 12,
                  background: 'var(--surface-alt)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong>{intent.tag}</strong>{' '}
                    <span className="pill">{intent.category}</span>
                  </div>
                  <button className="btn" type="button" onClick={() => handleDelete(intent._id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="conv-sub" style={{ marginTop: 6 }}>
                  Patterns: {intent.patterns.slice(0, 5).join(', ')}
                  {intent.patterns.length > 5 ? ` (+${intent.patterns.length - 5} more)` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ alignSelf: 'start' }}>
          <h3>Add New Medical Intent</h3>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Intent Tag</label>
              <input
                placeholder="e.g., migraine_symptoms"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="symptoms">Symptoms</option>
                <option value="prevention">Prevention</option>
                <option value="consultation">Consultation</option>
                <option value="general">General</option>
              </select>
            </div>

            <div className="field">
              <label>Training Patterns (one per line)</label>
              <textarea
                rows={4}
                placeholder={'throbbing headache\nsensitivity to light\nnausea with headache'}
                value={patternsText}
                onChange={(e) => setPatternsText(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Bot Responses (one per line)</label>
              <textarea
                rows={3}
                placeholder="Throbbing headache with light sensitivity may indicate a migraine. Rest in a dark room and consult a doctor if frequent."
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
              />
            </div>

            <button className="btn btn-primary" type="submit">
              <Plus size={16} /> Save & Retrain Model
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
