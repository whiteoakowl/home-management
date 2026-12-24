"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { splitSpokenItems } from "@/lib/voice-list";
import { cn } from "@/lib/utils";

type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onresult: ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
type RecognitionCtor = new () => Recognition;

const recognitionCtor = (): RecognitionCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
// iPhone/iPad Safari: "continuous" listening is unreliable, so listen for one go.
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const KEYBOARD_TIP = "Tip: tap the box and use the microphone on your keyboard instead.";

/**
 * Speak to add items: "milk, eggs and two pounds of apples" fills the add box
 * with one item per line, ready to check and add. Uses the browser's own
 * speech recognition (where available); nothing is recorded or stored.
 *
 * It never gets stuck: Stop always ends it straight away (keeping what was
 * heard), it gives up with a message if listening never really starts (some
 * phones, especially apps added to the iPhone Home Screen), and it stops by
 * itself after a minute.
 */
export function VoiceAddButton({ onItems, onStatus, split = true, className }: { onItems: (items: string[]) => number; onStatus: (text: string | null) => void; split?: boolean; className?: string }) {
  const rec = useRef<Recognition | null>(null);
  const finishRef = useRef<(() => void) | null>(null);
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSupported(!!recognitionCtor()), 0);
    return () => {
      clearTimeout(t);
      rec.current?.abort();
    };
  }, []);

  if (!supported) return null;

  const start = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.interimResults = true;
    r.continuous = !isIOS();
    let added = 0;
    let interim = "";
    let started = false;
    let heardAnything = false;
    let error: string | null = null;
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    // One way out, however it ends (stop, end, error, timeout).
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      // Some phones only ever give "in progress" words: keep them rather than lose them.
      if (interim.trim()) added += onItems(splitSpokenItems(interim, { split }));
      interim = "";
      rec.current = null;
      finishRef.current = null;
      setListening(false);
      onStatus(
        added
          ? `${added} item${added === 1 ? "" : "s"} added to the box. Check them, then tap Add.`
          : error ?? (heardAnything ? "Those were already in the box." : `Didn't hear anything. ${KEYBOARD_TIP}`),
      );
    };
    finishRef.current = finish;

    r.onstart = () => {
      started = true;
      onStatus("Listening… say your items, like “milk, eggs and two pounds of apples”. Tap Stop when you're done.");
    };
    r.onresult = (e) => {
      heardAnything = true;
      let now = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i]!;
        if (res.isFinal) added += onItems(splitSpokenItems(res[0].transcript, { split }));
        else now += res[0].transcript;
      }
      interim = now;
      onStatus(now ? `Hearing: “${now}”` : `${added} item${added === 1 ? "" : "s"} added so far… keep going or tap Stop.`);
    };
    r.onerror = (e) => {
      error =
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? `The microphone is blocked for this site. Allow it in your browser or phone settings. ${KEYBOARD_TIP}`
          : e.error === "no-speech"
            ? `Didn't hear anything. Try again closer to the phone. ${KEYBOARD_TIP}`
            : e.error === "aborted"
              ? null
              : `Voice adding didn't work this time. ${KEYBOARD_TIP}`;
      finish();
    };
    r.onend = finish;

    // Never really started (no "start" within a few seconds): give up with a tip.
    timers.push(
      setTimeout(() => {
        if (!started && !done) {
          error = `Voice adding isn't available here. ${KEYBOARD_TIP}`;
          try {
            r.abort();
          } catch {
            /* already ended */
          }
          finish();
        }
      }, 5000),
    );
    // Don't listen forever.
    timers.push(setTimeout(() => stop(), 60_000));

    rec.current = r;
    onStatus("Starting the microphone…");
    try {
      r.start();
      setListening(true);
    } catch {
      error = `Voice adding didn't start. ${KEYBOARD_TIP}`;
      finish();
    }
  };

  /** Stop now. If the phone doesn't confirm within a moment, end it anyway. */
  const stop = () => {
    const r = rec.current;
    const finish = finishRef.current;
    if (!r || !finish) return setListening(false);
    try {
      r.stop();
    } catch {
      /* already ended */
    }
    setTimeout(() => {
      try {
        r.abort();
      } catch {
        /* already ended */
      }
      finish();
    }, 1200);
  };

  return (
    <button
      type="button"
      onClick={() => (listening ? stop() : start())}
      aria-pressed={listening}
      aria-label={listening ? "Stop listening" : "Speak items to add"}
      title={listening ? "Stop listening" : "Speak items to add"}
      className={cn(
        "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-sm font-semibold focus-visible:ring-4 focus-visible:ring-primary-200 focus-visible:outline-none",
        listening ? "border-wine-300 bg-wine-50 text-wine-700" : "border-line-strong bg-surface text-ink hover:bg-sunken",
        className,
      )}
    >
      {listening ? (
        <>
          <span className="size-2 animate-pulse rounded-full bg-wine-500 motion-reduce:animate-none" aria-hidden />
          <Square className="size-3.5 fill-current" aria-hidden /> Stop
        </>
      ) : (
        <>
          <Mic className="size-4" aria-hidden /> Speak
        </>
      )}
    </button>
  );
}
