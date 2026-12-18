"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function SignInCard() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/auth/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message ?? "Could not sign in.");
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-4 rounded-card border border-card-border bg-card p-6 shadow-card sm:p-8">
      <span className="w-fit rounded-pill bg-brand-tint px-3 py-1 text-xs font-bold text-brand">For teachers · शिक्षकों के लिए</span>
      <h1 className="font-display text-3xl font-extrabold">Sign in</h1>
      <p className="text-muted">Plan lessons for CBSE Class 10 and 12 in English and हिन्दी, with every fact linked to its NCERT page.</p>
      <label htmlFor="teacher-name" className="flex flex-col gap-1 text-sm font-semibold text-ink">
        Your name <span className="font-normal text-muted">(optional, shown only to you)</span>
        <input
          id="teacher-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="name"
          placeholder="e.g. Mrs. Sharma"
          className="rounded-xl border border-line bg-surface px-4 py-2.5 text-base font-normal"
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="rounded-pill px-6 py-3 font-bold text-on-brand shadow-card disabled:opacity-60"
        style={{ backgroundImage: "linear-gradient(135deg, var(--brand), var(--brand-2))" }}
      >
        {busy ? "Signing in…" : "Continue as demo teacher"}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p className="text-xs text-muted">
        Demo sign-in has no password and is meant for running the project locally and for judging. Only your name is stored, on this computer. No student data is collected.
      </p>
    </form>
  );
}
