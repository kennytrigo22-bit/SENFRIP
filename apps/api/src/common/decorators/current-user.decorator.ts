import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { AdminRole } from "@prisma/client";

export interface AuthenticatedUser {
  id: string;
  isAdmin: boolean;
  adminRole: AdminRole | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
