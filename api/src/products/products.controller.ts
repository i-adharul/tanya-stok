import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { JwtGuard } from "../auth/jwt.guard";
import { PrismaService } from "../prisma.service";
import { InternalKeyGuard } from "./internal-key.guard";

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

  // Used only by the agent's tools
  @Get("internal/products")
  @UseGuards(InternalKeyGuard)
  findForAgent(@Query("low") low?: string, @Query("search") search?: string) {
    return this.prisma.product.findMany({
      where: {
        // stock < minStock compares two columns of the same row
        stock:
          low === "true"
            ? { lt: this.prisma.product.fields.minStock }
            : undefined,
        name: search ? { contains: search, mode: "insensitive" } : undefined,
      },
      select: { name: true, unit: true, stock: true, minStock: true },
      orderBy: { name: "asc" },
    });
  }
}
