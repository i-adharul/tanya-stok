import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";
import { verifyToken } from "../helpers/jwt";
import { PrismaService } from "../prisma.service";

export type LoginRequest = Request & {
  loginInfo: { id: number; email: string };
};

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<LoginRequest>();
    const [type, token] = (req.headers.authorization || "").split(" ");
    if (type !== "Bearer" || !token) {
      throw new UnauthorizedException("Invalid token");
    }

    let payload: { id: number };
    try {
      payload = verifyToken(token);
    } catch {
      throw new UnauthorizedException("Invalid token");
    }

    // The demo data is reset daily, so an old token can point to a user that no longer exists
    const user = await this.prisma.user.findUnique({
      where: { id: payload.id },
    });
    if (!user) throw new UnauthorizedException("Invalid token");

    req.loginInfo = { id: user.id, email: user.email };
    return true;
  }
}
