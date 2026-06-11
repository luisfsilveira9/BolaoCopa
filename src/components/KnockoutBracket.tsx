"use client";

interface Team {
  id: string;
  name: string;
  flag: string;
}

interface KnockoutMatch {
  id: string;
  round: string;
  slot: number;
  team1?: Team | null;
  team2?: Team | null;
  winnerId?: string | null;
  userPrediction?: string | null;
}

interface KnockoutBracketProps {
  matches: KnockoutMatch[];
  onPredict: (matchId: string, teamId: string) => void;
  locked?: boolean;
}

const ROUND_LABELS: Record<string, string> = {
  R32: "Oitavas de Final (R32)",
  R16: "Oitavas (R16)",
  QF: "Quartas de Final",
  SF: "Semifinal",
  F: "Final",
};

const ROUND_ORDER = ["R32", "R16", "QF", "SF", "F"];

export default function KnockoutBracket({ matches, onPredict, locked = false }: KnockoutBracketProps) {
  const matchesByRound: Record<string, KnockoutMatch[]> = {};

  for (const round of ROUND_ORDER) {
    const roundMatches = matches.filter((m) => m.round === round).sort((a, b) => a.slot - b.slot);
    if (roundMatches.length > 0) {
      matchesByRound[round] = roundMatches;
    }
  }

  return (
    <div className="space-y-8">
      {Object.entries(matchesByRound).map(([round, roundMatches]) => (
        <div key={round}>
          <h3 className="text-lg font-bold text-secondary mb-4 flex items-center gap-2">
            <span>⚔️</span>
            {ROUND_LABELS[round] || round}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {roundMatches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                onPredict={onPredict}
                locked={locked}
              />
            ))}
          </div>
        </div>
      ))}

      {Object.keys(matchesByRound).length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <p className="text-4xl mb-3">🏆</p>
          <p className="text-lg">As eliminatórias ainda não foram configuradas.</p>
          <p className="text-sm mt-1">Aguarde o admin configurar os confrontos.</p>
        </div>
      )}
    </div>
  );
}

function MatchCard({
  match,
  onPredict,
  locked,
}: {
  match: KnockoutMatch;
  onPredict: (matchId: string, teamId: string) => void;
  locked: boolean;
}) {
  const hasBothTeams = match.team1 && match.team2;
  const isFinished = !!match.winnerId;

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="text-xs text-gray-500 font-medium mb-3">
        Jogo {match.slot}
        {isFinished && <span className="ml-2 text-green-400">✓ Encerrado</span>}
      </div>

      <div className="space-y-2">
        {[match.team1, match.team2].map((team, idx) => {
          if (!team) {
            return (
              <div key={idx} className="flex items-center gap-3 p-2.5 rounded-lg border border-dashed border-gray-700">
                <span className="text-gray-600 text-xl">?</span>
                <span className="text-gray-600 text-sm">A definir</span>
              </div>
            );
          }

          const isPredicted = match.userPrediction === team.id;
          const isWinner = match.winnerId === team.id;

          return (
            <button
              key={team.id}
              onClick={() => !locked && hasBothTeams && !isFinished && onPredict(match.id, team.id)}
              disabled={locked || !hasBothTeams || isFinished}
              className={`w-full flex items-center gap-3 p-2.5 rounded-lg border transition-all text-left ${
                isWinner
                  ? "bg-green-900/30 border-green-500/50"
                  : isPredicted
                  ? "bg-primary/15 border-primary/50"
                  : "border-border hover:border-gray-500 hover:bg-card-hover disabled:cursor-default"
              }`}
            >
              <span className="text-2xl">{team.flag}</span>
              <span className="text-sm font-medium text-white flex-1">{team.name}</span>
              {isPredicted && !isWinner && (
                <span className="text-primary text-xs">✓</span>
              )}
              {isWinner && (
                <span className="text-green-400 text-xs">🏆</span>
              )}
            </button>
          );
        })}
      </div>

      {!hasBothTeams && (
        <p className="text-xs text-gray-600 mt-2 text-center">
          Aguardando definição dos times
        </p>
      )}

      {hasBothTeams && !isFinished && !locked && !match.userPrediction && (
        <p className="text-xs text-amber-500 mt-2 text-center">
          Clique em um time para palpitar
        </p>
      )}
    </div>
  );
}
