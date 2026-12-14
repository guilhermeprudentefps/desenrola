/* eslint-disable @next/next/no-img-element -- URL externa temporária do Google; não passa pelo otimizador. */
import type { PlacePhoto } from "@/lib/google/places";

/** Foto real do Google Places com a atribuição obrigatória dos autores. */
export function PlacePhotoFigure({ photo, alt }: { photo: PlacePhoto; alt: string }) {
  return (
    <figure className="flex flex-col gap-1">
      <img src={photo.url} alt={alt} width={photo.width} height={photo.height} loading="lazy" referrerPolicy="no-referrer" className="aspect-[4/3] w-full rounded-2xl object-cover" />
      <figcaption className="text-[11px] text-muted">
        Foto: {photo.attributions.length ? photo.attributions.map((a, i) => (
          <span key={i}>{i > 0 && ", "}{a.uri ? <a href={a.uri} target="_blank" rel="noopener noreferrer" className="underline">{a.name}</a> : a.name}</span>
        )) : "Google Maps"} · Google Maps
      </figcaption>
    </figure>
  );
}
