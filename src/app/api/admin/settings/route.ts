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

export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
  }

  const settings = await prisma.appSettings.findUnique({ where: { id: "main" } });
  return NextResponse.json({ settings });
}

export async function PUT(request: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
  }

  const body = await request.json();
  const { phase, groupLocked, knockoutEnabled } = body;

  const updated = await prisma.appSettings.upsert({
    where: { id: "main" },
    update: {
      ...(phase !== undefined && { phase }),
      ...(groupLocked !== undefined && { groupLocked }),
      ...(knockoutEnabled !== undefined && { knockoutEnabled }),
    },
    create: {
      id: "main",
      phase: phase ?? "group",
      groupLocked: groupLocked ?? false,
      knockoutEnabled: knockoutEnabled ?? false,
    },
  });

  return NextResponse.json({ settings: updated });
}
