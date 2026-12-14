"use client";

import { useState, useTransition, type KeyboardEvent } from "react";
import { Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { saveSkillsAction, type CourierResult } from "./actions";

const MAX_SKILLS = 20; // CHECK cardinality(skills) <= 20
const SUGGESTIONS = ["Moto própria", "Baú térmico", "Turno da noite", "Fins de semana", "Bag de entrega", "Conhece a região"];

export function SkillsEditor({ initial }: { initial: string[] }) {
  const [skills, setSkills] = useState(initial);
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<CourierResult | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = skills.join("|") !== initial.join("|");
  const has = (s: string) => skills.some((k) => k.toLocaleLowerCase("pt-BR") === s.toLocaleLowerCase("pt-BR"));

  function add(value: string) {
    const s = value.trim().slice(0, 40);
    if (s.length < 2 || skills.length >= MAX_SKILLS || has(s)) return;
    setSkills([...skills, s]);
    setDraft("");
    setResult(null);
  }
  function onKey(e: KeyboardEvent<HTMLInputElement>) { if (e.key === "Enter") { e.preventDefault(); add(draft); } }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-2" aria-label="Habilidades adicionadas">
        {skills.map((s) => (
          <li key={s} className="flex items-center gap-1 rounded-full bg-ink py-1 pl-3 pr-1 text-sm font-medium text-white">
            {s}
            <button type="button" onClick={() => { setSkills(skills.filter((k) => k !== s)); setResult(null); }} className="grid size-6 place-items-center rounded-full hover:bg-white/15" aria-label={`Remover ${s}`}>
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
        {skills.length === 0 && <li className="text-sm text-muted">Nenhuma habilidade adicionada ainda.</li>}
      </ul>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <InputField label="Nova habilidade" value={draft} maxLength={40} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} disabled={skills.length >= MAX_SKILLS} hint={`${skills.length}/${MAX_SKILLS}`} />
        </div>
        <Button variant="outline" onClick={() => add(draft)} disabled={draft.trim().length < 2 || skills.length >= MAX_SKILLS} className="mb-6 h-12" aria-label="Adicionar habilidade">
          <Plus className="size-4" aria-hidden />
        </Button>
      </div>
      {SUGGESTIONS.some((s) => !has(s)) && skills.length < MAX_SKILLS && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">Sugestões:</span>
          {SUGGESTIONS.filter((s) => !has(s)).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-line bg-white px-2.5 py-1 font-medium hover:border-brand hover:text-brand">+ {s}</button>
          ))}
        </div>
      )}
      {result && (result.ok ? <Notice tone="success">Habilidades salvas.</Notice> : <Notice tone="warning">{result.message}</Notice>)}
      <Button className="self-start" loading={pending} disabled={!dirty} onClick={() => startTransition(async () => setResult(await saveSkillsAction(skills)))}>
        <Save className="size-4" aria-hidden /> Salvar habilidades
      </Button>
    </div>
  );
}
