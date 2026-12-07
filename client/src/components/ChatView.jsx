import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  MessageSquarePlus,
  Send,
  Trash2,
  Eraser
} from 'lucide-react';
import { api } from '../api';

const QUICK_PROMPTS = [
  'I have a runny nose and cough',
  'I got fever and chills',
  'Diabetes prevention tips',
  'Asthma symptoms',
  'Depression help',
  'Doctor consultation',
  'I got blackheads'
];

export default function ChatView() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([
    {
      _id: 'welcome',
      sender: 'bot',
      text: 'Hello! I am MedBot, your MERN Healthcare Assistant. Tell me your symptoms or pick a quick topic below.',
      intent: 'greetings',
      confidence: 1,
      createdAt: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  async function loadConversations(selectId = null) {
    try {
      const data = await api.listConversations();
      setConversations(data.conversations || []);
      const targetId = selectId || (data.conversations?.[0]?._id ?? null);
      if (targetId) {
        await openConversation(targetId);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function openConversation(id) {
    try {
      const data = await api.getConversation(id);
      setActiveId(data.conversation._id);
      setMessages(data.conversation.messages);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  async function handleNewChat() {
    setError('');
    try {
      const data = await api.createConversation('New Health Chat');
      setActiveId(data.conversation._id);
      setMessages(data.conversation.messages);
      const listData = await api.listConversations();
      setConversations(listData.conversations || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleClearChat() {
    if (!activeId) return;
    try {
      const data = await api.clearConversation(activeId);
      setMessages(data.conversation.messages);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteChat(id, e) {
    e.stopPropagation();
    try {
      await api.deleteConversation(id);
      const listData = await api.listConversations();
      const remaining = listData.conversations || [];
      setConversations(remaining);
      if (activeId === id) {
        if (remaining.length > 0) {
          await openConversation(remaining[0]._id);
        } else {
          setActiveId(null);
          setMessages([
            {
              _id: 'welcome',
              sender: 'bot',
              text: 'Chat deleted. Start a new message whenever you are ready.',
              intent: 'greetings',
              confidence: 1,
              createdAt: new Date().toISOString()
            }
          ]);
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSend(textOverride = null) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setError('');
    setSending(true);
    if (textOverride === null) setInput('');

    const tempUser = {
      _id: `tmp_${Date.now()}`,
      sender: 'user',
      text,
      createdAt: new Date().toISOString()
    };
    setMessages((prev) => [...prev, tempUser]);

    try {
      const data = await api.sendMessage({
        message: text,
        conversationId: activeId
      });
      setActiveId(data.conversationId);
      setMessages((prev) => [
        ...prev.filter((m) => m._id !== tempUser._id),
        data.userMessage,
        data.botMessage
      ]);
      const listData = await api.listConversations();
      setConversations(listData.conversations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function handleExport() {
    if (!activeId) return;
    setError('');
    try {
      const text = await api.exportConversationText(activeId);
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `medbot-chat-${activeId}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="chat-layout">
      <aside className="sidebar">
        <button className="btn btn-primary" onClick={handleNewChat} type="button">
          <MessageSquarePlus size={16} /> New Health Chat
        </button>

        <div className="conv-list">
          {conversations.length === 0 ? (
            <div className="conv-sub">No saved sessions yet. Send a message to start.</div>
          ) : (
            conversations.map((c) => (
              <div
                key={c._id}
                className={`conv-item ${activeId === c._id ? 'active' : ''}`}
                onClick={() => openConversation(c._id)}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="conv-title">{c.title}</div>
                  <div className="conv-sub">{c.messageCount} messages</div>
                </div>
                <button
                  className="btn"
                  style={{ padding: '4px 6px' }}
                  title="Delete chat"
                  onClick={(e) => handleDeleteChat(c._id, e)}
                  type="button"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <section className="chat-panel">
        <div className="chat-toolbar">
          <div>
            <strong>MedBot Symptom & Guidance Chat</strong>
            <div className="conv-sub">
              NLP Intent Classifier + Structured Care Cards + Crisis Detection
            </div>
          </div>
          <div className="controls">
            <button className="btn" onClick={handleClearChat} disabled={!activeId} type="button">
              <Eraser size={15} /> Clear
            </button>
            <button className="btn" onClick={handleExport} disabled={!activeId} type="button">
              <Download size={15} /> Export .txt
            </button>
          </div>
        </div>

        <div className="messages-scroll" ref={scrollRef}>
          {error && <div className="error-banner">{error}</div>}
          {messages.map((m) => {
            const advice = m.structuredAdvice;
            const hasAdvice =
              advice &&
              ((advice.medicines && advice.medicines.length > 0) ||
                (advice.preventions && advice.preventions.length > 0) ||
                (advice.foods && advice.foods.length > 0));

            return (
              <div
                key={m._id}
                className={`msg-row ${m.sender} ${m.isEmergency ? 'emergency' : ''}`}
              >
                <div className="msg-bubble">
                  {m.isEmergency && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontWeight: 700,
                        marginBottom: 6
                      }}
                    >
                      <AlertTriangle size={16} /> Urgent / Crisis Support Notice
                    </div>
                  )}
                  <div>{m.text}</div>

                  {hasAdvice && (
                    <div className="advice-grid">
                      {advice.medicines?.length > 0 && (
                        <div className="advice-card">
                          <h4>Medication Information</h4>
                          <ul>
                            {advice.medicines.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {advice.preventions?.length > 0 && (
                        <div className="advice-card">
                          <h4>Prevention & Care Steps</h4>
                          <ul>
                            {advice.preventions.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {advice.foods?.length > 0 && (
                        <div className="advice-card">
                          <h4>Suggested Foods & Hydration</h4>
                          <ul>
                            {advice.foods.map((item, idx) => (
                              <li key={idx}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {advice.disclaimer && (
                        <div className="conv-sub" style={{ fontStyle: 'italic' }}>
                          Note: {advice.disclaimer}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="msg-meta">
                  <span>{m.sender === 'user' ? 'You' : 'MedBot'}</span>
                  {m.intent && <span className="pill">{m.intent}</span>}
                  {typeof m.confidence === 'number' && m.sender === 'bot' && (
                    <span>{Math.round(m.confidence * 100)}% match</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="quick-prompts">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              className="prompt-chip"
              onClick={() => handleSend(q)}
              type="button"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          className="chat-input-bar"
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
        >
          <input
            className="chat-input"
            placeholder="Describe your symptoms or ask a medical question..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button className="btn btn-primary" type="submit" disabled={sending || !input.trim()}>
            <Send size={16} /> {sending ? 'Thinking...' : 'Send'}
          </button>
        </form>
      </section>
    </div>
  );
}
