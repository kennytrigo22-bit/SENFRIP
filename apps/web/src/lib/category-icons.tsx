import {
  Shirt,
  Footprints,
  Sofa,
  Baby,
  Smartphone,
  Laptop,
  Guitar,
  Dumbbell,
  BookOpen,
  Car,
  Bike,
  Gamepad2,
  Wrench,
  Gem,
  Tag,
  type LucideIcon,
} from "lucide-react";

export interface CatalogCategory {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
}

// L'icône se déduit du CONTENU de la catégorie, jamais de sa position dans la
// liste. Une version antérieure piochait dans un tableau d'icônes de vêtements
// par index : « Meubles » héritait d'un t-shirt, et toute catégorie créée
// ensuite par un admin recevait une icône au hasard.
//
// Les mots-clés sont cherchés dans le slug (donc sans accent ni casse) : une
// catégorie « Électronique » ou « Instruments de musique » créée demain depuis
// le back-office tombe sur la bonne icône sans toucher au code, et `Tag` reste
// le repli neutre pour tout ce qui n'est pas prévu — bien plus honnête qu'un
// vêtement arbitraire.
//
// L'ordre compte : « Vêtements Enfant » doit rencontrer la règle « enfant »
// avant la règle « vetement », sinon il hériterait d'un t-shirt au lieu du
// pictogramme enfant.
const CATEGORY_ICON_RULES: Array<[readonly string[], LucideIcon]> = [
  [["meuble", "maison", "deco", "jardin"], Sofa],
  [["bebe", "enfant", "puericulture"], Baby],
  [["chaussure", "basket", "sandale", "botte"], Footprints],
  [["telephone", "smartphone", "mobile"], Smartphone],
  [["informatique", "ordinateur", "electromenager", "electronique", "high-tech"], Laptop],
  [["musique", "instrument"], Guitar],
  [["sport", "fitness", "musculation"], Dumbbell],
  [["livre", "bd", "manga", "papeterie"], BookOpen],
  [["velo", "trottinette"], Bike],
  [["auto", "moto", "voiture", "piece"], Car],
  [["jeu", "jouet", "console"], Gamepad2],
  [["bricolage", "outil", "outillage"], Wrench],
  [["bijou", "montre", "accessoire"], Gem],
  [["vetement", "mode", "homme", "femme"], Shirt],
];

export function categoryIcon(category: Pick<CatalogCategory, "slug" | "name">): LucideIcon {
  const haystack = `${category.slug} ${category.name}`.toLowerCase();
  for (const [keywords, Icon] of CATEGORY_ICON_RULES) {
    if (keywords.some((keyword) => haystack.includes(keyword))) return Icon;
  }
  return Tag;
}

// Les catégories racine viennent de la base avec des noms complets
// (« Vêtements Homme ») ; la rangée d'icônes de l'accueil affiche une version
// courte (« Hommes ») pour rester lisible en pastille compacte.
const SHORT_CATEGORY_LABELS: Record<string, string> = {
  "Vêtements Homme": "Hommes",
  "Vêtements Femme": "Femmes",
  "Vêtements Enfant": "Enfants",
};

export function shortCategoryLabel(name: string) {
  return SHORT_CATEGORY_LABELS[name] ?? name;
}
