import { Tabs as T } from "radix-ui";
import { type ComponentProps, useEffect, useRef } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Tabs = (props: ComponentProps<typeof T.Root>) => <T.Root dir={useT().dir} {...props} />;
/** Scrolls sideways when labels don't fit, so none is ever cut. */
export function TabsList({ className, ...props }: ComponentProps<typeof T.List>) {
  const ref = useRef<HTMLDivElement>(null);
  // A link can open a tab that starts off-screen, so bring it into view.
  useEffect(() => { ref.current?.querySelector("[data-state=active]")?.scrollIntoView({ inline: "center", block: "nearest" }); }, []);
  return <T.List ref={ref} className={cn("scroll-strip mb-4", className)} {...props} />;
}
export const TabsTrigger = ({ className, ...props }: ComponentProps<typeof T.Trigger>) => (
  <T.Trigger
    className={cn("h-10 rounded-full border bg-card px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground", className)}
    {...props}
  />
);
export const TabsContent = T.Content;
