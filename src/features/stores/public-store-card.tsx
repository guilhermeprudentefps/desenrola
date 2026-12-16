import Image from "next/image";
import { MapPin, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type PublicStoreCardData = {
  name: string;
  description: string | null;
  state: string;
  city: string;
  neighborhood: string;
  is_searching: boolean;
};

/**
 * Cartão público da loja, como o motoboy vê na busca de lojas (`/motoboy/buscar`).
 * Usado também na prévia do lojista ("Meu estabelecimento"), para que a prévia seja o cartão real.
 */
export function PublicStoreCard({ store, logoUrl, photoUrls }: { store: PublicStoreCardData; logoUrl?: string | null; photoUrls: { id: string; url: string }[] }) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-white shadow-card">
      <div className="flex items-start gap-3 p-4 sm:p-5">
        <div className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ice text-brand">
          {logoUrl ? <Image src={logoUrl} alt={`Logo de ${store.name}`} width={64} height={64} unoptimized className="size-full object-cover" /> : <Store className="size-7" aria-hidden />}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-bold leading-tight text-ink">{store.name}</h2>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-muted"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{store.neighborhood}, {store.city}/{store.state}</p>
        </div>
      </div>
      <div className="px-4 sm:px-5">
        {store.is_searching ? <Badge tone="success">Procurando motoboys</Badge> : <Badge>Sem oportunidades no momento</Badge>}
        {store.description && <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-ink/75">{store.description}</p>}
      </div>
      {photoUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-1.5 px-4 pb-4 sm:px-5" aria-label={`Fotos da fachada de ${store.name}`}>
          {photoUrls.slice(0, 4).map((photo) => (
            <Image key={photo.id} src={photo.url} alt={`Fachada de ${store.name}`} width={560} height={360} unoptimized className="aspect-[4/3] w-full rounded-xl object-cover" />
          ))}
        </div>
      )}
    </article>
  );
}
