import type { UserProfile } from "../src/types/domain";

export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
  GEMINI_API_KEY?: string;
  AUTH_SECRET?: string;
  INVITE_CODE?: string;
  ADMIN_PIN?: string;
}

export interface Variables {
  user: UserProfile | null;
}
