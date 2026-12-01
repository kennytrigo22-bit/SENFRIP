import {
  ShieldCheck,
  Tag,
  Star,
  Truck,
  Wallet,
  AlertTriangle,
  BarChart3,
  MapPin,
  Building2,
  Settings,
  Flag,
  FileText,
  Activity,
  Percent,
  Users,
  LifeBuoy,
  Package,
  LayoutDashboard,
  ClipboardList,
  MessageSquare,
  Bookmark,
  Ruler,
  Rocket,
  ImageIcon,
  type LucideIcon,
} from "lucide-react";

export interface AdminNavItem {
  href: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  // Masqué / bloqué pour les comptes GESTIONNAIRE — réservé au super admin.
  superAdminOnly?: boolean;
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    title: "Vue d'ensemble",
    items: [
      { href: "/admin", label: "Tableau de bord", desc: "Vue d'ensemble et KPIs", icon: LayoutDashboard },
    ],
  },
  {
    title: "Utilisateurs",
    items: [
      {
        href: "/admin/utilisateurs",
        label: "Utilisateurs",
        desc: "Comptes, statuts, historique",
        icon: Users,
        superAdminOnly: true,
      },
      {
        href: "/admin/signalements",
        label: "Signalements",
        desc: "Articles et vendeurs signalés",
        icon: Flag,
        superAdminOnly: true,
      },
    ],
  },
  {
    title: "Catalogue",
    items: [
      {
        href: "/admin/moderation",
        label: "Modération des articles",
        desc: "Valider ou refuser les articles en attente",
        icon: ShieldCheck,
      },
      {
        href: "/admin/articles",
        label: "Articles",
        desc: "Tous les articles : vendeur, acheteur, statut, suppression",
        icon: Package,
      },
      {
        href: "/admin/categories",
        label: "Catégories",
        desc: "Gérer les catégories et sous-catégories",
        icon: Tag,
        superAdminOnly: true,
      },
      {
        href: "/admin/grades",
        label: "Grades d'état",
        desc: "Gérer la liste des grades d'état",
        icon: Star,
        superAdminOnly: true,
      },
      {
        href: "/admin/brands",
        label: "Marques",
        desc: "Catalogue structuré des marques",
        icon: Bookmark,
        superAdminOnly: true,
      },
      {
        href: "/admin/size-options",
        label: "Tailles",
        desc: "Tailles par catégorie",
        icon: Ruler,
        superAdminOnly: true,
      },
    ],
  },
  {
    title: "Commerce",
    items: [
      {
        href: "/admin/commandes",
        label: "Commandes",
        desc: "Historique complet des commandes, filtres et détail",
        icon: ClipboardList,
      },
      {
        href: "/admin/operations",
        label: "Opérations point relais",
        desc: "Dépôts, consolidation, livraison",
        icon: Truck,
      },
      {
        href: "/admin/reglements",
        label: "Règlements vendeurs",
        desc: "Confirmer les virements Wave/OM",
        icon: Wallet,
      },
      {
        href: "/admin/litiges",
        label: "Litiges",
        desc: "Examen, remboursements, revue avant bannissement",
        icon: AlertTriangle,
      },
      {
        href: "/admin/promo-codes",
        label: "Codes promo",
        desc: "Codes site entier, tous vendeurs",
        icon: Percent,
        superAdminOnly: true,
      },
      {
        href: "/admin/boosts",
        label: "Mises en avant",
        desc: "Valider les paiements de boost vendeur",
        icon: Rocket,
      },
    ],
  },
  {
    title: "Message & Notifications",
    items: [
      {
        href: "/admin/tickets",
        label: "Tickets support",
        desc: "Messages, notes vocales, suggestions & avis site",
        icon: LifeBuoy,
      },
      {
        href: "/admin/notifications",
        label: "Notifications",
        desc: "Envoyer un message aux acheteurs, vendeurs ou à tous",
        icon: MessageSquare,
      },
    ],
  },
  {
    title: "Statistiques",
    items: [
      {
        href: "/admin/statistiques",
        label: "Statistiques",
        desc: "Ventes, top vendeurs/catégories",
        icon: BarChart3,
      },
      {
        href: "/admin/analytics",
        label: "Comportement utilisateurs",
        desc: "Pages vues, parcours d'achat, carte de chaleur",
        icon: Activity,
        superAdminOnly: true,
      },
    ],
  },
  {
    title: "Configuration",
    items: [
      {
        href: "/admin/zones",
        label: "Zones de livraison",
        desc: "Gérer les zones et leurs tarifs",
        icon: MapPin,
        superAdminOnly: true,
      },
      {
        href: "/admin/points-relais",
        label: "Points relais",
        desc: "Gérer les points relais partenaires",
        icon: Building2,
        superAdminOnly: true,
      },
      {
        href: "/admin/parametres",
        label: "Paramètres système",
        desc: "Commissions, délais, seuils de sanction",
        icon: Settings,
        superAdminOnly: true,
      },
      {
        href: "/admin/apparence",
        label: "Apparence du site",
        desc: "Logo, images et carrousel de l'accueil",
        icon: ImageIcon,
        superAdminOnly: true,
      },
      {
        href: "/admin/cgu-cgv",
        label: "CGU / CGV / Confidentialité",
        desc: "Versionner et publier les textes légaux",
        icon: FileText,
        superAdminOnly: true,
      },
    ],
  },
];

// À plat, pour les usages qui ont juste besoin de la liste complète (ex : recherche).
export const ADMIN_NAV: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((g) => g.items);
