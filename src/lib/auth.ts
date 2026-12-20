
import "dotenv/config";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { Pool } from "pg";

const databaseUrl = process.env["DATABASE_URL"];
const authSecret = process.env["BETTER_AUTH_SECRET"];
const authUrl = process.env["BETTER_AUTH_URL"];

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL is missing. Add your PostgreSQL connection string to .env."
  );
}

if (!authSecret || authSecret.length < 32) {
  throw new Error(
    "BETTER_AUTH_SECRET must be set and contain at least 32 characters."
  );
}

if (!authUrl) {
  throw new Error(
    "BETTER_AUTH_URL is missing. For local development use http://localhost:8080."
  );
}

// Load the Supabase CA certificate.
const certificatePath = resolve(
  process.cwd(),
  "supabase-ca.crt"
);

let caCertificate: string;

try {
  caCertificate = readFileSync(certificatePath, "utf8");
} catch {
  throw new Error(
    `Supabase SSL certificate not found at ${certificatePath}. ` +
    "Download the Supabase CA certificate and save it as supabase-ca.crt in your project root."
  );
}

// Reuse the PostgreSQL connection pool during development.
type GlobalWithNovaPool = typeof globalThis & {
  novaPostgresPool?: Pool;
};

const globalForPool = globalThis as GlobalWithNovaPool;

export const pool =
  globalForPool.novaPostgresPool ??
  new Pool({
    connectionString: databaseUrl,

    // Verify Supabase's TLS certificate.
    ssl: {
      ca: caCertificate,
      rejectUnauthorized: true,
    },

    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env["NODE_ENV"] !== "production") {
  globalForPool.novaPostgresPool = pool;
}

// Better Auth configuration.
export const auth = betterAuth({
  appName: "Nova",

  baseURL: authUrl,
  secret: authSecret,

  // Trusted application origins.
  trustedOrigins: [
    "http://localhost:8080",
    "http://10.74.2.167:8080",
  ],

  database: pool,

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },

  plugins: [
    admin({
      defaultRole: "student",
    }),

    // Keep this last for TanStack Start cookie integration.
    tanstackStartCookies(),
  ],
});
