import { CHAT_MAX_LENGTH, sanitizeText } from '@snowglobe/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechLang = 'en-US' | 'it-IT';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useSpeechToText(
  onTranscript: (text: string, isInterim: boolean) => void,
) {
  const [supported] = useState(() => getSpeechCtor() !== null);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState<SpeechLang>(() =>
    typeof navigator !== 'undefined' &&
    navigator.language?.toLowerCase().startsWith('it')
      ? 'it-IT'
      : 'en-US',
  );
  const [error, setError] = useState<string | null>(null);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const shouldListenRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const lastInterimMsRef = useRef(0);

  const stopRecognition = useCallback(() => {
    shouldListenRef.current = false;
    setListening(false);
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onend = null;
      rec.onerror = null;
      rec.onresult = null;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const startRecognition = useCallback(
    (targetLang: SpeechLang) => {
      const Ctor = getSpeechCtor();
      if (!Ctor) return;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }

      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = targetLang;
      recognitionRef.current = rec;
      shouldListenRef.current = true;
      setError(null);
      setListening(true);

      rec.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalText += ` ${text}`;
          } else {
            interim += ` ${text}`;
          }
        }

        const cleanFinal = sanitizeText(finalText, CHAT_MAX_LENGTH);
        if (cleanFinal) {
          onTranscriptRef.current(cleanFinal, false);
          return;
        }

        const now = Date.now();
        const cleanInterim = sanitizeText(interim, CHAT_MAX_LENGTH);
        if (cleanInterim && now - lastInterimMsRef.current >= 450) {
          lastInterimMsRef.current = now;
          onTranscriptRef.current(cleanInterim, true);
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone permission denied');
          stopRecognition();
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setError(`STT error: ${event.error}`);
        }
      };

      rec.onend = () => {
        if (shouldListenRef.current) {
          try {
            rec.start();
          } catch {
            stopRecognition();
          }
        } else {
          setListening(false);
        }
      };

      try {
        rec.start();
      } catch {
        setError('Could not start speech recognition');
        stopRecognition();
      }
    },
    [stopRecognition],
  );

  const toggleListening = useCallback(() => {
    if (!supported) return;
    if (shouldListenRef.current) {
      stopRecognition();
    } else {
      startRecognition(lang);
    }
  }, [lang, startRecognition, stopRecognition, supported]);

  const updateLang = useCallback(
    (nextLang: SpeechLang) => {
      setLang(nextLang);
      if (shouldListenRef.current) {
        startRecognition(nextLang);
      }
    },
    [startRecognition],
  );

  useEffect(() => {
    return () => {
      stopRecognition();
    };
  }, [stopRecognition]);

  return {
    supported,
    listening,
    lang,
    setLang: updateLang,
    error,
    toggleListening,
  };
}
