"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const STYLE_ID = "rotating-gradient-btn-style";

const CSS = `
  @property --r {
    syntax: '<angle>';
    initial-value: 0deg;
    inherits: false;
  }

  @keyframes rotatingGradient {
    to { --r: 360deg; }
  }

  .rotatingGradient {
    background: conic-gradient(
      from var(--r) at 50% 50%,
      rgba(255, 255, 255, 0.04) 0deg,
      rgba(255, 255, 255, 0.85) 60deg,
      rgba(230, 230, 255, 0.5) 100deg,
      rgba(255, 255, 255, 0.04) 160deg,
      rgba(200, 210, 255, 0.3) 220deg,
      rgba(255, 255, 255, 0.7) 280deg,
      rgba(255, 255, 255, 0.04) 360deg
    );
    animation: rotatingGradient 3s linear infinite;
  }
`;

interface RotatingBorderButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  className?: string;
}

export function RotatingBorderButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className,
}: RotatingBorderButtonProps) {
  const injected = useRef(false);

  useEffect(() => {
    if (injected.current || document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
    injected.current = true;
  }, []);

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rotatingGradient",
        // layout
        "h-11 relative w-full rounded-[50px] cursor-pointer flex items-center justify-center",
        // after pseudo = white fill, 2px inset so the gradient ring shows
        "after:content-[''] after:block after:absolute after:bg-[var(--color-background)] after:inset-[2px] after:rounded-[46px] after:z-[1]",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
      style={{
        "--r": "0deg",
        "--color-background": "#ffffff",
        "--color-text": "#000000",
        border: "none",
        outline: "none",
      } as React.CSSProperties}
    >
      <span
        className="relative z-10 flex items-center justify-center gap-2 text-sm font-medium"
        style={{ color: "var(--color-text)" }}
      >
        {children}
      </span>
    </button>
  );
}
