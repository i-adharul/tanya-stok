import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { AppModule } from "./../src/app.module";

// The agent does not run in tests: fetch is mocked
describe("GET /health (e2e)", () => {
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

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("answers 200 when the database and the agent are up", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(new Response("{}"));
    const res = await request(app.getHttpServer()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "ok", agent: "ok" });
  });

  it("answers 503 with agent error when the agent is down", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("ECONNREFUSED"));
    const res = await request(app.getHttpServer()).get("/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "error",
      database: "ok",
      agent: "error",
    });
  });

  it("answers 503 with agent error when the agent answers non-2xx", async () => {
    jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("{}", { status: 500 }));
    const res = await request(app.getHttpServer()).get("/health");
    expect(res.status).toBe(503);
    expect(res.body.agent).toBe("error");
  });

  it("calls the agent health url with a timeout", async () => {
    const spy = jest
      .spyOn(global, "fetch")
      .mockResolvedValue(new Response("{}"));
    await request(app.getHttpServer()).get("/health");
    expect(spy).toHaveBeenCalledWith(
      `${process.env.AGENT_URL}/health`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });
});
