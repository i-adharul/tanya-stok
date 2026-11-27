import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { signToken } from "./../src/helpers/jwt";
import { AppModule } from "./../src/app.module";
import { PrismaService } from "./../src/prisma.service";

// Not sorted on purpose; "Gula Pasir" sits exactly on its minimum (not low)
const products = [
  { name: "Kopi Arabika Gayo", unit: "kg", stock: 3, minStock: 10 },
  { name: "Gula Pasir", unit: "kg", stock: 10, minStock: 10 },
  { name: "Air Mineral Galon", unit: "galon", stock: 9, minStock: 4 },
  { name: "kopi robusta lampung", unit: "kg", stock: 18, minStock: 10 },
  { name: "Gula Aren", unit: "kg", stock: 5, minStock: 15 },
];

describe("Products (e2e)", () => {
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    const prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE "ChatMessage", "Product", "User" RESTART IDENTITY CASCADE',
    );
    const user = await prisma.user.create({
      data: { email: "owner@mail.com", password: "not-used-here" },
    });
    token = signToken({ id: user.id });
    await prisma.product.createMany({ data: products });
  });

  afterAll(async () => {
    await app.close();
  });

  describe("GET /products", () => {
    it("answers 401 without a token", async () => {
      const res = await request(app.getHttpServer()).get("/products");
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: "Invalid token" });
    });

    it("answers all products sorted by name with isLow", async () => {
      const res = await request(app.getHttpServer())
        .get("/products")
        .set("Authorization", `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.map((p: { name: string }) => p.name)).toEqual([
        "Air Mineral Galon",
        "Gula Aren",
        "Gula Pasir",
        "Kopi Arabika Gayo",
        "kopi robusta lampung",
      ]);
      expect(Object.keys(res.body[0]).sort()).toEqual(
        ["id", "isLow", "minStock", "name", "stock", "unit"].sort(),
      );
      expect(res.body[3]).toEqual({
        id: 1,
        name: "Kopi Arabika Gayo",
        unit: "kg",
        stock: 3,
        minStock: 10,
        isLow: true,
      });
    });

    it("marks isLow only when stock < minStock", async () => {
      const res = await request(app.getHttpServer())
        .get("/products")
        .set("Authorization", `Bearer ${token}`);
      const low = res.body
        .filter((p: { isLow: boolean }) => p.isLow)
        .map((p: { name: string }) => p.name);
      expect(low).toEqual(["Gula Aren", "Kopi Arabika Gayo"]);
    });
  });
});
