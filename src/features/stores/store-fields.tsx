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
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-sm font-semibold">Endereço comercial <span className="font-normal text-muted">(opcional)</span></legend>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <InputField label="Rua" autoComplete="address-line1" maxLength={120} error={errors.street?.message} {...register("street")} />
          <InputField label="Número" maxLength={20} error={errors.streetNumber?.message} {...register("streetNumber")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
          <InputField label="Complemento" maxLength={80} error={errors.complement?.message} {...register("complement")} />
          <InputField label="CEP" inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" maxLength={9} error={errors.postalCode?.message} {...register("postalCode")} />
        </div>
      </fieldset>
      <p className="text-xs text-muted">Os números ficam privados até você publicá-los. O endereço comercial aparece para motoboys no detalhe das oportunidades abertas da loja; no mapa, a loja aparece só pela posição aproximada do bairro.</p>
    </div>
  );
}
