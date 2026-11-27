import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { PrismaService } from "./../src/prisma.service";

describe("App (e2e)", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("boots and answers 404 for an unknown route", () => {
    return request(app.getHttpServer()).get("/unknown").expect(404);
  });

  it("connects to the migrated test database", async () => {
    const prisma = app.get(PrismaService);
    const count = await prisma.product.count();
    expect(typeof count).toBe("number");
  });
});
