"use client";

import React, { useState } from "react";
import { ArrowUp } from "lucide-react";

interface ScrollTopButtonProps {
  visible: boolean;
  onClick: () => void;
  className?: string;
}

export function ScrollTopButton({
  visible,
  onClick,
  className = "",
}: ScrollTopButtonProps) {
  const [launching, setLaunching] = useState(false);

  if (!visible) return null;

  function handleClick() {
    setLaunching(true);
    onClick();
    setTimeout(() => setLaunching(false), 450);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title="回到顶部"
      aria-label="回到顶部"
      className={`group z-30 w-12 h-12 md:w-11 md:h-11 rounded-full tactile-btn-primary text-white flex items-center justify-center shadow-[0_6px_20px_rgba(185,84,52,0.38)] ring-2 ring-bg-primary/80 overflow-hidden animate-pop-in ${
        launching ? "animate-scroll-top-launch" : ""
      } ${className}`}
    >
      <ArrowUp
        className={`w-5 h-5 stroke-[2.5] transition-transform duration-200 group-hover:-translate-y-0.5 ${
          launching ? "animate-arrow-shoot-up" : ""
        }`}
      />
    </button>
  );
}
