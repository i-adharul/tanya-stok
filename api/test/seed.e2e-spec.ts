import { compareSync } from "bcryptjs";
import { seedDemoData } from "./../prisma/seed";
import { PrismaService } from "./../src/prisma.service";

// The daily demo reset (npm run reset:demo) runs this seed on a database that visitors have changed
describe("demo data seed", () => {
  const prisma = new PrismaService();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("restores the demo data, and gives the same result when run twice", async () => {
    // What visitors might leave behind
    const visitor = await prisma.user.create({
      data: { email: "pengunjung@mail.com", password: "x" },
    });
    await prisma.chatMessage.create({
      data: { userId: visitor.id, role: "user", content: "Halo" },
    });
    await prisma.product.create({
      data: { name: "Produk Kotor", unit: "pcs", stock: 1, minStock: 0 },
    });

    for (let run = 1; run <= 2; run++) {
      await seedDemoData(prisma);

      const users = await prisma.user.findMany();
      expect(users.map((u) => [u.id, u.email])).toEqual([[1, "demo@mail.com"]]);
      expect(compareSync("demo123", users[0].password)).toBe(true);

      const products = await prisma.product.findMany({
        orderBy: { id: "asc" },
      });
      expect(products).toHaveLength(12);
      expect(products[0]).toMatchObject({
        id: 1,
        name: "Kopi Arabika Gayo",
        stock: 3,
        minStock: 10,
      });
      expect(products.filter((p) => p.stock < p.minStock)).toHaveLength(4);

      expect(await prisma.chatMessage.count()).toBe(0);
    }
  });
});
