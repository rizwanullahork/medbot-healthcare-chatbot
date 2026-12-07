import { useEffect, useState } from 'react';
import {
  Bot,
  Database,
  HeartPulse,
  Info,
  LogOut,
  MessageCircle,
  User
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import ChatView from './components/ChatView';
import HeartRiskView from './components/HeartRiskView';
import IntentsView from './components/IntentsView';
import AuthModal from './components/AuthModal';

const THEMES = [
  { id: 'light', label: 'Clinical Light' },
  { id: 'dark', label: 'Midnight Dark' },
  { id: 'teal', label: 'Teal Care' },
  { id: 'blue', label: 'Slate Blue' },
  { id: 'hacker', label: 'Hacker Green' }
];

const FONTS = [
  { id: 'Inter, system-ui, sans-serif', label: 'Default (Sans)' },
  { id: 'Verdana, sans-serif', label: 'Verdana' },
  { id: 'Georgia, Times, serif', label: 'Times / Serif' },
  { id: '"Courier New", monospace', label: 'Monospace' }
];

export default function App() {
  const [tab, setTab] = useState('chat');
  const [theme, setTheme] = useState(() => localStorage.getItem('medbot_theme') || 'light');
  const [fontFamily, setFontFamily] = useState(
    () => localStorage.getItem('medbot_font') || FONTS[0].id
  );
  const [user, setUser] = useState(null);
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('medbot_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--app-font', fontFamily);
    localStorage.setItem('medbot_font', fontFamily);
  }, [fontFamily]);

  useEffect(() => {
    if (getStoredToken()) {
      api
        .me()
        .then((d) => {
          setUser(d.user);
          if (d.user?.preferences?.theme) setTheme(d.user.preferences.theme);
          if (d.user?.preferences?.fontFamily) setFontFamily(d.user.preferences.fontFamily);
        })
        .catch(() => setStoredToken(null));
    }
  }, []);

  function handleThemeChange(nextTheme) {
    setTheme(nextTheme);
    if (user) {
      api.savePreferences({ theme: nextTheme }).catch(() => {});
    }
  }

  function handleFontChange(nextFont) {
    setFontFamily(nextFont);
    if (user) {
      api.savePreferences({ fontFamily: nextFont }).catch(() => {});
    }
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">
            <Bot size={22} />
          </div>
          <div>
            <h1>MedBot Healthcare Assistant</h1>
            <span>MERN Stack · NLP Symptom Guide & Heart Risk Analyzer</span>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            className={`tab-btn ${tab === 'chat' ? 'active' : ''}`}
            onClick={() => setTab('chat')}
            type="button"
          >
            <MessageCircle size={16} /> MedBot Chat
          </button>
          <button
            className={`tab-btn ${tab === 'heart' ? 'active' : ''}`}
            onClick={() => setTab('heart')}
            type="button"
          >
            <HeartPulse size={16} /> Heart Risk
          </button>
          <button
            className={`tab-btn ${tab === 'intents' ? 'active' : ''}`}
            onClick={() => setTab('intents')}
            type="button"
          >
            <Database size={16} /> Intents KB
          </button>
        </nav>

        <div className="controls">
          <select
            className="select-control"
            aria-label="Theme"
            value={theme}
            onChange={(e) => handleThemeChange(e.target.value)}
          >
            {THEMES.map((t) => (
              <option key={t.id} value={t.id}>
                Theme: {t.label}
              </option>
            ))}
          </select>

          <select
            className="select-control"
            aria-label="Font"
            value={fontFamily}
            onChange={(e) => handleFontChange(e.target.value)}
          >
            {FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                Font: {f.label}
              </option>
            ))}
          </select>

          {user ? (
            <button className="btn" onClick={handleLogout} type="button">
              <LogOut size={15} /> {user.name}
            </button>
          ) : (
            <button className="btn" onClick={() => setShowAuth(true)} type="button">
              <User size={15} /> Sign In
            </button>
          )}
        </div>
      </header>

      <div className="disclaimer-strip">
        <Info size={14} />
        <span>
          Educational health assistant only — not a substitute for professional medical diagnosis or emergency care.
        </span>
      </div>

      <main className="main-container">
        {tab === 'chat' && <ChatView key={user?.id || 'guest'} />}
        {tab === 'heart' && <HeartRiskView key={user?.id || 'guest'} />}
        {tab === 'intents' && <IntentsView />}
      </main>

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={(u) => setUser(u)}
        />
      )}
    </div>
  );
}
