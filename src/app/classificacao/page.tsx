"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";

interface UserScore {
  userId: string;
  name: string;
  email: string;
  score: {
    groupPoints: number;
    knockoutPoints: number;
    total: number;
    bestThirdPoints: number;
  };
}

export default function ClassificacaoPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [scores, setScores] = useState<UserScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  const loadScores = useCallback(async () => {
    try {
      const res = await fetch("/api/classificacao");
      const data = await res.json();
      setScores(data.scores || []);
    } catch (error) {
      console.error("Error loading scores:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      loadScores();
    }
  }, [status, loadScores]);

  const currentUserId = (session?.user as { id?: string })?.id;

  const medalColors = ["text-yellow-400", "text-gray-300", "text-amber-600"];
  const medals = ["🥇", "🥈", "🥉"];

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-gray-400">Carregando classificação...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Classificação</h1>
            <p className="text-gray-400 text-sm mt-1">Ranking de todos os participantes</p>
          </div>
          <button
            onClick={loadScores}
            className="px-4 py-2 text-sm text-gray-400 hover:text-white border border-border hover:border-gray-500 rounded-lg transition-colors"
          >
            🔄 Atualizar
          </button>
        </div>

        {scores.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            <p className="text-4xl mb-3">📊</p>
            <p className="text-lg">Nenhuma pontuação ainda</p>
            <p className="text-sm mt-1">Os pontos aparecerão após os resultados serem registrados</p>
          </div>
        ) : (
          <div className="space-y-3">
            {scores.map((user, index) => {
              const isCurrentUser = user.userId === currentUserId;
              const rank = index + 1;

              return (
                <div
                  key={user.userId}
                  className={`bg-card border rounded-xl p-4 transition-all ${
                    isCurrentUser
                      ? "border-primary/50 bg-primary/5"
                      : "border-border hover:border-gray-600"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Rank */}
                    <div className="flex-shrink-0 w-10 text-center">
                      {rank <= 3 ? (
                        <span className="text-2xl">{medals[rank - 1]}</span>
                      ) : (
                        <span className={`text-lg font-bold ${isCurrentUser ? "text-primary" : "text-gray-500"}`}>
                          #{rank}
                        </span>
                      )}
                    </div>

                    {/* User Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-bold text-lg truncate ${isCurrentUser ? "text-primary" : "text-white"}`}>
                          {user.name}
                        </span>
                        {isCurrentUser && (
                          <span className="text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-full flex-shrink-0">
                            Você
                          </span>
                        )}
                      </div>
                      <div className="flex gap-4 mt-1 text-sm text-gray-400">
                        <span>Grupos: <span className="text-white">{user.score.groupPoints}</span></span>
                        <span>Eliminatórias: <span className="text-white">{user.score.knockoutPoints}</span></span>
                      </div>
                    </div>

                    {/* Total Score */}
                    <div className="flex-shrink-0 text-right">
                      <div className={`text-2xl font-bold ${rank === 1 ? "text-yellow-400" : isCurrentUser ? "text-primary" : "text-white"}`}>
                        {user.score.total}
                      </div>
                      <div className="text-xs text-gray-500">pontos</div>
                    </div>
                  </div>

                  {/* Score breakdown bar */}
                  {user.score.total > 0 && (
                    <div className="mt-3 flex gap-1 h-1.5">
                      {user.score.groupPoints > 0 && (
                        <div
                          className="bg-primary rounded-full"
                          style={{
                            width: `${(user.score.groupPoints / user.score.total) * 100}%`,
                          }}
                          title={`Grupos: ${user.score.groupPoints}`}
                        />
                      )}
                      {user.score.knockoutPoints > 0 && (
                        <div
                          className="bg-secondary rounded-full"
                          style={{
                            width: `${(user.score.knockoutPoints / user.score.total) * 100}%`,
                          }}
                          title={`Eliminatórias: ${user.score.knockoutPoints}`}
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Legend */}
        <div className="mt-6 flex gap-4 text-xs text-gray-500 justify-center">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-primary rounded-full inline-block" />
            Fase de Grupos
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 bg-secondary rounded-full inline-block" />
            Eliminatórias
          </span>
        </div>

        {/* Scoring Guide */}
        <div className="mt-8 bg-card border border-border rounded-xl p-5">
          <h3 className="font-bold text-white mb-4">📋 Sistema de Pontuação</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-400">
            <div>
              <h4 className="text-white font-medium mb-2">Fase de Grupos (por grupo)</h4>
              <ul className="space-y-1">
                <li>• Time avançou (1º ou 2º): <span className="text-primary">+5 pts</span></li>
                <li>• Posição exata (1º ou 2º): <span className="text-primary">+5 pts bônus</span></li>
                <li>• Melhor terceiro correto: <span className="text-primary">+5 pts</span></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-medium mb-2">Eliminatórias</h4>
              <ul className="space-y-1">
                <li>• Vencedor R32: <span className="text-secondary">+10 pts</span></li>
                <li>• Vencedor R16/Oitavas: <span className="text-secondary">+15 pts</span></li>
                <li>• Vencedor Quartas: <span className="text-secondary">+20 pts</span></li>
                <li>• Vencedor Semifinal: <span className="text-secondary">+30 pts</span></li>
                <li>• Campeão (Final): <span className="text-secondary">+50 pts</span></li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
