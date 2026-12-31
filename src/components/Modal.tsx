"use client";

import { useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react";

interface ModalProps extends ComponentPropsWithoutRef<"dialog"> {
  onDismiss: () => void;
}

export function Modal({ onDismiss, className, children, ...props }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog
      {...props}
      ref={ref}
      className={`m-0 h-[100dvh] max-h-none w-full max-w-none border-0 ${className ?? ""}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
    >
      {children}
    </dialog>
  );
}
