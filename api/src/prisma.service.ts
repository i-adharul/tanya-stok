import { Injectable } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    const connectionString =
      process.env.NODE_ENV === "test"
        ? process.env.DATABASE_URL_TEST
        : process.env.DATABASE_URL;
    super({ adapter: new PrismaPg({ connectionString }) });
  }
}
