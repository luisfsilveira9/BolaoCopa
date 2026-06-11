import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const userId = (session.user as { id: string }).id;

  const [predictions, settings] = await Promise.all([
    prisma.bestThirdPrediction.findMany({ where: { userId } }),
    prisma.appSettings.findUnique({ where: { id: "main" } }),
  ]);

  return NextResponse.json({ predictions, settings });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const userId = (session.user as { id: string }).id;

  const settings = await prisma.appSettings.findUnique({ where: { id: "main" } });
  if (settings?.groupLocked) {
    return NextResponse.json({ error: "Palpites bloqueados pelo admin" }, { status: 403 });
  }

  const { teamIds } = await request.json();
  // teamIds: string[] - array of up to 8 team IDs

  if (!Array.isArray(teamIds)) {
    return NextResponse.json({ error: "Formato inválido" }, { status: 400 });
  }

  if (teamIds.length > 8) {
    return NextResponse.json({ error: "Máximo de 8 melhores terceiros" }, { status: 400 });
  }

  // Delete existing predictions and recreate
  await prisma.bestThirdPrediction.deleteMany({ where: { userId } });

  if (teamIds.length > 0) {
    await prisma.bestThirdPrediction.createMany({
      data: teamIds.map((teamId: string) => ({ userId, teamId })),
    });
  }

  return NextResponse.json({ message: "Melhores terceiros salvos" });
}
