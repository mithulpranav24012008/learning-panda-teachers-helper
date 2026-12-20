/** Shown inside the iframe when the LearningPanda link is missing, expired or already used. */
export function EmbedExpired({ reason }: { reason: string }) {
  const text =
    reason === "not_configured"
      ? "Teacher tools are not connected to LearningPanda on this server yet."
      : reason === "not_teacher"
        ? "Teacher tools are for teacher accounts."
        : "This link has expired or was already used. Open Teacher tools again from LearningPanda.";
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="font-display text-xl font-bold text-ink">Panda Teacher Companion</p>
      <p className="text-muted">{text}</p>
      <p className="text-xs text-muted">इस लिंक की समय-सीमा समाप्त हो गई है। LearningPanda से फिर से खोलें।</p>
    </main>
  );
}
