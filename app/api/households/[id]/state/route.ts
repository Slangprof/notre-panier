import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { householdStates } from "@/db/schema";
import { getHouseholdState, requireMembership } from "@/lib/households";
import { and, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "authentication_required" }, { status: 401 });
  const { id } = await context.params;
  if (!(await requireMembership(id, user.userId))) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const state = await getHouseholdState(id);
  return Response.json({
    payload: state?.payload ? JSON.parse(state.payload) : null,
    version: state?.version ?? 0,
    updatedAt: state?.updatedAt ?? null,
  });
}

export async function PUT(request: Request, context: RouteContext) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "authentication_required" }, { status: 401 });
  const { id } = await context.params;
  if (!(await requireMembership(id, user.userId, true))) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as
    | { payload?: unknown; version?: number }
    | null;
  if (!body || !Number.isInteger(body.version) || body.version! < 0) {
    return Response.json({ error: "invalid_version" }, { status: 400 });
  }
  let encoded: string;
  try {
    encoded = JSON.stringify(body.payload ?? null);
  } catch {
    return Response.json({ error: "invalid_payload" }, { status: 400 });
  }
  if (encoded.length > 1_000_000) {
    return Response.json({ error: "payload_too_large" }, { status: 413 });
  }
  const now = new Date().toISOString();
  const db = getDb();
  const updated = await db
    .update(householdStates)
    .set({
      payload: encoded,
      version: body.version! + 1,
      updatedByUserId: user.userId,
      updatedAt: now,
    })
    .where(
      and(
        eq(householdStates.householdId, id),
        eq(householdStates.version, body.version!),
      ),
    )
    .returning({ version: householdStates.version });
  if (!updated[0]) {
    const latest = await getHouseholdState(id);
    return Response.json(
      {
        error: "version_conflict",
        payload: latest?.payload ? JSON.parse(latest.payload) : null,
        version: latest?.version ?? 0,
        updatedAt: latest?.updatedAt ?? null,
      },
      { status: 409 },
    );
  }
  return Response.json({ version: updated[0].version, updatedAt: now });
}
