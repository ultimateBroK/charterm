import { useMemo, useState } from "react";
import type { PlaybookTelemetryReport } from "@/lib/playbook";
import { Button } from "@/components/panelui/button";
import { cn } from "@/lib/utils";
import { NumberFlow } from "@/components/ui/number-flow";

const GRADE_COPY = {
  A: { vi: "Hạng A: được vào lệnh với 0.25% đến 0.50%.", en: "Grade A: executable at 0.25% to 0.50%." },
  B: { vi: "Hạng B: đứng ngoài. Ghi nhật ký: B trade, đã bỏ.", en: "Grade B: stand aside. Journal: B trade, skipped." },
  C: { vi: "Hạng C: đóng chart. Không nhìn lại trong phiên này.", en: "Grade C: close the chart. Do not revisit it this session." },
} as const;

export function PlaybookScorecardView({
  report,
  isVi,
}: {
  report: PlaybookTelemetryReport;
  isVi: boolean;
}) {
  const items = report.stage6Scorecard.scorecard.items;
  const [manual, setManual] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.score])),
  );

  const total = useMemo(
    () => items.reduce((sum, item) => sum + (manual ? (scores[item.id] ?? 0) : item.score), 0),
    [items, manual, scores],
  );
  const grade = total >= 7 ? "A" : total >= 5 ? "B" : "C";
  const verdict = GRADE_COPY[grade];

  return (
    <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
      <section className="rounded-xl border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">{isVi ? "Scorecard A+ 9 điểm" : "9-point A+ scorecard"}</h2>
            <p className="text-xs text-muted-foreground">
              {isVi ? "Tự chấm khi bạn nhìn chart, hoặc giữ điểm máy vừa tính." : "Grade the chart yourself, or keep the engine score."}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setManual((value) => !value)}
            className="h-auto px-2 py-1 text-[11px] font-medium"
          >
            {manual
              ? isVi
                ? "Đang chấm tay"
                : "Manual grading"
              : isVi
                ? "Dùng điểm máy"
                : "Engine score"}
          </Button>
        </div>
        <p className={cn("mt-3 font-sans tabular-nums tracking-tight text-2xl font-semibold", grade === "A" ? "text-bull" : grade === "B" ? "text-warn" : "text-red-300")}>
          <NumberFlow value={total} />/9
        </p>
        <p className="text-sm">{isVi ? verdict.vi : verdict.en}</p>
        <ul className="mt-3 space-y-2">
          {items.map((item) => {
            const score = manual ? (scores[item.id] ?? 0) : item.score;
            return (
              <li key={item.id} className="rounded-lg border border-border/50 px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs">{isVi ? item.nameVi : item.name}</span>
                  <span className="font-mono text-xs">{score}/{item.maxScore}</span>
                </div>
                <p className="text-[11px] text-muted-foreground">{isVi ? item.reasonVi : item.reason}</p>
                {manual ? (
                  <div className="mt-1 flex gap-1">
                    {Array.from({ length: item.maxScore + 1 }, (_, value) => (
                      <Button
                        key={value}
                        variant="outline"
                        size="sm"
                        onClick={() => setScores((prev) => ({ ...prev, [item.id]: value }))}
                        className={cn(
                          "h-auto min-w-7 rounded px-1.5 py-0.5 text-[11px]",
                          score === value
                            ? "border-primary bg-primary/20 text-primary hover:not-disabled:bg-primary/25 hover:not-disabled:text-primary"
                            : "border-border text-muted-foreground hover:not-disabled:text-foreground",
                        )}
                      >
                        {value}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="space-y-2.5">
        <section className="rounded-xl border border-border bg-card p-3">
          <h2 className="text-sm font-semibold">{isVi ? "Chín câu hỏi trước khi bóp cò" : "Nine questions before the trigger"}</h2>
          <p className="text-[11px] text-muted-foreground">SOP 10.2 · {report.stage6Scorecard.sopPassedCount}/9</p>
          <ol className="mt-2 space-y-1.5">
            {report.stage6Scorecard.sopChecklist.map((question) => (
              <li key={question.index} className="text-[11px]">
                <span className={question.passed ? "text-bull" : "text-warn"}>
                  {question.index}. {question.passed ? (isVi ? "Có" : "Yes") : (isVi ? "Không" : "No")}
                </span>
                <span className="text-foreground"> {isVi ? question.questionVi : question.questionEn}</span>
                {!question.passed ? (
                  <span className="block text-muted-foreground">{isVi ? question.ifNoActionVi : question.ifNoActionEn}</span>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
        <section className="rounded-xl border border-border bg-card p-3">
          <h2 className="text-sm font-semibold">{isVi ? "Mười luật treo cạnh màn hình" : "Ten rules beside the screen"}</h2>
          <ol className="mt-2 space-y-1">
            {report.stage6Scorecard.screenRules.map((rule) => (
              <li key={rule.index} className="text-[11px] text-muted-foreground">
                {rule.index}. {isVi ? rule.ruleVi : rule.ruleEn}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
