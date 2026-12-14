"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { Camera, ImagePlus, Store, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { createClient } from "@/lib/supabase/client";
import { checkImageFile, prepareImage } from "@/lib/utils/image";
import { addStorePhotoAction, removeStoreLogoAction, removeStorePhotoAction, setStoreLogoAction, type MediaResult } from "./media-actions";

type Photo = { id: string; url: string | null };
type Props = { storeId: string; storeName: string; logoUrl: string | null; hasLogo: boolean; photos: Photo[]; max: number };

async function upload(storeId: string, blob: Blob) {
  const path = `${storeId}/${crypto.randomUUID()}.webp`;
  const { error } = await createClient().storage.from("store-media").upload(path, blob, { contentType: "image/webp", upsert: false, cacheControl: "3600" });
  if (error) throw new Error("upload");
  return path;
}

/** Logo (quadrado) e galeria (paisagem 4:3) da loja, com confirmação antes de remover. */
export function StoreMediaManager({ storeId, storeName, logoUrl, hasLogo, photos, max }: Props) {
  const logoInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"logo" | "foto" | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "warning"; text: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "logo" } | { kind: "foto"; id: string } | null>(null);
  const [pending, startTransition] = useTransition();

  async function send(kind: "logo" | "foto", file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const invalid = checkImageFile(file);
    if (invalid) { setMessage({ tone: "warning", text: invalid }); return; }
    setBusy(kind);
    try {
      const blob = await prepareImage(file, kind === "logo" ? { maxSide: 512 } : { maxSide: 1280, aspect: 4 / 3 });
      const path = await upload(storeId, blob);
      const res: MediaResult = kind === "logo" ? await setStoreLogoAction(storeId, path) : await addStorePhotoAction(storeId, path);
      setMessage(res.ok ? { tone: "success", text: kind === "logo" ? "Logo atualizado." : "Foto adicionada." } : { tone: "warning", text: res.message });
    } catch {
      setMessage({ tone: "warning", text: "Não foi possível enviar a imagem. Confira a conexão e tente outra." });
    } finally {
      setBusy(null);
      for (const r of [logoInput, photoInput]) if (r.current) r.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-control bg-ink text-white">
          {logoUrl ? <Image src={logoUrl} alt={`Logo de ${storeName}`} fill unoptimized sizes="80px" className="object-cover" /> : <Store className="size-8" aria-hidden />}
        </span>
        <div className="flex flex-col gap-2">
          <input ref={logoInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Escolher logo" onChange={(e) => send("logo", e.target.files?.[0])} />
          <Button size="sm" variant="secondary" loading={busy === "logo"} disabled={busy !== null} onClick={() => logoInput.current?.click()}>
            <Camera className="size-4" aria-hidden /> {hasLogo ? "Trocar logo" : "Enviar logo"}
          </Button>
          {hasLogo && <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => setConfirm({ kind: "logo" })}><Trash2 className="size-4" aria-hidden /> Remover logo</Button>}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">Fotos do estabelecimento <span className="font-normal text-muted">({photos.length}/{max})</span></p>
          <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Escolher foto" onChange={(e) => send("foto", e.target.files?.[0])} />
          <Button size="sm" variant="outline" loading={busy === "foto"} disabled={busy !== null || photos.length >= max} onClick={() => photoInput.current?.click()}>
            <ImagePlus className="size-4" aria-hidden /> Adicionar foto
          </Button>
        </div>
        {photos.length === 0 ? (
          <p className="rounded-control border border-dashed border-line p-5 text-center text-sm text-muted">Nenhuma foto ainda. Fachada e balcão de retirada ajudam o motoboy a encontrar a loja.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((p) => (
              <li key={p.id} className="group relative aspect-[4/3] overflow-hidden rounded-control bg-ice">
                {p.url ? <Image src={p.url} alt={`Foto de ${storeName}`} fill unoptimized sizes="(min-width: 640px) 33vw, 50vw" className="object-cover" /> : <span className="grid h-full place-items-center text-xs text-muted">Indisponível</span>}
                <button type="button" onClick={() => setConfirm({ kind: "foto", id: p.id })} disabled={busy !== null} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-ink/75 text-white hover:bg-ink" aria-label="Remover foto">
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-xs text-muted">JPG, PNG ou WebP. As imagens são reduzidas no seu aparelho e os dados de localização são descartados. Ficam visíveis para motoboys só enquanto a loja tiver assinatura ativa.</p>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      {confirm && (
        <Dialog
          open
          onClose={() => setConfirm(null)}
          title={confirm.kind === "logo" ? "Remover o logo?" : "Remover esta foto?"}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirm(null)}>Cancelar</Button>
              <Button
                variant="danger"
                loading={pending}
                onClick={() => startTransition(async () => {
                  const res = confirm.kind === "logo" ? await removeStoreLogoAction(storeId) : await removeStorePhotoAction(storeId, confirm.id);
                  setMessage(res.ok ? { tone: "success", text: "Imagem removida." } : { tone: "warning", text: res.message });
                  setConfirm(null);
                })}
              >
                <Trash2 className="size-4" aria-hidden /> Remover
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink/80">A imagem é apagada definitivamente.</p>
        </Dialog>
      )}
    </div>
  );
}
