import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { verifyToken } from "./../src/helpers/jwt";
import { AppModule } from "./../src/app.module";
import { PrismaService } from "./../src/prisma.service";

describe("POST /auth/demo-login (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let demoId: number;
  const originalDemoMode = process.env.DEMO_MODE;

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
    const demo = await prisma.user.create({
      data: { email: "demo@mail.com", password: "not-used-here" },
    });
    demoId = demo.id;
  });

  afterEach(() => {
    process.env.DEMO_MODE = originalDemoMode;
  });

  afterAll(async () => {
    await app.close();
  });

  it("answers 200 with a token for the demo user when DEMO_MODE is true", async () => {
    process.env.DEMO_MODE = "true";
    const res = await request(app.getHttpServer()).post("/auth/demo-login");
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(["access_token", "email"]);
    expect(res.body.email).toBe("demo@mail.com");
    expect(verifyToken(res.body.access_token).id).toBe(demoId);
  });

  it("answers 404 when DEMO_MODE is false", async () => {
    process.env.DEMO_MODE = "false";
    const res = await request(app.getHttpServer()).post("/auth/demo-login");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Not found" });
  });

  it("answers 404 when DEMO_MODE is not set", async () => {
    delete process.env.DEMO_MODE;
    const res = await request(app.getHttpServer()).post("/auth/demo-login");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Not found" });
  });

  it("answers 404 when DEMO_MODE is true but the demo user is missing", async () => {
    process.env.DEMO_MODE = "true";
    await prisma.user.delete({ where: { id: demoId } });
    const res = await request(app.getHttpServer()).post("/auth/demo-login");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Not found" });
  });
});
