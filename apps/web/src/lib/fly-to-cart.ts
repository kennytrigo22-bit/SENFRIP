"use client";

// Marqueur posé sur chaque icône de panier (en-tête mobile, en-tête bureau,
// barre du bas). Plusieurs existent en même temps dans le DOM ; seule celle
// qui est réellement visible sert de cible.
export const CART_TARGET_ATTR = "data-cart-target";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// L'en-tête bureau et la barre du bas coexistent dans le DOM, masqués l'un ou
// l'autre par des classes responsive. `offsetParent === null` écarte ce qui est
// en `display:none`, et on garde la cible la plus proche du bord bas de l'écran
// — c'est celle vers laquelle l'œil s'attend à voir partir l'article.
function findCartTarget(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = [...document.querySelectorAll<HTMLElement>(`[${CART_TARGET_ATTR}]`)].filter(
    (el) => el.offsetParent !== null && el.getBoundingClientRect().width > 0,
  );
  if (candidates.length === 0) return null;
  return candidates.reduce((best, el) =>
    el.getBoundingClientRect().top > best.getBoundingClientRect().top ? el : best,
  );
}

function pulse(target: HTMLElement) {
  target.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.25)" },
      { transform: "scale(0.95)" },
      { transform: "scale(1)" },
    ],
    { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
  );
}

// Miniaturise l'article et l'envoie dans l'icône du panier.
//
// Le vol se fait sur un CLONE en position fixe, hors du flux : animer l'élément
// d'origine le ferait disparaître de la grille pendant le trajet et décalerait
// les cartes voisines.
//
// La trajectoire n'est pas une ligne droite — une image qui glisse en diagonale
// se lit comme un glissement d'interface, pas comme un objet qu'on lance. Le
// point intermédiaire relevé au-dessus de la corde donne l'arc d'un objet jeté.
export function flyToCart(source: HTMLElement | null): Promise<void> {
  if (!source || typeof document === "undefined") return Promise.resolve();

  const target = findCartTarget();
  if (!target) return Promise.resolve();

  // Mouvement réduit demandé : on garde le retour (la pulsation du panier),
  // on supprime le trajet.
  if (prefersReducedMotion()) {
    pulse(target);
    return Promise.resolve();
  }

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (from.width === 0 || to.width === 0) return Promise.resolve();

  const clone = source.cloneNode(true) as HTMLElement;
  clone.style.position = "fixed";
  clone.style.left = `${from.left}px`;
  clone.style.top = `${from.top}px`;
  clone.style.width = `${from.width}px`;
  clone.style.height = `${from.height}px`;
  clone.style.margin = "0";
  clone.style.zIndex = "60";
  clone.style.pointerEvents = "none";
  clone.style.borderRadius = "16px";
  clone.style.overflow = "hidden";
  clone.style.boxShadow = "0 12px 32px -8px rgb(0 0 0 / 0.35)";
  document.body.appendChild(clone);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  // Hauteur de l'arc : proportionnelle à la distance, plafonnée pour qu'un
  // ajout depuis le haut d'une longue page ne parte pas hors de l'écran.
  const lift = Math.min(160, Math.hypot(dx, dy) * 0.35);

  const animation = clone.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      {
        transform: `translate(${dx * 0.5}px, ${dy * 0.5 - lift}px) scale(0.5)`,
        opacity: 0.95,
        offset: 0.55,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.08)`, opacity: 0.2 },
    ],
    { duration: 700, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" },
  );

  return animation.finished
    .catch(() => undefined)
    .then(() => {
      clone.remove();
      pulse(target);
    });
}
