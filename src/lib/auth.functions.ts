import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

import { auth } from "./auth";

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: "student" | "admin";
};

/** Returns only the safe user fields needed by the UI. The session stays server-side. */
export const getSessionUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthenticatedUser | null> => {
    const session = await auth.api.getSession({ headers: getRequestHeaders() });
    if (!session) return null;

    return {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role === "admin" ? "admin" : "student",
    };
  },
);
