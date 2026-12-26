import { useCallback, useRef, useState } from 'react';

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useSpeech(
  voiceLang: string,
  notify: (msg: string) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const recRef = useRef<SpeechRecInstance | null>(null);

  const speakText = useCallback(
    (msgId: string, text: string) => {
      if (!('speechSynthesis' in window)) {
        notify('Speech playback is not supported in this browser.');
        return;
      }
      if (speakingMsgId === msgId) {
        window.speechSynthesis.cancel();
        setSpeakingMsgId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const cleaned = text
        .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
        .replace(/[`*#>_]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned) return;
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.rate = 1.02;
      utter.onend = () => setSpeakingMsgId(null);
      utter.onerror = () => setSpeakingMsgId(null);
      setSpeakingMsgId(msgId);
      window.speechSynthesis.speak(utter);
    },
    [speakingMsgId, notify]
  );

  const toggleVoiceInput = useCallback(
    (currentPrompt: string, onTranscript: (next: string) => void) => {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecInstance;
        webkitSpeechRecognition?: new () => SpeechRecInstance;
      };
      const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Rec) {
        notify('Voice input is not supported in this browser.');
        return;
      }
      if (isListening && recRef.current) {
        recRef.current.stop();
        return;
      }
      const rec = new Rec();
      rec.lang = voiceLang || 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      const base = currentPrompt ? `${currentPrompt} ` : '';
      rec.onstart = () => {
        setIsListening(true);
        notify('Listening...');
      };
      rec.onresult = (e) => {
        let transcript = '';
        for (let i = 0; i < e.results.length; i++) {
          transcript += e.results[i][0].transcript;
        }
        onTranscript(base + transcript);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recRef.current = rec;
      try {
        rec.start();
      } catch {
        notify('Microphone busy');
      }
    },
    [isListening, voiceLang, notify]
  );

  return { isListening, speakingMsgId, speakText, toggleVoiceInput };
}
