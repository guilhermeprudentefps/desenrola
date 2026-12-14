"use client";

import { useSyncExternalStore, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// Estado global do convite de instalação (o evento chega uma vez por carregamento).
let deferred: InstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as InstallPromptEvent; emit(); });
  window.addEventListener("appinstalled", () => { deferred = null; installed = true; emit(); });
}
const DISMISS_KEY = "desenrola:instalar:dispensado";

type Snapshot = "hidden" | "prompt" | "ios";
function snapshot(): Snapshot {
  if (installed) return "hidden";
  try { if (window.localStorage.getItem(DISMISS_KEY)) return "hidden"; } catch { /* ignore */ }
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "hidden";
  if (deferred) return "prompt";
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return ios ? "ios" : "hidden";
}
function subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }

/** Convite para instalar o app (Android/desktop: prompt nativo; iOS: instruções). */
export function InstallAppCard() {
  const state = useSyncExternalStore(subscribe, snapshot, () => "hidden" as Snapshot);
  const [busy, setBusy] = useState(false);
  if (state === "hidden") return null;

  const dismiss = () => { try { window.localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ } emit(); };

  return (
    <section aria-label="Instalar o app" className="relative flex items-start gap-4 rounded-card border border-brand/25 bg-brand-50 p-4 pr-12">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white"><Smartphone className="size-5" aria-hidden /></span>
      <div className="flex min-w-0 flex-col gap-2">
        <div>
          <p className="font-semibold">Instale o DESENROLA no celular</p>
          <p className="text-sm text-ink/75">Abra direto da tela inicial, em tela cheia, como um aplicativo.</p>
        </div>
        {state === "prompt" ? (
          <Button
            size="sm"
            className="self-start"
            loading={busy}
            onClick={async () => {
              if (!deferred) return;
              setBusy(true);
              await deferred.prompt();
              const { outcome } = await deferred.userChoice;
              deferred = null;
              setBusy(false);
              if (outcome === "accepted") installed = true;
              emit();
            }}
          >
            <Download className="size-4" aria-hidden /> Instalar app
          </Button>
        ) : (
          <p className="flex flex-wrap items-center gap-1 text-sm font-medium">
            No Safari, toque em <Share className="inline size-4" aria-label="Compartilhar" /> e depois em “Adicionar à Tela de Início”.
          </p>
        )}
      </div>
      <button type="button" onClick={dismiss} className="absolute right-2 top-2 grid size-9 place-items-center rounded-full text-ink/60 hover:bg-ink/5 hover:text-ink" aria-label="Dispensar convite de instalação">
        <X className="size-4" aria-hidden />
      </button>
    </section>
  );
}
