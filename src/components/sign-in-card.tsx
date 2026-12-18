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
      <h2 className="font-display text-2xl font-extrabold">Sign in</h2>
      <p className="text-muted">Start planning in under a minute. Your saved kits stay in this browser.</p>
      <label htmlFor="teacher-name" className="flex flex-col gap-1 text-sm font-semibold text-ink">
        Your name <span className="font-normal text-muted">(optional, shown only to you)</span>
        <input
          id="teacher-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          autoComplete="name"
          placeholder="e.g. Mrs. Sharma"
          className="rounded-pill border border-line bg-surface px-5 py-3 text-base font-normal"
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className="btn-primary rounded-pill px-8 py-4 font-bold disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Continue as demo teacher"}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p className="text-xs text-muted">
        Demo sign-in has no password and is meant for running the project locally and for judging. Only your name is stored, on this computer, tied to this browser. No student data is collected.
      </p>
    </form>
  );
}
