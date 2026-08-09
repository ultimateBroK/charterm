"use client";

import {
  DownloadIcon,
  TerminalIcon,
  CheckCircle2Icon,
  HelpCircleIcon,
  ExternalLinkIcon,
  ShieldCheckIcon,
} from "lucide-react";

export function CachyOSGuideCard() {
  return (
    <div className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-xl p-5 shadow-xs">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border/40">
        <div className="rounded-xl bg-purple-500/10 p-2.5 text-purple-500">
          <TerminalIcon className="size-5" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
            Hướng Dẫn Thiết Lập CachyOS (Linux / Wine)
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-500 font-bold uppercase border border-purple-500/20">
              CachyOS / Arch Linux
            </span>
          </h3>
          <p className="text-xs text-muted-foreground">
            3 bước đơn giản để đồng bộ số dư & lệnh từ MT5 Wine về Web App không tốn phí
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-xs">
        {/* Step 1 */}
        <div className="p-3.5 rounded-xl bg-muted/30 border border-border/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
              1
            </span>
            <div>
              <h4 className="font-semibold text-foreground">
                Tải file EA Read-Only Miễn Phí
              </h4>
              <p className="text-muted-foreground text-[11px] mt-0.5">
                Mã nguồn MQL5 chỉ đọc thông tin tài khoản, tuyệt đối không can thiệp lệnh.
              </p>
            </div>
          </div>

          <a
            href="/downloads/MT5_Prop_Monitor_ReadOnly.mq5"
            download
            className="h-8 px-3.5 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity shrink-0"
          >
            <DownloadIcon className="size-3.5" />
            <span>Tải MT5_Prop_Monitor_ReadOnly.mq5</span>
          </a>
        </div>

        {/* Step 2 */}
        <div className="p-3.5 rounded-xl bg-muted/30 border border-border/30 flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
            2
          </span>
          <div>
            <h4 className="font-semibold text-foreground">
              Bật tính năng WebRequest trên MT5 (Wine CachyOS)
            </h4>
            <p className="text-muted-foreground text-[11px] mt-0.5">
              Mở MT5 trên Wine 👉 vào <code className="bg-muted px-1.5 py-0.5 rounded text-foreground font-mono">Tools → Options → Expert Advisors</code>.
            </p>
            <p className="text-muted-foreground text-[11px] mt-1">
              Tích chọn <strong className="text-foreground">"Allow WebRequest for listed URL"</strong> và thêm đường dẫn:
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="bg-background px-2.5 py-1 rounded-lg border border-border/60 font-mono text-primary text-[11px]">
                http://localhost:3000/api/mt5/webhook
              </code>
            </div>
          </div>
        </div>

        {/* Step 3 */}
        <div className="p-3.5 rounded-xl bg-muted/30 border border-border/30 flex items-start gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">
            3
          </span>
          <div>
            <h4 className="font-semibold text-foreground">
              Copy EA vào thư mục MQL5/Experts & Thả vào Chart
            </h4>
            <p className="text-muted-foreground text-[11px] mt-0.5">
              Trong MT5, bấm <code className="bg-muted px-1.5 py-0.5 rounded text-foreground font-mono">File → Open Data Folder</code>, copy file <code className="text-foreground">MT5_Prop_Monitor_ReadOnly.mq5</code> vào <code className="text-foreground">MQL5/Experts/</code>.
            </p>
            <p className="text-muted-foreground text-[11px] mt-1">
              Nhấp chuột phải vào Navigator 👉 Refresh 👉 Kéo EA thả vào 1 biểu đồ bất kỳ. Số dư và lệnh sẽ tự động đồng bộ ngay lập tức!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
