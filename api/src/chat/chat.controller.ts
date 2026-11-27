import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpException,
  Post,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from "@nestjs/common";
import { Prisma } from "../generated/prisma/client";
import { JwtGuard, type LoginRequest } from "../auth/jwt.guard";
import { PrismaService } from "../prisma.service";

// Start of today in WIB (UTC+7), as a UTC date for the database
function startOfTodayWib() {
  const wibOffset = 7 * 60 * 60 * 1000;
  const wibNow = new Date(Date.now() + wibOffset);
  wibNow.setUTCHours(0, 0, 0, 0);
  return new Date(wibNow.getTime() - wibOffset);
}

function dailyLimit() {
  return Number(process.env.DAILY_LIMIT) || 20;
}

@Controller("chat")
@UseGuards(JwtGuard)
export class ChatController {
  constructor(private prisma: PrismaService) {}

  countToday(userId: number) {
    return this.prisma.chatMessage.count({
      where: { userId, role: "user", createdAt: { gte: startOfTodayWib() } },
    });
  }

  @Post()
  async create(@Req() req: LoginRequest, @Body() body: { message?: unknown }) {
    const { message } = body || {};
    const userId = req.loginInfo.id;

    if (typeof message !== "string" || !message.trim()) {
      throw new BadRequestException("Message is required");
    }
    if (message.length > 500) {
      throw new BadRequestException("Message must be at most 500 characters");
    }

    const limit = dailyLimit();
    const sentToday = await this.countToday(userId);
    if (sentToday >= limit) {
      throw new HttpException(
        `Batas ${limit} pesan per hari sudah tercapai. Coba lagi besok.`,
        429,
      );
    }

    // The agent only gets the last 6 messages, oldest first (keeps the LLM cost low)
    const last = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { id: "desc" },
      take: 6,
    });
    const history = last
      .reverse()
      .map((m) => ({ role: m.role, content: m.content }));

    await this.prisma.chatMessage.create({
      data: { userId, role: "user", content: message },
    });

    let answer: { answer: string; toolsUsed: Prisma.InputJsonValue };
    try {
      const agentRes = await fetch(`${process.env.AGENT_URL}/agent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Internal-Key": process.env.INTERNAL_KEY || "",
        },
        body: JSON.stringify({ message, history }),
        signal: AbortSignal.timeout(20000),
      });
      if (!agentRes.ok) throw new Error(`Agent answered ${agentRes.status}`);
      answer = await agentRes.json();
    } catch {
      // Agent down, LLM error, or slower than 20 s
      throw new ServiceUnavailableException("Asisten sedang sibuk, coba lagi.");
    }

    const saved = await this.prisma.chatMessage.create({
      data: {
        userId,
        role: "assistant",
        content: answer.answer,
        toolsUsed: answer.toolsUsed,
      },
    });

    return {
      id: saved.id,
      role: saved.role,
      content: saved.content,
      toolsUsed: saved.toolsUsed,
      createdAt: saved.createdAt,
      remainingToday: limit - sentToday - 1,
    };
  }

  @Get("history")
  async history(@Req() req: LoginRequest) {
    const userId = req.loginInfo.id;
    const last = await this.prisma.chatMessage.findMany({
      where: { userId },
      orderBy: { id: "desc" },
      take: 50,
      select: {
        id: true,
        role: true,
        content: true,
        toolsUsed: true,
        createdAt: true,
      },
    });
    const sentToday = await this.countToday(userId);

    return {
      messages: last.reverse(),
      remainingToday: Math.max(dailyLimit() - sentToday, 0),
    };
  }
}
