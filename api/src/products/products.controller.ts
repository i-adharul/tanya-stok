import { Controller, Get, UseGuards } from "@nestjs/common";
import { JwtGuard } from "../auth/jwt.guard";
import { PrismaService } from "../prisma.service";

@Controller()
export class ProductsController {
  constructor(private prisma: PrismaService) {}

  @Get("products")
  @UseGuards(JwtGuard)
  async findAll() {
    const products = await this.prisma.product.findMany({
      orderBy: { name: "asc" },
    });
    return products.map((p) => ({ ...p, isLow: p.stock < p.minStock }));
  }
}
