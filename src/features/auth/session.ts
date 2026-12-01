import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { SESSION_COOKIE, SESSION_DURATION_SECONDS, SESSION_IDLE_MINUTES } from "@/lib/constants";
import { db } from "@/lib/db";
import type { AuthUser } from "@/features/auth/types";

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function cookieOptions() {
  // No Expires/Max-Age: a browser-session cookie, so closing the browser logs everyone out.
  return {
    httpOnly: true,
    secure: process.env.ALLOW_INSECURE_LOCAL_COOKIES === "true" ? false : process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
  };
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);

  await db.$transaction([
    db.session.deleteMany({
      where: { OR: [{ expiresAt: { lte: new Date() } }, { userId, createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }] },
    }),
    db.session.create({
      data: { userId, tokenHash: hashToken(token), expiresAt, lastUsedAt: new Date() },
    }),
  ]);

  (await cookies()).set(SESSION_COOKIE, token, cookieOptions());
}

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    // Compare times in JS, not with SQL CURRENT_TIMESTAMP: the stored values are written by
    // Prisma from JS Dates, and a database server in another time zone would skew the check.
    const session = await db.session.findUnique({
      where: { tokenHash: hashToken(token) },
      select: {
        id: true,
        expiresAt: true,
        lastUsedAt: true,
        user: { select: { id: true, fullName: true, phone: true, role: true, isActive: true, avatarUrl: true, jobTitle: true } },
      },
    });

    const now = Date.now();
    if (!session || !session.user.isActive || session.expiresAt.getTime() <= now) return null;
    if (now - session.lastUsedAt.getTime() > SESSION_IDLE_MINUTES * 60 * 1000) return null;

    if (now - session.lastUsedAt.getTime() > 2 * 60 * 1000) {
      await db.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date(now) } });
    }

    return session.user;
  } catch (error) {
    if ((error as { code?: string }).code === "ECONNREFUSED") {
      console.error("Database is unavailable during session lookup.");
      return null;
    }
    throw error;
  }
});

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/");
  return user;
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  cookieStore.set(SESSION_COOKIE, "", {
    ...cookieOptions(),
    expires: new Date(0),
    maxAge: 0,
  });
}
