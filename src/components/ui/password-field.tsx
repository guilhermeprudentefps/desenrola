"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { InputField } from "./field";

type Props = Omit<ComponentProps<typeof InputField>, "type">;

/** Campo de senha com botão para mostrar/ocultar. */
export function PasswordField(props: Props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <InputField {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visible}
        className="absolute right-1.5 top-8 grid size-9 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
