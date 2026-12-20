import { createAuthClient } from "better-auth/react";

// The browser and server share the same origin, so Better Auth uses /api/auth.
export const authClient = createAuthClient();
