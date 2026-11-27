import { Test, TestingModule } from "@nestjs/testing";
import {
  Controller,
  Get,
  INestApplication,
  Req,
  UseGuards,
} from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { sign } from "jsonwebtoken";
import { AppModule } from "./../src/app.module";
import { JwtGuard, type LoginRequest } from "./../src/auth/jwt.guard";
import { signToken } from "./../src/helpers/jwt";
import { PrismaService } from "./../src/prisma.service";

// Test-only protected route that echoes req.loginInfo
@Controller("me")
class MeController {
  @Get()
  @UseGuards(JwtGuard)
  me(@Req() req: LoginRequest) {
    return req.loginInfo;
  }
}

describe("JwtGuard (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let userId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [MeController],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE "ChatMessage", "User" RESTART IDENTITY CASCADE',
    );
    const user = await prisma.user.create({
      data: { email: "owner@mail.com", password: "not-used-here" },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it("lets a valid token through and sets req.loginInfo from the database", async () => {
    const res = await request(app.getHttpServer())
      .get("/me")
      .set("Authorization", `Bearer ${signToken({ id: userId })}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: userId, email: "owner@mail.com" });
  });

  it("answers 401 without an Authorization header", async () => {
    const res = await request(app.getHttpServer()).get("/me");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid token" });
  });

  it("answers 401 when the header is not Bearer", async () => {
    const res = await request(app.getHttpServer())
      .get("/me")
      .set("Authorization", `Basic ${signToken({ id: userId })}`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid token" });
  });

  it("answers 401 for a token signed with another secret", async () => {
    const res = await request(app.getHttpServer())
      .get("/me")
      .set("Authorization", `Bearer ${sign({ id: userId }, "other-secret")}`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid token" });
  });

  it("answers 401 for a garbage token", async () => {
    const res = await request(app.getHttpServer())
      .get("/me")
      .set("Authorization", "Bearer not-a-jwt");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid token" });
  });

  it("answers 401 for a valid token of a user that no longer exists", async () => {
    const res = await request(app.getHttpServer())
      .get("/me")
      .set("Authorization", `Bearer ${signToken({ id: userId + 1000 })}`);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid token" });
  });
});
