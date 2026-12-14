import { cn } from "@/lib/utils/cn";
import Image from "next/image";

const sizes = { sm: "size-9 text-xs", md: "size-12 text-sm", lg: "size-20 text-2xl" };

/** Foto de perfil ou fallback consistente por iniciais. */
export function Avatar({ name, src, size = "md", online, className }: { name: string; src?: string | null; size?: keyof typeof sizes; online?: boolean; className?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-control bg-ink font-bold text-white", sizes[size], className)} role="img" aria-label={`Foto de ${name}`}>
      {src ? <Image src={src} alt="" fill unoptimized sizes="80px" className="object-cover" /> : initials}
      {online !== undefined && (
        <span className={cn("absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white", online ? "bg-status" : "bg-muted")} />
      )}
    </span>
  );
}
