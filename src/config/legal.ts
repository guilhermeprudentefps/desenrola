/**
 * Documentos institucionais. TODOS são rascunhos para revisão jurídica (DECISIONS, pendência 12).
 * Enquanto `status` for "rascunho", o aceite NÃO é registrado em `terms_acceptances`
 * e `legal_document_versions` permanece vazio no banco.
 */
export type LegalSlug = "termos" | "privacidade" | "cookies";

export const legalDocuments: { slug: LegalSlug; title: string; version: string; status: "rascunho" | "vigente"; updatedAt: string }[] = [
  { slug: "termos", title: "Termos de Uso", version: "0.1-rascunho", status: "rascunho", updatedAt: "2026-12-10" },
  { slug: "privacidade", title: "Política de Privacidade", version: "0.1-rascunho", status: "rascunho", updatedAt: "2026-12-10" },
  { slug: "cookies", title: "Política de Cookies", version: "0.1-rascunho", status: "rascunho", updatedAt: "2026-12-10" },
];

export function legalDoc(slug: LegalSlug) {
  return legalDocuments.find((d) => d.slug === slug)!;
}
