import { env } from "../config/env.js";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.js";

const options = env.DATABASE_CA
  ? { ssl: { ca: env.DATABASE_CA, rejectUnauthorized: true } }
  : undefined;
const client = postgres(env.DATABASE_URL, options);

export const db = drizzle({ client, schema });
