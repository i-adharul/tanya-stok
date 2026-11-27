import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { hashSync } from "bcryptjs";
import { verifyToken } from "./../src/helpers/jwt";
import { AppModule } from "./../src/app.module";
import { PrismaService } from "./../src/prisma.service";

describe("POST /auth/login (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let userId: number;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE "ChatMessage", "User" RESTART IDENTITY CASCADE',
    );
    const user = await prisma.user.create({
      data: { email: "owner@mail.com", password: hashSync("secret123", 10) },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it("answers 200 with a token for the right email and password", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "owner@mail.com", password: "secret123" });
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(["access_token", "email"]);
    expect(res.body.email).toBe("owner@mail.com");
    expect(verifyToken(res.body.access_token).id).toBe(userId);
  });

  it("answers 400 when the email is missing", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ password: "secret123" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: "Email is required" });
  });

  it("answers 400 when the password is missing", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "owner@mail.com" });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: "Password is required" });
  });

  it("answers 400 when there is no body at all", async () => {
    const res = await request(app.getHttpServer()).post("/auth/login");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: "Email is required" });
  });

  it("answers 401 for a wrong password", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "owner@mail.com", password: "wrong" });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid email/password" });
  });

  it("answers 401 for an unknown email", async () => {
    const res = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email: "nobody@mail.com", password: "secret123" });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: "Invalid email/password" });
  });
});
