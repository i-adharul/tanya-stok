import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { AuthModule } from "./auth/auth.module";
import { ChatModule } from "./chat/chat.module";
import { HealthController } from "./health.controller";
import { HttpExceptionFilter } from "./http-exception.filter";
import { PrismaModule } from "./prisma.module";
import { ProductsModule } from "./products/products.module";

@Module({
  imports: [PrismaModule, AuthModule, ProductsModule, ChatModule],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})
export class AppModule {}
