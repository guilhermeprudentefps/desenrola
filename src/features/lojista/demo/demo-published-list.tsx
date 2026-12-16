"use client";

import { useSearchParams } from "next/navigation";
import { PublishedList } from "../published-list";

/** Lista com o aviso de "alterações salvas" vindo da edição (`?editada=`). */
export function DemoPublishedList() {
  return <PublishedList editedId={useSearchParams().get("editada")} />;
}
