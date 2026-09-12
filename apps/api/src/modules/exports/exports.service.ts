import { BadRequestException, Injectable } from "@nestjs/common";
import { SubOrderStatus } from "@prisma/client";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { PrismaService } from "../../prisma/prisma.service";
import { ReportFormat, ReportPeriod } from "./dto/report-query.dto";

type ReportScope = "ADMIN" | "VENDOR";

interface SaleRow {
  date: Date;
  articleTitle: string;
  sellerName: string;
  buyerName: string;
  price: number;
  commissionAmount: number;
  sellerNetAmount: number;
  discountAmount: number;
}

interface ReviewRow {
  date: Date;
  rating: number;
  comment: string | null;
  sellerName: string;
  buyerName: string;
}

interface ReportData {
  scope: ReportScope;
  periodLabel: string;
  from: Date;
  to: Date;
  summary: {
    salesCount: number;
    itemsRevenue: number;
    totalCommission: number;
    totalNetEarned: number;
    totalDiscountGiven: number;
    reviewsCount: number;
    ratingAverage: number;
  };
  sales: SaleRow[];
  reviews: ReviewRow[];
}

const PERIOD_DAYS: Record<ReportPeriod, number> = {
  [ReportPeriod.DAY]: 1,
  [ReportPeriod.WEEK]: 7,
  [ReportPeriod.MONTH]: 30,
  [ReportPeriod.YEAR]: 365,
};

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  [ReportPeriod.DAY]: "Dernières 24h",
  [ReportPeriod.WEEK]: "7 derniers jours",
  [ReportPeriod.MONTH]: "30 derniers jours",
  [ReportPeriod.YEAR]: "12 derniers mois",
};

