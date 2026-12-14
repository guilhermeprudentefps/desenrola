"use client";

import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus, Lock, Plus, Save, X } from "lucide-react";
import { z } from "zod";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { InputField } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { SwitchField } from "@/components/ui/switch";
import { RegionFields } from "@/components/shared/region-fields";
import { courierProfileSchema } from "@/lib/validations/auth";
import { useMotoboyDemo } from "./motoboy-demo-context";
import { cn } from "@/lib/utils/cn";

const MAX_SKILLS = 20; // CHECK cardinality(skills) <= 20

const editSchema = courierProfileSchema.omit({ birthDate: true });
type EditValues = z.infer<typeof editSchema>;

export function MotoboyProfileForm() {
  const { profile, updateProfile } = useMotoboyDemo();
  const [skills, setSkills] = useState(profile.skills);
  const [skillDraft, setSkillDraft] = useState("");
  const [saved, setSaved] = useState(false);
  const [photoError, setPhotoError] = useState("");

  function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setPhotoError("Escolha JPG, PNG ou WebP de até 5 MB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateProfile({ photoUrl: reader.result });
        setPhotoError("");
      }
    };
    reader.readAsDataURL(file);
  }

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      displayName: profile.displayName, state: profile.state, city: profile.city, neighborhood: profile.neighborhood,
      showPhone: profile.showPhone, showWhatsapp: profile.showWhatsapp,
    },
  });

  function addSkill() {
    const s = skillDraft.trim();
    if (s.length < 2 || skills.length >= MAX_SKILLS || skills.some((k) => k.toLowerCase() === s.toLowerCase())) return;
    setSkills([...skills, s.slice(0, 40)]);
    setSkillDraft("");
    setSaved(false);
  }
  function onSkillKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") { e.preventDefault(); addSkill(); }
  }

  const onSubmit = handleSubmit((values) => {
    updateProfile({ ...values, skills });
    setSaved(true);
  });

  return (
    <form onSubmit={onSubmit} onChange={() => setSaved(false)} noValidate className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <Card className="flex flex-col items-center gap-3 self-start text-center">
        <Avatar name={profile.fullName} src={profile.photoUrl} size="lg" online={profile.isAvailable} />
        <div>
          <p className="text-lg font-bold">{profile.displayName}</p>
          <p className="text-sm text-muted">{profile.age} anos · {profile.neighborhood}</p>
        </div>
        <label className={cn(buttonClasses({ variant: "outline", size: "sm" }), "cursor-pointer border border-line has-focus-visible:outline-3 has-focus-visible:outline-brand")}>
          <ImagePlus className="size-4 text-brand" aria-hidden /> {profile.photoUrl ? "Trocar foto" : "Adicionar foto"}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhoto} className="sr-only" aria-label="Selecionar foto de perfil" />
        </label>
        <p className="text-xs text-muted">JPG, PNG ou WebP, até 5 MB.</p>
        {photoError && <p role="alert" className="text-xs text-danger">{photoError}</p>}
        <div className="mt-2 w-full rounded-control bg-ice p-3 text-left text-xs text-ink/75">
          <p className="flex items-center gap-1.5 font-semibold text-ink"><Lock className="size-3.5" aria-hidden /> Dados privados</p>
          <p className="mt-1">Sua data de nascimento nunca aparece; lojistas veem só a idade. Endereço residencial não é pedido nem exibido.</p>
        </div>
      </Card>

      <div className="flex flex-col gap-6">
        <Card className="flex flex-col gap-5">
          <div>
            <CardTitle>Perfil profissional</CardTitle>
            <CardDescription>Como lojistas da região veem você na busca.</CardDescription>
          </div>
          <InputField label="Nome de exibição" required error={errors.displayName?.message} {...register("displayName")} />
          <RegionFields
            state={register("state")} city={register("city")} neighborhood={register("neighborhood")}
            errors={{ state: errors.state?.message, city: errors.city?.message, neighborhood: errors.neighborhood?.message }}
            hint="Usado para aparecer nas buscas por região."
          />
        </Card>

        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Habilidades</CardTitle>
            <CardDescription>Até {MAX_SKILLS} itens curtos. Ex.: moto própria, baú térmico, turno da noite.</CardDescription>
          </div>
          <ul className="flex flex-wrap gap-2" aria-label="Habilidades adicionadas">
            {skills.map((s) => (
              <li key={s} className="inline-flex items-center gap-1 rounded-full bg-ink py-1 pl-3 pr-1 text-sm font-medium text-white">
                {s}
                <button type="button" onClick={() => { setSkills(skills.filter((k) => k !== s)); setSaved(false); }} className="grid size-6 place-items-center rounded-full hover:bg-white/15" aria-label={`Remover ${s}`}>
                  <X className="size-3.5" aria-hidden />
                </button>
              </li>
            ))}
            {skills.length === 0 && <li className="text-sm text-muted">Nenhuma habilidade adicionada.</li>}
          </ul>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <InputField label="Nova habilidade" value={skillDraft} maxLength={40} onChange={(e) => setSkillDraft(e.target.value)} onKeyDown={onSkillKey} disabled={skills.length >= MAX_SKILLS} />
            </div>
            <Button variant="outline" onClick={addSkill} disabled={skillDraft.trim().length < 2 || skills.length >= MAX_SKILLS} className="mb-0.5 h-12">
              <Plus className="size-4" aria-hidden /> Adicionar
            </Button>
          </div>
        </Card>

        <Card className="flex flex-col gap-4">
          <div>
            <CardTitle>Contato</CardTitle>
            <CardDescription>Seu número só é entregue a lojistas pelos canais que você ativar. Por padrão, nada é publicado.</CardDescription>
          </div>
          <SwitchField label="Mostrar WhatsApp" description="Lojistas com assinatura ativa podem chamar você no WhatsApp." {...register("showWhatsapp")} />
          <SwitchField label="Mostrar telefone" description="Lojistas com assinatura ativa podem ligar para você." {...register("showPhone")} />
        </Card>

        {saved && <Notice tone="success" title="Perfil atualizado">Alterações aplicadas apenas nesta sessão de demonstração; nada foi enviado ao servidor.</Notice>}

        <div className="flex justify-end">
          <Button type="submit" loading={isSubmitting} size="lg" className="w-full sm:w-auto"><Save className="size-4" aria-hidden /> Salvar alterações</Button>
        </div>
      </div>
    </form>
  );
}
