// Gera os modelos de e-mail de autenticação em supabase/templates/*.html a partir de
// src/lib/email/templates.ts (fonte única da identidade visual). Não conecta a nada.
// Uso: node supabase/scripts/build-email-templates.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { authTemplates } from "../../src/lib/email/templates.ts";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "templates");
mkdirSync(out, { recursive: true });
const files = { confirmation: "confirmation.html", recovery: "recovery.html", emailChange: "email_change.html" };
for (const [key, file] of Object.entries(files)) {
  writeFileSync(join(out, file), authTemplates[key].html, "utf8");
  console.log(`${file}  ·  assunto: ${authTemplates[key].subject}`);
}
