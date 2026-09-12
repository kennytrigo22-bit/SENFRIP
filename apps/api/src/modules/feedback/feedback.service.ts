import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { CreateFeedbackDto } from "./dto/create-feedback.dto";

@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateFeedbackDto) {
    return this.prisma.siteFeedback.create({
      data: { userId, category: dto.category, rating: dto.rating, message: dto.message },
    });
  }

  listAllAdmin() {
    return this.prisma.siteFeedback.findMany({
      orderBy: { createdAt: "desc" },
      include: { user: { select: { firstName: true, lastName: true, phone: true, email: true } } },
    });
  }
}
