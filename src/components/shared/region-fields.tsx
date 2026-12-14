import type { UseFormRegisterReturn } from "react-hook-form";
import { InputField, SelectField } from "@/components/ui/field";
import { UFS } from "@/lib/validations/common";

type Props = {
  state: UseFormRegisterReturn;
  city: UseFormRegisterReturn;
  neighborhood: UseFormRegisterReturn;
  errors: { state?: string; city?: string; neighborhood?: string };
  hint?: string;
};

/** Região = UF + cidade + bairro (mesmo formato em motoboys, lojas e oportunidades). */
export function RegionFields({ state, city, neighborhood, errors, hint }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-[6.5rem_1fr]">
      <SelectField label="UF" required error={errors.state} {...state}>
        <option value="">—</option>
        {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
      </SelectField>
      <InputField label="Cidade" required autoComplete="address-level2" error={errors.city} {...city} />
      <div className="sm:col-span-2">
        <InputField label="Bairro" required autoComplete="address-level3" error={errors.neighborhood} hint={hint} {...neighborhood} />
      </div>
    </div>
  );
}
