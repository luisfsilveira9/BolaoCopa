import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const role = (session.user as { role?: string }).role;
  if (role !== "admin") return null;
  return session;
}

export async function POST(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
  }

  const body = await request.json();
  const { type } = body;

  if (type === "group") {
    // Set group results
    // { type: "group", groupId: "A", results: [{ teamId, position }] }
    const { groupId, results } = body;
    if (!groupId || !Array.isArray(results)) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    for (const result of results) {
      await prisma.team.update({
        where: { id: result.teamId },
        data: { finalPosition: result.position },
      });
    }

    return NextResponse.json({ message: "Resultados do grupo salvos" });
  }

  if (type === "thirds") {
    // Set which thirds advance
    // { type: "thirds", teamIds: ["xxx", "yyy", ...] }
    const { teamIds } = body;
    if (!Array.isArray(teamIds)) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    // Reset all thirds first
    await prisma.team.updateMany({
      where: { isThirdAdvancing: true },
      data: { isThirdAdvancing: false },
    });

    // Set the advancing thirds
    if (teamIds.length > 0) {
      await prisma.team.updateMany({
        where: { id: { in: teamIds } },
        data: { isThirdAdvancing: true },
      });
    }

    return NextResponse.json({ message: "Melhores terceiros atualizados" });
  }

  if (type === "knockout_setup") {
    // Setup R32 matches
    // { type: "knockout_setup", matches: [{ round, slot, team1Id, team2Id }] }
    const { matches } = body;
    if (!Array.isArray(matches)) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    for (const match of matches) {
      await prisma.knockoutMatch.upsert({
        where: { round_slot: { round: match.round, slot: match.slot } },
        update: { team1Id: match.team1Id, team2Id: match.team2Id },
        create: {
          round: match.round,
          slot: match.slot,
          team1Id: match.team1Id,
          team2Id: match.team2Id,
        },
      });
    }

    return NextResponse.json({ message: "Confrontos configurados" });
  }

  if (type === "knockout_result") {
    // Set knockout match result
    // { type: "knockout_result", matchId: "xxx", winnerId: "yyy" }
    const { matchId, winnerId } = body;
    if (!matchId || !winnerId) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    await prisma.knockoutMatch.update({
      where: { id: matchId },
      data: { winnerId },
    });

    return NextResponse.json({ message: "Resultado registrado" });
  }

  return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
}
