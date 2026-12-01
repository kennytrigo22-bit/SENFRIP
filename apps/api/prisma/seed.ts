import { PrismaClient, SystemParameterType, CguCgvType } from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { POLITIQUE_CONFIDENTIALITE_V1 } from "./content/politique-confidentialite";
import { CGU_V2, CGV_ACHETEUR_V2, CGV_VENDEUR_V2 } from "./content/cgu-cgv";

const prisma = new PrismaClient();

async function seedPointsRelais() {
  const pointsRelais = [
    {
      name: "HLM Grand Yoff",
      address: "HLM Grand Yoff, Dakar",
      city: "Dakar",
      hours: "Lun-Sam 9h-19h",
    },
    {
      name: "Niarry Tally",
      address: "Niarry Tally, Dakar",
      city: "Dakar",
      hours: "Lun-Sam 9h-19h",
    },
    {
      name: "Dieuppeul",
      address: "Dieuppeul, Dakar",
      city: "Dakar",
      hours: "Lun-Sam 9h-19h",
    },
  ];

  for (const pr of pointsRelais) {
    await prisma.pointRelais.upsert({
      where: { name: pr.name },
      update: {},
      create: pr,
    });
  }
}

async function seedDeliveryZones() {
  const zones = [
    {
      name: "Dakar Centre",
      description:
        "Grand Yoff, HLM, Niarry Tally, Dieuppeul, Sicap, Liberté, Grand Dakar, Fann, Point E, Médina, Plateau, Fass, Mermoz, Sacré-Cœur, Colobane",
      price: 1000,
    },
    {
      name: "Dakar Ouest / Nord",
      description: "Ouakam, Ngor, Yoff, Almadies, Parcelles Assainies, Cambérène, Hann-Bel Air",
      price: 2000,
    },
    {
      name: "Banlieue proche",
      description: "Guédiawaye, Pikine, Keur Massar, Malika",
      price: 3000,
    },
    {
      name: "Banlieue élargie",
      description: "Rufisque, Bargny, Sébikotane",
      price: 4000,
    },
    {
      name: "Diamniadio et environs",
      description: "Diamniadio",
      price: 5500,
    },
    {
      name: "Thiès",
      description: "Thiès ville et environs proches",
      price: 5500,
    },
    {
      name: "Mbour / Petite Côte",
      description: "Mbour et environs",
      price: 5500,
    },
  ];

  for (const zone of zones) {
    await prisma.deliveryZone.upsert({
      where: { name: zone.name },
      update: {},
      create: zone,
    });
  }
}

async function seedGrades() {
  const grades = [
    {
      code: "NEUF_AVEC_ETIQUETTE",
      label: "Neuf avec étiquette",
      description: "Jamais porté, étiquette encore présente",
      sortOrder: 1,
    },
    {
      code: "COMME_NEUF",
      label: "Comme neuf",
      description: "Porté très peu, aucune trace d'usure visible",
      sortOrder: 2,
    },
    {
      code: "TRES_BON_ETAT",
      label: "Très bon état",
      description: "Porté, entretenu, défauts mineurs quasi invisibles",
      sortOrder: 3,
    },
    {
      code: "BON_ETAT",
      label: "Bon état",
      description: "Signes d'usure normaux et visibles, pleinement fonctionnel",
      sortOrder: 4,
    },
    {
      code: "SATISFAISANT_USE",
      label: "Satisfaisant / usé",
      description:
        "Usure marquée mais article correct et utilisable, défauts à préciser obligatoirement dans la description",
      sortOrder: 5,
    },
  ];

  for (const grade of grades) {
    await prisma.grade.upsert({
      where: { code: grade.code },
      update: {},
      create: grade,
    });
  }
}

