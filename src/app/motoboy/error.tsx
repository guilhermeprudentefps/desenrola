"use client";

import { AreaError } from "@/components/layout/area-error";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <AreaError error={error} retry={retry} home="/motoboy" />;
}
