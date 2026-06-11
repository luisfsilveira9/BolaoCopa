"use client";

interface Team {
  id: string;
  name: string;
  flag: string;
  finalPosition?: number | null;
}

interface GroupCardProps {
  group: {
    id: string;
    name: string;
    teams: Team[];
  };
  firstPlaceId: string;
  secondPlaceId: string;
  onFirstPlace: (teamId: string) => void;
  onSecondPlace: (teamId: string) => void;
  locked?: boolean;
}

export default function GroupCard({
  group,
  firstPlaceId,
  secondPlaceId,
  onFirstPlace,
  onSecondPlace,
  locked = false,
}: GroupCardProps) {
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-secondary text-lg">{group.name}</h3>
        {locked && (
          <span className="text-xs text-gray-500 bg-gray-800 px-2 py-1 rounded-full">
            🔒 Bloqueado
          </span>
        )}
      </div>

      <div className="grid grid-cols-12 gap-1 mb-2 text-xs text-gray-500 font-medium">
        <div className="col-span-6">Seleção</div>
        <div className="col-span-3 text-center">1º</div>
        <div className="col-span-3 text-center">2º</div>
      </div>

      <div className="space-y-2">
        {group.teams.map((team) => {
          const isFirst = firstPlaceId === team.id;
          const isSecond = secondPlaceId === team.id;

          return (
            <div
              key={team.id}
              className={`grid grid-cols-12 gap-1 items-center p-2 rounded-lg transition-colors ${
                isFirst
                  ? "bg-primary/10 border border-primary/30"
                  : isSecond
                  ? "bg-secondary/10 border border-secondary/30"
                  : "border border-transparent hover:bg-card-hover"
              }`}
            >
              <div className="col-span-6 flex items-center gap-2">
                <span className="text-xl">{team.flag}</span>
                <span className="text-sm text-white font-medium truncate">{team.name}</span>
                {team.finalPosition && (
                  <span className="text-xs text-gray-500">#{team.finalPosition}</span>
                )}
              </div>

              <div className="col-span-3 flex justify-center">
                <button
                  onClick={() => !locked && onFirstPlace(team.id)}
                  disabled={locked}
                  className={`w-8 h-8 rounded-full border-2 text-xs font-bold transition-all ${
                    isFirst
                      ? "bg-primary border-primary text-white"
                      : "border-gray-600 text-gray-600 hover:border-primary hover:text-primary disabled:cursor-not-allowed"
                  }`}
                >
                  1
                </button>
              </div>

              <div className="col-span-3 flex justify-center">
                <button
                  onClick={() => !locked && onSecondPlace(team.id)}
                  disabled={locked}
                  className={`w-8 h-8 rounded-full border-2 text-xs font-bold transition-all ${
                    isSecond
                      ? "bg-secondary border-secondary text-black"
                      : "border-gray-600 text-gray-600 hover:border-secondary hover:text-secondary disabled:cursor-not-allowed"
                  }`}
                >
                  2
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
