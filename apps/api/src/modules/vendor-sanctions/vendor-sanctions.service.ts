import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { VendorSanctionAction } from "@prisma/client";
import { SystemParameterKey } from "@katikati/shared";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemParametersService } from "../../system-parameters/system-parameters.service";
import { NotificationsService } from "../../notifications/notifications.service";

// Politique de sanction progressive (§7.7, appliquée uniformément aux incidents
// de non-dépôt — Phase 4 — et de non-récupération d'article en litige — Phase
// 6, qui partagent le même compteur vendeur). Le bannissement (3e incident)
// n'est jamais automatique : il exige une revue manuelle admin (voir
// listBanReviewQueue / banVendor).
@Injectable()
export class VendorSanctionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly systemParameters: SystemParametersService,
    private readonly notifications: NotificationsService,
  ) {}

  // À appeler après qu'un VendorIncident a été enregistré (dans la transaction
  // appelante), pour évaluer et appliquer la sanction correspondante.
  async evaluateSanction(vendorProfileId: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { id: vendorProfileId } });
    if (!vendorProfile) return;

    const windowMonths = this.systemParameters.getInt(SystemParameterKey.SANCTION_FENETRE_GLISSANTE_MOIS);
    const since = new Date();
    since.setMonth(since.getMonth() - windowMonths);

    const incidentNumber = await this.prisma.vendorIncident.count({
      where: { vendorProfileId, createdAt: { gte: since } },
    });

    const suspensionThreshold = this.systemParameters.getInt(
      SystemParameterKey.SANCTION_SUSPENSION_INCIDENT_SEUIL,
    );
    const banThreshold = this.systemParameters.getInt(
      SystemParameterKey.SANCTION_BANNISSEMENT_INCIDENT_SEUIL,
    );

    if (incidentNumber >= banThreshold) {
      // Pas de bannissement automatique : le dossier attend une revue admin
      // (voir listBanReviewQueue). On ne journalise rien de plus ici, le
      // compteur d'incidents suffit à faire apparaître le vendeur dans la file.
      return;
    }

    if (incidentNumber === suspensionThreshold) {
      const suspensionDays = this.systemParameters.getInt(
        SystemParameterKey.SANCTION_SUSPENSION_DUREE_JOURS,
      );
      const suspendedUntil = new Date(Date.now() + suspensionDays * 24 * 60 * 60 * 1000);

      await this.prisma.$transaction([
        this.prisma.vendorSanction.create({
          data: { vendorProfileId, incidentNumber, action: VendorSanctionAction.SUSPENSION, endsAt: suspendedUntil },
        }),
        this.prisma.vendorProfile.update({ where: { id: vendorProfileId }, data: { suspendedUntil } }),
        // "Ne peut plus publier ni vendre pendant cette période" (§7.7) : les
        // articles déjà en ligne sont également retirés de la vente.
        this.prisma.article.updateMany({
          where: { sellerId: vendorProfile.userId, status: "EN_LIGNE" },
          data: { status: "RETIRE" },
        }),
      ]);

      await this.notifications.notifyUser(vendorProfile.userId, {
        template: "vendor_suspended",
        subject: "Compte vendeur suspendu — KatiKati",
        text: `Suite à un ${incidentNumber}e incident (non-dépôt ou non-récupération d'article en litige), votre compte vendeur est suspendu ${suspensionDays} jours (jusqu'au ${suspendedUntil.toLocaleDateString("fr-FR")}).`,
      });
      return;
    }

    // Tout incident sous le seuil de suspension déclenche un simple avertissement.
    await this.prisma.vendorSanction.create({
      data: { vendorProfileId, incidentNumber, action: VendorSanctionAction.AVERTISSEMENT },
    });
    await this.notifications.notifyUser(vendorProfile.userId, {
      template: "vendor_warning",
      subject: "Avertissement — KatiKati",
      text: "Un incident a été enregistré sur votre profil vendeur (non-dépôt ou non-récupération d'un article en litige). Vous ne percevrez aucun gain pour cet article.",
    });
  }

  // Vendeurs ayant atteint le seuil de bannissement dans la fenêtre glissante
  // mais pas encore bannis — nécessite une décision manuelle admin.
  async listBanReviewQueue() {
    const windowMonths = this.systemParameters.getInt(SystemParameterKey.SANCTION_FENETRE_GLISSANTE_MOIS);
    const banThreshold = this.systemParameters.getInt(SystemParameterKey.SANCTION_BANNISSEMENT_INCIDENT_SEUIL);
    const since = new Date();
    since.setMonth(since.getMonth() - windowMonths);

    const candidates = await this.prisma.vendorProfile.findMany({
      where: { bannedAt: null },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
        incidents: { where: { createdAt: { gte: since } }, orderBy: { createdAt: "asc" } },
      },
    });

    return candidates
      .filter((profile) => profile.incidents.length >= banThreshold)
      .map((profile) => ({
        vendorProfileId: profile.id,
        user: profile.user,
        incidentCount: profile.incidents.length,
        incidents: profile.incidents,
      }));
  }

  async banVendor(adminId: string, vendorProfileId: string, note: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { id: vendorProfileId } });
    if (!vendorProfile) throw new NotFoundException("Profil vendeur introuvable.");
    if (vendorProfile.bannedAt) throw new ConflictException("Ce vendeur est déjà banni.");

    const windowMonths = this.systemParameters.getInt(SystemParameterKey.SANCTION_FENETRE_GLISSANTE_MOIS);
    const banThreshold = this.systemParameters.getInt(SystemParameterKey.SANCTION_BANNISSEMENT_INCIDENT_SEUIL);
    const since = new Date();
    since.setMonth(since.getMonth() - windowMonths);
    const incidentNumber = await this.prisma.vendorIncident.count({
      where: { vendorProfileId, createdAt: { gte: since } },
    });
    if (incidentNumber < banThreshold) {
      throw new BadRequestException("Ce vendeur n'a pas atteint le seuil de bannissement.");
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.vendorSanction.create({
        data: {
          vendorProfileId,
          incidentNumber,
          action: VendorSanctionAction.BANNISSEMENT,
          decidedByUserId: adminId,
        },
      }),
      this.prisma.vendorProfile.update({ where: { id: vendorProfileId }, data: { bannedAt: now } }),
      this.prisma.article.updateMany({
        where: { sellerId: vendorProfile.userId, status: "EN_LIGNE" },
        data: { status: "RETIRE" },
      }),
    ]);

    await this.notifications.notifyUser(vendorProfile.userId, {
      template: "vendor_banned",
      subject: "Compte vendeur banni — KatiKati",
      text: `Votre compte vendeur a été banni définitivement après revue de votre dossier (${incidentNumber} incidents). Motif : ${note}`,
    });

    return { success: true };
  }

  // Lève une suspension en cours avant son terme naturel — décision manuelle
  // admin (ex. sanction jugée injustifiée après revue du dossier). Le
  // compteur d'incidents n'est pas remis à zéro : les incidents restent dans
  // l'historique et comptent toujours pour la fenêtre glissante suivante.
  async liftSuspension(adminId: string, vendorProfileId: string, note: string) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({ where: { id: vendorProfileId } });
    if (!vendorProfile) throw new NotFoundException("Profil vendeur introuvable.");
    if (!vendorProfile.suspendedUntil || vendorProfile.suspendedUntil <= new Date()) {
      throw new ConflictException("Ce vendeur n'est pas suspendu actuellement.");
    }

    const windowMonths = this.systemParameters.getInt(SystemParameterKey.SANCTION_FENETRE_GLISSANTE_MOIS);
    const since = new Date();
    since.setMonth(since.getMonth() - windowMonths);
    const incidentNumber = await this.prisma.vendorIncident.count({
      where: { vendorProfileId, createdAt: { gte: since } },
    });

    await this.prisma.$transaction([
      this.prisma.vendorSanction.create({
        data: {
          vendorProfileId,
          incidentNumber,
          action: VendorSanctionAction.LEVEE_SUSPENSION,
          decidedByUserId: adminId,
        },
      }),
      this.prisma.vendorProfile.update({ where: { id: vendorProfileId }, data: { suspendedUntil: null } }),
    ]);

    await this.notifications.notifyUser(vendorProfile.userId, {
      template: "vendor_suspension_lifted",
      subject: "Suspension levée — KatiKati",
      text: `Votre compte vendeur n'est plus suspendu, vous pouvez de nouveau publier et vendre. Motif : ${note}`,
    });

    return { success: true };
  }
}
