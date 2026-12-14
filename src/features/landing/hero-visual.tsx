import { Banknote, Clock, HeartHandshake, MapPin, MessageCircle, Power } from "lucide-react";

/** Ilustração do produto no hero. Conteúdo fictício e rotulado como tal. */
export function HeroVisual() {
  return (
    <figure className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
      <div aria-hidden className="relative mx-auto aspect-[9/16] max-h-[34rem] w-full max-w-[19rem] rounded-[2.75rem] bg-ink-800 p-3 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8)] ring-1 ring-white/10">
        <div className="flex h-full flex-col gap-3 overflow-hidden rounded-[2.1rem] bg-ice p-4 text-ink">
          <div className="mx-auto h-1.5 w-16 rounded-full bg-ink/15" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Oportunidades</span>
            <span className="rounded-full bg-status-50 px-2 py-0.5 text-[0.6rem] font-semibold text-status-700">● Disponível</span>
          </div>

          <div className="rounded-2xl bg-white p-3 shadow-card">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-ink px-2 py-0.5 text-[0.6rem] font-semibold text-white">Fixo</span>
              <span className="text-[0.6rem] font-semibold text-status-700">Aberta</span>
            </div>
            <p className="mt-2 text-sm font-semibold">Cantina Exemplo</p>
            <p className="flex items-center gap-1 text-[0.65rem] text-muted"><MapPin className="size-3" /> Pinheiros, São Paulo/SP</p>
            <p className="mt-2 flex items-center gap-1 text-[0.7rem]"><Clock className="size-3 text-brand" /> Seg. a sáb., 18h às 23h</p>
            <p className="flex items-center gap-1 text-[0.7rem] font-medium"><Banknote className="size-3 text-brand" /> Diária + valor por km</p>
            <div className="mt-2 flex gap-1.5">
              <span className="rounded-md bg-ink px-1.5 py-0.5 text-[0.6rem] font-semibold text-white">R$ 120,00 diária</span>
              <span className="rounded-md bg-ink px-1.5 py-0.5 text-[0.6rem] font-semibold text-white">R$ 1,50/km</span>
            </div>
            <div className="mt-3 flex h-8 items-center justify-center gap-1.5 rounded-full bg-brand text-[0.7rem] font-semibold text-white">
              <HeartHandshake className="size-3.5" /> Tenho interesse
            </div>
          </div>

          <div className="rounded-2xl bg-white p-3 opacity-90 shadow-card">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[0.6rem] font-semibold text-brand-700">Freelancer</span>
              <span className="text-[0.6rem] font-semibold text-status-700">Aberta</span>
            </div>
            <p className="mt-2 text-sm font-semibold">Hamburgueria Fictícia</p>
            <p className="text-[0.65rem] text-muted">Sex. e sáb., 19h às 01h</p>
          </div>
          <div className="h-16 rounded-2xl bg-white/70" />
        </div>
      </div>

      <div aria-hidden className="absolute -top-5 left-0 flex items-center gap-2 rounded-control bg-white p-2.5 pr-4 text-ink shadow-2xl sm:-left-4 xl:-left-10">
        <span className="relative grid size-9 place-items-center rounded-full bg-status text-white">
          <span className="absolute inset-0 animate-ping rounded-full bg-status/40" />
          <Power className="relative size-4" />
        </span>
        <span className="leading-tight">
          <span className="block text-xs font-bold">12 disponíveis</span>
          <span className="block text-[0.65rem] text-muted">no seu bairro agora</span>
        </span>
      </div>

      <div aria-hidden className="absolute -right-2 bottom-24 flex items-center gap-2 rounded-control bg-brand p-2.5 pr-4 text-white shadow-brand sm:-right-8 xl:-right-12">
        <span className="grid size-9 place-items-center rounded-full bg-white/20"><MessageCircle className="size-4" /></span>
        <span className="leading-tight">
          <span className="block text-xs font-bold">Contato direto</span>
          <span className="block text-[0.65rem] text-white/80">sem intermediários</span>
        </span>
      </div>

      <figcaption className="mt-5 text-center text-xs text-white/45">Ilustração com dados fictícios.</figcaption>
    </figure>
  );
}
