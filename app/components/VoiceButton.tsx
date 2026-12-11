"use client";

import { useEffect, useRef, useState } from "react";

// Minimal typing for the browser's speech-to-text (Chrome, Safari, Edge).
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecognitionCtor = new () => Recognition;

function getRecognition(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Tap, speak, tap again: the spoken words are added to the note.
// Hidden on browsers without speech-to-text (the phone keyboard's mic still works there).
export default function VoiceButton({ onText }: { onText: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  // Latest callback, so the recogniser is set up once and never restarted mid-sentence.
  const onTextRef = useRef(onText);
  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  useEffect(() => {
    const Ctor = getRecognition();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-SG";
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const text = Array.from(e.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (text) onTextRef.current(text.charAt(0).toUpperCase() + text.slice(1));
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    queueMicrotask(() => setSupported(true));
    return () => r.stop();
  }, []);

  if (!supported) return null;
  return (
    <button
      type="button"
      className={`voice-btn${listening ? " on" : ""}`}
      aria-label={listening ? "Stop listening" : "Speak the note"}
      aria-pressed={listening}
      onClick={() => {
        if (!rec.current) return;
        if (listening) rec.current.stop();
        else {
          setListening(true);
          rec.current.start();
        }
      }}
    >
      {listening ? "■" : "🎤"}
    </button>
  );
}
