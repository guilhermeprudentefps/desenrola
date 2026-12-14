import Link from "next/link";
import { ArrowLeft, Banknote, MapPin, MessageCircle } from "lucide-react";
import { Logo } from "@/components/shared/logo";

const points = [
  { icon: MapPin, title: "Busca por bairro", text: "Lojas e motoboys da mesma região." },
  { icon: Banknote, title: "Remuneração clara", text: "Toda oportunidade informa quanto paga." },
  { icon: MessageCircle, title: "Contato direto", text: "Só pelos canais que cada um autorizou." },
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1">
      <aside className="sticky top-0 isolate hidden h-dvh w-[42%] max-w-xl flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex">
        <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-96 rounded-full bg-brand/30 blur-3xl" />
        <div aria-hidden className="absolute inset-0 -z-10 opacity-[0.05] [background:repeating-linear-gradient(-12deg,transparent_0_34px,white_34px_36px)] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
        <Link href="/" aria-label="Voltar para o início"><Logo tone="light" /></Link>

        <div className="flex flex-col gap-10">
          <p className="text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            Mais que entregas.
            <br />
            <span className="text-brand">São oportunidades.</span>
          </p>
          <ul className="flex flex-col gap-3">
            {points.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4 rounded-card bg-white/5 p-4 ring-1 ring-white/10">
                <span className="grid size-11 shrink-0 place-items-center rounded-control bg-brand text-white"><Icon className="size-5" aria-hidden /></span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-white/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-white/50">Juntos, a gente chega mais longe.</p>
      </aside>

      <div className="flex flex-1 flex-col px-5 py-6 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="lg:hidden" aria-label="Voltar para o início"><Logo /></Link>
          <Link href="/" className="ml-auto hidden items-center gap-1.5 lg:inline-flex rounded-full px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-ink/5 hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Voltar ao site
          </Link>
        </div>
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center py-10">{children}</main>
      </div>
    </div>
  );
}
