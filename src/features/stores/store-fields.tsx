import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { InputField, TextareaField } from "@/components/ui/field";
import { SwitchField } from "@/components/ui/switch";
import { RegionFields } from "@/components/shared/region-fields";
import type { StoreValues } from "@/lib/validations/store";

/** Campos de loja: usados no cadastro do lojista e em "Nova loja". */
export function StoreFields({ register, errors }: { register: UseFormRegister<StoreValues>; errors: FieldErrors<StoreValues> }) {
  return (
    <div className="flex flex-col gap-5">
      <InputField label="Nome da loja" required autoComplete="organization" error={errors.name?.message} {...register("name")} />
      <InputField
        label="CNPJ"
        hint="Opcional. Aceita o formato numérico e o novo alfanumérico, com ou sem pontuação."
        autoCapitalize="characters"
        error={errors.cnpj?.message}
        {...register("cnpj")}
      />
      <TextareaField label="Descrição" hint="Opcional. Até 1000 caracteres." maxLength={1000} error={errors.description?.message} {...register("description")} />
      <RegionFields
        state={register("state")} city={register("city")} neighborhood={register("neighborhood")}
        errors={{ state: errors.state?.message, city: errors.city?.message, neighborhood: errors.neighborhood?.message }}
        hint="Define onde a loja aparece e onde busca motoboys."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField label="Telefone da loja" type="tel" inputMode="tel" placeholder="(11) 3000-0000" error={errors.storePhone?.message} {...register("storePhone")} />
        <InputField label="WhatsApp da loja" type="tel" inputMode="tel" placeholder="(11) 90000-0000" error={errors.storeWhatsapp?.message} {...register("storeWhatsapp")} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <SwitchField label="Publicar WhatsApp" description="Motoboys podem chamar a loja." {...register("showWhatsapp")} />
        <SwitchField label="Publicar telefone" description="Motoboys podem ligar para a loja." {...register("showPhone")} />
      </div>
      <p className="text-xs text-muted">Os números ficam privados até você publicá-los. O endereço completo da loja não é exibido.</p>
    </div>
  );
}
