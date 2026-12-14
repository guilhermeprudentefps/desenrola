"use client";

import { AreaError } from "@/components/layout/area-error";

export default function Error({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <AreaError retry={retry} home="/motoboy" />;
}
