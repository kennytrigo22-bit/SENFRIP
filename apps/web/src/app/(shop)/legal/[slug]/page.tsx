import { notFound } from "next/navigation";

type LegalSlug =
  | "conditions-utilisation"
  | "conditions-vente"
  | "conditions-vente-vendeur"
  | "confidentialite"
  | "cookies";

type AgreementType = "CGU" | "CGV_ACHETEUR" | "CGV_VENDEUR" | "POLITIQUE_CONFIDENTIALITE";

// Textes publiés et versionnés depuis l'admin (CGU / CGV).
const AGREEMENT_TYPE_BY_SLUG: Partial<Record<LegalSlug, AgreementType>> = {
  "conditions-utilisation": "CGU",
  "conditions-vente": "CGV_ACHETEUR",
  "conditions-vente-vendeur": "CGV_VENDEUR",
  confidentialite: "POLITIQUE_CONFIDENTIALITE",
};

const PAGE_TITLES: Record<LegalSlug, string> = {
  "conditions-utilisation": "Conditions Générales d'Utilisation",
  "conditions-vente": "Conditions Générales de Vente — Acheteurs",
  "conditions-vente-vendeur": "Conditions Générales de Vente — Vendeurs",
  confidentialite: "Politique de confidentialité",
  cookies: "Politique de cookies",
};

const COOKIES_CONTENT = `KatiKati utilise des cookies strictement nécessaires au fonctionnement du site : maintien de
votre session de connexion, contenu de votre panier, et préférence d'affichage clair/sombre.

Nous n'utilisons aucun cookie publicitaire ni de traceur tiers à des fins de profilage. Ces
cookies techniques ne peuvent pas être désactivés individuellement sans empêcher le
fonctionnement du site (connexion, achats, publication d'articles).

Vous pouvez à tout moment effacer les cookies stockés par KatiKati depuis les réglages de votre
navigateur.`;

async function getActiveAgreement(type: AgreementType) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/agreements/active/${type}`, {
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as { version: string; content: string; publishedAt: string | null } | null;
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!(slug in PAGE_TITLES)) notFound();
  const legalSlug = slug as LegalSlug;

  const agreementType = AGREEMENT_TYPE_BY_SLUG[legalSlug];
  const agreement = agreementType ? await getActiveAgreement(agreementType) : null;
  const content = agreementType ? agreement?.content : COOKIES_CONTENT;

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-8 lg:px-8 lg:py-12">
      <h1 className="font-heading text-2xl font-extrabold text-ink lg:text-3xl">{PAGE_TITLES[legalSlug]}</h1>
      {agreement?.version && (
        <p className="mt-1 text-xs font-semibold text-muted">
          Version {agreement.version}
          {agreement.publishedAt && ` — publiée le ${new Date(agreement.publishedAt).toLocaleDateString("fr-FR")}`}
        </p>
      )}

      {agreementType && !content ? (
        <p className="mt-6 text-sm text-muted">Ce document n&apos;est pas encore disponible.</p>
      ) : (
        <p className="mt-6 whitespace-pre-wrap text-sm leading-relaxed text-ink">{content}</p>
      )}
    </main>
  );
}
