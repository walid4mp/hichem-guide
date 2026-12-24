import { Switch as S } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const Card = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("rounded-xl border bg-card p-4", className)} {...props} />;

export const Switch = ({ className, ...props }: ComponentProps<typeof S.Root>) => (
  <S.Root className={cn("h-7 w-12 shrink-0 rounded-full border bg-muted p-0.5 transition-colors data-[state=checked]:border-primary data-[state=checked]:bg-primary", className)} {...props}>
    <S.Thumb className="block size-5.5 rounded-full bg-white shadow transition-transform data-[state=checked]:ltr:translate-x-5 data-[state=checked]:rtl:-translate-x-5" />
  </S.Root>
);

export const Progress = ({ value, label, className }: { value: number; label: string; className?: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}>
    <div className="h-full rounded-full bg-gold transition-[width]" style={{ width: `${Math.min(1, value) * 100}%` }} />
  </div>
);

export const SettingRow = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-4 py-3">
    <div className="min-w-0">
      <div className="font-semibold">{label}</div>
      {hint && <div className="text-sm text-muted-foreground">{hint}</div>}
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);
