import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[#1D63ED] text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700 focus-visible:outline-blue-600 disabled:bg-blue-300 disabled:shadow-none",
  secondary:
    "bg-white text-slate-700 border border-slate-200 shadow-2xs hover:border-blue-200 hover:bg-blue-50/50 hover:text-blue-700 focus-visible:outline-blue-600 disabled:text-slate-400",
  ghost:
    "bg-transparent text-slate-600 hover:bg-blue-50/70 hover:text-blue-700 focus-visible:outline-blue-600 disabled:text-slate-400",
  danger:
    "bg-red-600 text-white shadow-sm shadow-red-600/15 hover:bg-red-700 focus-visible:outline-red-600 disabled:bg-red-300 disabled:shadow-none",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  );
}
