import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">Page introuvable</h1>
      <p className="text-neutral-600">Cette page n&apos;existe pas ou plus.</p>
      <Link href="/" className="text-brand-600 underline">
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
