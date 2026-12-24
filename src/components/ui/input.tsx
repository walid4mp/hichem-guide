import { ChevronDown, Search } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const field = "h-11 w-full min-w-0 rounded-lg border bg-card px-3 text-base placeholder:text-muted-foreground sm:text-sm";

export const Input = ({ className, ...props }: ComponentProps<"input">) => <input className={cn(field, className)} {...props} />;
export const Textarea = ({ className, ...props }: ComponentProps<"textarea">) => <textarea className={cn(field, "h-auto py-2", className)} {...props} />;

export const SearchInput = ({ className, label, ...props }: ComponentProps<"input"> & { label: string }) => (
  <div className={cn("relative", className)}>
    <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    <Input type="search" aria-label={label} placeholder={label} className="ps-10" {...props} />
  </div>
);

/** A native select: the phone's own picker beats a custom list for 58 wilayas or 114 surahs. */
export const Select = ({ className, wrapperClassName, ...props }: ComponentProps<"select"> & { wrapperClassName?: string }) => (
  <div className={cn("relative min-w-0", wrapperClassName)}>
    <select className={cn(field, "appearance-none truncate pe-9 font-medium", className)} {...props} />
    <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
  </div>
);
