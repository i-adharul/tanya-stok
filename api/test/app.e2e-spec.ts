import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  Controller,
  Get,
  INestApplication,
} from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";
import { PrismaService } from "./../src/prisma.service";

// Test-only routes that throw an HTTP and a non-HTTP error
@Controller("boom")
class BoomController {
  @Get()
  boom() {
    throw new Error("something broke");
  }

  @Get("bad")
  bad() {
    throw new BadRequestException("Email is required");
  }
}

describe("App (e2e)", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [BoomController],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("answers 404 with only { message } for an unknown route", async () => {
    const res = await request(app.getHttpServer()).get("/unknown");
    expect(res.status).toBe(404);
    expect(Object.keys(res.body)).toEqual(["message"]);
    expect(typeof res.body.message).toBe("string");
  });

  it("answers an HttpException with its status and message string", async () => {
    const res = await request(app.getHttpServer()).get("/boom/bad");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ message: "Email is required" });
  });

  it("answers 500 Internal server error for a non-HTTP error", async () => {
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    const res = await request(app.getHttpServer()).get("/boom");
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Internal server error" });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("connects to the migrated test database", async () => {
    const prisma = app.get(PrismaService);
    const count = await prisma.product.count();
    expect(typeof count).toBe("number");
  });
});
