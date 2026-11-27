import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

// One PrismaService for the whole app, usable in every feature module
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
