import { Controller, Get, Res } from "@nestjs/common";
import type { Response } from "express";
import { PrismaService } from "./prisma.service";

@Controller("health")
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    let database = "ok";
    let agent = "ok";

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = "error";
    }

    try {
      const agentRes = await fetch(`${process.env.AGENT_URL}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!agentRes.ok) agent = "error";
    } catch {
      agent = "error";
    }

    const status = database === "ok" && agent === "ok" ? "ok" : "error";
    if (status === "error") res.status(503);
    return { status, database, agent };
  }
}
