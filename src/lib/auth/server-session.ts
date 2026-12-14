import { cache } from "react";
import { cookies } from "next/headers";
import { verifyAccessToken } from "./jwt";
import { prisma } from "@/lib/prisma/client";
import { User } from "@/lib/api/types";

/**
 * Retrieves the current authenticated user on the server.
 * The token proves identity; the live profile (verification state, paid
 * status, active flag, role) is read from the database so it is never stale.
 * Returns null if the token is missing/invalid or the account is gone/disabled.
 */
export const getServerUser = cache(async (): Promise<User | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;

  if (!token) return null;

  try {
    const payload = await verifyAccessToken(token);
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        emailVerified: true,
        phoneVerified: true,
        role: true,
        isPaid: true,
        isActive: true,
      },
    });

    if (!dbUser || !dbUser.isActive) return null;

    return dbUser;
  } catch {
    return null;
  }
});
