import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getDb } from "@/db";
import { householdMembers, households, householdStates } from "@/db/schema";
import { registerUser } from "@/lib/households";

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "authentication_required" }, { status: 401 });
  await registerUser(user);
  const body = (await request.json().catch(() => ({}))) as { name?: string };
  const name = body.name?.trim().slice(0, 80);
  if (!name) return Response.json({ error: "household_name_required" }, { status: 400 });
  const id = crypto.randomUUID();
  const db = getDb();
  await db.batch([
    db.insert(households).values({ id, name, createdByUserId: user.userId }),
    db.insert(householdMembers).values({ householdId: id, userId: user.userId, role: "owner" }),
    db.insert(householdStates).values({ householdId: id }),
  ]);
  return Response.json({ household: { id, name, role: "owner" } }, { status: 201 });
}
