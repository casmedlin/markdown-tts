import { useState, useEffect, useCallback } from 'react';
import './App.css';

type AppTheme = 'System' | 'Light' | 'Dark';

function App() {
  const [text, setText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<AppTheme>(
    () => (localStorage.getItem('markdown-tts-theme') as AppTheme) || 'System'
  );
  const [showSettings, setShowSettings] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync theme to document attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme.toLowerCase());
    localStorage.setItem('markdown-tts-theme', currentTheme);
  }, [currentTheme]);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const speakText = useCallback(() => {
    if (!text) return;

    // Stop existing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }, [text]);

  const stopSpeaking = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const sendToObsidian = () => {
    if (!text) return;
    
    const lines = text.split('\n');
    const title = lines[0].trim() || 'New Note';
    const encodedTitle = encodeURIComponent(title);
    const encodedContent = encodeURIComponent(text);
    
    const url = `obsidian://new?name=${encodedTitle}&content=${encodedContent}`;
    window.location.href = url;
    showToast('Sending to Obsidian...');
  };

  return (
    <div className="app-container">
      <header className="top-bar">
        <div className="header-content">
          <div className="brand">Markdown TTS</div>

          <div className="actions-group">
            <button 
              className={`btn ${isSpeaking ? 'btn-primary' : ''}`}
              onClick={isSpeaking ? stopSpeaking : speakText}
              disabled={!text}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                {isSpeaking ? (
                  <rect x="6" y="6" width="12" height="12" rx="2" ry="2" />
                ) : (
                  <path d="M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                )}
              </svg>
              <span>{isSpeaking ? 'Stop' : 'Speak'}</span>
            </button>

            <button className="btn" onClick={sendToObsidian} disabled={!text}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span>Obsidian</span>
            </button>

            <button className="btn" onClick={() => setShowSettings(!showSettings)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span>Settings</span>
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="settings-overlay">
            <h3 style={{ margin: '0 0 20px 0', fontSize: '20px', fontWeight: 800 }}>Settings</h3>
            <div className="control-group">
              <span className="control-label">Reading Theme</span>
              <div className="theme-selector">
                {['System', 'Light', 'Dark'].map(t => (
                  <button 
                    key={t}
                    className={`btn ${currentTheme === t ? 'btn-primary' : ''}`}
                    onClick={() => setCurrentTheme(t as AppTheme)}
                    style={{ height: '42px', justifyContent: 'center' }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <button 
              className="btn btn-primary" 
              style={{ width: '100%', marginTop: '32px', height: '46px', fontSize: '15px' }}
              onClick={() => setShowSettings(false)}
            >
              Done
            </button>
          </div>
        )}
      </header>

      <main className="main-content">
        <div className="editor-wrapper">
          <textarea 
            placeholder="Type or paste your Markdown here..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="status-bar">
            <span>{text.length} characters</span>
            {isSpeaking && <span style={{ color: 'var(--accent-color)' }}>Speaking...</span>}
          </div>
        </div>
      </main>

      {toastMessage && (
        <div className="toast">{toastMessage}</div>
      )}
    </div>
  );
}

export default App;
