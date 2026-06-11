import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const groups = [
  {
    id: "A",
    name: "Grupo A",
    teams: [
      { name: "Estados Unidos", flag: "🇺🇸" },
      { name: "Panamá", flag: "🇵🇦" },
      { name: "Albânia", flag: "🇦🇱" },
      { name: "Ucrânia", flag: "🇺🇦" },
    ],
  },
  {
    id: "B",
    name: "Grupo B",
    teams: [
      { name: "México", flag: "🇲🇽" },
      { name: "Jamaica", flag: "🇯🇲" },
      { name: "Venezuela", flag: "🇻🇪" },
      { name: "Suíça", flag: "🇨🇭" },
    ],
  },
  {
    id: "C",
    name: "Grupo C",
    teams: [
      { name: "Canadá", flag: "🇨🇦" },
      { name: "Honduras", flag: "🇭🇳" },
      { name: "Marrocos", flag: "🇲🇦" },
      { name: "Portugal", flag: "🇵🇹" },
    ],
  },
  {
    id: "D",
    name: "Grupo D",
    teams: [
      { name: "Brasil", flag: "🇧🇷" },
      { name: "Japão", flag: "🇯🇵" },
      { name: "Croácia", flag: "🇭🇷" },
      { name: "Camarões", flag: "🇨🇲" },
    ],
  },
  {
    id: "E",
    name: "Grupo E",
    teams: [
      { name: "Argentina", flag: "🇦🇷" },
      { name: "Polônia", flag: "🇵🇱" },
      { name: "Arábia Saudita", flag: "🇸🇦" },
      { name: "Tunísia", flag: "🇹🇳" },
    ],
  },
  {
    id: "F",
    name: "Grupo F",
    teams: [
      { name: "França", flag: "🇫🇷" },
      { name: "Austrália", flag: "🇦🇺" },
      { name: "Guatemala", flag: "🇬🇹" },
      { name: "Coreia do Sul", flag: "🇰🇷" },
    ],
  },
  {
    id: "G",
    name: "Grupo G",
    teams: [
      { name: "Espanha", flag: "🇪🇸" },
      { name: "Sérvia", flag: "🇷🇸" },
      { name: "Países Baixos", flag: "🇳🇱" },
      { name: "Geórgia", flag: "🇬🇪" },
    ],
  },
  {
    id: "H",
    name: "Grupo H",
    teams: [
      { name: "Inglaterra", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
      { name: "Senegal", flag: "🇸🇳" },
      { name: "Colômbia", flag: "🇨🇴" },
      { name: "Argélia", flag: "🇩🇿" },
    ],
  },
  {
    id: "I",
    name: "Grupo I",
    teams: [
      { name: "Alemanha", flag: "🇩🇪" },
      { name: "Equador", flag: "🇪🇨" },
      { name: "Costa Rica", flag: "🇨🇷" },
      { name: "Iraque", flag: "🇮🇶" },
    ],
  },
  {
    id: "J",
    name: "Grupo J",
    teams: [
      { name: "Bélgica", flag: "🇧🇪" },
      { name: "Egito", flag: "🇪🇬" },
      { name: "Dinamarca", flag: "🇩🇰" },
      { name: "Irã", flag: "🇮🇷" },
    ],
  },
  {
    id: "K",
    name: "Grupo K",
    teams: [
      { name: "Uruguai", flag: "🇺🇾" },
      { name: "Áustria", flag: "🇦🇹" },
      { name: "República Tcheca", flag: "🇨🇿" },
      { name: "Costa do Marfim", flag: "🇨🇮" },
    ],
  },
  {
    id: "L",
    name: "Grupo L",
    teams: [
      { name: "Itália", flag: "🇮🇹" },
      { name: "RD Congo", flag: "🇨🇩" },
      { name: "África do Sul", flag: "🇿🇦" },
      { name: "Eslováquia", flag: "🇸🇰" },
    ],
  },
];

async function main() {
  console.log("Seeding database...");

  // Create AppSettings
  await prisma.appSettings.upsert({
    where: { id: "main" },
    update: {},
    create: {
      id: "main",
      phase: "group",
      groupLocked: false,
      knockoutEnabled: false,
    },
  });

  // Create Groups and Teams
  for (const group of groups) {
    await prisma.group.upsert({
      where: { id: group.id },
      update: { name: group.name },
      create: { id: group.id, name: group.name },
    });

    for (const team of group.teams) {
      await prisma.team.upsert({
        where: { name: team.name },
        update: { flag: team.flag, groupId: group.id },
        create: { name: team.name, flag: team.flag, groupId: group.id },
      });
    }
  }

  // Create admin user
  const hashedPassword = await bcrypt.hash("admin123", 10);
  await prisma.user.upsert({
    where: { email: "admin@bolao.com" },
    update: {},
    create: {
      name: "Admin",
      email: "admin@bolao.com",
      password: hashedPassword,
      role: "admin",
    },
  });

  console.log("Database seeded successfully!");
  console.log("Admin credentials: admin@bolao.com / admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
