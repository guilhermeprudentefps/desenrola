"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RetryButton() {
  return (
    <Button fullWidth onClick={() => window.location.reload()}>
      <RotateCw className="size-4" aria-hidden /> Tentar novamente
    </Button>
  );
}
