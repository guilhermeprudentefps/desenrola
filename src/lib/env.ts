import { z } from "zod";

/**
 * Variáveis públicas (expostas ao navegador). Nunca coloque segredos aqui.
 * A SERVICE_ROLE_KEY só pode ser lida em código server-only (ver lib/supabase/admin, futura).
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | undefined;

/** Valida sob demanda para que o build não quebre sem .env configurado. */
export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
  });
  if (!parsed.success) {
    throw new Error(
      "Variáveis de ambiente do Supabase ausentes ou inválidas. Copie .env.example para .env.local e preencha.",
    );
  }
  cached = parsed.data;
  return cached;
}
