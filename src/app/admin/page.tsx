"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";

interface Team {
  id: string;
  name: string;
  flag: string;
  finalPosition?: number | null;
  isThirdAdvancing?: boolean;
}

interface Group {
  id: string;
  name: string;
  teams: Team[];
}

interface KnockoutMatch {
  id: string;
  round: string;
  slot: number;
  team1Id?: string | null;
  team2Id?: string | null;
  winnerId?: string | null;
  team1?: Team | null;
  team2?: Team | null;
}

interface Settings {
  id: string;
  phase: string;
  groupLocked: boolean;
  knockoutEnabled: boolean;
}

export default function AdminPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [settings, setSettings] = useState<Settings | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [matches, setMatches] = useState<KnockoutMatch[]>([]);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"settings" | "groups" | "thirds" | "knockout">("settings");

  // Group results state
  const [groupResults, setGroupResults] = useState<Record<string, Record<string, number>>>({});

  // Thirds state
  const [advancingThirds, setAdvancingThirds] = useState<Set<string>>(new Set());

  // Knockout setup state
  const [knockoutSetup, setKnockoutSetup] = useState<
    Array<{ round: string; slot: number; team1Id: string; team2Id: string }>
  >([]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
      return;
    }
    const role = (session?.user as { role?: string })?.role;
    if (status === "authenticated" && role !== "admin") {
      router.push("/dashboard");
    }
  }, [status, session, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, groupsRes, matchesRes] = await Promise.all([
        fetch("/api/admin/settings"),
        fetch("/api/palpites/grupos"),
        fetch("/api/palpites/eliminatorias"),
      ]);

      const settingsData = await settingsRes.json();
      const groupsData = await groupsRes.json();
      const matchesData = await matchesRes.json();

      setSettings(settingsData.settings);
      setGroups(groupsData.groups || []);
      setMatches(matchesData.matches || []);

      const teams = (groupsData.groups || []).flatMap((g: Group) => g.teams);
      setAllTeams(teams);

      // Init group results from current finalPosition
      const results: Record<string, Record<string, number>> = {};
      for (const g of groupsData.groups || []) {
        results[g.id] = {};
        for (const t of g.teams) {
          if (t.finalPosition) results[g.id][t.id] = t.finalPosition;
        }
      }
      setGroupResults(results);

      // Init advancing thirds
      const thirds = new Set<string>(
        teams.filter((t: Team) => t.isThirdAdvancing).map((t: Team) => t.id)
      );
      setAdvancingThirds(thirds);
    } catch (error) {
      console.error("Load error:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      loadData();
    }
  }, [status, loadData]);

  function showMessage(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }

  async function updateSettings(updates: Partial<Settings>) {
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(data.settings);
        showMessage("success", "Configurações atualizadas");
      } else {
        showMessage("error", data.error);
      }
    } catch {
      showMessage("error", "Erro ao atualizar configurações");
    }
  }

  async function saveGroupResults(groupId: string) {
    const results = groupResults[groupId];
    if (!results) return;

    const group = groups.find((g) => g.id === groupId);
    if (!group) return;

    const resultsArray = Object.entries(results).map(([teamId, position]) => ({
      teamId,
      position,
    }));

    if (resultsArray.length !== 4) {
      showMessage("error", "Defina a posição de todos os 4 times");
      return;
    }

    const positions = resultsArray.map((r) => r.position);
    if (new Set(positions).size !== 4) {
      showMessage("error", "Cada time deve ter uma posição única");
      return;
    }

    try {
      const res = await fetch("/api/admin/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "group", groupId, results: resultsArray }),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage("success", `Resultados do ${groupId} salvos`);
      } else {
        showMessage("error", data.error);
      }
    } catch {
      showMessage("error", "Erro ao salvar resultados");
    }
  }

  async function saveThirds() {
    try {
      const res = await fetch("/api/admin/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "thirds", teamIds: Array.from(advancingThirds) }),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage("success", "Melhores terceiros atualizados");
      } else {
        showMessage("error", data.error);
      }
    } catch {
      showMessage("error", "Erro ao salvar terceiros");
    }
  }

  async function setupKnockout() {
    const validMatches = knockoutSetup.filter((m) => m.team1Id && m.team2Id);
    if (validMatches.length === 0) {
      showMessage("error", "Configure ao menos um confronto");
      return;
    }

    try {
      const res = await fetch("/api/admin/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "knockout_setup", matches: validMatches }),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage("success", "Confrontos configurados");
        loadData();
      } else {
        showMessage("error", data.error);
      }
    } catch {
      showMessage("error", "Erro ao configurar confrontos");
    }
  }

  async function setMatchResult(matchId: string, winnerId: string) {
    try {
      const res = await fetch("/api/admin/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "knockout_result", matchId, winnerId }),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage("success", "Resultado registrado");
        loadData();
      } else {
        showMessage("error", data.error);
      }
    } catch {
      showMessage("error", "Erro ao registrar resultado");
    }
  }

  // Helpers for group results
  function setTeamPosition(groupId: string, teamId: string, position: number) {
    setGroupResults((prev) => {
      const groupRes = { ...(prev[groupId] || {}) };
      // Remove this position from other teams in the group
      for (const tid in groupRes) {
        if (groupRes[tid] === position) delete groupRes[tid];
      }
      groupRes[teamId] = position;
      return { ...prev, [groupId]: groupRes };
    });
  }

  // Thirds from groups with finalPosition === 3
  const thirdPlaceTeams = allTeams.filter((t) => t.finalPosition === 3);

  // Initialize knockout setup slots for R32 (16 matches)
  function initKnockoutSlots() {
    const slots = Array.from({ length: 16 }, (_, i) => ({
      round: "R32",
      slot: i + 1,
      team1Id: "",
      team2Id: "",
    }));
    setKnockoutSetup(slots);
  }

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-gray-400">Carregando...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            ⚙️ Painel de Administração
          </h1>
          <p className="text-gray-400 text-sm mt-1">Gerencie o torneio e os palpites</p>
        </div>

        {message && (
          <div className={`mb-6 p-4 rounded-lg border ${
            message.type === "success"
              ? "bg-green-900/40 border-green-700 text-green-300"
              : "bg-red-900/40 border-red-700 text-red-300"
          }`}>
            {message.text}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {[
            { id: "settings", label: "⚙️ Configurações" },
            { id: "groups", label: "🏟️ Grupos" },
            { id: "thirds", label: "🏅 Terceiros" },
            { id: "knockout", label: "⚔️ Eliminatórias" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-primary text-white"
                  : "bg-card border border-border text-gray-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Settings Tab */}
        {activeTab === "settings" && settings && (
          <div className="bg-card border border-border rounded-xl p-6 space-y-6">
            <h2 className="text-lg font-bold text-white mb-4">Configurações do Torneio</h2>

            {/* Current Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-background rounded-xl">
              <div className="text-center">
                <p className="text-xs text-gray-500 mb-1">Fase Atual</p>
                <p className="text-lg font-bold text-white capitalize">{settings.phase}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500 mb-1">Palpites de Grupos</p>
                <p className={`text-lg font-bold ${settings.groupLocked ? "text-red-400" : "text-green-400"}`}>
                  {settings.groupLocked ? "🔒 Bloqueado" : "✓ Aberto"}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-500 mb-1">Eliminatórias</p>
                <p className={`text-lg font-bold ${settings.knockoutEnabled ? "text-green-400" : "text-gray-500"}`}>
                  {settings.knockoutEnabled ? "✓ Habilitado" : "✗ Desabilitado"}
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-background rounded-xl">
                <div>
                  <p className="font-medium text-white">Bloquear Palpites de Grupos</p>
                  <p className="text-sm text-gray-400">Impede que usuários alterem palpites da fase de grupos</p>
                </div>
                <button
                  onClick={() => updateSettings({ groupLocked: !settings.groupLocked })}
                  className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                    settings.groupLocked
                      ? "bg-green-700 hover:bg-green-600 text-white"
                      : "bg-red-700 hover:bg-red-600 text-white"
                  }`}
                >
                  {settings.groupLocked ? "Desbloquear" : "Bloquear"}
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-background rounded-xl">
                <div>
                  <p className="font-medium text-white">Habilitar Eliminatórias</p>
                  <p className="text-sm text-gray-400">Permite que usuários façam palpites das eliminatórias</p>
                </div>
                <button
                  onClick={() => updateSettings({ knockoutEnabled: !settings.knockoutEnabled })}
                  className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${
                    settings.knockoutEnabled
                      ? "bg-red-700 hover:bg-red-600 text-white"
                      : "bg-green-700 hover:bg-green-600 text-white"
                  }`}
                >
                  {settings.knockoutEnabled ? "Desabilitar" : "Habilitar"}
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-background rounded-xl">
                <div>
                  <p className="font-medium text-white">Fase do Torneio</p>
                  <p className="text-sm text-gray-400">Fase atual: <span className="text-white capitalize">{settings.phase}</span></p>
                </div>
                <div className="flex gap-2">
                  {["group", "knockout", "finished"].map((phase) => (
                    <button
                      key={phase}
                      onClick={() => updateSettings({ phase })}
                      className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        settings.phase === phase
                          ? "bg-primary text-white"
                          : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                      }`}
                    >
                      {phase === "group" ? "Grupos" : phase === "knockout" ? "Eliminatórias" : "Encerrado"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Groups Tab */}
        {activeTab === "groups" && (
          <div className="space-y-4">
            <p className="text-gray-400 text-sm">
              Defina as posições finais (1º, 2º, 3º, 4º) para cada grupo. Salve cada grupo separadamente.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map((group) => (
                <div key={group.id} className="bg-card border border-border rounded-xl p-4">
                  <h3 className="font-bold text-secondary mb-3">{group.name}</h3>
                  <div className="space-y-2">
                    {group.teams.map((team) => (
                      <div key={team.id} className="flex items-center gap-2">
                        <span className="text-xl">{team.flag}</span>
                        <span className="text-sm text-white flex-1 truncate">{team.name}</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4].map((pos) => (
                            <button
                              key={pos}
                              onClick={() => setTeamPosition(group.id, team.id, pos)}
                              className={`w-7 h-7 rounded-md text-xs font-bold transition-colors ${
                                groupResults[group.id]?.[team.id] === pos
                                  ? pos <= 2
                                    ? "bg-primary text-white"
                                    : "bg-gray-600 text-white"
                                  : "bg-background border border-border text-gray-500 hover:border-gray-500"
                              }`}
                            >
                              {pos}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => saveGroupResults(group.id)}
                    className="mt-3 w-full py-2 bg-primary/20 text-primary border border-primary/30 rounded-lg text-sm font-medium hover:bg-primary/30 transition-colors"
                  >
                    Salvar {group.name}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Thirds Tab */}
        {activeTab === "thirds" && (
          <div className="space-y-4">
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold text-white mb-2">Melhores Terceiros</h2>
              <p className="text-gray-400 text-sm mb-4">
                Selecione os 8 terceiros colocados que avançam para as eliminatórias.
                {thirdPlaceTeams.length === 0 && " (Defina os resultados dos grupos primeiro)"}
              </p>
              <p className="text-sm text-gray-400 mb-4">
                Selecionados: <span className="text-white">{advancingThirds.size}/8</span>
              </p>

              {thirdPlaceTeams.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {thirdPlaceTeams.map((team) => {
                    const isSelected = advancingThirds.has(team.id);
                    return (
                      <button
                        key={team.id}
                        onClick={() => {
                          setAdvancingThirds((prev) => {
                            const next = new Set(prev);
                            if (next.has(team.id)) {
                              next.delete(team.id);
                            } else {
                              if (next.size >= 8) {
                                showMessage("error", "Máximo 8 terceiros");
                                return prev;
                              }
                              next.add(team.id);
                            }
                            return next;
                          });
                        }}
                        className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                          isSelected
                            ? "bg-secondary/20 border-secondary/50 text-secondary"
                            : "border-border hover:border-gray-500 text-gray-400"
                        }`}
                      >
                        <span className="text-2xl">{team.flag}</span>
                        <span className="text-xs font-medium text-center">{team.name}</span>
                        {isSelected && <span className="text-xs">✓ Avança</span>}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {allTeams.map((team) => {
                    const isSelected = advancingThirds.has(team.id);
                    return (
                      <button
                        key={team.id}
                        onClick={() => {
                          setAdvancingThirds((prev) => {
                            const next = new Set(prev);
                            if (next.has(team.id)) {
                              next.delete(team.id);
                            } else {
                              if (next.size >= 8) {
                                showMessage("error", "Máximo 8 terceiros");
                                return prev;
                              }
                              next.add(team.id);
                            }
                            return next;
                          });
                        }}
                        className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all ${
                          isSelected
                            ? "bg-secondary/20 border-secondary/50 text-secondary"
                            : "border-border hover:border-gray-500 text-gray-400"
                        }`}
                      >
                        <span className="text-2xl">{team.flag}</span>
                        <span className="text-xs font-medium text-center">{team.name}</span>
                        {isSelected && <span className="text-xs">✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                onClick={saveThirds}
                className="mt-4 px-6 py-2.5 bg-secondary hover:bg-secondary-dark text-black font-bold rounded-lg transition-colors"
              >
                Salvar Melhores Terceiros
              </button>
            </div>
          </div>
        )}

        {/* Knockout Tab */}
        {activeTab === "knockout" && (
          <div className="space-y-6">
            {/* Setup R32 */}
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold text-white mb-2">Configurar R32 (16 confrontos)</h2>
              <p className="text-gray-400 text-sm mb-4">
                Defina os confrontos da primeira rodada das eliminatórias.
              </p>

              {knockoutSetup.length === 0 ? (
                <button
                  onClick={initKnockoutSlots}
                  className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
                >
                  Iniciar configuração dos 16 jogos
                </button>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                    {knockoutSetup.map((match, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-3 bg-background rounded-xl border border-border">
                        <span className="text-xs text-gray-500 w-8">J{match.slot}</span>
                        <select
                          value={match.team1Id}
                          onChange={(e) => {
                            const updated = [...knockoutSetup];
                            updated[idx] = { ...updated[idx], team1Id: e.target.value };
                            setKnockoutSetup(updated);
                          }}
                          className="flex-1 bg-card border border-border text-white text-sm rounded-lg px-2 py-1.5 focus:outline-none focus:border-primary"
                        >
                          <option value="">Selecione time 1...</option>
                          {allTeams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.flag} {t.name}
                            </option>
                          ))}
                        </select>
                        <span className="text-gray-500 text-sm">vs</span>
                        <select
                          value={match.team2Id}
                          onChange={(e) => {
                            const updated = [...knockoutSetup];
                            updated[idx] = { ...updated[idx], team2Id: e.target.value };
                            setKnockoutSetup(updated);
                          }}
                          className="flex-1 bg-card border border-border text-white text-sm rounded-lg px-2 py-1.5 focus:outline-none focus:border-primary"
                        >
                          <option value="">Selecione time 2...</option>
                          {allTeams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.flag} {t.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={setupKnockout}
                    className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-white font-bold rounded-lg transition-colors"
                  >
                    Salvar Confrontos R32
                  </button>
                </>
              )}
            </div>

            {/* Existing matches and results */}
            {matches.length > 0 && (
              <div className="bg-card border border-border rounded-xl p-6">
                <h2 className="text-lg font-bold text-white mb-4">Registrar Resultados</h2>
                <div className="space-y-3">
                  {matches.map((match) => (
                    <div key={match.id} className="flex items-center gap-3 p-3 bg-background rounded-xl border border-border">
                      <span className="text-xs text-gray-500 w-16">{match.round} #{match.slot}</span>

                      <div className="flex-1 flex items-center gap-2">
                        {match.team1 ? (
                          <button
                            onClick={() => !match.winnerId && setMatchResult(match.id, match.team1Id!)}
                            disabled={!!match.winnerId}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                              match.winnerId === match.team1Id
                                ? "bg-green-700 text-white"
                                : match.winnerId
                                ? "bg-gray-800 text-gray-500"
                                : "bg-card border border-border text-white hover:border-primary"
                            }`}
                          >
                            <span>{match.team1.flag}</span>
                            <span>{match.team1.name}</span>
                            {match.winnerId === match.team1Id && <span>🏆</span>}
                          </button>
                        ) : (
                          <span className="text-gray-600 text-sm">A definir</span>
                        )}

                        <span className="text-gray-500 text-sm">vs</span>

                        {match.team2 ? (
                          <button
                            onClick={() => !match.winnerId && setMatchResult(match.id, match.team2Id!)}
                            disabled={!!match.winnerId}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                              match.winnerId === match.team2Id
                                ? "bg-green-700 text-white"
                                : match.winnerId
                                ? "bg-gray-800 text-gray-500"
                                : "bg-card border border-border text-white hover:border-primary"
                            }`}
                          >
                            <span>{match.team2.flag}</span>
                            <span>{match.team2.name}</span>
                            {match.winnerId === match.team2Id && <span>🏆</span>}
                          </button>
                        ) : (
                          <span className="text-gray-600 text-sm">A definir</span>
                        )}
                      </div>

                      {match.winnerId && (
                        <span className="text-xs text-green-400 flex-shrink-0">Encerrado</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
