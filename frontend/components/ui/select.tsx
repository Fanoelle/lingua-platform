import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Liste déroulante native (stylée cohérente avec <Input>).
 * Native = accessible par défaut (clavier, lecteurs d'écran), zéro dépendance.
 */
const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "select-native flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 pr-9 text-sm shadow-sm transition-colors",
      "hover:border-muted-foreground/40",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = "Select";

export { Select };
