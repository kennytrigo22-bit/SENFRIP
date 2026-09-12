import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "success" | "danger" | "neutral";
}

export function Alert({ className, variant = "neutral", ...props }: AlertProps) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-2xl px-4 py-3 text-sm",
        variant === "success" && "bg-green-50 text-green-800",
        variant === "danger" && "bg-red-50 text-red-800",
        variant === "neutral" && "bg-neutral-100 text-neutral-700",
        className,
      )}
      {...props}
    />
  );
}
