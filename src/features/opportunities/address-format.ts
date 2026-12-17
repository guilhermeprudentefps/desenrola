/** "Rua X, 123 - complemento · Bairro, Cidade/UF · CEP 00000-000" (só as partes existentes). */
export function formatCommercialAddress(a: { street: string | null; street_number: string | null; complement: string | null; postal_code: string | null; neighborhood: string; city: string; state: string }) {
  const line1 = [a.street && [a.street, a.street_number].filter(Boolean).join(", "), a.complement].filter(Boolean).join(" - ");
  const cep = a.postal_code?.replace(/^(\d{5})(\d{3})$/, "$1-$2");
  return [line1, `${a.neighborhood}, ${a.city}/${a.state}`, cep && `CEP ${cep}`].filter(Boolean).join(" · ");
}
