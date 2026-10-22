"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { XIcon } from "lucide-react";
import {
  modalBackdropVariants,
  modalWindowVariants,
  useMotionSafe,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface MotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  backdropClassName?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "full";
  showCloseButton?: boolean;
  preventOutsideClose?: boolean;
}

const maxWidthMap = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  full: "max-w-[calc(100vw-2rem)]",
};

export function MotionModal({
  isOpen,
  onClose,
  title,
  description,
  children,
  className,
  backdropClassName,
  maxWidth = "lg",
  showCloseButton = true,
  preventOutsideClose = false,
}: MotionModalProps) {
  const [isMounted, setIsMounted] = React.useState(false);
  const { getSafeVariants } = useMotionSafe();

  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  // Lock body scroll while open
  React.useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Handle ESC key
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isMounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          {/* Backdrop */}
          <motion.div
            key="modal-backdrop"
            variants={getSafeVariants(modalBackdropVariants)}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => {
              if (!preventOutsideClose) {
                onClose();
              }
            }}
            className={cn(
              "fixed inset-0 bg-background/80 backdrop-blur-md",
              backdropClassName
            )}
          />

          {/* Modal Container */}
          <motion.div
            key="modal-window"
            variants={getSafeVariants(modalWindowVariants)}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "relative z-10 w-full rounded-2xl border border-border/80 bg-card p-5 sm:p-6 shadow-[var(--glass-shadow-elevated)] glass-elevated my-auto overflow-hidden",
              maxWidthMap[maxWidth],
              className
            )}
          >
            {(title || showCloseButton) && (
              <div className="flex items-start justify-between border-b border-border/40 pb-3.5 mb-4 gap-3">
                <div className="min-w-0">
                  {typeof title === "string" ? (
                    <h3 className="text-base font-bold tracking-tight text-foreground truncate">
                      {title}
                    </h3>
                  ) : (
                    title
                  )}
                  {description && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {description}
                    </p>
                  )}
                </div>
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="size-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors shrink-0 cursor-pointer"
                    aria-label="Close dialog"
                  >
                    <XIcon className="size-4" />
                  </button>
                )}
              </div>
            )}

            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
