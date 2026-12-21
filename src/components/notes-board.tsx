"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client/api";
import { pick } from "@/lib/ui-text";
import type { Note, NoteKind } from "@/lib/notes";

type Lang = "en" | "hi" | "ta";

/** Speech recognition language for the teacher's language (Indian English, Hindi, Tamil). */
const speechLang = (l: Lang) => (l === "hi" ? "hi-IN" : l === "ta" ? "ta-IN" : "en-IN");
const MAX_SECONDS = 300;

// The Web Speech API is not in TypeScript's DOM types; this is the part we use.
interface SpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechEvent {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** The first audio format this browser can record in (Chrome/Firefox: webm or ogg; Safari: mp4). */
function recorderType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported(t));
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "21 Dec 2026, 20:34" in India time. Built by hand, not with toLocaleString, so the server and the browser
 * print exactly the same text (their locale data differ, e.g. "pm" vs "PM", which breaks hydration).
 */
export function when(iso: string): string {
  const d = new Date(new Date(`${iso.replace(" ", "T")}Z`).getTime() + 330 * 60_000); // UTC+5:30
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm}`;
}

const tabClass = (on: boolean) =>
  `rounded-pill px-4 py-2 text-sm font-semibold transition-colors ${on ? "bg-brand text-on-brand" : "text-ink hover:bg-brand-tint"}`;

/** Notes: type a note, dictate one (speech to text in the browser), or record a voice note. */
export function NotesBoard({ initial, language }: { initial: Note[]; language: Lang }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const [notes, setNotes] = useState<Note[]>(initial);
  const [mode, setMode] = useState<NoteKind>("typed");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);
  const [query, setQuery] = useState("");

  // Dictation
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const recognition = useRef<Recognition | null>(null);
  const wantListening = useRef(false);
  const [canDictate, setCanDictate] = useState(true);

  // Voice note
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; seconds: number } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [canRecord, setCanRecord] = useState(true);

  useEffect(() => {
    // Feature checks run in the browser only (the server render assumes both are available).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanDictate(Boolean(recognitionCtor()));
    setCanRecord(Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined");
    return () => {
      wantListening.current = false;
      recognition.current?.stop();
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => () => {
    if (clip) URL.revokeObjectURL(clip.url);
  }, [clip]);

  const switchMode = (m: NoteKind) => {
    if (listening) stopDictation();
    if (recording) stopRecording();
    setMessage(null);
    setMode(m);
  };

  // ----- Dictation -----
  const startDictation = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return setCanDictate(false);
    const r = new Ctor();
    r.lang = speechLang(language);
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let finalText = "";
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else pending += res[0].transcript;
      }
      if (finalText.trim()) setBody((b) => (b && !/\s$/.test(b) ? `${b} ` : b) + finalText.trim());
      setInterim(pending);
    };
    r.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      wantListening.current = false;
      setMessage({
        tone: "error",
        text:
          e.error === "not-allowed" || e.error === "service-not-allowed"
            ? L("The microphone is blocked. Allow it for this site in the browser's address bar and try again. In an app's built-in browser, open this site in Chrome, Edge or Safari instead.", "माइक्रोफ़ोन बंद है। ब्राउज़र के पता बार में इस साइट के लिए अनुमति दें और फिर से कोशिश करें। किसी ऐप के अंदर के ब्राउज़र में हों तो यह साइट Chrome, Edge या Safari में खोलें।")
            : L("Dictation stopped. Check your internet connection and try again.", "डिक्टेशन रुक गया। इंटरनेट जाँचें और फिर से कोशिश करें।"),
      });
    };
    // Browsers end recognition after a pause; keep listening until the teacher presses Stop.
    r.onend = () => {
      setInterim("");
      if (wantListening.current) {
        try {
          r.start();
          return;
        } catch {
          /* fall through */
        }
      }
      setListening(false);
    };
    recognition.current = r;
    wantListening.current = true;
    setMessage(null);
    try {
      r.start();
      setListening(true);
    } catch {
      wantListening.current = false;
    }
  };

  const stopDictation = () => {
    wantListening.current = false;
    recognition.current?.stop();
    setListening(false);
  };

  // ----- Voice note -----
  const startRecording = async () => {
    setMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = recorderType();
      const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      const started = Date.now();
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timer.current) clearInterval(timer.current);
        const blob = new Blob(chunks, { type: (rec.mimeType || type || "audio/webm").split(";")[0] });
        setClip({ blob, url: URL.createObjectURL(blob), seconds: Math.round((Date.now() - started) / 1000) });
        setRecording(false);
      };
      recorder.current = rec;
      rec.start(1000);
      setSeconds(0);
      setRecording(true);
      timer.current = setInterval(() => {
        const s = Math.round((Date.now() - started) / 1000);
        setSeconds(s);
        if (s >= MAX_SECONDS && rec.state === "recording") rec.stop();
      }, 500);
    } catch {
      setMessage({
        tone: "error",
        text: L("Could not use the microphone. Allow it for this site in the browser's address bar and try again. In an app's built-in browser, open this site in Chrome, Edge or Safari instead.", "माइक्रोफ़ोन नहीं चल सका। ब्राउज़र के पता बार में इस साइट के लिए अनुमति दें और फिर से कोशिश करें। किसी ऐप के अंदर के ब्राउज़र में हों तो यह साइट Chrome, Edge या Safari में खोलें।"),
      });
    }
  };

  const stopRecording = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const discardClip = () => setClip(null);

  // ----- Save -----
  const reset = () => {
    setTitle("");
    setBody("");
    setInterim("");
    setClip(null);
  };

  const save = async () => {
    if (listening) stopDictation();
    setSaving(true);
    setMessage(null);
    try {
      let r: Response;
      if (mode === "voice") {
        if (!clip) return;
        const form = new FormData();
        const ext = clip.blob.type.includes("mp4") ? "m4a" : clip.blob.type.includes("ogg") ? "ogg" : "webm";
        form.append("audio", clip.blob, `voice-note.${ext}`);
        form.append("duration_s", String(clip.seconds));
        form.append("title", title);
        form.append("body", body);
        r = await apiFetch("/api/notes", { method: "POST", body: form });
      } else {
        r = await apiFetch("/api/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: mode, title, body }) });
      }
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.message ?? L("Could not save the note.", "नोट सहेजा नहीं जा सका।"));
      setNotes((n) => [data.note as Note, ...n]);
      reset();
      setMessage({ tone: "info", text: L("Note saved.", "नोट सहेजा गया।") });
    } catch (err) {
      setMessage({ tone: "error", text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const canSave = !saving && !listening && !recording && (mode === "voice" ? Boolean(clip) : body.trim().length > 0);
  const shown = query.trim()
    ? notes.filter((n) => `${n.title}\n${n.body}`.toLowerCase().includes(query.trim().toLowerCase()))
    : notes;

  return (
    <div className="flex flex-col gap-6">
      <section aria-label={L("New note", "नया नोट")} className="flex flex-col gap-4 rounded-card border border-card-border bg-card p-5 shadow-card sm:p-6">
        <div role="tablist" aria-label={L("How to add a note", "नोट कैसे जोड़ें")} className="flex w-fit flex-wrap rounded-pill border border-line bg-surface p-1">
          {(
            [
              ["typed", L("Type", "टाइप करें")],
              ["dictated", L("Dictate", "बोलकर लिखें")],
              ["voice", L("Voice note", "वॉइस नोट")],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} className={tabClass(mode === m)}>
              {label}
            </button>
          ))}
        </div>

        <label className="flex flex-col gap-1 text-sm font-semibold">
          {L("Title (optional)", "शीर्षक (वैकल्पिक)")}
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder={L("e.g. Ideas for tomorrow's Electricity class", "जैसे कल की विद्युत कक्षा के लिए विचार")}
            className="rounded-pill border border-line bg-surface px-4 py-2.5 text-base font-normal"
          />
        </label>

        {mode === "dictated" && (
          <div className="flex flex-wrap items-center gap-3">
            {!canDictate ? (
              <p className="text-sm text-danger">{L("Dictation needs Chrome, Edge or Safari. You can still type the note.", "डिक्टेशन के लिए Chrome, Edge या Safari चाहिए। आप नोट टाइप कर सकते हैं।")}</p>
            ) : listening ? (
              <button type="button" onClick={stopDictation} className="rounded-pill bg-danger px-5 py-2.5 font-bold text-white">
                ■ {L("Stop dictating", "डिक्टेशन रोकें")}
              </button>
            ) : (
              <button type="button" onClick={startDictation} className="btn-primary rounded-pill px-5 py-2.5 font-bold">
                {L("Start dictating", "बोलना शुरू करें")}
              </button>
            )}
            {listening && (
              <span role="status" className="flex items-center gap-2 text-sm text-muted">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" aria-hidden />
                {L("Listening… speak and the words appear below.", "सुन रहे हैं… बोलिए, शब्द नीचे लिखे जाएँगे।")}
              </span>
            )}
            {canDictate && (
              <p className="w-full text-xs text-muted">
                {L(
                  "Your browser turns your speech into text (Chrome uses Google's speech service). Only the text is saved.",
                  "आपका ब्राउज़र आपकी आवाज़ को शब्दों में बदलता है (Chrome में Google की सेवा)। केवल शब्द सहेजे जाते हैं।",
                )}
              </p>
            )}
          </div>
        )}

        {mode === "voice" && (
          <div className="flex flex-col gap-3">
            {!canRecord ? (
              <p className="text-sm text-danger">{L("This browser cannot record audio.", "यह ब्राउज़र आवाज़ रिकॉर्ड नहीं कर सकता।")}</p>
            ) : recording ? (
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={stopRecording} className="rounded-pill bg-danger px-5 py-2.5 font-bold text-white">
                  ■ {L("Stop recording", "रिकॉर्डिंग रोकें")}
                </button>
                <span role="status" className="flex items-center gap-2 font-semibold tabular-nums">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" aria-hidden />
                  {fmt(seconds)} / {fmt(MAX_SECONDS)}
                </span>
              </div>
            ) : clip ? (
              <div className="flex flex-wrap items-center gap-3">
                <audio controls src={clip.url} className="max-w-full" aria-label={L("Your recording", "आपकी रिकॉर्डिंग")} />
                <button type="button" onClick={discardClip} className="rounded-pill border border-line px-4 py-2 text-sm font-semibold hover:border-danger hover:text-danger">
                  {L("Record again", "फिर से रिकॉर्ड करें")}
                </button>
              </div>
            ) : (
              <button type="button" onClick={startRecording} className="btn-primary w-fit rounded-pill px-5 py-2.5 font-bold">
                ● {L("Record a voice note", "वॉइस नोट रिकॉर्ड करें")}
              </button>
            )}
            <p className="text-xs text-muted">{L("Up to 5 minutes. The recording is saved with your notes on this server.", "अधिकतम 5 मिनट। रिकॉर्डिंग आपके नोट्स के साथ इसी सर्वर पर सहेजी जाती है।")}</p>
          </div>
        )}

        <label className="flex flex-col gap-1 text-sm font-semibold">
          {mode === "voice" ? L("Note about the recording (optional)", "रिकॉर्डिंग के बारे में नोट (वैकल्पिक)") : L("Note", "नोट")}
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={mode === "voice" ? 2 : 6}
            maxLength={20000}
            placeholder={
              mode === "dictated"
                ? L("Press Start dictating and speak; you can also type or correct here.", "बोलना शुरू करें दबाएँ और बोलिए; यहाँ टाइप या सुधार भी कर सकते हैं।")
                : L("Write your note…", "अपना नोट लिखें…")
            }
            className="rounded-2xl border border-line bg-surface px-4 py-3 text-base font-normal leading-relaxed"
          />
          {interim && <span className="text-sm font-normal italic text-muted" aria-live="polite">{interim}</span>}
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={save} disabled={!canSave} className="btn-primary rounded-pill px-7 py-3 font-bold disabled:opacity-50">
            {saving ? L("Saving…", "सहेज रहे हैं…") : L("Save note", "नोट सहेजें")}
          </button>
          {message && (
            <p role={message.tone === "error" ? "alert" : "status"} className={`text-sm ${message.tone === "error" ? "text-danger" : "text-success"}`}>
              {message.text}
            </p>
          )}
        </div>
      </section>

      <section aria-label={L("Your notes", "आपके नोट्स")} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold">
            {L("Your notes", "आपके नोट्स")} <span className="text-base font-normal text-muted">({notes.length})</span>
          </h2>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={L("Search notes", "नोट्स खोजें")}
            aria-label={L("Search notes", "नोट्स खोजें")}
            className="min-w-0 rounded-pill border border-line bg-card px-4 py-2"
          />
        </div>
        {shown.length === 0 ? (
          <p className="rounded-card border border-card-border bg-card p-6 text-muted shadow-card">
            {notes.length ? L("No notes match that search.", "खोज से कोई नोट नहीं मिला।") : L("No notes yet. Type, dictate or record your first one above.", "अभी कोई नोट नहीं। ऊपर पहला नोट टाइप करें, बोलें या रिकॉर्ड करें।")}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {shown.map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                language={language}
                onChange={(next) => setNotes((list) => list.map((x) => (x.id === next.id ? next : x)))}
                onDelete={() => setNotes((list) => list.filter((x) => x.id !== n.id))}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function NoteCard({ note, language, onChange, onDelete }: { note: Note; language: Lang; onChange: (n: Note) => void; onDelete: () => void }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const kindLabel = { typed: L("Typed", "टाइप किया"), dictated: L("Dictated", "बोलकर लिखा"), voice: L("Voice note", "वॉइस नोट") }[note.kind];
  const heading = note.title || (note.body ? note.body.split("\n")[0].slice(0, 80) : kindLabel);

  const saveEdit = async () => {
    setBusy(true);
    setError(null);
    const r = await apiFetch(`/api/notes/${note.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ title, body }) });
    const data = await r.json().catch(() => null);
    setBusy(false);
    if (!r.ok) return setError(data?.message ?? L("Could not save the change.", "बदलाव सहेजा नहीं जा सका।"));
    onChange(data.note);
    setEditing(false);
  };

  const remove = async () => {
    setBusy(true);
    const r = await apiFetch(`/api/notes/${note.id}`, { method: "DELETE" });
    setBusy(false);
    if (r.ok) onDelete();
    else setError(L("Could not delete the note.", "नोट हटाया नहीं जा सका।"));
  };

  return (
    <li className="rounded-card border border-card-border bg-card p-5 shadow-card" aria-label={heading}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-ink">{heading}</h3>
          <p className="mt-0.5 text-xs text-muted">
            <span className="chip py-0.5">{kindLabel}</span> <time dateTime={`${note.updated_at.replace(" ", "T")}Z`}>{when(note.updated_at)}</time>
            {note.duration_s != null && ` · ${fmt(note.duration_s)}`}
          </p>
        </div>
        {!editing && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(true)} className="rounded-pill border border-line px-3 py-1.5 text-sm font-semibold hover:border-brand">
              {L("Edit", "बदलें")}
            </button>
            {confirming ? (
              <>
                <button type="button" onClick={remove} disabled={busy} className="rounded-pill bg-danger px-3 py-1.5 text-sm font-semibold text-white">
                  {L("Delete", "हटाएँ")}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="rounded-pill border border-line px-3 py-1.5 text-sm font-semibold">
                  {L("Keep", "रखें")}
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="rounded-pill border border-line px-3 py-1.5 text-sm font-semibold hover:border-danger hover:text-danger" aria-label={`${L("Delete", "हटाएँ")}: ${heading}`}>
                {L("Delete", "हटाएँ")}
              </button>
            )}
          </div>
        )}
      </div>
      {note.has_audio && <audio controls preload="none" src={`/api/notes/${note.id}/audio`} className="mt-3 w-full max-w-md" aria-label={`${L("Recording", "रिकॉर्डिंग")}: ${heading}`} />}
      {editing ? (
        <div className="mt-3 flex flex-col gap-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} aria-label={L("Title", "शीर्षक")} className="rounded-pill border border-line bg-surface px-4 py-2" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={20000} aria-label={L("Note", "नोट")} className="rounded-2xl border border-line bg-surface px-4 py-3 leading-relaxed" />
          <div className="flex gap-2">
            <button type="button" onClick={saveEdit} disabled={busy || (!body.trim() && !note.has_audio)} className="btn-primary rounded-pill px-5 py-2 font-bold disabled:opacity-50">
              {L("Save", "सहेजें")}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setTitle(note.title);
                setBody(note.body);
              }}
              className="rounded-pill border border-line px-5 py-2 font-semibold"
            >
              {L("Cancel", "रद्द करें")}
            </button>
          </div>
        </div>
      ) : (
        note.body && <p className="mt-3 whitespace-pre-wrap leading-relaxed text-ink">{note.body}</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </li>
  );
}
