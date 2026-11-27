import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types";
import { signToken } from "./../src/helpers/jwt";
import { AppModule } from "./../src/app.module";
import { PrismaService } from "./../src/prisma.service";

const TOOLS = [
  {
    name: "get_low_stock",
    input: {},
    output: [{ name: "Gula Aren", stock: 5, minStock: 15, unit: "kg" }],
  },
];

// Start of today in WIB, computed here on its own to check the controller
function startOfTodayWib() {
  const wib = new Date(Date.now() + 7 * 3600 * 1000);
  return new Date(
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) -
      7 * 3600 * 1000,
  );
}

function agentAnswers(body: unknown, status = 200) {
  return jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

describe("Chat (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let userId: number;
  let otherId: number;
  let token: string;
  const originalLimit = process.env.DAILY_LIMIT;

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
      data: { email: "owner@mail.com", password: "not-used-here" },
    });
    const other = await prisma.user.create({
      data: { email: "other@mail.com", password: "not-used-here" },
    });
    userId = user.id;
    otherId = other.id;
    token = signToken({ id: userId });
  });

  beforeEach(async () => {
    await prisma.chatMessage.deleteMany();
    process.env.DAILY_LIMIT = "5";
  });

  afterEach(() => {
    jest.restoreAllMocks();
    process.env.DAILY_LIMIT = originalLimit;
  });

  afterAll(async () => {
    await app.close();
  });

  const postChat = (body: object) =>
    request(app.getHttpServer())
      .post("/chat")
      .set("Authorization", `Bearer ${token}`)
      .send(body);

  describe("POST /chat", () => {
    it("answers 401 without a token", async () => {
      const res = await request(app.getHttpServer())
        .post("/chat")
        .send({ message: "Halo" });
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: "Invalid token" });
    });

    it("answers 400 when the message is missing or blank", async () => {
      for (const body of [
        {},
        { message: "" },
        { message: "   " },
        { message: 5 },
      ]) {
        const res = await postChat(body);
        expect(res.status).toBe(400);
        expect(res.body).toEqual({ message: "Message is required" });
      }
    });

    it("answers 400 when the message is longer than 500 characters", async () => {
      const res = await postChat({ message: "a".repeat(501) });
      expect(res.status).toBe(400);
      expect(res.body).toEqual({
        message: "Message must be at most 500 characters",
      });
    });

    it("saves both messages and answers 201 with the assistant message", async () => {
      const fetchSpy = agentAnswers({
        answer: "Gula Aren tinggal 5 kg.",
        toolsUsed: TOOLS,
      });

      const res = await postChat({ message: "a".repeat(500) });

      expect(res.status).toBe(201);
      expect(Object.keys(res.body).sort()).toEqual([
        "content",
        "createdAt",
        "id",
        "remainingToday",
        "role",
        "toolsUsed",
      ]);
      expect(res.body).toMatchObject({
        role: "assistant",
        content: "Gula Aren tinggal 5 kg.",
        toolsUsed: TOOLS,
        remainingToday: 4,
      });

      const saved = await prisma.chatMessage.findMany({
        orderBy: { id: "asc" },
      });
      expect(saved.map((m) => [m.role, m.toolsUsed])).toEqual([
        ["user", null],
        ["assistant", TOOLS],
      ]);

      expect(fetchSpy).toHaveBeenCalledWith(
        `${process.env.AGENT_URL}/agent`,
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "X-Internal-Key": process.env.INTERNAL_KEY,
          }),
          signal: expect.any(AbortSignal),
        }),
      );
      const sent = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
      expect(sent).toEqual({ message: "a".repeat(500), history: [] });
    });

    it("sends only the user's last 6 messages, oldest first, as history", async () => {
      for (let i = 1; i <= 8; i++) {
        await prisma.chatMessage.create({
          data: {
            userId,
            role: i % 2 ? "user" : "assistant",
            content: `pesan ${i}`,
            createdAt: new Date(Date.now() - 86400000),
          },
        });
      }
      await prisma.chatMessage.create({
        data: { userId: otherId, role: "user", content: "punya orang lain" },
      });
      const fetchSpy = agentAnswers({ answer: "Oke.", toolsUsed: [] });

      await postChat({ message: "pesan baru" });

      const sent = JSON.parse(fetchSpy.mock.calls[0][1]?.body as string);
      expect(sent.message).toBe("pesan baru");
      expect(sent.history).toEqual([
        { role: "user", content: "pesan 3" },
        { role: "assistant", content: "pesan 4" },
        { role: "user", content: "pesan 5" },
        { role: "assistant", content: "pesan 6" },
        { role: "user", content: "pesan 7" },
        { role: "assistant", content: "pesan 8" },
      ]);
    });

    it("answers 503 when the agent answers an error", async () => {
      agentAnswers({ detail: "LLM provider error" }, 502);
      const res = await postChat({ message: "Halo" });
      expect(res.status).toBe(503);
      expect(res.body).toEqual({ message: "Asisten sedang sibuk, coba lagi." });
    });

    it("answers 503 when the agent is down or times out", async () => {
      jest
        .spyOn(global, "fetch")
        .mockRejectedValue(new DOMException("timed out", "TimeoutError"));
      const res = await postChat({ message: "Halo" });
      expect(res.status).toBe(503);
      expect(res.body).toEqual({ message: "Asisten sedang sibuk, coba lagi." });
    });

    it("answers 429 when today's limit is reached, counting only today's user messages (WIB)", async () => {
      process.env.DAILY_LIMIT = "2";
      const today = new Date(startOfTodayWib().getTime() + 1000);
      const yesterday = new Date(startOfTodayWib().getTime() - 1000);
      await prisma.chatMessage.createMany({
        data: [
          { userId, role: "user", content: "kemarin", createdAt: yesterday },
          { userId, role: "user", content: "hari ini", createdAt: today },
          { userId, role: "assistant", content: "jawaban", createdAt: today },
          {
            userId: otherId,
            role: "user",
            content: "orang lain",
            createdAt: today,
          },
        ],
      });
      const fetchSpy = agentAnswers({ answer: "Oke.", toolsUsed: [] });

      const ok = await postChat({ message: "kedua" });
      expect(ok.status).toBe(201);
      expect(ok.body.remainingToday).toBe(0);

      const res = await postChat({ message: "ketiga" });
      expect(res.status).toBe(429);
      expect(res.body).toEqual({
        message: "Batas 2 pesan per hari sudah tercapai. Coba lagi besok.",
      });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it("uses 20 as the daily limit when DAILY_LIMIT is not set", async () => {
      delete process.env.DAILY_LIMIT;
      agentAnswers({ answer: "Oke.", toolsUsed: [] });
      const res = await postChat({ message: "Halo" });
      expect(res.body.remainingToday).toBe(19);
    });
  });

  describe("GET /chat/history", () => {
    const getHistory = () =>
      request(app.getHttpServer())
        .get("/chat/history")
        .set("Authorization", `Bearer ${token}`);

    it("answers 401 without a token", async () => {
      const res = await request(app.getHttpServer()).get("/chat/history");
      expect(res.status).toBe(401);
    });

    it("answers an empty list and the full limit for a new user", async () => {
      const res = await getHistory();
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ messages: [], remainingToday: 5 });
    });

    it("answers the user's last 50 messages, oldest first, with remainingToday", async () => {
      for (let i = 1; i <= 55; i++) {
        await prisma.chatMessage.create({
          data: {
            userId,
            role: i % 2 ? "user" : "assistant",
            content: `pesan ${i}`,
            toolsUsed: i % 2 ? undefined : TOOLS,
          },
        });
      }
      await prisma.chatMessage.create({
        data: { userId: otherId, role: "user", content: "punya orang lain" },
      });

      const res = await getHistory();

      expect(res.status).toBe(200);
      expect(res.body.messages).toHaveLength(50);
      expect(res.body.messages[0].content).toBe("pesan 6");
      expect(res.body.messages[49].content).toBe("pesan 55");
      expect(Object.keys(res.body.messages[0]).sort()).toEqual([
        "content",
        "createdAt",
        "id",
        "role",
        "toolsUsed",
      ]);
      expect(res.body.messages[0].toolsUsed).toEqual(TOOLS);
      expect(res.body.messages[1].toolsUsed).toBeNull();
      // 28 of the 55 are user messages sent today; never below 0
      expect(res.body.remainingToday).toBe(0);
    });

    it("counts only today's user messages in remainingToday", async () => {
      await prisma.chatMessage.createMany({
        data: [
          { userId, role: "user", content: "satu" },
          { userId, role: "assistant", content: "jawaban" },
          {
            userId,
            role: "user",
            content: "kemarin",
            createdAt: new Date(startOfTodayWib().getTime() - 1000),
          },
        ],
      });
      const res = await getHistory();
      expect(res.body.remainingToday).toBe(4);
    });
  });
});
