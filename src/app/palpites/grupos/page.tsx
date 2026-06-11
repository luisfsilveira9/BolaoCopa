"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import GroupCard from "@/components/GroupCard";

interface Team {
  id: string;
  name: string;
  flag: string;
  finalPosition?: number | null;
}

interface Group {
  id: string;
  name: string;
  teams: Team[];
}

interface Prediction {
  groupId: string;
  firstPlaceId: string;
  secondPlaceId: string;
}

interface Settings {
  groupLocked: boolean;
  knockoutEnabled: boolean;
}

export default function GruposPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [groups, setGroups] = useState<Group[]>([]);
  const [predictions, setPredictions] = useState<Record<string, Prediction>>({});
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Best thirds state
  const [allThirdTeams, setAllThirdTeams] = useState<Team[]>([]);
  const [selectedThirds, setSelectedThirds] = useState<Set<string>>(new Set());
  const [existingThirds, setExistingThirds] = useState<string[]>([]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [groupsRes, thirdsRes] = await Promise.all([
        fetch("/api/palpites/grupos"),
        fetch("/api/palpites/terceiros"),
      ]);

      const groupsData = await groupsRes.json();
      const thirdsData = await thirdsRes.json();

      setGroups(groupsData.groups || []);
      setSettings(groupsData.settings || null);

      // Build predictions map
      const predMap: Record<string, Prediction> = {};
      for (const pred of groupsData.predictions || []) {
        predMap[pred.groupId] = pred;
      }
      setPredictions(predMap);

      // All teams for third selection (teams that are not predicted 1st or 2nd in their group)
      const allTeams: Team[] = (groupsData.groups || []).flatMap((g: Group) => g.teams);
      setAllThirdTeams(allTeams);

      const thirdIds = (thirdsData.predictions || []).map((p: { teamId: string }) => p.teamId);
      setExistingThirds(thirdIds);
      setSelectedThirds(new Set(thirdIds));
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      loadData();
    }
  }, [status, loadData]);

  function setFirstPlace(groupId: string, teamId: string) {
    setPredictions((prev) => {
      const current = prev[groupId] || { groupId, firstPlaceId: "", secondPlaceId: "" };
      // If this team was second place, clear it
      const secondPlaceId = current.secondPlaceId === teamId ? "" : current.secondPlaceId;
      return { ...prev, [groupId]: { ...current, groupId, firstPlaceId: teamId, secondPlaceId } };
    });
  }

  function setSecondPlace(groupId: string, teamId: string) {
    setPredictions((prev) => {
      const current = prev[groupId] || { groupId, firstPlaceId: "", secondPlaceId: "" };
      // If this team was first place, clear it
      const firstPlaceId = current.firstPlaceId === teamId ? "" : current.firstPlaceId;
      return { ...prev, [groupId]: { ...current, groupId, secondPlaceId: teamId, firstPlaceId } };
    });
  }

  function toggleThird(teamId: string) {
    if (settings?.groupLocked) return;
    setSelectedThirds((prev) => {
      const next = new Set(prev);
      if (next.has(teamId)) {
        next.delete(teamId);
      } else {
        if (next.size >= 8) {
          setMessage({ type: "error", text: "Máximo de 8 melhores terceiros" });
          setTimeout(() => setMessage(null), 3000);
          return prev;
        }
        next.add(teamId);
      }
      return next;
    });
  }

  async function savePredictions() {
    setSaving(true);
    setMessage(null);
    try {
      const predsArray = Object.values(predictions).filter(
        (p) => p.firstPlaceId && p.secondPlaceId && p.firstPlaceId !== p.secondPlaceId
      );

      const [groupsRes, thirdsRes] = await Promise.all([
        fetch("/api/palpites/grupos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ predictions: predsArray }),
        }),
        fetch("/api/palpites/terceiros", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamIds: Array.from(selectedThirds) }),
        }),
      ]);

      if (groupsRes.ok && thirdsRes.ok) {
        setMessage({ type: "success", text: "Palpites salvos com sucesso!" });
      } else {
        const data = await groupsRes.json();
        setMessage({ type: "error", text: data.error || "Erro ao salvar palpites" });
      }
    } catch (error) {
      console.error("Save error:", error);
      setMessage({ type: "error", text: "Erro ao salvar palpites" });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(null), 4000);
    }
  }

  const completedGroups = Object.values(predictions).filter(
    (p) => p.firstPlaceId && p.secondPlaceId
  ).length;

  // Get teams that are predicted as 1st or 2nd in each group
  const predictedAsAdvancing = new Set<string>();
  for (const pred of Object.values(predictions)) {
    if (pred.firstPlaceId) predictedAsAdvancing.add(pred.firstPlaceId);
    if (pred.secondPlaceId) predictedAsAdvancing.add(pred.secondPlaceId);
  }

  // For third place picks, only show teams NOT predicted to advance (or all if not yet selected)
  const thirdsPool = allThirdTeams.filter((t) => !predictedAsAdvancing.has(t.id));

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
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-white">Palpites da Fase de Grupos</h1>
            <p className="text-gray-400 text-sm mt-1">
              Escolha o 1º e 2º lugar de cada grupo ({completedGroups}/12 completos)
            </p>
          </div>

          {!settings?.groupLocked && (
            <button
              onClick={savePredictions}
              disabled={saving}
              className="px-6 py-2.5 bg-primary hover:bg-primary-dark text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar Palpites"}
            </button>
          )}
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

        {settings?.groupLocked && (
          <div className="mb-6 p-4 bg-amber-900/30 border border-amber-700 rounded-lg text-amber-300">
            🔒 Os palpites de grupos estão bloqueados. Você pode visualizar seus palpites mas não pode alterá-los.
          </div>
        )}

        {/* Groups Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              firstPlaceId={predictions[group.id]?.firstPlaceId || ""}
              secondPlaceId={predictions[group.id]?.secondPlaceId || ""}
              onFirstPlace={(teamId) => setFirstPlace(group.id, teamId)}
              onSecondPlace={(teamId) => setSecondPlace(group.id, teamId)}
              locked={settings?.groupLocked || false}
            />
          ))}
        </div>

        {/* Best Thirds Section */}
        <div className="bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-white">Melhores Terceiros</h2>
              <p className="text-gray-400 text-sm mt-1">
                Selecione 8 times que você acha que vão avançar como melhores terceiros
                ({selectedThirds.size}/8 selecionados)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {thirdsPool.map((team) => {
              const isSelected = selectedThirds.has(team.id);
              return (
                <button
                  key={team.id}
                  onClick={() => toggleThird(team.id)}
                  disabled={settings?.groupLocked}
                  className={`flex flex-col items-center gap-1 p-3 rounded-xl border transition-all ${
                    isSelected
                      ? "bg-secondary/20 border-secondary/50 text-secondary"
                      : "border-border hover:border-gray-500 hover:bg-card-hover text-gray-400 disabled:cursor-not-allowed"
                  }`}
                >
                  <span className="text-2xl">{team.flag}</span>
                  <span className="text-xs font-medium text-center leading-tight">{team.name}</span>
                  {isSelected && <span className="text-xs text-secondary">✓</span>}
                </button>
              );
            })}
          </div>

          {thirdsPool.length === 0 && (
            <p className="text-gray-500 text-center py-4">
              Selecione os times nos grupos primeiro para ver os candidatos a melhor terceiro.
            </p>
          )}
        </div>

        {!settings?.groupLocked && (
          <div className="mt-6 flex justify-end">
            <button
              onClick={savePredictions}
              disabled={saving}
              className="px-8 py-3 bg-primary hover:bg-primary-dark text-white font-semibold rounded-xl transition-colors disabled:opacity-50 text-lg"
            >
              {saving ? "Salvando..." : "💾 Salvar Todos os Palpites"}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
