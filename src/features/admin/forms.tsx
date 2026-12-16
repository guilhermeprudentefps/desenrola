"use client";

import { useState, useTransition } from "react";
import { Ban, CircleCheck, Gavel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField, TextareaField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { resolveReportAction, setAccountStatusAction, type AdminResult } from "./actions";

/** Suspender / reativar conta, com motivo obrigatório (gravado na auditoria pelo banco). */
export function AccountStatusControl({ profileId, status, name }: { profileId: string; status: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();
  if (status !== "ativo" && status !== "suspenso") {
    return <p className="text-xs text-muted">Contas em exclusão seguem fluxo próprio e não podem ser alteradas aqui.</p>;
  }
  const target = status === "ativo" ? "suspenso" : "ativo";

  return (
    <div className="flex flex-col gap-2">
      <Button variant={target === "suspenso" ? "danger" : "primary"} onClick={() => { setOpen(true); setResult(null); }}>
        {target === "suspenso" ? <><Ban className="size-4" aria-hidden /> Suspender conta</> : <><CircleCheck className="size-4" aria-hidden /> Reativar conta</>}
      </Button>
      {result?.ok && <Notice tone="success">Status atualizado e registrado na auditoria.</Notice>}
      {open && (
        <Dialog
          open
          onClose={() => setOpen(false)}
          title={target === "suspenso" ? "Suspender conta?" : "Reativar conta?"}
          description={name}
          footer={
            <>
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button
                variant={target === "suspenso" ? "danger" : "primary"}
                loading={pending}
                onClick={() => startTransition(async () => {
                  const res = await setAccountStatusAction({ profileId, status: target, reason });
                  setResult(res);
                  if (res.ok) { setOpen(false); setReason(""); }
                })}
              >
                Confirmar
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-4">
            <Notice tone="warning" title="Critérios pendentes">
              Os critérios de suspensão e recuperação de contas ainda aguardam decisão. A ação abaixo registra o motivo na auditoria, mas não define essa política.
            </Notice>
            <p className="text-sm text-ink/80">
              {target === "suspenso"
                ? "A conta perde o acesso aos dados e às funções na hora. Registre o motivo: ele fica na auditoria."
                : "A conta volta a ter acesso normal."}
            </p>
            <TextareaField label="Motivo (vai para a auditoria)" required value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            {result && !result.ok && <Notice tone="warning">{result.message}</Notice>}
          </div>
        </Dialog>
      )}
    </div>
  );
}

/** Decisão sobre denúncia: status visível ao denunciante + notas internas (só admin). */
export function ReportDecisionForm({ reportId, status, notes }: { reportId: string; status: string; notes: string }) {
  const [value, setValue] = useState(status);
  const [text, setText] = useState(notes);
  const [result, setResult] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => { e.preventDefault(); startTransition(async () => setResult(await resolveReportAction({ reportId, status: value as "aberta", notes: text }))); }}
    >
      <SelectField label="Status" value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="aberta">Aberta</option>
        <option value="em_analise">Em análise</option>
        <option value="resolvida">Resolvida</option>
        <option value="descartada">Descartada</option>
      </SelectField>
      <TextareaField label="Notas internas" hint="Visíveis só para administradores." value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} />
      {result && (result.ok ? <Notice tone="success">Decisão registrada na auditoria.</Notice> : <Notice tone="warning">{result.message}</Notice>)}
      <Button type="submit" loading={pending} className="self-start"><Gavel className="size-4" aria-hidden /> Registrar decisão</Button>
    </form>
  );
}
