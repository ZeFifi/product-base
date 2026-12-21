import { createFileRoute } from '@tanstack/react-router';

// Marketing routes keep server rendering for SEO. App routes behind a login can set `ssr: false`.
export const Route = createFileRoute('/')({
  component: Landing,
});

function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <h1 className="text-4xl font-bold tracking-tight">Product Base</h1>
      <p className="text-lg text-ink-muted">
        Replace this sentence with the promise of the product.
      </p>
      <a
        href="#get-started"
        className="self-start rounded-md bg-brand px-5 py-3 font-semibold text-brand-contrast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        Get started
      </a>
      <section id="get-started" aria-labelledby="get-started-title" className="pt-12">
        <h2 id="get-started-title" className="text-2xl font-semibold">
          Get started
        </h2>
        <p className="mt-2 text-ink-muted">
          Replace this section with the first step for a visitor.
        </p>
      </section>
    </main>
  );
}
