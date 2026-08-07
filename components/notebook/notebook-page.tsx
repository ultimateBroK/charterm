"use client";

import { useCallback, useState } from "react";
import { todayStr } from "./notebook-store";
import { NotebookSidebar } from "./notebook-sidebar";
import { NotebookEditor } from "./notebook-editor";

export function NotebookPage() {
  const [activeDate, setActiveDate] = useState<string>(() => todayStr());

  const handleSelectDate = useCallback(
    (date: string) => {
      setActiveDate(date);
    },
    [],
  );

  return (
    <div className="flex h-full w-full overflow-hidden">
      <NotebookSidebar
        activeDate={activeDate}
        onSelectDate={handleSelectDate}
        className="w-[260px] shrink-0"
      />
      <NotebookEditor
        date={activeDate}
        className="flex-1"
      />
    </div>
  );
}
