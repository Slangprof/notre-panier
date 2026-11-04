import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  householdInvitations,
  householdMembers,
  households,
  householdStates,
  users,
} from "@/db/schema";
import type { ChatGPTUser } from "@/app/chatgpt-auth";

export type HouseholdRole = "owner" | "member" | "viewer";

const INITIAL_OWNER_EMAIL = "slangprof@gmail.com";
const INITIAL_MEMBER_EMAIL = "valica_ca@hotmail.com";
const INITIAL_HOUSEHOLD_ID = "notre-foyer";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function registerUser(user: ChatGPTUser) {
  const db = getDb();
  const email = normalizeEmail(user.email);
  await db
    .insert(users)
    .values({
      id: user.userId,
      email,
      displayName: user.displayName,
    })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        email,
        displayName: user.displayName,
        updatedAt: new Date().toISOString(),
      },
    });

  await acceptPendingInvitations(user.userId, email);
  if (email === INITIAL_OWNER_EMAIL) {
    await ensureInitialHousehold(user.userId);
  }
}

async function ensureInitialHousehold(ownerUserId: string) {
  const db = getDb();
  await db
    .insert(households)
    .values({
      id: INITIAL_HOUSEHOLD_ID,
      name: "Notre foyer",
      createdByUserId: ownerUserId,
    })
    .onConflictDoNothing();
  await db
    .insert(householdMembers)
    .values({
      householdId: INITIAL_HOUSEHOLD_ID,
      userId: ownerUserId,
      role: "owner",
    })
    .onConflictDoNothing();
  await db
    .insert(householdStates)
    .values({ householdId: INITIAL_HOUSEHOLD_ID })
    .onConflictDoNothing();
  await db
    .insert(householdInvitations)
    .values({
      id: "invitation-valerie-initiale",
      householdId: INITIAL_HOUSEHOLD_ID,
      email: INITIAL_MEMBER_EMAIL,
      role: "member",
      invitedByUserId: ownerUserId,
    })
    .onConflictDoNothing();
  const existingValerie = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, INITIAL_MEMBER_EMAIL))
    .limit(1);
  if (existingValerie[0]) {
    await acceptPendingInvitations(existingValerie[0].id, INITIAL_MEMBER_EMAIL);
  }
}

async function acceptPendingInvitations(userId: string, email: string) {
  const db = getDb();
  const pending = await db
    .select()
    .from(householdInvitations)
    .where(
      and(
        eq(householdInvitations.email, email),
        eq(householdInvitations.status, "pending"),
      ),
    );
  for (const invitation of pending) {
    await db
      .insert(householdMembers)
      .values({
        householdId: invitation.householdId,
        userId,
        role: invitation.role,
      })
      .onConflictDoNothing();
    await db
      .update(householdInvitations)
      .set({ status: "accepted", acceptedAt: new Date().toISOString() })
      .where(eq(householdInvitations.id, invitation.id));
  }
}

export async function listHouseholds(userId: string) {
  const db = getDb();
  return db
    .select({
      id: households.id,
      name: households.name,
      role: householdMembers.role,
      createdAt: households.createdAt,
    })
    .from(householdMembers)
    .innerJoin(households, eq(householdMembers.householdId, households.id))
    .where(eq(householdMembers.userId, userId));
}

export async function requireMembership(
  householdId: string,
  userId: string,
  write = false,
) {
  const db = getDb();
  const membership = await db
    .select({ role: householdMembers.role })
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, householdId),
        eq(householdMembers.userId, userId),
      ),
    )
    .limit(1);
  const role = membership[0]?.role as HouseholdRole | undefined;
  if (!role || (write && role === "viewer")) return null;
  return role;
}

export async function getHouseholdState(householdId: string) {
  const db = getDb();
  const rows = await db
    .select()
    .from(householdStates)
    .where(eq(householdStates.householdId, householdId))
    .limit(1);
  return rows[0] ?? null;
}
