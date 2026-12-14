import Image from "next/image";
import { MapPin, Store } from "lucide-react";

type StoreLocationMediaProps = {
  placeId?: string | null;
  placePhotoUrl?: string | null;
  placePhotoAttribution?: string | null;
  storeName: string;
  neighborhood: string;
  city: string;
  state: string;
};

/**
 * Localização do estabelecimento. Usa somente IDs verificados; a URL da foto e a atribuição
 * devem vir da integração Places no servidor (ver PROGRESS, Fase 04.1).
 * Sem foto e sem mapa configurado, mostra um cartão de região (bairro, cidade/UF): a
 * precisão de localização pública ainda é pendência (DECISIONS, itens 3, 4 e 9).
 */
export function StoreLocationMedia({ placeId, placePhotoUrl, placePhotoAttribution, storeName, neighborhood, city, state }: StoreLocationMediaProps) {
  const mapKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_API_KEY;
  const mapUrl = placeId && mapKey
    ? `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(mapKey)}&q=${encodeURIComponent(`place_id:${placeId}`)}`
    : null;
  const region = `${neighborhood}, ${city}/${state}`;

  return (
    <section aria-label={`Localização de ${storeName}`} className="overflow-hidden rounded-card border border-line bg-white">
      {placePhotoUrl && (
        <div className="relative aspect-[16/9] bg-ice">
          <Image src={placePhotoUrl} alt={`Fachada de ${storeName}`} fill unoptimized sizes="(max-width: 640px) 100vw, 640px" className="object-cover" />
          {placePhotoAttribution && <p className="absolute inset-x-0 bottom-0 bg-ink/75 px-3 py-2 text-xs text-white">{placePhotoAttribution}</p>}
        </div>
      )}

      {mapUrl ? (
        <iframe title={`Mapa de ${storeName}`} src={mapUrl} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="h-52 w-full border-0 sm:h-64" />
      ) : (
        <div className="relative isolate flex items-center gap-4 overflow-hidden p-4">
          {/* Textura de quadras: decorativa, não representa o local real. */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-ice opacity-80 [background-image:linear-gradient(rgb(17_17_17/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(17_17_17/0.05)_1px,transparent_1px),linear-gradient(35deg,transparent_46%,rgb(255_77_0/0.12)_46%,rgb(255_77_0/0.12)_54%,transparent_54%)] [background-size:22px_22px,22px_22px,100%_100%]"
          />
          <span className="relative grid size-12 shrink-0 place-items-center rounded-control bg-brand text-white shadow-brand">
            <Store className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">{neighborhood}</p>
            <p className="text-sm text-muted">{city}/{state}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-muted"><MapPin className="size-3" aria-hidden /> Região do estabelecimento</p>
          </div>
          <span className="sr-only">{region}</span>
        </div>
      )}
    </section>
  );
}
