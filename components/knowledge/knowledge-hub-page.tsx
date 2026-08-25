"use client";

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { AcademyHubPage } from "@/components/desk/academy/academy-hub-page";
import { BlogHubPage } from "@/components/blog/blog-hub-page";

export function KnowledgeHubPage() {
  const pathname = usePathname() || "/knowledge";
  const searchParams = useSearchParams();

  const activeTab = useMemo(() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "academy" || tabParam === "courses" || pathname === "/academy") {
      return "academy";
    }
    return "blog";
  }, [pathname, searchParams]);

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Render active subpage view directly */}
      {activeTab === "blog" && <BlogHubPage />}
      {activeTab === "academy" && <AcademyHubPage />}
    </div>
  );
}
