import "dotenv/config";
import { hashSync } from "bcryptjs";
import { PrismaService } from "../src/prisma.service";

const users = [{ email: "demo@mail.com", password: hashSync("demo123", 10) }];

// Low stock = stock < minStock (4 of the 12 products)
const products = [
  { name: "Kopi Arabika Gayo", unit: "kg", stock: 3, minStock: 10 },
  { name: "Kopi Robusta Lampung", unit: "kg", stock: 18, minStock: 10 },
  { name: "Gula Aren", unit: "kg", stock: 5, minStock: 15 },
  { name: "Gula Pasir", unit: "kg", stock: 25, minStock: 10 },
  { name: "Susu UHT Full Cream", unit: "liter", stock: 8, minStock: 24 },
  { name: "Krimer Kental Manis", unit: "kaleng", stock: 30, minStock: 12 },
  { name: "Bubuk Cokelat", unit: "kg", stock: 6, minStock: 4 },
  { name: "Teh Melati", unit: "box", stock: 14, minStock: 5 },
  { name: "Sirup Vanila", unit: "botol", stock: 7, minStock: 3 },
  { name: "Cup Plastik 16 oz", unit: "pcs", stock: 40, minStock: 100 },
  { name: "Sedotan Kertas", unit: "pcs", stock: 300, minStock: 150 },
  { name: "Air Mineral Galon", unit: "galon", stock: 9, minStock: 4 },
];

async function main() {
  const prisma = new PrismaService();
  try {
    // Empty the tables and restart ids so the seed can run again (daily demo reset)
    await prisma.$executeRawUnsafe(
      'TRUNCATE "ChatMessage", "Product", "User" RESTART IDENTITY CASCADE',
    );
    await prisma.user.createMany({ data: users });
    await prisma.product.createMany({ data: products });
  } finally {
    await prisma.$disconnect();
  }
}

void main();
