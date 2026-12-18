export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-16 sm:px-6">
      <span className="w-fit rounded-pill bg-brand-tint px-3 py-1 text-xs font-bold text-brand">
        For teachers · CBSE Class 10 &amp; 12
      </span>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Panda Teacher Companion</h1>
      <p className="max-w-prose text-lg text-muted">
        Ready-to-teach kits for any NCERT topic, in English and हिन्दी: explanations, examples, stories, mnemonics, key
        terms and exam questions, with the textbook page for every fact.
      </p>
      <p className="text-sm text-muted">The teaching workspace is being built. This page will become the sign-in screen.</p>
      <footer className="mt-auto pt-12 text-xs text-muted">
        Unofficial entry to the LearningPanda National AI Agents Hackathon 2026 by Team Render Nest.
      </footer>
    </main>
  );
}
