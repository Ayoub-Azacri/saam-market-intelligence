'use client';

import { useEffect, useRef, useState } from 'react';

export function VoiceInputButton({ onTranscript, label = 'Dicter au micro' }: { onTranscript: (text: string) => void; label?: string }) {
  const [supported, setSupported] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [err, setErr] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined') {
      setSupported(true);
    }
    return () => {
      recorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (!supported) return null;

  function cleanupStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function toggle() {
    setErr('');
    if (phase === 'transcribing') return;

    if (phase === 'recording') {
      recorderRef.current?.stop();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
      rec.onstop = async () => {
        cleanupStream();
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        chunksRef.current = [];
        if (blob.size < 400) { setPhase('idle'); return; }
        setPhase('transcribing');
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'dictation.webm');
          const res = await fetch('/api/transcribe', { method: 'POST', body: fd });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.text) setErr(data.error || 'Transcription impossible.');
          else onTranscript(data.text);
        } catch {
          setErr('Erreur réseau lors de la transcription.');
        } finally {
          setPhase('idle');
        }
      };
      recorderRef.current = rec;
      rec.start();
      setPhase('recording');
    } catch {
      cleanupStream();
      setErr('Autorisez le micro dans votre navigateur pour dicter.');
      setPhase('idle');
    }
  }

  const recording = phase === 'recording';
  const busy = phase === 'transcribing';

  return (
    <>
      <button
        type="button"
        className={`voice-btn${recording ? ' listening' : ''}${busy ? ' busy' : ''}`}
        onClick={toggle}
        disabled={busy}
        aria-pressed={recording}
        aria-label={busy ? 'Transcription en cours' : recording ? 'Arrêter la dictée vocale' : label}
        title={err || (busy ? 'Transcription en cours…' : recording ? 'Cliquez pour arrêter et transcrire' : label)}
      >
        {busy ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="voice-spin">
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          </svg>
        ) : recording ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="6" width="12" height="12" rx="2.5" />
          </svg>
        ) : (
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="9" y="2" width="6" height="12" rx="3" />
            <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="22" />
          </svg>
        )}
      </button>
      {err && <span className="voice-err" role="alert">{err}</span>}
    </>
  );
}
