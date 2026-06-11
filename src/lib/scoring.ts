import { prisma } from "./db";

const ROUND_POINTS: Record<string, number> = {
  R32: 10,
  R16: 15,
  QF: 20,
  SF: 30,
  F: 50,
};

export interface ScoreBreakdown {
  groupPoints: number;
  knockoutPoints: number;
  total: number;
  groupDetails: {
    groupId: string;
    groupName: string;
    firstPlacePoints: number;
    secondPlacePoints: number;
  }[];
  bestThirdPoints: number;
  knockoutDetails: {
    round: string;
    slot: number;
    points: number;
  }[];
}

export async function calculateUserScore(userId: string): Promise<ScoreBreakdown> {
  let groupPoints = 0;
  let knockoutPoints = 0;
  let bestThirdPoints = 0;
  const groupDetails: ScoreBreakdown["groupDetails"] = [];
  const knockoutDetails: ScoreBreakdown["knockoutDetails"] = [];

  // Group predictions scoring
  const groupPredictions = await prisma.groupPrediction.findMany({
    where: { userId },
    include: {
      group: {
        include: {
          teams: true,
        },
      },
    },
  });

  for (const prediction of groupPredictions) {
    const group = prediction.group;
    let firstPlacePoints = 0;
    let secondPlacePoints = 0;

    // Find the predicted teams
    const firstPlaceTeam = group.teams.find((t) => t.id === prediction.firstPlaceId);
    const secondPlaceTeam = group.teams.find((t) => t.id === prediction.secondPlaceId);

    // Score for first place prediction
    if (firstPlaceTeam && firstPlaceTeam.finalPosition !== null) {
      if (firstPlaceTeam.finalPosition === 1 || firstPlaceTeam.finalPosition === 2) {
        firstPlacePoints += 5;
        if (firstPlaceTeam.finalPosition === 1) {
          firstPlacePoints += 5; // bonus for exact position
        }
      }
    }

    // Score for second place prediction
    if (secondPlaceTeam && secondPlaceTeam.finalPosition !== null) {
      if (secondPlaceTeam.finalPosition === 1 || secondPlaceTeam.finalPosition === 2) {
        secondPlacePoints += 5;
        if (secondPlaceTeam.finalPosition === 2) {
          secondPlacePoints += 5; // bonus for exact position
        }
      }
    }

    groupPoints += firstPlacePoints + secondPlacePoints;
    groupDetails.push({
      groupId: group.id,
      groupName: group.name,
      firstPlacePoints,
      secondPlacePoints,
    });
  }

  // Best third predictions scoring
  const bestThirdPredictions = await prisma.bestThirdPrediction.findMany({
    where: { userId },
    include: {
      user: false,
    },
  });

  for (const prediction of bestThirdPredictions) {
    const team = await prisma.team.findUnique({ where: { id: prediction.teamId } });
    if (team && team.isThirdAdvancing) {
      bestThirdPoints += 5;
    }
  }

  groupPoints += bestThirdPoints;

  // Knockout predictions scoring
  const knockoutPredictions = await prisma.knockoutPrediction.findMany({
    where: { userId },
    include: {
      match: true,
    },
  });

  for (const prediction of knockoutPredictions) {
    const match = prediction.match;
    if (match.winnerId && match.winnerId === prediction.predictedWinnerId) {
      const points = ROUND_POINTS[match.round] || 0;
      knockoutPoints += points;
      knockoutDetails.push({
        round: match.round,
        slot: match.slot,
        points,
      });
    }
  }

  return {
    groupPoints,
    knockoutPoints,
    total: groupPoints + knockoutPoints,
    groupDetails,
    bestThirdPoints,
    knockoutDetails,
  };
}

export async function calculateAllScores(): Promise<
  { userId: string; name: string; email: string; score: ScoreBreakdown }[]
> {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true },
  });

  const scores = await Promise.all(
    users.map(async (user) => ({
      userId: user.id,
      name: user.name,
      email: user.email,
      score: await calculateUserScore(user.id),
    }))
  );

  return scores.sort((a, b) => b.score.total - a.score.total);
}
