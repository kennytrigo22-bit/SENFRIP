import { Injectable } from "@nestjs/common";
import Anthropic from "@anthropic-ai/sdk";
import { ArticleStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { StorageService } from "../../storage/storage.service";
import { ArticlesService } from "../articles/articles.service";
import { ArticleSort } from "../articles/dto/query-articles.dto";

// Article renvoyé au widget pour l'afficher en carte cliquable sous la
// réponse de Katy (le texte, lui, ne contient pas de lien : il peut être lu
// à voix haute).
export interface AssistantArticleCard {
  id: string;
  title: string;
  price: number;
  photoUrl: string | null;
  status: ArticleStatus;
}

const STATUS_LABELS: Partial<Record<ArticleStatus, string>> = {
  EN_LIGNE: "disponible",
  RESERVE: "réservé (une commande est en cours, il peut redevenir disponible)",
  VENDU: "vendu",
};

const SEARCH_LIMIT = 8;

// Outils de Katy : uniquement des lectures du catalogue PUBLIC du site
// (articles en ligne, catégories, livraison). Aucun accès au web, aux
// comptes, aux commandes ni aux coordonnées des membres.
export const ASSISTANT_TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "rechercher_articles",
    description:
      "Recherche des articles actuellement en vente sur KatiKati. Utilise-la pour toute question sur ce qui est disponible, les prix, les marques ou les tailles. Les filtres sont facultatifs et se combinent. Renvoie au plus 8 articles avec leur identifiant, titre, prix en FCFA, état, catégorie, marque, taille, quantité disponible et le nombre total de résultats.",
    input_schema: {
      type: "object",
      properties: {
        texte: { type: "string", description: "Mots-clés cherchés dans le titre et la description (ex. « robe wax », « iPhone »)." },
        categorie_id: { type: "string", description: "Identifiant d'une catégorie, obtenu avec lister_categories." },
        prix_min: { type: "integer", description: "Prix minimum en FCFA." },
        prix_max: { type: "integer", description: "Prix maximum en FCFA." },
        marque: { type: "string", description: "Marque exacte (ex. « Nike »)." },
        taille: { type: "string", description: "Taille exacte (ex. « M », « 42 »)." },
        tri: {
          type: "string",
          enum: ["recent", "prix_croissant", "prix_decroissant"],
          description: "Ordre des résultats ; par défaut les plus récents.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "details_article",
    description:
      "Donne la fiche complète d'un article à partir de son identifiant : description, prix, état, statut (disponible, réservé ou vendu), quantité, catégorie, marque, taille, ville et note du vendeur, nombre de photos.",
    input_schema: {
      type: "object",
      properties: {
        article_id: { type: "string", description: "Identifiant de l'article, obtenu avec rechercher_articles." },
      },
      required: ["article_id"],
      additionalProperties: false,
    },
  },
  {
    name: "lister_categories",
    description: "Liste les catégories et sous-catégories du catalogue avec leur identifiant.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "infos_livraison",
    description:
      "Donne les zones de livraison à domicile avec leur prix en FCFA, et les points relais (adresse, ville, horaires) où déposer ou retirer un colis.",
    input_schema: { type: "object", properties: {}, additionalProperties: false },
  },
];

@Injectable()
export class AssistantToolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly articlesService: ArticlesService,
    private readonly storage: StorageService,
  ) {}

  // Exécute un outil et renvoie son résultat en JSON, plus les articles à
  // montrer en cartes. Une erreur devient un résultat `is_error` lisible par
  // Katy plutôt qu'une exception : elle peut alors s'excuser ou reformuler.
  async run(
    name: string,
    input: Record<string, unknown>,
  ): Promise<{ content: string; isError: boolean; cards: AssistantArticleCard[] }> {
    try {
      switch (name) {
        case "rechercher_articles":
          return { ...(await this.searchArticles(input)), isError: false };
        case "details_article":
          return { ...(await this.articleDetails(String(input.article_id ?? ""))), isError: false };
        case "lister_categories":
          return { content: JSON.stringify(await this.listCategories()), isError: false, cards: [] };
        case "infos_livraison":
          return { content: JSON.stringify(await this.deliveryInfo()), isError: false, cards: [] };
        default:
          return { content: `Outil inconnu : ${name}`, isError: true, cards: [] };
      }
    } catch (error) {
      return { content: `Erreur : ${(error as Error).message}`, isError: true, cards: [] };
    }
  }

  private async searchArticles(input: Record<string, unknown>) {
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
    const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : undefined);
    const sort =
      input.tri === "prix_croissant"
        ? ArticleSort.PRICE_ASC
        : input.tri === "prix_decroissant"
          ? ArticleSort.PRICE_DESC
          : ArticleSort.RECENT;

    const result = await this.articlesService.findCatalog({
      q: str(input.texte),
      categoryId: str(input.categorie_id),
      minPrice: int(input.prix_min),
      maxPrice: int(input.prix_max),
      brand: str(input.marque),
      size: str(input.taille),
      sort,
      page: 1,
      pageSize: SEARCH_LIMIT,
    });

    const articles = result.items.map((a) => ({
      id: a.id,
      titre: a.title,
      prix_fcfa: a.price,
      etat: a.grade?.label ?? null,
      categorie: a.category?.name ?? null,
      marque: a.brand,
      taille: a.size,
      quantite_disponible: a.quantityAvailable,
      ville_vendeur: a.seller?.city ?? null,
    }));
    const cards = result.items.map((a) => ({
      id: a.id,
      title: a.title,
      price: a.price,
      photoUrl: a.photos[0]?.url ?? null,
      status: a.status,
    }));
    return { content: JSON.stringify({ total_resultats: result.total, articles }), cards };
  }

  private async articleDetails(id: string) {
    const article = await this.prisma.article.findFirst({
      where: { id, status: { in: [ArticleStatus.EN_LIGNE, ArticleStatus.RESERVE, ArticleStatus.VENDU] } },
      include: {
        photos: { orderBy: { sortOrder: "asc" } },
        category: { include: { parent: true } },
        grade: true,
        seller: {
          select: { firstName: true, city: true, vendorProfile: { select: { ratingAverage: true, ratingCount: true } } },
        },
      },
    });
    if (!article) {
      return { content: JSON.stringify({ erreur: "Article introuvable ou plus en vente." }), cards: [] };
    }

    const details = {
      id: article.id,
      titre: article.title,
      description: article.description,
      prix_fcfa: article.price,
      statut: STATUS_LABELS[article.status] ?? "indisponible",
      quantite_disponible: article.quantityAvailable,
      etat: article.grade ? { nom: article.grade.label, description: article.grade.description } : null,
      categorie: article.category.parent
        ? `${article.category.parent.name} > ${article.category.name}`
        : article.category.name,
      marque: article.brand,
      taille: article.size,
      nombre_photos: article.photos.length,
      vendeur: {
        prenom: article.seller.firstName,
        ville: article.seller.city,
        note_moyenne: article.seller.vendorProfile?.ratingAverage ?? null,
        nombre_avis: article.seller.vendorProfile?.ratingCount ?? 0,
      },
      publie_le: article.createdAt.toISOString().slice(0, 10),
    };
    const firstPhoto = article.photos[0]?.url;
    const card: AssistantArticleCard = {
      id: article.id,
      title: article.title,
      price: article.price,
      photoUrl: firstPhoto ? this.storage.rewriteUrl(firstPhoto) : null,
      status: article.status,
    };
    return { content: JSON.stringify(details), cards: [card] };
  }

  private async listCategories() {
    const categories = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
      select: { id: true, name: true, parentId: true },
    });
    const roots = categories.filter((c) => !c.parentId);
    return roots.map((root) => ({
      id: root.id,
      nom: root.name,
      sous_categories: categories.filter((c) => c.parentId === root.id).map((c) => ({ id: c.id, nom: c.name })),
    }));
  }

  private async deliveryInfo() {
    const [zones, points] = await Promise.all([
      this.prisma.deliveryZone.findMany({ where: { isActive: true }, orderBy: { price: "asc" } }),
      this.prisma.pointRelais.findMany({ where: { isActive: true }, orderBy: { city: "asc" } }),
    ]);
    return {
      livraison_a_domicile: zones.map((z) => ({ zone: z.name, quartiers: z.description, prix_fcfa: z.price })),
      points_relais: points.map((p) => ({ nom: p.name, adresse: p.address, ville: p.city, horaires: p.hours })),
    };
  }
}
