"use client";

import { HTMLAttributes, forwardRef, useState, useRef, useEffect, ReactElement, isValidElement, cloneElement, MouseEvent } from "react";
import { cn } from "@/lib/utils";

export interface DropdownProps {
  children: React.ReactNode;
  trigger: React.ReactNode;
  align?: "start" | "end" | "center";
  sideOffset?: number;
}

export function Dropdown({ children, trigger, align = "start", sideOffset = 4 }: DropdownProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        if (triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
          setOpen(false);
        }
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const triggerElement = isValidElement(trigger) 
    ? cloneElement(trigger as ReactElement<{ onClick?: (e: MouseEvent) => void }>, {
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          setOpen(!open);
          (trigger.props as any)?.onClick?.(e);
        }
      })
    : trigger;

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <div ref={triggerRef}>
        {triggerElement}
      </div>
      
      {open && (
        <div
          className={cn(
            "fixed z-50 min-w-[160px] rounded-md border bg-popover text-popover-foreground shadow-lg",
            "animate-scale-in",
            align === "end" ? "right-0" : "left-0"
          )}
        >
          <div className="py-1">{children}</div>
        </div>
      )}
    </div>
  );
}

export interface DropdownItemProps extends HTMLAttributes<HTMLButtonElement> {
  destructive?: boolean;
  inset?: boolean;
}

export const DropdownItem = forwardRef<HTMLButtonElement, DropdownItemProps>(
  ({ className, destructive, inset, onClick, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "flex w-full items-center px-3 py-1.5 text-sm",
          "hover:bg-accent hover:text-accent-foreground",
          "focus:outline-none focus:bg-accent focus:text-accent-foreground",
          "transition-colors",
          destructive && "text-destructive hover:text-destructive",
          inset && "pl-8",
          className
        )}
        onClick={(e) => {
          onClick?.(e);
        }}
        {...props}
      >
        {children}
      </button>
    );
  }
);

DropdownItem.displayName = "DropdownItem";

export interface DropdownSeparatorProps extends HTMLAttributes<HTMLDivElement> {}

export const DropdownSeparator = forwardRef<HTMLDivElement, DropdownSeparatorProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
);

DropdownSeparator.displayName = "DropdownSeparator";