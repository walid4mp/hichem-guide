import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;

/** Bottom sheet on phones, centred window from `sm` up. */
export function DialogContent({ title, description, children, className }: { title: string; description?: string; children: ReactNode; className?: string }) {
  const { t, dir } = useT();
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <D.Content
        dir={dir}
        {...(description ? {} : { "aria-describedby": undefined })}
        className={cn("fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl bg-card pb-[env(safe-area-inset-bottom)] shadow-2xl sm:inset-auto sm:start-1/2 sm:top-1/2 sm:w-[min(40rem,92vw)] sm:-translate-y-1/2 sm:rounded-2xl ltr:sm:-translate-x-1/2 rtl:sm:translate-x-1/2", className)}
      >
        <div className="flex items-start gap-3 border-b p-4">
          <div className="min-w-0 flex-1">
            <D.Title className="text-lg font-bold">{title}</D.Title>
            {description && <D.Description className="mt-1 text-sm text-muted-foreground">{description}</D.Description>}
          </div>
          <D.Close asChild><Button variant="ghost" size="iconSm" aria-label={t("close")}><X className="size-5" /></Button></D.Close>
        </div>
        <div className="overflow-y-auto overscroll-contain p-4">{children}</div>
      </D.Content>
    </D.Portal>
  );
}
