import { BadRequestException, Injectable } from "@nestjs/common";
import { ReportStatus } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateReportDto } from "./dto/create-report.dto";

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  create(reporterId: string, dto: CreateReportDto) {
    if (!dto.articleId && !dto.vendorId) {
      throw new BadRequestException("Précisez l'article ou le vendeur signalé.");
    }
    return this.prisma.report.create({
      data: {
        reporterId,
        articleId: dto.articleId,
        vendorId: dto.vendorId,
        reason: dto.reason,
        description: dto.description,
      },
    });
  }

  listOpen() {
    return this.prisma.report.findMany({
      where: { status: ReportStatus.OPEN },
      orderBy: { createdAt: "desc" },
      include: {
        reporter: { select: { firstName: true, lastName: true, phone: true } },
        article: { select: { id: true, title: true } },
        vendor: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async resolve(id: string, status: ReportStatus, reviewedByUserId: string) {
    return this.prisma.report.update({
      where: { id },
      data: { status, reviewedByUserId, reviewedAt: new Date() },
    });
  }
}
