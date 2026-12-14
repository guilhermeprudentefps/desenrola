"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { createClient } from "@/lib/supabase/client";
import { checkImageFile, prepareImage } from "@/lib/utils/image";
import { removeCourierPhotoAction, setCourierPhotoAction } from "./actions";

export function PhotoUploader({ profileId, name, photoUrl, hasPhoto }: { profileId: string; name: string; photoUrl: string | null; hasPhoto: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "warning"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const invalid = checkImageFile(file);
    if (invalid) { setMessage({ tone: "warning", text: invalid }); return; }
    setBusy(true);
    try {
      const blob = await prepareImage(file, { maxSide: 640 });
      const path = `${profileId}/${crypto.randomUUID()}.webp`;
      const supabase = createClient();
      const { error } = await supabase.storage.from("courier-photos").upload(path, blob, { contentType: "image/webp", upsert: false, cacheControl: "3600" });
      if (error) throw new Error("upload");
      const res = await setCourierPhotoAction(path);
      if (!res.ok) { setMessage({ tone: "warning", text: res.message }); return; }
      setPreview(URL.createObjectURL(blob));
      setMessage({ tone: "success", text: "Foto atualizada." });
    } catch {
      setMessage({ tone: "warning", text: "Não foi possível enviar a foto. Confira a conexão e tente outra imagem." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const src = preview ?? photoUrl;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name} src={src} size="lg" />
        <div className="flex flex-col gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" id="foto-perfil" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button variant="secondary" size="sm" loading={busy} onClick={() => input.current?.click()}>
            <Camera className="size-4" aria-hidden /> {hasPhoto || preview ? "Trocar foto" : "Enviar foto"}
          </Button>
          {(hasPhoto || preview) && (
            <Button
              variant="ghost"
              size="sm"
              loading={pending}
              disabled={busy}
              onClick={() => startTransition(async () => {
                const res = await removeCourierPhotoAction();
                if (res.ok) { setPreview(null); setMessage({ tone: "success", text: "Foto removida." }); } else setMessage({ tone: "warning", text: res.message });
              })}
            >
              <Trash2 className="size-4" aria-hidden /> Remover foto
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted">JPG, PNG ou WebP. A imagem é recortada em quadrado e reduzida no seu aparelho; dados de localização da foto são descartados. Só lojas com assinatura ativa a veem.</p>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </div>
  );
}
