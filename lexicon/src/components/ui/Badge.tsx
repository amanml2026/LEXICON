"use client";

import { HTMLAttributes, forwardRef, ElementType, ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "destructive" | "success" | "warning" | "info" | "outline";
  size?: "sm" | "md" | "lg";
  asChild?: boolean;
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = "default", size = "md", asChild, ...props }, ref) => {
    const variants = {
      default: "bg-primary/10 text-primary border-primary/20 border",
      secondary: "bg-secondary text-secondary-foreground border-border border",
      destructive: "bg-destructive/10 text-destructive border-destructive/20 border",
      success: "bg-success/10 text-success border-success/20 border",
      warning: "bg-warning/10 text-warning border-warning/20 border",
      info: "bg-info/10 text-info border-info/20 border",
      outline: "bg-transparent text-foreground border-border border",
    };

    const sizes = {
      sm: "px-2 py-0.5 text-xs",
      md: "px-2.5 py-1 text-xs",
      lg: "px-3 py-1 text-sm",
    };

    const Comp = asChild ? "span" : "span";

    return (
      <Comp
        ref={ref}
        className={cn(
          "inline-flex items-center font-medium rounded-full border",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);

Badge.displayName = "Badge";

export { Badge };