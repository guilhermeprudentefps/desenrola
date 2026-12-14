import Link from "next/link";
import type { ReactNode } from "react";
import { MessageCircle, Phone } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { formatRelativeTime } from "@/lib/utils/text";

/** Retorno de `search_couriers` / `get_courier_card` (sem data de nascimento; só idade). */
export type CourierCardData = {
  user_id: string;
  display_name: string;
  age: number | null;
  skills: string[];
  state: string;
  city: string;
  neighborhood: string;
  is_available: boolean;
  availability_changed_at: string;
  has_phone: boolean;
  has_whatsapp: boolean;
  photo_path?: string | null;
};

/** Cartão de motoboy (mesmo visual da demonstração). A foto entra com o upload (Storage), fase futura. */
/** `href`: link do nome para o perfil; `actions`: área de contato; `photoUrl`: URL temporária (bucket privado). */
export function CourierCard({ courier: c, footer, href, actions, photoUrl }: { courier: CourierCardData; footer?: ReactNode; href?: string; actions?: ReactNode; photoUrl?: string | null }) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-card border border-line bg-white p-5 shadow-card">
      <div className="flex items-center gap-3">
        <Avatar name={c.display_name} src={photoUrl} online={c.is_available} />
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{href ? <Link href={href} className="hover:text-brand hover:underline underline-offset-4">{c.display_name}</Link> : c.display_name}</h2>
          <p className="text-sm text-muted">{c.age !== null ? `${c.age} anos · ` : ""}{c.neighborhood}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge active={c.is_available} activeLabel="Disponível" inactiveLabel="Indisponível" />
        <span className="text-xs text-muted">desde {formatRelativeTime(c.availability_changed_at)}</span>
      </div>
      {c.skills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Habilidades">
          {c.skills.map((s) => <li key={s} className="rounded-full bg-ice px-2.5 py-1 text-xs font-medium">{s}</li>)}
        </ul>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        {actions ? null : !c.has_whatsapp && !c.has_phone ? (
          <span className="text-xs text-muted">Sem canal publicado</span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            {c.has_whatsapp && <Badge tone="success"><MessageCircle className="size-3" aria-hidden /> WhatsApp</Badge>}
            {c.has_phone && <Badge tone="neutral"><Phone className="size-3" aria-hidden /> Telefone</Badge>}
          </span>
        )}
        {footer}
      </div>
      {actions}
    </article>
  );
}
