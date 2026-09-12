import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-card border border-neutral-100 bg-surface p-5 shadow-soft", className)}
      {...props}
    />
  );
}