async function seedCategories() {
  const tree: Record<string, { requiresSize: boolean; children: string[] }> = {
    "Vêtements Homme": {
      requiresSize: true,
      children: ["T-shirts", "Chemises", "Pantalons", "Vestes & manteaux", "Ensembles traditionnels"],
    },
    "Vêtements Femme": {
      requiresSize: true,
      children: ["Robes", "Tops & chemisiers", "Pantalons & jupes", "Vestes & manteaux", "Ensembles traditionnels"],
    },
    "Vêtements Enfant": {
      requiresSize: true,
      children: ["Vêtements bébé", "Vêtements fille", "Vêtements garçon"],
    },
    Chaussures: {
      requiresSize: true,
      children: ["Baskets", "Sandales", "Chaussures de ville", "Bottes"],
    },
    Accessoires: {
      requiresSize: false,
      children: ["Bijoux", "Sacs", "Chapeaux & casquettes", "Ceintures", "Écharpes & foulards"],
    },
  };

  let sortOrder = 0;
  for (const [name, { requiresSize, children }] of Object.entries(tree)) {
    sortOrder += 1;
    const slug = slugify(name);
    const parent = await prisma.category.upsert({
      where: { slug },
      update: {},
      create: {
        name,
        slug,
        requiresSize,
        requiresBrand: false,
        sortOrder,
      },
    });

    let childSortOrder = 0;
    for (const childName of children) {
      childSortOrder += 1;
      const childSlug = slugify(`${name}-${childName}`);
      await prisma.category.upsert({
        where: { slug: childSlug },
        update: {},
        create: {
          name: childName,
          slug: childSlug,
          parentId: parent.id,
          requiresSize,
          requiresBrand: false,
          sortOrder: childSortOrder,
        },
      });
    }
  }
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

async function seedSystemParameters() {
  const parameters: Array<{
    key: string;
    value: string;
    type: SystemParameterType;
    description: string;
  }> = [
    {
      key: SystemParameterKey.COMMISSION_RATE_PERCENT,
      value: "10",
      type: SystemParameterType.DECIMAL,
      description: "Taux de commission KatiKati sur chaque article vendu (%)",
    },
    {
      key: SystemParameterKey.VENDOR_SHARE_PERCENT,
      value: "90",
      type: SystemParameterType.DECIMAL,
      description: "Part reversée au vendeur sur chaque article vendu (%)",
    },
    {
      key: SystemParameterKey.DELAI_DEPOT_VENDEUR_HEURES,
      value: "24",
      type: SystemParameterType.INTEGER,
      description: "Délai pour le vendeur pour déposer l'article au point relais après la commande (heures)",
    },
    {
      key: SystemParameterKey.DELAI_SIGNALEMENT_RETOUR_HEURES,
      value: "2",
      type: SystemParameterType.INTEGER,
      description: "Délai après réception pour que l'acheteur signale un défaut ou demande un retour (heures)",
    },
    {
      key: SystemParameterKey.DELAI_RECUPERATION_LITIGE_HEURES,
      value: "24",
      type: SystemParameterType.INTEGER,
      description: "Délai pour le vendeur pour récupérer l'article en cas de litige fondé (heures)",
    },
    {
      key: SystemParameterKey.DELAI_REMBOURSEMENT_HEURES,
      value: "24",
      type: SystemParameterType.INTEGER,
      description: "Délai pour rembourser l'acheteur après confirmation de retour (heures)",
    },
    {
      key: SystemParameterKey.REGLEMENT_VENDEUR_MIN_HEURES,
      value: "4",
      type: SystemParameterType.INTEGER,
      description: "Borne minimale de la fenêtre de règlement vendeur après validation de conformité (heures)",
    },
    {
      key: SystemParameterKey.REGLEMENT_VENDEUR_MAX_HEURES,
      value: "24",
      type: SystemParameterType.INTEGER,
      description: "Borne maximale de la fenêtre de règlement vendeur après validation de conformité (heures)",
    },
    {
      key: SystemParameterKey.SANCTION_SUSPENSION_INCIDENT_SEUIL,
      value: "2",
      type: SystemParameterType.INTEGER,
      description: "Numéro d'incident (sur la fenêtre glissante) déclenchant une suspension temporaire",
    },
    {
      key: SystemParameterKey.SANCTION_SUSPENSION_DUREE_JOURS,
      value: "30",
      type: SystemParameterType.INTEGER,
      description: "Durée de la suspension temporaire du compte vendeur (jours)",
    },
    {
      key: SystemParameterKey.SANCTION_BANNISSEMENT_INCIDENT_SEUIL,
      value: "3",
      type: SystemParameterType.INTEGER,
      description: "Numéro d'incident déclenchant un bannissement définitif (après revue manuelle admin)",
    },
    {
      key: SystemParameterKey.SANCTION_FENETRE_GLISSANTE_MOIS,
      value: "12",
      type: SystemParameterType.INTEGER,
      description: "Fenêtre glissante sur laquelle les incidents vendeur sont comptabilisés (mois)",
    },
    {
      key: SystemParameterKey.LIVRAISON_PRIX_PLANCHER_FCFA,
      value: "500",
      type: SystemParameterType.INTEGER,
      description: "Prix plancher système pour les frais de livraison à domicile (FCFA)",
    },
    {
      key: SystemParameterKey.MODERATION_A_PRIORI_ACTIVE,
      value: "true",
      type: SystemParameterType.BOOLEAN,
      description: "Active la modération a priori : chaque article doit être validé avant publication",
    },
    {
      // Désactivé au lancement : le compte DEXCHANGE ne peut envoyer de SMS
      // qu'à des numéros préalablement vérifiés chez eux.
      key: SystemParameterKey.PHONE_AUTH_ENABLED,
      value: "false",
      type: SystemParameterType.BOOLEAN,
      description:
        "Active l'inscription et la connexion par numéro de téléphone (codes SMS). Désactivé : e-mail uniquement, le téléphone disparaît des pages de connexion et d'inscription",
    },
    {
      // Google limite à 100 le nombre d'utilisateurs d'une appli OAuth non
      // publiée/vérifiée : au-delà, le bouton « S'inscrire avec Google » est
      // masqué et aucun nouveau compte Google n'est accepté.
      key: SystemParameterKey.GOOGLE_SIGNUP_MAX_ACCOUNTS,
      value: "100",
      type: SystemParameterType.INTEGER,
      description:
        "Nombre maximal de comptes reliés à Google. Atteint : l'inscription avec Google est masquée (les comptes existants peuvent toujours se connecter)",
    },
    {
      key: SystemParameterKey.BUMP_INTERVAL_DAYS,
      value: "14",
      type: SystemParameterType.INTEGER,
      description: "Intervalle avant qu'une annonce en ligne soit relancée gratuitement dans le tri (jours)",
    },
    {
      key: SystemParameterKey.BOOST_PRICING_TIERS,
      value: JSON.stringify([
        { durationDays: 3, amount: 500 },
        { durationDays: 7, amount: 1000 },
        { durationDays: 14, amount: 1800 },
      ]),
      type: SystemParameterType.JSON,
      description: "Paliers de mise en avant payante (durée en jours / prix en FCFA)",
    },
    {
      key: SystemParameterKey.BOOST_PAYMENT_WAVE_NUMBER,
      value: "+221 78 599 79 34",
      type: SystemParameterType.STRING,
      description: "Numéro Wave affiché au vendeur pour le dépôt manuel d'une mise en avant payante",
    },
  ];

  for (const param of parameters) {
    await prisma.systemParameter.upsert({
      where: { key: param.key },
      update: {},
      create: param,
    });
  }
}

// Textes juridiques de référence. Chaque version est créée si elle n'existe
// pas, puis publiée UNIQUEMENT si aucune version n'est active pour ce type ou
// si la version active est encore un texte provisoire « à compléter » : un
// texte modifié depuis l'admin n'est jamais remplacé par le seed.
async function seedCguCgv() {
  const versions = [
    { type: CguCgvType.CGU, version: "2.0", content: CGU_V2 },
    { type: CguCgvType.CGV_VENDEUR, version: "2.0", content: CGV_VENDEUR_V2 },
    { type: CguCgvType.CGV_ACHETEUR, version: "2.0", content: CGV_ACHETEUR_V2 },
    { type: CguCgvType.POLITIQUE_CONFIDENTIALITE, version: "1.0", content: POLITIQUE_CONFIDENTIALITE_V1 },
  ];

  for (const v of versions) {
    const seeded = await prisma.cguCgvVersion.upsert({
      where: { type_version: { type: v.type, version: v.version } },
      update: {},
      create: { ...v, isActive: false },
    });
    const active = await prisma.cguCgvVersion.findFirst({ where: { type: v.type, isActive: true } });
    if (!active || (active.id !== seeded.id && active.content.includes("version initiale à compléter"))) {
      await prisma.$transaction([
        prisma.cguCgvVersion.updateMany({ where: { type: v.type, isActive: true }, data: { isActive: false } }),
        prisma.cguCgvVersion.update({ where: { id: seeded.id }, data: { isActive: true, publishedAt: new Date() } }),
      ]);
    }
  }
}

// Diapositives d'origine du carrousel (images embarquées dans le site), créées
// une seule fois : ensuite, l'admin les modifie librement sans que le seed ne
// les recrée.
async function seedHeroSlides() {
  if ((await prisma.heroSlide.count()) > 0) return;
  const slides = [
    {
      imageUrl: "/marketing/hero-3.jpg",
      title: "Donnez une seconde vie à vos affaires",
      subtitle: "Vêtements, meubles, électronique... faites de la place et gagnez de l'argent.",
      ctaLabel: "Vendre maintenant",
      ctaHref: "/vendeur/publier",
    },
    {
      imageUrl: "/marketing/hero-1.jpg",
      title: "La seconde main qui vous ressemble",
      subtitle: "Des pièces uniques choisies par notre communauté, chaque semaine.",
      ctaLabel: "Découvrir",
      ctaHref: "/",
    },
    {
      imageUrl: "/marketing/hero-4.jpg",
      title: "L'occasion, tout simplement",
      subtitle: "Rejoignez des milliers d'acheteurs et de vendeurs au Sénégal.",
      ctaLabel: "Rejoindre la communauté",
      ctaHref: "/inscription",
    },
    {
      imageUrl: "/marketing/hero-2.jpg",
      title: "De bonnes affaires à petit prix",
      subtitle: "Achetez des objets de qualité, sélectionnés avec soin.",
      ctaLabel: "Explorer le catalogue",
      ctaHref: "/",
    },
  ];
  await prisma.heroSlide.createMany({
    data: slides.map((slide, i) => ({ ...slide, sortOrder: i })),
  });
}

async function main() {
  await seedPointsRelais();
  await seedDeliveryZones();
  await seedGrades();
  await seedCategories();
  await seedSystemParameters();
  await seedCguCgv();
  await seedHeroSlides();
  // eslint-disable-next-line no-console
  console.log("Seed terminé avec succès.");
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
