import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { calculateUserScore } from "@/lib/scoring";
import Navbar from "@/components/Navbar";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/");
  }

  const userId = (session.user as { id: string }).id;

  const [settings, groupPredictions, bestThirdPredictions, knockoutPredictions, score] = await Promise.all([
    prisma.appSettings.findUnique({ where: { id: "main" } }),
    prisma.groupPrediction.count({ where: { userId } }),
    prisma.bestThirdPrediction.count({ where: { userId } }),
    prisma.knockoutPrediction.count({ where: { userId } }),
    calculateUserScore(userId),
  ]);

  const totalGroups = 12;
  const groupProgress = groupPredictions;
  const bestThirdProgress = bestThirdPredictions;

  const isAdmin = (session.user as { role?: string }).role === "admin";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Welcome */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white">
            Olá, {session.user.name}! 👋
          </h1>
          <p className="text-gray-400 mt-1">
            Copa do Mundo 2026 — Bolão de Palpites
          </p>
        </div>

        {/* Score Card */}
        <div className="bg-gradient-to-r from-primary/20 to-secondary/20 border border-primary/30 rounded-2xl p-6 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-300 text-sm font-medium mb-1">Sua pontuação total</p>
              <p className="text-5xl font-bold text-white">{score.total}</p>
              <p className="text-gray-400 text-sm mt-1">pontos</p>
            </div>
            <div className="text-right space-y-2">
              <div>
                <p className="text-xs text-gray-400">Fase de Grupos</p>
                <p className="text-2xl font-bold text-primary">{score.groupPoints}</p>
              </div>
              <div>
                <p className="text-xs text-gray-400">Eliminatórias</p>
                <p className="text-2xl font-bold text-secondary">{score.knockoutPoints}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Phase Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">🏟️</span>
              <h2 className="text-lg font-bold">Fase de Grupos</h2>
              {settings?.groupLocked ? (
                <span className="ml-auto text-xs bg-red-900/40 text-red-400 border border-red-700 px-2 py-1 rounded-full">
                  🔒 Bloqueado
                </span>
              ) : (
                <span className="ml-auto text-xs bg-green-900/40 text-green-400 border border-green-700 px-2 py-1 rounded-full">
                  ✓ Aberto
                </span>
              )}
            </div>
            <div className="space-y-2 text-sm text-gray-400">
              <div className="flex justify-between">
                <span>Grupos preenchidos</span>
                <span className={groupProgress === totalGroups ? "text-green-400" : "text-yellow-400"}>
                  {groupProgress}/{totalGroups}
                </span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-1.5">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all"
                  style={{ width: `${(groupProgress / totalGroups) * 100}%` }}
                />
              </div>
              <div className="flex justify-between">
                <span>Melhores terceiros</span>
                <span className={bestThirdProgress === 8 ? "text-green-400" : "text-yellow-400"}>
                  {bestThirdProgress}/8
                </span>
              </div>
              <div className="w-full bg-gray-800 rounded-full h-1.5">
                <div
                  className="bg-secondary h-1.5 rounded-full transition-all"
                  style={{ width: `${(bestThirdProgress / 8) * 100}%` }}
                />
              </div>
            </div>
            {!settings?.groupLocked && (
              <Link
                href="/palpites/grupos"
                className="mt-4 block w-full text-center py-2 bg-primary/20 text-primary border border-primary/30 rounded-lg text-sm font-medium hover:bg-primary/30 transition-colors"
              >
                Fazer Palpites de Grupos
              </Link>
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-2xl">⚔️</span>
              <h2 className="text-lg font-bold">Eliminatórias</h2>
              {settings?.knockoutEnabled ? (
                <span className="ml-auto text-xs bg-green-900/40 text-green-400 border border-green-700 px-2 py-1 rounded-full">
                  ✓ Habilitado
                </span>
              ) : (
                <span className="ml-auto text-xs bg-gray-800 text-gray-500 border border-gray-700 px-2 py-1 rounded-full">
                  Em breve
                </span>
              )}
            </div>
            <div className="space-y-2 text-sm text-gray-400">
              <div className="flex justify-between">
                <span>Palpites de eliminatória</span>
                <span className="text-white">{knockoutPredictions}</span>
              </div>
            </div>
            {settings?.knockoutEnabled && (
              <Link
                href="/palpites/eliminatorias"
                className="mt-4 block w-full text-center py-2 bg-secondary/20 text-secondary border border-secondary/30 rounded-lg text-sm font-medium hover:bg-secondary/30 transition-colors"
              >
                Fazer Palpites das Eliminatórias
              </Link>
            )}
          </div>
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            href="/palpites/grupos"
            className="bg-card border border-border rounded-xl p-4 text-center hover:border-primary/50 transition-colors group"
          >
            <div className="text-3xl mb-2">🌍</div>
            <p className="text-sm font-medium group-hover:text-primary transition-colors">Palpites Grupos</p>
          </Link>
          <Link
            href="/palpites/eliminatorias"
            className="bg-card border border-border rounded-xl p-4 text-center hover:border-secondary/50 transition-colors group"
          >
            <div className="text-3xl mb-2">🏆</div>
            <p className="text-sm font-medium group-hover:text-secondary transition-colors">Eliminatórias</p>
          </Link>
          <Link
            href="/classificacao"
            className="bg-card border border-border rounded-xl p-4 text-center hover:border-primary/50 transition-colors group"
          >
            <div className="text-3xl mb-2">📊</div>
            <p className="text-sm font-medium group-hover:text-primary transition-colors">Classificação</p>
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              className="bg-card border border-border rounded-xl p-4 text-center hover:border-secondary/50 transition-colors group"
            >
              <div className="text-3xl mb-2">⚙️</div>
              <p className="text-sm font-medium group-hover:text-secondary transition-colors">Admin</p>
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
