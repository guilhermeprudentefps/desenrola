import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { PAGE_SIZE } from "./queries";

/** Componentes de apresentação do painel admin (servidor, sem estado). */

export const dateTime = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
export const dateOnly = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });
export const fmtDate = (v: string | null | undefined, withTime = true) => (v ? (withTime ? dateTime : dateOnly).format(new Date(v)) : "—");
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const fmtBRL = (v: number | null | undefined) => (v === null || v === undefined ? "—" : brl.format(Number(v)));

type Tone = "success" | "neutral" | "brand" | "dark" | "danger";
const statusTones: Record<string, { label: string; tone: Tone }> = {
  ativo: { label: "Ativo", tone: "success" }, suspenso: { label: "Suspenso", tone: "danger" },
  exclusao_pendente: { label: "Exclusão pendente", tone: "dark" }, excluido: { label: "Excluído", tone: "neutral" },
  aberta: { label: "Aberta", tone: "success" }, encerrada: { label: "Encerrada", tone: "neutral" }, expirada: { label: "Expirada", tone: "neutral" },
  em_analise: { label: "Em análise", tone: "brand" }, resolvida: { label: "Resolvida", tone: "success" }, descartada: { label: "Descartada", tone: "neutral" },
  pendente: { label: "Pendente", tone: "neutral" }, ativa: { label: "Ativa", tone: "success" }, inadimplente: { label: "Inadimplente", tone: "danger" }, cancelada: { label: "Cancelada", tone: "neutral" },
};
export function StatusPill({ status, kind }: { status: string; kind?: "report" }) {
  const s = kind === "report" && status === "aberta" ? { label: "Aberta", tone: "brand" as Tone } : statusTones[status] ?? { label: status, tone: "neutral" as Tone };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export type Column<T> = { header: string; cell: (row: T) => ReactNode; className?: string };

export function AdminTable<T>({ rows, columns, rowKey, empty = "Nenhum registro encontrado." }: { rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; empty?: string }) {
  if (rows.length === 0) return <p className="rounded-card border border-line bg-white p-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-white shadow-card">
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead className="border-b border-line bg-ice/60 text-xs uppercase tracking-wide text-muted">
          <tr>{columns.map((c) => <th key={c.header} scope="col" className={cn("px-4 py-3 font-semibold", c.className)}>{c.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="align-top transition-colors hover:bg-ice/40">
              {columns.map((c) => <td key={c.header} className={cn("px-4 py-3", c.className)}>{c.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Filtros por GET (funcionam sem JavaScript). */
export function FilterBar({ children, action }: { children: ReactNode; action?: string }) {
  return (
    <form method="get" action={action} role="search" className="mb-5 flex flex-wrap items-end gap-3 rounded-card border border-line bg-white p-4 shadow-card">
      {children}
      <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-control bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90">
        <Search className="size-4" aria-hidden /> Filtrar
      </button>
    </form>
  );
}

const fieldClass = "h-11 rounded-control border border-line bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand";
export function FilterText({ name, label, defaultValue, placeholder }: { name: string; label: string; defaultValue?: string; placeholder?: string }) {
  return (
    <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-medium text-muted">
      {label}
      <input name={name} defaultValue={defaultValue} placeholder={placeholder} className={cn(fieldClass, "text-ink")} maxLength={80} />
    </label>
  );
}
export function FilterSelect({ name, label, defaultValue, options }: { name: string; label: string; defaultValue?: string; options: [string, string][] }) {
  return (
    <label className="flex min-w-40 flex-col gap-1 text-xs font-medium text-muted">
      {label}
      <select name={name} defaultValue={defaultValue} className={cn(fieldClass, "text-ink")}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

export function Pager({ page, total, params }: { page: number; total: number; params: Record<string, string> }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), pagina: String(p) })}`;
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
      <span>{total} {total === 1 ? "registro" : "registros"} · página {Math.min(page + 1, pages)} de {pages}</span>
      <span className="flex gap-2">
        {page > 0 && <Link href={href(page - 1)} className="inline-flex items-center gap-1 rounded-control px-3 py-1.5 font-medium text-ink hover:bg-ink/5"><ChevronLeft className="size-4" aria-hidden /> Anterior</Link>}
        {page + 1 < pages && <Link href={href(page + 1)} className="inline-flex items-center gap-1 rounded-control px-3 py-1.5 font-medium text-ink hover:bg-ink/5">Próxima <ChevronRight className="size-4" aria-hidden /></Link>}
      </span>
    </div>
  );
}

export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</dt>
          <dd className="break-words font-medium">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-ink"><ChevronLeft className="size-4" aria-hidden /> {label}</Link>;
}

export function RowLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="font-semibold text-ink underline-offset-4 hover:text-brand hover:underline">{children}</Link>;
}

export const auditLabels: Record<string, string> = {
  "profile.account_change": "Conta alterada (status/papel)", "store.anonymized": "Loja anonimizada", "account.anonymized": "Conta anonimizada",
  "report.decision": "Decisão de denúncia", "subscription.checkout_started": "Checkout iniciado",
  "payment.conflict_resolved": "Conflito de pagamento resolvido", "subscription.activation_conflict": "Conflito na ativação", "subscription.recovery_requested": "Recuperação solicitada", "payment.state_conflict": "Conflito de estado do pagamento", "payment.event_held": "Evento de pagamento retido", "account.deletion_released": "Exclusão liberada", "account.auth_unlinked": "Login desvinculado", "account.deletion_requested": "Exclusão solicitada",
};

/** Lê um parâmetro de busca simples. */
export const param = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim().slice(0, 80) : "");
export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export function Section({ title, description, children, action }: { title: string; description?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

type AuditRow = { id: number | string; actor_id: string | null; action: string; metadata: unknown; created_at: string };
function describeMeta(meta: unknown) {
  if (!meta || typeof meta !== "object") return null;
  const m = meta as Record<string, unknown>;
  const parts: string[] = [];
  const st = m.status as { de?: string; para?: string } | undefined;
  if (st && st.de !== st.para) parts.push(`status: ${st.de ?? "—"} → ${st.para ?? "—"}`);
  const rl = m.role as { de?: string; para?: string } | undefined;
  if (rl && rl.de !== rl.para) parts.push(`papel: ${rl.de ?? "—"} → ${rl.para ?? "—"}`);
  if (typeof m.status === "string") parts.push(`status: ${m.status}`);
  if (typeof m.motivo === "string") parts.push(`motivo: ${m.motivo}`);
  return parts.length ? parts.join(" · ") : null;
}

/** Linha do tempo de auditoria (somente leitura; o banco não permite alterar nem apagar). */
export function AuditTrail({ rows, actors }: { rows: AuditRow[]; actors: Map<string, { name: string; role: string }> }) {
  if (rows.length === 0) return <p className="text-sm text-muted">Nenhum registro de auditoria.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r) => {
        const extra = describeMeta(r.metadata);
        return (
          <li key={String(r.id)} className="border-l-2 border-line pl-3 text-sm">
            <p className="font-semibold">{auditLabels[r.action] ?? r.action}</p>
            {extra && <p className="text-ink/80">{extra}</p>}
            <p className="text-xs text-muted">{fmtDate(r.created_at)} · {r.actor_id ? (actors.get(r.actor_id)?.name ?? "Usuário") : "Sistema"}</p>
          </li>
        );
      })}
    </ol>
  );
}

export const targetLabels: Record<string, string> = { motoboy: "Motoboy", estabelecimento: "Estabelecimento", oportunidade: "Oportunidade" };

export function ReportsMini({ rows }: { rows: { id: string; reason: string; status: string; created_at: string }[] }) {
  if (rows.length === 0) return <p className="text-sm text-muted">Nenhuma denúncia.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-3 py-2 text-sm">
          <span className="min-w-0">
            <RowLink href={`/admin/denuncias/${r.id}`}>{r.reason.length > 90 ? `${r.reason.slice(0, 90)}…` : r.reason}</RowLink>
            <span className="block text-xs text-muted">{fmtDate(r.created_at)}</span>
          </span>
          <StatusPill status={r.status} kind="report" />
        </li>
      ))}
    </ul>
  );
}

export const accountStatusOptions: [string, string][] = [["", "Todos"], ["ativo", "Ativo"], ["suspenso", "Suspenso"], ["exclusao_pendente", "Exclusão pendente"], ["excluido", "Excluído"]];

const contactContext: Record<string, string> = { perfil: "Perfil", busca: "Busca", fila_interesse: "Fila de interesse", oportunidade: "Oportunidade" };
type ContactRow = { id: string; actor_id: string | null; actor_store_id: string | null; target_courier_id: string | null; target_store_id: string | null; channel: string; context: string; created_at: string };

/** Lista de contatos registrados (somente leitura). */
export function ContactEventsList({ rows, total, people, stores, show }: { rows: ContactRow[]; total: number; people: Map<string, { name: string; role: string }>; stores: Map<string, string>; show: "store" | "courier" }) {
  if (rows.length === 0) return <p className="text-sm text-muted">Nenhum contato registrado.</p>;
  return (
    <>
      <ul className="flex flex-col divide-y divide-line">
        {rows.map((r) => {
          const who = show === "store"
            ? (r.actor_store_id ? <RowLink href={`/admin/estabelecimentos/${r.actor_store_id}`}>{stores.get(r.actor_store_id) ?? "Loja"}</RowLink> : (r.actor_id ? people.get(r.actor_id)?.name ?? "Usuário" : "—"))
            : (r.target_courier_id ? <RowLink href={`/admin/motoboys/${r.target_courier_id}`}>{people.get(r.target_courier_id)?.name ?? "Motoboy"}</RowLink> : (r.target_store_id ? stores.get(r.target_store_id) ?? "Loja" : "—"));
          return (
            <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
              <span className="min-w-0">{who}<span className="block text-xs text-muted">{r.channel === "whatsapp" ? "WhatsApp" : "Telefone"} · {contactContext[r.context] ?? r.context}</span></span>
              <span className="text-xs text-muted tabular-nums">{fmtDate(r.created_at)}</span>
            </li>
          );
        })}
      </ul>
      {total > rows.length && <p className="mt-2 text-xs text-muted">Mostrando {rows.length} de {total}.</p>}
    </>
  );
}
