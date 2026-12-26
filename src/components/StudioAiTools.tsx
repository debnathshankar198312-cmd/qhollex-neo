import { useRef, useState } from 'react';
import { AudioLines, Copy, Download, Loader2, Mic, Sparkles, Square, Upload } from 'lucide-react';
import { copyToClipboard } from '../lib/exporters';

interface StudioAiToolsProps {
  mode: 'tts' | 'transcribe' | 'embed';
  onNotify: (msg: string) => void;
}

const VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
const TTS_LANGUAGES = [
  'English (US)',
  'English (UK)',
  'Spanish',
  'French',
  'German',
  'Japanese',
  'Portuguese',
  'Hindi',
];

export function StudioAiTools({ mode, onNotify }: StudioAiToolsProps) {
  // TTS state
  const [ttsModel, setTtsModel] = useState<'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'>(
    'gemini-3.8-flash-lite-tts'
  );
  const [voice, setVoice] = useState('Kore');
  const [language, setLanguage] = useState('English (US)');
  const [style, setStyle] = useState('');
  const [ttsText, setTtsText] = useState(
    'Welcome to Qholax Neo. Free-tier Gemini speech synthesis is ready.'
  );
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState('');

  // Transcribe state
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [audioFileName, setAudioFileName] = useState('');
  const [audioBase64, setAudioBase64] = useState('');
  const [audioMime, setAudioMime] = useState('audio/mpeg');
  const [txMode, setTxMode] = useState<'verbatim' | 'summary' | 'bullets'>('verbatim');
  const [transcript, setTranscript] = useState('');
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState('');

  // Embeddings state
  const [embedInput, setEmbedInput] = useState(
    'Build a dark theme workspace with Tailwind\nDesign a violet midnight indigo user interface\nHow to bake sourdough bread at home'
  );
  const [embedResult, setEmbedResult] = useState<{
    dimensions: number;
    count: number;
    preview: Array<{ index: number; text: string; head: number[] }>;
    similarities: Array<{ aIndex: number; bIndex: number; score: number }>;
  } | null>(null);
  const [embedLoading, setEmbedLoading] = useState(false);
  const [embedError, setEmbedError] = useState('');

  const handleSynthesize = async () => {
    setTtsLoading(true);
    setTtsError('');
    try {
      const res = await fetch('/api/audio/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: ttsModel, voice, language, style, text: ttsText }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      const nextUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      setAudioUrl(nextUrl);
      onNotify(`Generated audio with ${ttsModel}`);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Speech synthesis failed.');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleAudioBlob = (blob: Blob, name: string, fallbackMime: string) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      const b64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      setAudioFileName(name);
      setAudioMime((blob.type || fallbackMime).split(';')[0]);
      setAudioBase64(b64);
      setTxError('');
    };
    reader.readAsDataURL(blob);
  };

  const toggleRecording = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    setTxError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = preferred
        ? new MediaRecorder(stream, { mimeType: preferred })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        handleAudioBlob(blob, 'mic-recording.webm', 'audio/webm');
        stream.getTracks().forEach((t) => t.stop());
        onNotify('Recording ready to transcribe');
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Microphone access denied or unavailable.');
    }
  };

  const handleTranscribe = async () => {
    if (!audioBase64) return;
    setTxLoading(true);
    setTxError('');
    const instruction =
      txMode === 'summary'
        ? 'Transcribe and then provide a brief 2-3 sentence summary.'
        : txMode === 'bullets'
          ? 'Extract the spoken points as a concise bulleted list.'
          : 'Transcribe this audio accurately. Return only the spoken text.';
    try {
      const res = await fetch('/api/audio/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64, mimeType: audioMime, instruction }),
      });
      const data = (await res.json()) as { transcript?: string; error?: string };
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
      setTranscript(data.transcript || '');
      onNotify('Transcription complete');
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setTxLoading(false);
    }
  };

  const handleEmbed = async () => {
    const texts = embedInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (texts.length === 0) return;
    setEmbedLoading(true);
    setEmbedError('');
    try {
      const res = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
      });
      const data = (await res.json()) as {
        dimensions?: number;
        count?: number;
        preview?: Array<{ index: number; text: string; head: number[] }>;
        similarities?: Array<{ aIndex: number; bIndex: number; score: number }>;
        error?: string;
      };
      if (!res.ok || !data.preview) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      setEmbedResult({
        dimensions: data.dimensions ?? 0,
        count: data.count ?? 0,
        preview: data.preview,
        similarities: data.similarities ?? [],
      });
      onNotify(`Embedded ${data.count ?? 0} entries (${data.dimensions ?? 0}d)`);
    } catch (err) {
      setEmbedError(err instanceof Error ? err.message : 'Embedding request failed.');
    } finally {
      setEmbedLoading(false);
    }
  };

  if (mode === 'tts') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block mb-1 text-[#6D6985] font-medium">Model (Free tier)</label>
            <select
              value={ttsModel}
              onChange={(e) =>
                setTtsModel(
                  e.target.value as 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'
                )
              }
              className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
            >
              <option value="gemini-3.8-flash-lite-tts">Flash Lite TTS</option>
              <option value="gemini-3.8-flash-tts">Flash TTS (Expressive)</option>
            </select>
          </div>
          <div>
            <label className="block mb-1 text-[#6D6985] font-medium">Voice</label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
            >
              {VOICES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block mb-1 text-[#6D6985] font-medium">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
            >
              {TTS_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <input
          type="text"
          value={style}
          onChange={(e) => setStyle(e.target.value)}
          placeholder="Optional voice style (e.g. Calm, crisp narrator)"
          className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
        />

        <textarea
          rows={5}
          value={ttsText}
          onChange={(e) => setTtsText(e.target.value)}
          placeholder="Enter script to synthesize into WAV audio..."
          className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
        />

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void handleSynthesize()}
            disabled={ttsLoading || !ttsText.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white font-medium cursor-pointer"
          >
            {ttsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AudioLines className="w-3.5 h-3.5" />}
            <span>{ttsLoading ? 'Synthesizing...' : 'Generate WAV'}</span>
          </button>
          {audioUrl && (
            <a
              href={audioUrl}
              download="qholax_neo_speech.wav"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download WAV</span>
            </a>
          )}
        </div>

        {ttsError && (
          <div className="p-2.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-200">
            {ttsError}
          </div>
        )}

        {audioUrl && <audio controls src={audioUrl} className="w-full mt-2" />}
      </div>
    );
  }

  if (mode === 'transcribe') {
    return (
      <div className="space-y-3">
        <div className="text-[11.5px] text-[#6D6985] dark:text-[#9D9AB5]">
          Uses <span className="font-mono text-[#7C3AED] dark:text-[#A78BFA]">gemini-3.5-transcribe</span> (free tier) to transcribe uploaded audio or live microphone recordings.
        </div>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleAudioBlob(f, f.name, 'audio/mpeg');
            e.target.value = '';
          }}
        />

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240] font-medium cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{audioFileName || 'Choose audio file'}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleRecording()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md font-medium cursor-pointer ${
              recording
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#DDD9F0] dark:hover:bg-[#242240]'
            }`}
          >
            {recording ? <Square className="w-3 h-3 fill-current" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{recording ? 'Stop recording' : 'Record mic'}</span>
          </button>

          <select
            value={txMode}
            onChange={(e) => setTxMode(e.target.value as 'verbatim' | 'summary' | 'bullets')}
            className="px-2.5 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
            aria-label="Transcription format"
          >
            <option value="verbatim">Verbatim</option>
            <option value="summary">Summary</option>
            <option value="bullets">Bullet points</option>
          </select>

          <button
            type="button"
            onClick={() => void handleTranscribe()}
            disabled={txLoading || !audioBase64}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white font-medium cursor-pointer"
          >
            {txLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{txLoading ? 'Transcribing...' : 'Transcribe'}</span>
          </button>
          {transcript && (
            <button
              type="button"
              onClick={() => {
                copyToClipboard(transcript);
                onNotify('Copied transcript');
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-[#EAE8F5] dark:bg-[#19182E] font-medium cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </button>
          )}
        </div>

        {txError && (
          <div className="p-2.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-200">
            {txError}
          </div>
        )}

        <textarea
          rows={7}
          readOnly
          value={transcript}
          placeholder="Transcript output will appear here..."
          className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] text-[#171625] dark:text-[#F1F0F8]"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="text-[11.5px] text-[#6D6985] dark:text-[#9D9AB5]">
        Uses <span className="font-mono text-[#7C3AED] dark:text-[#A78BFA]">gemini-embedding-2</span> (free tier). Enter one phrase per line to compare semantic similarity.
      </div>

      <textarea
        rows={5}
        value={embedInput}
        onChange={(e) => setEmbedInput(e.target.value)}
        placeholder="One sentence per line (up to 16 lines)..."
        className="w-full p-3 rounded-lg bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] focus:outline-none focus:border-[#8B5CF6]"
      />

      <button
        type="button"
        onClick={() => void handleEmbed()}
        disabled={embedLoading || !embedInput.trim()}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-50 text-white font-medium cursor-pointer"
      >
        {embedLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
        <span>{embedLoading ? 'Computing...' : 'Compute Embeddings'}</span>
      </button>

      {embedError && (
        <div className="p-2.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-200">
          {embedError}
        </div>
      )}

      {embedResult && (
        <div className="space-y-3">
          <div className="text-[11px] font-mono text-[#7C3AED] dark:text-[#A78BFA]">
            {embedResult.count} vectors · {embedResult.dimensions} dimensions each
          </div>

          {embedResult.similarities.length > 0 && (
            <div className="rounded-lg border border-[#DFDCEB] dark:border-[#2B2848] bg-[#F5F4FB] dark:bg-[#121124] divide-y divide-[#DFDCEB] dark:divide-[#1F1E36]">
              {embedResult.similarities.map((pair, idx) => {
                const pct = Math.max(0, Math.min(100, Math.round(pair.score * 100)));
                return (
                  <div key={idx} className="px-3 py-2.5 space-y-1.5 text-[11.5px]">
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-[#3C3854] dark:text-[#DDD9F0]">
                        #{pair.aIndex + 1} ↔ #{pair.bIndex + 1}
                      </span>
                      <span className="font-mono font-semibold text-[#7C3AED] dark:text-[#A78BFA] tabular-nums">
                        {(pair.score * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#E3E0F2] dark:bg-[#23213D] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#8B5CF6] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="rounded-lg border border-[#DFDCEB] dark:border-[#2B2848] bg-[#0B0B14] text-[#ECEBF6] p-3 font-mono text-[11px] space-y-1.5 overflow-x-auto">
            {embedResult.preview.map((row) => (
              <div key={row.index} className="whitespace-nowrap">
                <span className="text-[#A78BFA]">#{row.index + 1}</span>{' '}
                <span className="text-[#9D9AB5]">[{row.head.join(', ')}, ...]</span>{' '}
                <span>{row.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
