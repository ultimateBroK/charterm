"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

import { DESK_NAV } from "./app-nav";

/**
 * Mobile navigation disabled per requirement ("bỏ navigation trên mobile").
 */
export function MobileBottomNav() {
  return null;
}
