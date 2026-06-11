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

  const [groups, predictions, settings] = await Promise.all([
    prisma.group.findMany({
      include: { teams: true },
      orderBy: { id: "asc" },
    }),
    prisma.groupPrediction.findMany({ where: { userId } }),
    prisma.appSettings.findUnique({ where: { id: "main" } }),
  ]);

  return NextResponse.json({ groups, predictions, settings });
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

  const { predictions } = await request.json();
  // predictions: Array<{ groupId, firstPlaceId, secondPlaceId }>

  if (!Array.isArray(predictions)) {
    return NextResponse.json({ error: "Formato inválido" }, { status: 400 });
  }

  for (const pred of predictions) {
    if (!pred.groupId || !pred.firstPlaceId || !pred.secondPlaceId) continue;
    if (pred.firstPlaceId === pred.secondPlaceId) continue;

    await prisma.groupPrediction.upsert({
      where: { userId_groupId: { userId, groupId: pred.groupId } },
      update: { firstPlaceId: pred.firstPlaceId, secondPlaceId: pred.secondPlaceId },
      create: {
        userId,
        groupId: pred.groupId,
        firstPlaceId: pred.firstPlaceId,
        secondPlaceId: pred.secondPlaceId,
      },
    });
  }

  return NextResponse.json({ message: "Palpites salvos com sucesso" });
}
