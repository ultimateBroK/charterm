"use client";

import { useSearchParams } from "next/navigation";

import { AcademyHubPage } from "@/components/desk/academy/academy-hub-page";
import { BlogHubPage } from "@/components/blog/blog-hub-page";

export function KnowledgeHubPage() {
  const searchParams = useSearchParams();

  // Legacy tab alias (courses) kept for old bookmarked ?tab= URLs
  const activeTab = (() => {
    const tabParam = searchParams ? searchParams.get("tab") : null;
    if (tabParam === "academy" || tabParam === "courses") return "academy";
    return "blog";
  })();

  return (
    <div className="flex flex-col space-y-2 pb-4">
      {/* Render active subpage view directly */}
      {activeTab === "blog" && <BlogHubPage />}
      {activeTab === "academy" && <AcademyHubPage />}
    </div>
  );
}
