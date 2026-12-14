"use client";

import { HTMLAttributes, forwardRef, useRef, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  scrollHideDelay?: number;
}

export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ className, children, scrollHideDelay = 1000, ...props }, ref) => {
    const viewportRef = useRef<HTMLDivElement>(null);
    const scrollbarRef = useRef<HTMLDivElement>(null);
    const [showScrollbar, setShowScrollbar] = useState(false);
    const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    const show = () => {
      setShowScrollbar(true);
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = setTimeout(() => setShowScrollbar(false), scrollHideDelay);
    };

    const hide = () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
      setShowScrollbar(false);
    };

    useEffect(() => {
      const viewport = viewportRef.current;
      if (!viewport) return;

      viewport.addEventListener("mouseenter", show);
      viewport.addEventListener("mouseleave", hide);
      viewport.addEventListener("scroll", show);
      
      return () => {
        viewport.removeEventListener("mouseenter", show);
        viewport.removeEventListener("mouseleave", hide);
        viewport.removeEventListener("scroll", show);
      };
    }, [scrollHideDelay]);

    return (
      <div
        ref={ref}
        className={cn("relative overflow-hidden", className)}
        {...props}
      >
        <div
          ref={viewportRef}
          className="h-full w-full overflow-auto scrollbar-hide"
          onMouseEnter={show}
          onMouseLeave={hide}
          onScroll={show}
        >
          {children}
        </div>
        
        <div
          ref={scrollbarRef}
          className={cn(
            "absolute right-0 top-0 bottom-0 w-2 opacity-0 transition-opacity duration-200 pointer-events-none",
            "bg-muted rounded-full",
            showScrollbar && "opacity-100 pointer-events-auto"
          )}
          aria-hidden="true"
        >
          <div className="h-full flex items-end p-1">
            <div 
              className="w-full bg-border/50 rounded-full transition-all duration-100"
              style={{ 
                height: viewportRef.current 
                  ? `${Math.max(30, (viewportRef.current.clientHeight / viewportRef.current.scrollHeight) * 100)}%` 
                  : "100%" 
              }}
            />
          </div>
        </div>
      </div>
    );
  }
);

ScrollArea.displayName = "ScrollArea";

export interface ScrollBarProps extends HTMLAttributes<HTMLDivElement> {}

export const ScrollBar = forwardRef<HTMLDivElement, ScrollBarProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex touch-none select-none transition-colors",
        className
      )}
      {...props}
    >
      <div className="relative flex-1 rounded-full bg-border/50" />
    </div>
  )
);

ScrollBar.displayName = "ScrollBar";