// Neutralise l'injection de formule (titre d'article, avis, nom saisis par
// des utilisateurs non fiables) : un champ commençant par =, +, -, @ ou une
// tabulation est interprété comme une formule par Excel/LibreOffice à
// l'ouverture — on préfixe d'une apostrophe pour forcer l'interprétation en
// texte brut.
function sanitizeForSpreadsheet(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

const fullName = (u: { firstName: string | null; lastName: string | null } | null) =>
  u ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || "—" : "—";

@Injectable()
export class ExportsService {
  constructor(private readonly prisma: PrismaService) {}

  async buildReportData(scope: ReportScope, period: ReportPeriod, sellerId?: string): Promise<ReportData> {
    const to = new Date();
    const from = new Date(to.getTime() - PERIOD_DAYS[period] * 24 * 60 * 60 * 1000);

    const subOrders = await this.prisma.subOrder.findMany({
      where: {
        status: SubOrderStatus.CONFORME_VALIDE,
        validatedAt: { gte: from, lte: to },
        ...(sellerId ? { sellerId } : {}),
      },
      include: {
        seller: { select: { firstName: true, lastName: true } },
        order: { include: { buyer: { select: { firstName: true, lastName: true } } } },
        items: { include: { article: { select: { title: true } } } },
      },
      orderBy: { validatedAt: "asc" },
    });

    const sales: SaleRow[] = subOrders.flatMap((subOrder) =>
      subOrder.items.map((item) => ({
        date: subOrder.validatedAt!,
        articleTitle: item.article.title,
        sellerName: fullName(subOrder.seller),
        buyerName: fullName(subOrder.order.buyer),
        price: item.price,
        commissionAmount: item.commissionAmount,
        sellerNetAmount: item.sellerNetAmount,
        discountAmount: item.discountAmount,
      })),
    );

    const reviewsRaw = await this.prisma.review.findMany({
      where: { createdAt: { gte: from, lte: to }, ...(sellerId ? { sellerId } : {}) },
      include: {
        buyer: { select: { firstName: true, lastName: true } },
        seller: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    const reviews: ReviewRow[] = reviewsRaw.map((r) => ({
      date: r.createdAt,
      rating: r.rating,
      comment: r.comment,
      sellerName: fullName(r.seller),
      buyerName: fullName(r.buyer),
    }));

    const summary = {
      salesCount: sales.length,
      itemsRevenue: sales.reduce((sum, s) => sum + s.price, 0),
      totalCommission: sales.reduce((sum, s) => sum + s.commissionAmount, 0),
      totalNetEarned: sales.reduce((sum, s) => sum + s.sellerNetAmount, 0),
      totalDiscountGiven: sales.reduce((sum, s) => sum + s.discountAmount, 0),
      reviewsCount: reviews.length,
      ratingAverage: reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0,
    };

    return { scope, periodLabel: PERIOD_LABELS[period], from, to, summary, sales, reviews };
  }

  async generateForVendor(userId: string, period: ReportPeriod, format: ReportFormat) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { userId } });
    if (!vendorProfile) {
      throw new BadRequestException("Complétez votre profil vendeur avant de générer un rapport.");
    }
    const data = await this.buildReportData("VENDOR", period, userId);
    return format === ReportFormat.XLSX ? this.generateExcel(data) : this.generatePdf(data);
  }

  async generateForAdmin(period: ReportPeriod, format: ReportFormat) {
    const data = await this.buildReportData("ADMIN", period);
    return format === ReportFormat.XLSX ? this.generateExcel(data) : this.generatePdf(data);
  }

  private async generateExcel(data: ReportData): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "KatiKati";
    workbook.created = new Date();

    const summarySheet = workbook.addWorksheet("Résumé");
    summarySheet.columns = [
      { header: "Indicateur", key: "label", width: 40 },
      { header: "Valeur", key: "value", width: 20 },
    ];
    summarySheet.addRows([
      { label: "Période", value: data.periodLabel },
      { label: "Nombre de ventes", value: data.summary.salesCount },
      { label: "Chiffre d'affaires articles (FCFA)", value: data.summary.itemsRevenue },
      ...(data.scope === "ADMIN"
        ? [{ label: "Commission KatiKati collectée (FCFA)", value: data.summary.totalCommission }]
        : [{ label: "Net perçu par le vendeur (FCFA)", value: data.summary.totalNetEarned }]),
      { label: "Total remises accordées (FCFA)", value: data.summary.totalDiscountGiven },
      { label: "Nombre d'avis", value: data.summary.reviewsCount },
      { label: "Note moyenne", value: Number(data.summary.ratingAverage.toFixed(2)) },
    ]);
    summarySheet.getRow(1).font = { bold: true };

    const salesSheet = workbook.addWorksheet("Ventes");
    salesSheet.columns = [
      { header: "Date", key: "date", width: 18 },
      { header: "Article", key: "articleTitle", width: 30 },
      ...(data.scope === "ADMIN" ? [{ header: "Vendeur", key: "sellerName", width: 22 }] : []),
      { header: "Acheteur", key: "buyerName", width: 22 },
      { header: "Prix (FCFA)", key: "price", width: 14 },
      ...(data.scope === "ADMIN" ? [{ header: "Commission (FCFA)", key: "commissionAmount", width: 16 }] : []),
      { header: "Net vendeur (FCFA)", key: "sellerNetAmount", width: 16 },
      { header: "Remise (FCFA)", key: "discountAmount", width: 14 },
    ];
    salesSheet.getRow(1).font = { bold: true };
    for (const sale of data.sales) {
      salesSheet.addRow({
        ...sale,
        date: sale.date.toLocaleString("fr-FR"),
        articleTitle: sanitizeForSpreadsheet(sale.articleTitle),
        sellerName: sanitizeForSpreadsheet(sale.sellerName),
        buyerName: sanitizeForSpreadsheet(sale.buyerName),
      });
    }

    const reviewsSheet = workbook.addWorksheet("Avis");
    reviewsSheet.columns = [
      { header: "Date", key: "date", width: 18 },
      ...(data.scope === "ADMIN" ? [{ header: "Vendeur", key: "sellerName", width: 22 }] : []),
      { header: "Acheteur", key: "buyerName", width: 22 },
      { header: "Note", key: "rating", width: 8 },
      { header: "Commentaire", key: "comment", width: 50 },
    ];
    reviewsSheet.getRow(1).font = { bold: true };
    for (const review of data.reviews) {
      reviewsSheet.addRow({
        ...review,
        date: review.date.toLocaleString("fr-FR"),
        sellerName: sanitizeForSpreadsheet(review.sellerName),
        buyerName: sanitizeForSpreadsheet(review.buyerName),
        comment: sanitizeForSpreadsheet(review.comment ?? ""),
      });
    }

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  private generatePdf(data: ReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: "A4" });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      doc.fontSize(18).text("KatiKati — Rapport", { align: "left" });
      doc.fontSize(11).fillColor("#666666").text(`Période : ${data.periodLabel}`);
      doc
        .fillColor("#666666")
        .text(`Généré le ${new Date().toLocaleString("fr-FR")}`);
      doc.moveDown();

      doc.fillColor("#000000").fontSize(14).text("Résumé");
      doc.fontSize(10);
      const summaryLines = [
        `Nombre de ventes : ${data.summary.salesCount}`,
        `Chiffre d'affaires articles : ${data.summary.itemsRevenue.toLocaleString("fr-FR")} FCFA`,
        data.scope === "ADMIN"
          ? `Commission KatiKati collectée : ${data.summary.totalCommission.toLocaleString("fr-FR")} FCFA`
          : `Net perçu : ${data.summary.totalNetEarned.toLocaleString("fr-FR")} FCFA`,
        `Total remises accordées : ${data.summary.totalDiscountGiven.toLocaleString("fr-FR")} FCFA`,
        `Avis reçus : ${data.summary.reviewsCount} (note moyenne ${data.summary.ratingAverage.toFixed(2)}/5)`,
      ];
      for (const line of summaryLines) doc.text(line);
      doc.moveDown();

      doc.fontSize(14).text("Ventes");
      doc.fontSize(9);
      if (data.sales.length === 0) {
        doc.text("Aucune vente sur cette période.");
      } else {
        for (const sale of data.sales) {
          const parts = [
            sale.date.toLocaleDateString("fr-FR"),
            sale.articleTitle,
            data.scope === "ADMIN" ? `Vendeur: ${sale.sellerName}` : `Acheteur: ${sale.buyerName}`,
            `${sale.price.toLocaleString("fr-FR")} FCFA`,
            sale.discountAmount > 0 ? `(remise ${sale.discountAmount.toLocaleString("fr-FR")} FCFA)` : "",
          ];
          doc.text(parts.filter(Boolean).join("  ·  "));
        }
      }
      doc.moveDown();

      doc.fontSize(14).text("Avis");
      doc.fontSize(9);
      if (data.reviews.length === 0) {
        doc.text("Aucun avis sur cette période.");
      } else {
        for (const review of data.reviews) {
          const who = data.scope === "ADMIN" ? review.sellerName : review.buyerName;
          doc.text(
            `${review.date.toLocaleDateString("fr-FR")}  ·  ${who}  ·  ${"★".repeat(review.rating)}${review.comment ? "  ·  " + review.comment : ""}`,
          );
        }
      }

      doc.end();
    });
  }
}
