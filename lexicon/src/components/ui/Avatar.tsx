"use client";

import { HTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  fallback?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ className, src, alt, fallback, size = "md", ...props }, ref) => {
    const sizes = {
      sm: "h-8 w-8 text-xs",
      md: "h-10 w-10 text-sm",
      lg: "h-12 w-12 text-base",
      xl: "h-16 w-16 text-lg",
    };

    const [imageError, setImageError] = React.useState(false);

    if (src && !imageError) {
      return (
        <div
          ref={ref}
          className={cn(
            "relative inline-flex shrink-0 overflow-hidden rounded-full",
            sizes[size],
            className
          )}
          {...props}
        >
          <img
            src={src}
            alt={alt || ""}
            onError={() => setImageError(true)}
            className="aspect-square h-full w-full object-cover"
          />
        </div>
      );
    }

    return (
      <div
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-medium rounded-full bg-muted text-muted-foreground",
          sizes[size],
          className
        )}
        {...props}
      >
        {fallback || alt?.charAt(0).toUpperCase() || "?"}
      </div>
    );
  }
);

Avatar.displayName = "Avatar";

import React from "react";
export { Avatar };