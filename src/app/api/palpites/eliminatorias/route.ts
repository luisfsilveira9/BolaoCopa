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

  const [matches, predictions, settings] = await Promise.all([
    prisma.knockoutMatch.findMany({
      orderBy: [{ round: "asc" }, { slot: "asc" }],
    }),
    prisma.knockoutPrediction.findMany({ where: { userId } }),
    prisma.appSettings.findUnique({ where: { id: "main" } }),
  ]);

  // Fetch teams for each match
  const allTeamIds = new Set<string>();
  for (const match of matches) {
    if (match.team1Id) allTeamIds.add(match.team1Id);
    if (match.team2Id) allTeamIds.add(match.team2Id);
  }

  const teams = await prisma.team.findMany({
    where: { id: { in: Array.from(allTeamIds) } },
  });

  const teamsById = Object.fromEntries(teams.map((t) => [t.id, t]));

  const enrichedMatches = matches.map((m) => ({
    ...m,
    team1: m.team1Id ? teamsById[m.team1Id] : null,
    team2: m.team2Id ? teamsById[m.team2Id] : null,
    userPrediction: predictions.find((p) => p.matchId === m.id)?.predictedWinnerId ?? null,
  }));

  return NextResponse.json({ matches: enrichedMatches, settings });
}

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const userId = (session.user as { id: string }).id;

  const settings = await prisma.appSettings.findUnique({ where: { id: "main" } });
  if (!settings?.knockoutEnabled) {
    return NextResponse.json({ error: "Eliminatórias não habilitadas" }, { status: 403 });
  }

  const { matchId, predictedWinnerId } = await request.json();

  if (!matchId || !predictedWinnerId) {
    return NextResponse.json({ error: "Campos obrigatórios" }, { status: 400 });
  }

  // Verify match exists and is not finished
  const match = await prisma.knockoutMatch.findUnique({ where: { id: matchId } });
  if (!match) {
    return NextResponse.json({ error: "Partida não encontrada" }, { status: 404 });
  }

  if (match.winnerId) {
    return NextResponse.json({ error: "Partida já encerrada" }, { status: 403 });
  }

  // Verify team is in the match
  if (match.team1Id !== predictedWinnerId && match.team2Id !== predictedWinnerId) {
    return NextResponse.json({ error: "Time inválido para esta partida" }, { status: 400 });
  }

  await prisma.knockoutPrediction.upsert({
    where: { userId_matchId: { userId, matchId } },
    update: { predictedWinnerId },
    create: { userId, matchId, predictedWinnerId },
  });

  return NextResponse.json({ message: "Palpite salvo" });
}
