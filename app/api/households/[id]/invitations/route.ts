import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { householdInvitations, householdMembers, users } from "@/db/schema";
import { normalizeEmail, requireMembership } from "@/lib/households";
import { eq } from "drizzle-orm";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "authentication_required" }, { status: 401 });
  const { id } = await context.params;
  const role = await requireMembership(id, user.userId);
  if (role !== "owner") return Response.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    role?: "member" | "viewer";
  };
  const email = normalizeEmail(body.email ?? "");
  const invitedRole = body.role === "viewer" ? "viewer" : "member";
  if (!email || !email.includes("@") || email.length > 254) {
    return Response.json({ error: "invalid_email" }, { status: 400 });
  }
  const db = getDb();
  const invitationId = crypto.randomUUID();
  await db.insert(householdInvitations).values({
    id: invitationId,
    householdId: id,
    email,
    role: invitedRole,
    invitedByUserId: user.userId,
  });
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing[0]) {
    await db
      .insert(householdMembers)
      .values({ householdId: id, userId: existing[0].id, role: invitedRole })
      .onConflictDoNothing();
    await db
      .update(householdInvitations)
      .set({ status: "accepted", acceptedAt: new Date().toISOString() })
      .where(eq(householdInvitations.id, invitationId));
  }
  return Response.json({ invitation: { id: invitationId, email, role: invitedRole } }, { status: 201 });
}
