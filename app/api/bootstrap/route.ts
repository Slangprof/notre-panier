import { getChatGPTUser } from "@/app/chatgpt-auth";
import { getHouseholdState, listHouseholds, registerUser } from "@/lib/households";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getChatGPTUser();
  if (!user) return Response.json({ error: "authentication_required" }, { status: 401 });

  await registerUser(user);
  const households = await listHouseholds(user.userId);
  const first = households[0];
  const state = first ? await getHouseholdState(first.id) : null;
  return Response.json({
    user: { id: user.userId, email: user.email, displayName: user.displayName },
    households,
    activeHouseholdId: first?.id ?? null,
    state: state
      ? {
          payload: state.payload ? JSON.parse(state.payload) : null,
          version: state.version,
          updatedAt: state.updatedAt,
        }
      : null,
  });
}
