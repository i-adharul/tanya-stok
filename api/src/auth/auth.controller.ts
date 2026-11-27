import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from "@nestjs/common";
import { compareSync } from "bcryptjs";
import { signToken } from "../helpers/jwt";
import { PrismaService } from "../prisma.service";

@Controller("auth")
export class AuthController {
  constructor(private prisma: PrismaService) {}

  @Post("login")
  @HttpCode(200)
  async login(@Body() body: { email?: string; password?: string }) {
    const { email, password } = body || {};

    if (!email) throw new BadRequestException("Email is required");
    if (!password) throw new BadRequestException("Password is required");

    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !compareSync(password, user.password)) {
      throw new UnauthorizedException("Invalid email/password");
    }

    return { access_token: signToken({ id: user.id }), email: user.email };
  }
}
