import { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';

// @ts-ignore
import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore
import ePub from 'epubjs';
// @ts-ignore
import mammoth from 'mammoth';
// @ts-ignore
import { htmlToText } from 'html-to-text';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

type AppTheme = 'System' | 'Light' | 'Dark';

function App() {
  const [text, setText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [currentTheme, setCurrentTheme] = useState<AppTheme>(
    () => (localStorage.getItem('markdown-tts-theme') as AppTheme) || 'System'
  );
  const [showSettings, setShowSettings] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  
  const recognitionRef = useRef<any>(null);
  const ffmpegRef = useRef(new FFmpeg());

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme.toLowerCase());
    localStorage.setItem('markdown-tts-theme', currentTheme);
  }, [currentTheme]);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadFFmpeg = async () => {
    const ffmpeg = ffmpegRef.current;
    if (ffmpeg.loaded) return true;
    
    showToast('Loading Media Engine...');
    try {
      await ffmpeg.load({
        coreURL: await toBlobURL(`/ffmpeg/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`/ffmpeg/ffmpeg-core.wasm`, 'application/wasm'),
      });
      return true;
    } catch (e) {
      console.error('FFmpeg Load Error:', e);
      // Dev fallback
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm';
      await ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });
      return true;
    }
  };

  const speakText = useCallback(() => {
    if (!text) return;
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

  const exportAsMp3 = async () => {
    if (!text) return;
    setIsLoading(true);
    setProgress(0);
    showToast('Starting MP3 Generation...');

    try {
      await loadFFmpeg();
      const ffmpeg = ffmpegRef.current;

      // Use the local proxy to bypass CORS and domain blocking
      // Split text into 200-char chunks
      const chunks = text.match(/[\s\S]{1,200}/g) || [];
      const files: string[] = [];

      for (let i = 0; i < chunks.length; i++) {
        setProgress(Math.round(((i + 1) / chunks.length) * 80));
        
        // Use the internal proxy path
        const url = `/tts-proxy/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunks[i])}&tl=en&client=tw-ob`;
        
        try {
          const response = await fetch(url);
          if (!response.ok) throw new Error(`Server returned ${response.status}`);
          const blob = await response.blob();
          const fileName = `chunk${i}.mp3`;
          await ffmpeg.writeFile(fileName, await fetchFile(blob));
          files.push(fileName);
        } catch (e: any) {
          console.error(`Chunk ${i} failed:`, e);
          showToast(`Wait... issue with chunk ${i+1}`);
        }
      }

      if (files.length === 0) {
        throw new Error('Could not fetch any audio chunks. Check server logs.');
      }

      showToast('Merging and Finalizing...');
      const inputList = files.map(f => `file '${f}'`).join('\n');
      await ffmpeg.writeFile('list.txt', inputList);
      
      // Execute merge command
      await ffmpeg.exec(['-f', 'concat', '-safe', '0', '-i', 'list.txt', '-c', 'copy', 'output.mp3']);
      
      const data = await ffmpeg.readFile('output.mp3');
      const blob = new Blob([(data as any).buffer], { type: 'audio/mp3' });
      const downloadUrl = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = 'markdowntts-audio.mp3';
      a.click();
      
      showToast('Export Successful!');
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Export failed.');
    } finally {
      setIsLoading(false);
      setProgress(0);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    const extension = file.name.split('.').pop()?.toLowerCase();

    try {
      if (['mp3', 'wav', 'm4a', 'ogg'].includes(extension || '')) {
        showToast('Transcribing audio... (Playing internally)');
        await transcribeAudioFile(file);
      } else if (extension === 'md' || extension === 'txt') {
        setText(await file.text());
      } else if (extension === 'pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          fullText += content.items.map((item: any) => item.str).join(' ') + '\n';
        }
        setText(fullText);
      } else if (extension === 'epub') {
        const book = ePub(await file.arrayBuffer());
        await book.ready;
        let fullText = '';
        const spine = await (book as any).spine.each((section: any) => {
          return section.load(book.load.bind(book)).then((contents: any) => {
            fullText += htmlToText(contents.innerHTML) + '\n\n';
          });
        });
        await Promise.all(spine);
        setText(fullText);
      } else if (extension === 'docx') {
        const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
        setText(result.value);
      } else {
        showToast('Unsupported file type');
      }
    } catch (err) {
      console.error(err);
      showToast('Error reading file');
    } finally {
      setIsLoading(false);
      event.target.value = '';
    }
  };

  const transcribeAudioFile = async (file: File) => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return showToast('Recognition not supported');

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    
    recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          setText(prev => prev + (prev ? ' ' : '') + event.results[i][0].transcript);
        }
      }
    };

    const audio = new Audio(URL.createObjectURL(file));
    audio.onplay = () => {
      setIsTranscribing(true);
      recognition.start();
    };
    audio.onended = () => {
      recognition.stop();
      setIsTranscribing(false);
      showToast('Transcription Done');
    };
    await audio.play();
  };

  const startTranscription = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return showToast('Dictation not supported');

    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
      showToast('HTTPS Required for Dictation');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    
    recognition.onstart = () => {
      setIsTranscribing(true);
      showToast('Listening...');
    };
    
    recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          setText(prev => prev + (prev ? ' ' : '') + event.results[i][0].transcript);
        }
      }
    };
    
    recognition.onerror = (e: any) => {
      setIsTranscribing(false);
      showToast(`Error: ${e.error}`);
    };
    
    recognition.onend = () => setIsTranscribing(false);
    recognitionRef.current = recognition;
    recognition.start();
  };

  const stopTranscription = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsTranscribing(false);
    }
  };

  const sendToObsidian = () => {
    if (!text) return;
    const title = encodeURIComponent(text.split('\n')[0].substring(0, 50) || 'New Note');
    window.location.href = `obsidian://new?name=${title}&content=${encodeURIComponent(text)}`;
    showToast('Sent to Obsidian');
  };

  const saveToFile = () => {
    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'note.md';
    a.click();
    showToast('File Saved');
  };

  return (
    <div className="app-container">
      <header className="top-bar">
        <div className="header-content">
          <div className="brand">Markdown TTS</div>

          <div className="actions-group">
            <input 
              type="file" 
              id="file-upload" 
              style={{ display: 'none' }} 
              accept=".md,.txt,.pdf,.epub,.docx,.mp3,.wav,.m4a,.ogg"
              onChange={handleFileUpload}
            />
            <label htmlFor="file-upload" className="btn" title="Import Document or Audio">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
              </svg>
              <span>Import</span>
            </label>

            <button 
              className={`btn ${isTranscribing ? 'btn-danger' : ''}`}
              onClick={isTranscribing ? stopTranscription : startTranscription}
              title="Dictate"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8"/>
              </svg>
              <span>{isTranscribing ? 'Stop' : 'Dictate'}</span>
            </button>

            <button 
              className={`btn ${isSpeaking ? 'btn-primary' : ''}`}
              onClick={isSpeaking ? stopSpeaking : speakText}
              disabled={!text || isLoading}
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

            <button className="btn" onClick={exportAsMp3} disabled={!text || isLoading}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
              </svg>
              <span>Export MP3</span>
            </button>

            <button className="btn" onClick={saveToFile} disabled={!text}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              <span>Save</span>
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
          {isLoading ? (
            <div className="loading-overlay">
              <div>{progress > 0 ? `Processing: ${progress}%` : 'Working...'}</div>
            </div>
          ) : (
            <textarea 
              placeholder="Type, paste, or import a document/audio file..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
          <div className="status-bar">
            <span>{text.length} characters | {text.split(/\s+/).filter(x => x).length} words</span>
            {isSpeaking && <span style={{ color: 'var(--accent-color)' }}>Speaking...</span>}
            {isTranscribing && <span style={{ color: 'var(--danger-color)' }}>System Active...</span>}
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
