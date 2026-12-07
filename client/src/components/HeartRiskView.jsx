import { useEffect, useState } from 'react';
import { Activity, HeartPulse } from 'lucide-react';
import { api } from '../api';

const INITIAL_FORM = {
  age: 45,
  sex: 1,
  cp: 1,
  trestbps: 125,
  chol: 210,
  fbs: 0,
  restecg: 1,
  thalach: 162,
  exang: 0,
  oldpeak: 0.6,
  slope: 2,
  ca: 0,
  thal: 2
};

const HIGH_RISK_PRESET = {
  age: 62,
  sex: 1,
  cp: 0,
  trestbps: 160,
  chol: 286,
  fbs: 1,
  restecg: 0,
  thalach: 108,
  exang: 1,
  oldpeak: 2.6,
  slope: 1,
  ca: 2,
  thal: 3
};

export default function HeartRiskView() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.getHeartStats(), api.getHeartHistory()])
      .then(([s, h]) => {
        setStats(s.stats);
        setHistory(h.history || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await api.predictHeartRisk(form);
      setResult({ ...data.assessment.result, modelAccuracy: data.modelAccuracy });
      const h = await api.getHeartHistory();
      setHistory(h.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const pct = result ? Math.round(result.probability * 100) : 0;
  const barColor =
    result?.riskLevel === 'High'
      ? '#ef4444'
      : result?.riskLevel === 'Moderate'
      ? '#f59e0b'
      : '#22c55e';

  return (
    <div className="page-container">
      {error && <div className="error-banner">{error}</div>}

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <HeartPulse size={20} /> Heart Disease Risk Analyzer
            </h2>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn" type="button" onClick={() => setForm(INITIAL_FORM)}>
                Low-Risk Preset
              </button>
              <button className="btn" type="button" onClick={() => setForm(HIGH_RISK_PRESET)}>
                Elevated Preset
              </button>
            </div>
          </div>

          <p className="conv-sub" style={{ marginTop: 0 }}>
            Powered by logistic regression trained on the 303-patient <code>heart-disease.csv</code> clinical dataset from this repository.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="field">
                <label>Age (years)</label>
                <input type="number" min="1" max="120" value={form.age} onChange={(e) => updateField('age', e.target.value)} />
              </div>

              <div className="field">
                <label>Sex</label>
                <select value={form.sex} onChange={(e) => updateField('sex', e.target.value)}>
                  <option value={1}>Male (1)</option>
                  <option value={0}>Female (0)</option>
                </select>
              </div>

              <div className="field">
                <label>Chest Pain Type (cp)</label>
                <select value={form.cp} onChange={(e) => updateField('cp', e.target.value)}>
                  <option value={0}>0 - Typical Angina</option>
                  <option value={1}>1 - Atypical Angina</option>
                  <option value={2}>2 - Non-anginal Pain</option>
                  <option value={3}>3 - Asymptomatic</option>
                </select>
              </div>

              <div className="field">
                <label>Resting BP (trestbps)</label>
                <input type="number" min="50" max="300" value={form.trestbps} onChange={(e) => updateField('trestbps', e.target.value)} />
                <small>mm Hg (e.g., 120)</small>
              </div>

              <div className="field">
                <label>Cholesterol (chol)</label>
                <input type="number" min="50" max="700" value={form.chol} onChange={(e) => updateField('chol', e.target.value)} />
                <small>mg/dl (e.g., 200)</small>
              </div>

              <div className="field">
                <label>Fasting Blood Sugar &gt; 120</label>
                <select value={form.fbs} onChange={(e) => updateField('fbs', e.target.value)}>
                  <option value={0}>No (0)</option>
                  <option value={1}>Yes (1)</option>
                </select>
              </div>

              <div className="field">
                <label>Resting ECG (restecg)</label>
                <select value={form.restecg} onChange={(e) => updateField('restecg', e.target.value)}>
                  <option value={0}>0 - Normal</option>
                  <option value={1}>1 - ST-T Abnormality</option>
                  <option value={2}>2 - LV Hypertrophy</option>
                </select>
              </div>

              <div className="field">
                <label>Max Heart Rate (thalach)</label>
                <input type="number" min="40" max="250" value={form.thalach} onChange={(e) => updateField('thalach', e.target.value)} />
              </div>

              <div className="field">
                <label>Exercise Angina (exang)</label>
                <select value={form.exang} onChange={(e) => updateField('exang', e.target.value)}>
                  <option value={0}>No (0)</option>
                  <option value={1}>Yes (1)</option>
                </select>
              </div>

              <div className="field">
                <label>ST Depression (oldpeak)</label>
                <input type="number" step="0.1" min="0" max="10" value={form.oldpeak} onChange={(e) => updateField('oldpeak', e.target.value)} />
              </div>

              <div className="field">
                <label>ST Slope (slope)</label>
                <select value={form.slope} onChange={(e) => updateField('slope', e.target.value)}>
                  <option value={0}>0 - Upsloping</option>
                  <option value={1}>1 - Flat</option>
                  <option value={2}>2 - Downsloping</option>
                </select>
              </div>

              <div className="field">
                <label>Major Vessels (ca)</label>
                <input type="number" min="0" max="4" value={form.ca} onChange={(e) => updateField('ca', e.target.value)} />
              </div>

              <div className="field">
                <label>Thalassemia (thal)</label>
                <select value={form.thal} onChange={(e) => updateField('thal', e.target.value)}>
                  <option value={1}>1 - Normal</option>
                  <option value={2}>2 - Fixed Defect</option>
                  <option value={3}>3 - Reversible Defect</option>
                </select>
              </div>
            </div>

            <div style={{ marginTop: 14 }}>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                <Activity size={16} /> {loading ? 'Analyzing...' : 'Run Risk Assessment'}
              </button>
            </div>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {result && (
            <div className="card">
              <h3 style={{ marginBottom: 6 }}>Assessment Result: {result.riskLevel} Risk</h3>
              <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{pct}% Estimated Likelihood</div>
              <div className="risk-bar-track">
                <div className="risk-bar-fill" style={{ width: `${pct}%`, background: barColor }} />
              </div>
              <div className="conv-sub" style={{ marginBottom: 8 }}>
                Holdout dataset accuracy: {Math.round(result.modelAccuracy * 100)}% (Educational screening only — not a medical diagnosis).
              </div>
              <strong>Key Observations:</strong>
              <ul style={{ marginBottom: 0 }}>
                {result.factors.map((f, idx) => (
                  <li key={idx} style={{ fontSize: '0.88rem' }}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {stats && (
            <div className="card">
              <h3>Heart Dataset Insights (EDA)</h3>
              <div className="stat-grid">
                <div className="stat-box">
                  <div className="val">{stats.totalRecords}</div>
                  <div className="lbl">Patient Records</div>
                </div>
                <div className="stat-box">
                  <div className="val">{stats.positiveCount}</div>
                  <div className="lbl">Target = 1</div>
                </div>
                <div className="stat-box">
                  <div className="val">{stats.negativeCount}</div>
                  <div className="lbl">Target = 0</div>
                </div>
                <div className="stat-box">
                  <div className="val">{Math.round(stats.testAccuracy * 100)}%</div>
                  <div className="lbl">80/20 Test Acc</div>
                </div>
              </div>
              <div className="conv-sub">
                Avg Age (Target 1 vs 0): {stats.averagesByDiagnosis.positive.age} vs {stats.averagesByDiagnosis.negative.age} yrs
                <br />
                Avg Max HR (Target 1 vs 0): {stats.averagesByDiagnosis.positive.thalach} vs {stats.averagesByDiagnosis.negative.thalach} bpm
              </div>
            </div>
          )}

          <div className="card">
            <h3>Recent Saved Assessments</h3>
            {history.length === 0 ? (
              <div className="conv-sub">No assessments saved yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      background: 'var(--surface-alt)',
                      borderRadius: 8,
                      fontSize: '0.84rem'
                    }}
                  >
                    <span>
                      Age {item.inputs.age} · BP {item.inputs.trestbps} · Chol {item.inputs.chol}
                    </span>
                    <strong>
                      {item.result.riskLevel} ({Math.round(item.result.probability * 100)}%)
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
