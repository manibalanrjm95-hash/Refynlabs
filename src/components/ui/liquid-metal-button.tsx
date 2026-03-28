"use client";

import { liquidMetalFragmentShader, ShaderMount } from "@paper-design/shaders";
import type React from "react";
import { useEffect, useRef, useState } from "react";

interface LiquidMetalButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  className?: string;
}

export function LiquidMetalButton({
  children,
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: LiquidMetalButtonProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [ripples, setRipples] = useState<Array<{ x: number; y: number; id: number }>>([]);
  const [dimensions, setDimensions] = useState({ width: 0, height: 40 });

  const shaderRef = useRef<HTMLDivElement>(null);
  const shaderMount = useRef<any>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rippleId = useRef(0);

  // Inject ripple keyframe once
  useEffect(() => {
    const styleId = "liquid-metal-ripple";
    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        .lm-shader canvas {
          width: 100% !important; height: 100% !important;
          display: block !important; position: absolute !important;
          top: 0 !important; left: 0 !important;
          border-radius: 100px !important;
        }
        @keyframes lm-ripple {
          0%   { transform: translate(-50%,-50%) scale(0); opacity: 0.5; }
          100% { transform: translate(-50%,-50%) scale(4); opacity: 0; }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  // Measure container width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) {
        setDimensions({ width: entry.contentRect.width, height: 40 });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Mount / remount shader when dimensions are known
  useEffect(() => {
    if (!shaderRef.current || dimensions.width === 0) return;

    shaderMount.current?.destroy?.();

    shaderMount.current = new ShaderMount(
      shaderRef.current,
      liquidMetalFragmentShader,
      {
        u_repetition: 4,
        u_softness: 0.5,
        u_shiftRed: 0.3,
        u_shiftBlue: 0.3,
        u_distortion: 0,
        u_contour: 0,
        u_angle: 45,
        u_scale: 8,
        u_shape: 1,
        u_offsetX: 0.1,
        u_offsetY: -0.1,
      },
      undefined,
      0.6,
    );

    return () => {
      shaderMount.current?.destroy?.();
      shaderMount.current = null;
    };
  }, [dimensions.width]);

  const handleMouseEnter = () => {
    if (disabled) return;
    setIsHovered(true);
    shaderMount.current?.setSpeed?.(1);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setIsPressed(false);
    shaderMount.current?.setSpeed?.(0.6);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    shaderMount.current?.setSpeed?.(2.4);
    setTimeout(() => {
      shaderMount.current?.setSpeed?.(isHovered ? 1 : 0.6);
    }, 300);

    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const ripple = { x: e.clientX - rect.left, y: e.clientY - rect.top, id: rippleId.current++ };
      setRipples((prev) => [...prev, ripple]);
      setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== ripple.id)), 600);
    }
    onClick?.();
  };

  const { width, height } = dimensions;
  const innerWidth = Math.max(0, width - 4);
  const innerHeight = height - 4;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`} style={{ height }}>
      {width > 0 && (
        <div style={{ perspective: "1000px", perspectiveOrigin: "50% 50%" }}>
          <div style={{ position: "relative", width, height, transformStyle: "preserve-3d" }}>

            {/* Label layer */}
            <div style={{
              position: "absolute", top: 0, left: 0, width, height,
              display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
              transformStyle: "preserve-3d", transform: "translateZ(20px)",
              zIndex: 30, pointerEvents: "none",
            }}>
              <span style={{
                fontSize: "14px", fontWeight: 500,
                color: disabled ? "#555" : "#aaa",
                textShadow: "0px 1px 2px rgba(0,0,0,0.5)",
                transition: "color 0.2s",
                whiteSpace: "nowrap",
                display: "flex", alignItems: "center", gap: "6px",
              }}>
                {children}
              </span>
            </div>

            {/* Body layer (dark fill) */}
            <div style={{
              position: "absolute", top: 0, left: 0, width, height,
              transform: `translateZ(10px) ${isPressed ? "translateY(1px) scale(0.98)" : "translateY(0) scale(1)"}`,
              transition: "all 0.8s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.15s",
              zIndex: 20,
            }}>
              <div style={{
                width: innerWidth, height: innerHeight,
                margin: "2px", borderRadius: "100px",
                background: "linear-gradient(180deg, #1a1a2e 0%, #0d0d1a 100%)",
                boxShadow: isPressed
                  ? "inset 0px 2px 4px rgba(0,0,0,0.6)"
                  : "none",
                transition: "box-shadow 0.15s",
              }} />
            </div>

            {/* Shader border layer */}
            <div style={{
              position: "absolute", top: 0, left: 0, width, height,
              transform: `translateZ(0px) ${isPressed ? "translateY(1px) scale(0.98)" : "translateY(0) scale(1)"}`,
              transition: "all 0.8s cubic-bezier(0.34,1.56,0.64,1)",
              zIndex: 10,
            }}>
              <div style={{
                height, width, borderRadius: "100px",
                boxShadow: isPressed
                  ? "0px 0px 0px 1px rgba(0,0,0,0.5), 0px 1px 2px 0px rgba(0,0,0,0.3)"
                  : isHovered
                    ? "0px 0px 0px 1px rgba(0,0,0,0.4), 0px 12px 6px 0px rgba(0,0,0,0.05), 0px 8px 5px 0px rgba(0,0,0,0.1), 0px 4px 4px 0px rgba(0,0,0,0.15), 0px 1px 2px 0px rgba(0,0,0,0.2)"
                    : "0px 0px 0px 1px rgba(0,0,0,0.3), 0px 9px 9px 0px rgba(0,0,0,0.12), 0px 2px 5px 0px rgba(0,0,0,0.15)",
                transition: "box-shadow 0.15s",
                background: "transparent",
              }}>
                <div
                  ref={shaderRef}
                  className="lm-shader"
                  style={{ borderRadius: "100px", overflow: "hidden", position: "relative", width, height }}
                />
              </div>
            </div>

            {/* Invisible clickable button on top */}
            <button
              ref={buttonRef}
              type={type}
              disabled={disabled}
              onClick={handleClick}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              onMouseDown={() => !disabled && setIsPressed(true)}
              onMouseUp={() => setIsPressed(false)}
              style={{
                position: "absolute", top: 0, left: 0, width, height,
                background: "transparent", border: "none",
                cursor: disabled ? "not-allowed" : "pointer",
                outline: "none", zIndex: 40,
                transformStyle: "preserve-3d", transform: "translateZ(25px)",
                overflow: "hidden", borderRadius: "100px",
                opacity: disabled ? 0.5 : 1,
              }}
            >
              {ripples.map((r) => (
                <span key={r.id} style={{
                  position: "absolute", left: r.x, top: r.y,
                  width: 20, height: 20, borderRadius: "50%",
                  background: "radial-gradient(circle, rgba(255,255,255,0.35) 0%, transparent 70%)",
                  pointerEvents: "none",
                  animation: "lm-ripple 0.6s ease-out forwards",
                }} />
              ))}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
