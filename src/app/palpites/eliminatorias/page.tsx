"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import KnockoutBracket from "@/components/KnockoutBracket";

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

interface Settings {
  knockoutEnabled: boolean;
  groupLocked: boolean;
}

export default function EliminatoriasPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [matches, setMatches] = useState<KnockoutMatch[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/");
    }
  }, [status, router]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/palpites/eliminatorias");
      const data = await res.json();
      setMatches(data.matches || []);
      setSettings(data.settings || null);
    } catch (error) {
      console.error("Error loading:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "authenticated") {
      loadData();
    }
  }, [status, loadData]);

  async function handlePredict(matchId: string, teamId: string) {
    try {
      const res = await fetch("/api/palpites/eliminatorias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId, predictedWinnerId: teamId }),
      });

      const data = await res.json();

      if (res.ok) {
        // Update local state
        setMatches((prev) =>
          prev.map((m) =>
            m.id === matchId ? { ...m, userPrediction: teamId } : m
          )
        );
        setMessage({ type: "success", text: "Palpite salvo!" });
      } else {
        setMessage({ type: "error", text: data.error || "Erro ao salvar" });
      }
    } catch (error) {
      console.error("Predict error:", error);
      setMessage({ type: "error", text: "Erro ao salvar palpite" });
    }

    setTimeout(() => setMessage(null), 3000);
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
          <h1 className="text-2xl font-bold text-white">Palpites das Eliminatórias</h1>
          <p className="text-gray-400 text-sm mt-1">
            Escolha os vencedores de cada confronto
          </p>
        </div>

        {message && (
          <div className={`mb-4 p-3 rounded-lg border text-sm ${
            message.type === "success"
              ? "bg-green-900/40 border-green-700 text-green-300"
              : "bg-red-900/40 border-red-700 text-red-300"
          }`}>
            {message.text}
          </div>
        )}

        {!settings?.knockoutEnabled && (
          <div className="mb-6 p-4 bg-gray-800 border border-gray-700 rounded-lg text-gray-400">
            <p className="font-medium">As eliminatórias ainda não foram habilitadas.</p>
            <p className="text-sm mt-1">Aguarde o administrador habilitar esta fase.</p>
          </div>
        )}

        <KnockoutBracket
          matches={matches}
          onPredict={handlePredict}
          locked={!settings?.knockoutEnabled}
        />
      </main>
    </div>
  );
}
