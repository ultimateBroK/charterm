export type BlogPostCategory =
  | "prop-firms"
  | "trading-craft"
  | "tech-ai-philosophy"
  | "social-political-analysis";

export const BLOG_CATEGORY_LABELS: Record<BlogPostCategory, string> = {
  "prop-firms": "Quỹ Prop & Cấp vốn",
  "trading-craft": "Giao dịch & Tâm lý",
  "tech-ai-philosophy": "Công nghệ & AI",
  "social-political-analysis": "Xã hội, Tư pháp & Vĩ mô",
};

const LEGACY_CATEGORY_ALIASES: Record<string, BlogPostCategory> = {
  "market-structure": "trading-craft",
  "trading-psychology": "trading-craft",
};

export function resolveBlogCategory(raw: string | null | undefined): BlogPostCategory | "all" {
  if (!raw) return "all";
  if (raw in BLOG_CATEGORY_LABELS) return raw as BlogPostCategory;
  return LEGACY_CATEGORY_ALIASES[raw] ?? "all";
}

export type BlogThemeColor = "blue" | "emerald" | "amber" | "red" | "indigo" | "purple";

export type BlogPost = {
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  category: BlogPostCategory;
  categoryName: string;
  readTime: string;
  date: string;
  author: {
    name: string;
    avatar: string;
    role: string;
  };
  themeColor?: BlogThemeColor;
  coverImage?: string;
  sourceUrl?: string;
  featured?: boolean;
  tags: string[];
  stats?: { label: string; value: string }[];
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "charterm-di-chuyen-sang-rust-so-sanh-toc-do-2026",
    title: "Charterm Di Chuyển Sang Rust: Đối Chiếu Tốc Độ 14 Tác Vụ Trước & Sau Cutover (1.580× Nhanh Hơn, Giảm 93% RAM)",
    subtitle:
      "Phân tích kiến trúc workspace 6 crates Rust (charterm_core, charterm_server, charterm_news, charterm_tts, charterm_julia, charterm_ws_bridge) thay thế Bun SSR + TypeScript compute + 6 script Python/Pixi, kèm số liệu benchmark đo trực tiếp trước và sau cutover trên Linux x86_64.",
    excerpt:
      "Đo trực tiếp 14 phép thử Trước (TS/Python/Bun) vs Sau (Rust): SMC Scan tăng tốc 1.580×, GET / nhanh hơn 570×, RAM server giảm từ 172,8 MB xuống 11,6 MB.",
    category: "tech-ai-philosophy",
    categoryName: "Kỹ thuật Hệ thống · Rust Migration",
    themeColor: "emerald",
    readTime: "12 phút đọc",
    date: "13 Tháng 12, 2026",
    author: {
      name: "Charterm Engineering",
      avatar: "CE",
      role: "Kiến trúc Hệ thống & Tối ưu Hiệu năng Rust",
    },
    coverImage: "/images/blog/charterm-di-chuyen-sang-rust-so-sanh-toc-do-2026/cover.jpg",
    featured: false,
    tags: [
      "Rust",
      "Benchmark",
      "Axum",
      "Bun FFI",
      "SQLite WAL",
      "Static SPA",
      "Zero Python",
      "Hiệu năng",
    ],
    stats: [
      { label: "SMC Scan 500 nến", value: "Python 357,1 ms → Rust FFI 0,226 ms (1.580×)" },
      { label: "HTTP / & Cold Start", value: "99,16 ms → 0,174 ms (570×) · Boot 12,5 ms" },
      { label: "RAM & Footprint", value: "172,8 MB → 11,6 MB (-93,3%) · 16,8 MB binary" },
    ],
  },
  {
    slug: "fibonacci-pivot-point-logic-thuc-nghiem-va-chien-thuat-2026",
    title: "Fibonacci Pivot Point: Giải Mã Logic Thực Sự, Kiểm Chứng Placebo 10.791 Ngày & 3 Chiến Thuật Theo Regime Biến Động",
    subtitle:
      "Vì sao nến phản ứng rất chuẩn với Fibonacci Pivot Point dù không có phép màu tỷ lệ vàng? Phân tích ba lớp sự thật (Ảo giác lưới 7 đường + Placebo Test trên 46.239 nến H1 XAUUSD, Địa lý PDH/PDL và Điểm hội tụ Schelling), thực nghiệm 10.791 ngày trên XAUUSD, EURUSD, NAS100, BTCUSD, 3 chiến thuật thực chiến và Bộ tính Regime tương tác.",
    excerpt:
      "Giải mã lý do nến phản ứng sát với Fibonacci Pivot Point bằng dữ liệu 10.791 ngày và bài kiểm tra Placebo, tách chế độ Nén vs Giãn và áp dụng 3 chiến thuật có kỳ vọng dương.",
    category: "trading-craft",
    categoryName: "Định lượng · Fibonacci Pivot & Regime",
    themeColor: "amber",
    readTime: "15 phút đọc",
    date: "11 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Vi cấu trúc Thị trường & Hệ thống Giao dịch",
    },
    coverImage: "/images/blog/fibonacci-pivot-point-logic-thuc-nghiem-va-chien-thuat-2026/cover.jpg",
    featured: false,
    tags: [
      "Fibonacci Pivot Point",
      "Pivot Points",
      "Volatility Regime",
      "Mean Reversion",
      "Breakout Retest",
      "Liquidity Sweep",
      "Placebo Test",
      "XAUUSD",
      "Price Action",
    ],
    stats: [
      { label: "Dữ liệu thực nghiệm", value: "10.791 ngày D1 (4 tài sản) · 46.239 nến H1 XAUUSD" },
      { label: "Địa lý PDH/PDL", value: "R1 ≤ PDH (83,1%) · R2 > PDH (87,3% vùng Sweep)" },
      { label: "Đảo chiều Regime", value: "Ngày Nén: 67,4% tới R3/S3 · Ngày Giãn: 59,4% kẹt [S2, R2]" },
    ],
  },
  {
    slug: "volume-profile-tpo-va-delta-giao-dich-dau-gia-thi-truong-2026",
    title: "Giao Dịch Với Volume Profile, TPO (Market Profile) & Delta: Kiến Trúc Đấu Giá 3 Lớp, Quy Tắc 80% & 4 Setup Thực Chiến",
    subtitle:
      "Hướng dẫn hệ thống từ Lý thuyết Đấu giá Thị trường (AMT) đến thực chiến: phân công vai trò giữa TPO (Open Types, p/b/D-Shape, Poor High/Low, Single Prints), Volume Profile (VPOC, VAH/VAL, HVN/LVN, nPOC) và Delta/CVD (Absorption vs Exhaustion vs Initiative), kèm bộ mô phỏng Ma trận Quyết định tương tác và bảng kiểm tra độ tin cậy dữ liệu CME, Crypto Perp, Forex/CFD.",
    excerpt:
      "Làm chủ bộ ba Volume Profile, TPO Market Profile và Delta theo trình tự Bối cảnh -> Bản đồ -> Dòng lệnh, phân biệt Hấp thụ với Phá vỡ thật và áp dụng 4 Setup chuẩn xác.",
    category: "trading-craft",
    categoryName: "Orderflow · VP, TPO & Delta",
    themeColor: "indigo",
    readTime: "16 phút đọc",
    date: "11 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Vi cấu trúc Thị trường & Hệ thống Giao dịch",
    },
    coverImage: "/images/blog/volume-profile-tpo-va-delta-giao-dich-dau-gia-thi-truong-2026/cover.jpg",
    featured: false,
    tags: [
      "Volume Profile",
      "TPO Market Profile",
      "Delta",
      "CVD",
      "Orderflow",
      "Auction Market Theory",
      "Absorption",
      "VPOC & VAH VAL",
      "Quy tắc 80%",
    ],
    stats: [
      { label: "Kiến trúc 3 lớp", value: "TPO (Bối cảnh) → VP (Bản đồ) → Delta (Cò súng)" },
      { label: "Value Area chuẩn", value: "68%–70% Khối lượng · Quy tắc 80% (2 TPO)" },
      { label: "Bộ Setup cốt lõi", value: "VA Fade · LVN Pullback · Poor Sweep · 80% Rule" },
    ],
  },
  {
    slug: "chien-thuat-orderflow-ny-orb-fvg-vang-va-chi-so-my-2026",
    title: "Chiến Thuật Orderflow NY ORB(30m) + FVG Cho Vàng & Chỉ Số Mỹ (NAS100, US500, US30): Cơ Chế Imbalance & Thực Nghiệm Tài Khoản $10.000",
    subtitle:
      "Phân tích bản chất dữ liệu Orderflow trên 3 hạ tầng (CME Futures có Volume thật, Propr Hyperliquid xyz:*, Gate TradFi CFD), giải phẫu quy tắc cơ học 5 bước NY Opening Range 09:30–10:00 + Fair Value Gap Retest, kiểm chứng 65–71 ngày cho XAUUSD, NAS100, US500, US30 và bộ tính Lot tài khoản $10.000.",
    excerpt:
      "Cẩm nang thực chiến chiến thuật Orderflow NY ORB(30m) + FVG trên Vàng và 3 chỉ số Mỹ: đạt PF 1,67–2,18 trên CME (+lọc Volume) và +29,34% (+$2.934, MaxDD 5,49%) trong 65 ngày Gate TradFi.",
    category: "trading-craft",
    categoryName: "Orderflow · NY ORB & FVG",
    themeColor: "emerald",
    readTime: "14 phút đọc",
    date: "11 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Vi cấu trúc Thị trường & Hệ thống Giao dịch",
    },
    coverImage: "/images/blog/chien-thuat-orderflow-ny-orb-fvg-vang-va-chi-so-my-2026/cover.jpg",
    featured: false,
    tags: [
      "Orderflow",
      "NY ORB",
      "FVG",
      "XAUUSD",
      "NAS100",
      "US500",
      "US30",
      "CME Futures",
      "Quản trị vốn",
    ],
    stats: [
      { label: "CME 5m (+Vol > 1,1x)", value: "PF 1,67–2,18 · DD 1,00%–2,08%" },
      { label: "Gate 65N ($10K · Risk 0,5%)", value: "+$2.934 (+29,34%) · MaxDD 5,49%" },
      { label: "Top hiệu suất Gate", value: "XAUUSD PF 2,13 · NAS100 PF 1,92 · US30 m15 PF 1,80" },
    ],
  },
  {
    slug: "chien-thuat-intraday-xauusd-va-us500-pass-quy-10k-2026",
    title: "Chiến Thuật Intraday Thuần Trong Ngày Cho XAUUSD & US500: Lộ Trình Pass Quỹ 10K 2-Step GOAT Không Giữ Lệnh Qua Đêm",
    subtitle:
      "Giải phẫu hai bản tính vi cấu trúc đối lập giữa Vàng (động lượng phá vỡ) và S&P 500 (quét thanh khoản đỉnh/đáy ngày trước), kèm quy tắc vào lệnh từng bước cho XAUUSD Asia Range Breakout (H1/M15), US500 PDH/PDL Liquidity Sweep & NY-ORB (H1), bộ tính Lot 10K tương tác và lịch thực chiến giờ Việt Nam đóng sạch trước 03:00 sáng.",
    excerpt:
      "Cẩm nang thực chiến chọn 1 cặp duy nhất (XAUUSD hoặc US500) để pass quỹ 10K 2-Step GOAT nhanh và êm với kỷ luật 1 lệnh/ngày, TP 2R và 0 giữ lệnh qua đêm.",
    category: "trading-craft",
    categoryName: "Chiến thuật Intraday · XAUUSD & US500",
    themeColor: "amber",
    readTime: "18 phút đọc",
    date: "10 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Vi cấu trúc Thị trường & Hệ thống Giao dịch",
    },
    coverImage: "/images/blog/chien-thuat-intraday-xauusd-va-us500-pass-quy-10k-2026/cover.jpg",
    featured: false,
    tags: [
      "Intraday",
      "XAUUSD",
      "US500",
      "Quỹ 10K GOAT",
      "Asia Range Breakout",
      "PDH PDL Sweep",
      "NY ORB",
      "Quản trị vốn",
      "Không qua đêm",
    ],
    stats: [
      { label: "XAUUSD Asia BO (H1 / M15)", value: "PF 1,50 (322L) / PF 2,01 (57L)" },
      { label: "US500 PDH/PDL Sweep (H1)", value: "WR 58% · PF 1,63 · Giữ TB 4,1h" },
      { label: "Pass 10K 2-Step (Risk 1,5%)", value: "91%–99% · 0,0% lỗi Daily 4%" },
    ],
  },
  {
    slug: "chien-thuat-khong-chi-bao-va-tuong-quan-phien-2026",
    title: "Giao Dịch Không Chỉ Báo Trên Tài Sản Thanh Khoản Cao: 5 Chiến Thuật Kinh Điển & Sự Thật Thống Kê Về Tương Quan Giữa Các Phiên",
    subtitle:
      "Khảo cứu 5 chiến thuật không dùng chỉ báo (Donchian/Turtle 20N, Turtle Soup & Wyckoff Spring, ORB của Toby Crabel, S/R Flip và Session Liquidity) kết hợp kiểm chứng thực nghiệm trên 2.022 ngày H1 XAUUSD (2018–2026), BTCUSD, EURUSD, USDJPY & GBPUSD: hướng đi giữa các phiên gần như bằng 0 (r = -0,019), biên độ truyền dẫn cực mạnh (r = 0,615), và sự thật phía sau kịch bản Á nén vs Á rộng cùng Judas Sweep đầu phiên London.",
    excerpt:
      "Giải phẫu 5 chiến thuật không chỉ báo dựa trên OHLC, đỉnh đáy lịch sử và đồng hồ phiên, kèm kiểm chứng định lượng trực tiếp trên dữ liệu SQLite trả lời câu hỏi: phiên trước phản ứng ra sao thì phiên sau chạy thế nào?",
    category: "trading-craft",
    categoryName: "Nghiên cứu Chiến thuật · Không chỉ báo & Phiên",
    themeColor: "emerald",
    readTime: "22 phút đọc",
    date: "10 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Vi cấu trúc Thị trường & Hệ thống Giao dịch",
    },
    coverImage: "/images/blog/chien-thuat-khong-chi-bao-va-tuong-quan-phien-2026/cover.jpg",
    featured: false,
    tags: [
      "Không chỉ báo",
      "Price Action",
      "Tương quan Phiên",
      "Donchian Breakout",
      "Turtle Soup",
      "Opening Range Breakout",
      "Judas Swing",
      "Volatility Spillover",
      "XAUUSD",
      "BTCUSD",
    ],
    stats: [
      { label: "Hướng Á→Âu / Âu→Mỹ (XAU)", value: "r = -0,019 / +0,021 (~50,3%)" },
      { label: "Biên độ Á→Âu / Mỹ→Á (XAU)", value: "r = 0,615 (t=35,0) / 0,577" },
      { label: "Á rộng + Lon phá vs Á nén", value: "56,5% (+13,76 bps) vs 49,2%" },
    ],
  },
  {
    slug: "nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026",
    title: "Từ Kháng Cự – Hỗ Trợ, Price Action Đến Smart Money Concepts (SMC): Nghiên Cứu Vi Mô Sổ Lệnh, Kiểm Chứng Thực Nghiệm & Khung Hợp Nhất",
    subtitle:
      "Phân tích vi cấu trúc sổ lệnh (Osler 2003, Kavajecz & Odders-White 2004, Lo–Mamaysky–Wang 2000) kết hợp backtest no-lookahead trên XAUUSD, EURUSD, GBPUSD và BTCUSD (5.000–5.500 nến M15/H1): so sánh S/R Breakout Retest (+0,45R Limit CE + Killzone), PA Trend Pullback (-0,07R đến -0,18R), SMC Sweep thiếu POI (-0,52R) và chuỗi SMC 'A' (+0,19R), kèm phòng thí nghiệm chẩn đoán và phễu hợp nhất 4 tầng.",
    excerpt:
      "Nghiên cứu đối chiếu toàn diện ba trường phái Support & Resistance, Price Action và Smart Money Concepts (SMC): cơ chế sổ lệnh giải thích cả hiệu ứng bouncing lẫn stop-run quét thanh khoản, dữ liệu thực nghiệm trên 4 tài sản cho thấy vì sao từng trường phái gãy khi đứng một mình, và cách ghép thành phễu 4 tầng giảm hơn nửa Max Drawdown.",
    category: "trading-craft",
    categoryName: "Nghiên cứu Chiến thuật · S/R · PA · SMC",
    themeColor: "indigo",
    readTime: "24 phút đọc",
    date: "6 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Vi cấu trúc Thị trường & Hệ thống Giao dịch",
    },
    coverImage: "/images/blog/nghien-cuu-chien-thuat-support-resistance-price-action-smc-2026/cover.jpg",
    featured: true,
    tags: [
      "Support Resistance",
      "Price Action",
      "SMC",
      "Order Book Microstructure",
      "Liquidity Sweep",
      "Breakout Retest",
      "Expectancy",
      "XAUUSD",
      "ICT Killzones",
      "Backtest",
    ],
    stats: [
      { label: "S/R Breakout + Limit CE + KZ", value: "+0,45R · PF 1,82 (XAUUSD)" },
      { label: "SMC Sweep thiếu POI vs Chuỗi A", value: "-0,52R vs +0,19R (XAUUSD)" },
      { label: "Giảm Max Drawdown XAUUSD", value: "13,13% -> 5,58% (Limit CE + KZ)" },
    ],
  },
  {
    slug: "cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so",
    title: "Cẩm nang Price Action 2026: Đọc giá, chờ đúng lúc, vào lệnh có số — Giải phẫu nến ATR, Chuỗi SMC 'A', Toán học R:R & Bảng điểm A+ 9 điểm",
    subtitle:
      "Tổng hợp và kiểm toán toàn bộ 14 chương Cẩm nang Price Action 2026: bằng chứng học thuật (Lo-Mamaysky-Wang & Carol Osler), giải phẫu nến theo ATR, phân cấp BOS/CHoCH/MSS, Dealing Range & OTE, bộ PD Array, đồng hồ Killzone mùa đông EST vs EDT, 6 setup cốt lõi, đệm Bid/Ask, toán học chuỗi thua 100 lệnh, hiểm họa DCA ngược và máy tính Lot XAUUSD tương tác.",
    excerpt:
      "Cẩm nang thực chiến Price Action thuần túy (Gate 6) cập nhật 12/2026: cách đọc bối cảnh cấu trúc trước khi tìm nến, quy tắc phá cấu trúc 2 điều kiện bắt buộc, bộ lọc 6 setup & 3 model vào lệnh, công thức làm tròn lot XAUUSD, phân biệt Bảng điểm 9.2 (7/9 vs 8/9) với Checklist 9 câu Hard Veto, cùng 2 kịch bản XAUUSD và quy trình kiểm chứng 100 lệnh.",
    category: "trading-craft",
    categoryName: "Cẩm nang Thực chiến · Price Action 2026",
    themeColor: "amber",
    readTime: "26 phút đọc",
    date: "5 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Price Action & Quản trị Rủi ro",
    },
    coverImage: "/images/blog/cam-nang-price-action-2026-doc-gia-cho-dung-luc-vao-lenh-co-so/cover.jpg",
    featured: true,
    tags: [
      "Price Action",
      "SMC",
      "ICT Killzones",
      "XAUUSD",
      "Quản trị vốn",
      "R:R 2:1",
      "Order Block",
      "FVG CE 50%",
      "A+ Scorecard",
      "SOP Giao dịch",
    ],
    stats: [
      { label: "Chuẩn lọc R:R & Điểm", value: "R:R >= 2,0 · >= 7/9 (máy 8/9)" },
      { label: "Rủi ro & Nhịp phiên", value: "0,25%–0,50% · 1–3 lệnh/ngày" },
      { label: "Bộ khung thực thi", value: "6 Setups · 3 Models · 100+ mẫu" },
    ],
  },
  {
    slug: "tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026",
    title: "Ít Đường Kẻ Hơn, Đọc Giá Rõ Hơn: Nghiên Cứu Tinh Giản Bộ Chỉ Báo & Đơn Giản Hóa Cách Đọc Thị Trường",
    subtitle:
      "Giải phẫu nguyên nhân bộ 9 chỉ báo biểu đồ (mặc định bật 6/9 lớp và smc_pro 8/9 lớp) gây tê liệt não bộ: trùng lặp ngữ nghĩa PDH/PDL–Pivot–Liquidity, bão hòa kênh thị giác, giới hạn 4 khối trí nhớ làm việc (Cowan, 2001), định luật Hick–Hyman và nghiên cứu Barber–Odean. Kèm bảng phán quyết 9 chỉ báo, bộ đo tải nhận thức tương tác và lộ trình đọc thị trường 60 giây.",
    excerpt:
      "Vì sao càng bật nhiều chỉ báo càng khó ra quyết định? Bài nghiên cứu kiểm toán toàn bộ 9 công tắc chỉ báo trên Charterm, chỉ ra 3 điểm trùng lặp lớn nhất và đề xuất 3 cấu hình tối giản (0–2 lớp) cùng quy trình đọc biểu đồ trong 60 giây.",
    category: "trading-craft",
    categoryName: "Nghiên cứu & Tinh giản · Cognitive Load",
    themeColor: "emerald",
    readTime: "18 phút đọc",
    date: "5 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Tâm lý & Thiết kế Hệ thống Đọc Giá",
    },
    coverImage: "/images/blog/tinh-gian-chi-bao-don-gian-hoa-doc-thi-truong-2026/cover.jpg",
    featured: true,
    tags: [
      "Tinh giản Chỉ báo",
      "Price Action",
      "Tâm lý Giao dịch",
      "Cognitive Load",
      "Hick-Hyman",
      "Nến Trơn",
      "Liquidity",
      "HTF Levels",
      "Đọc Thị Trường",
      "Progressive Disclosure",
    ],
    stats: [
      { label: "Từ quá tải -> Tinh gọn", value: "6–8/9 lớp -> 0–2 lớp" },
      { label: "Ngưỡng trí nhớ (Cowan)", value: "<= 4 khối thông tin" },
      { label: "Nhịp đọc trước phiên", value: "60 giây · 3 câu hỏi" },
    ],
  },
  {
    slug: "ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets",
    title: "Bản đồ 4 Quỹ Prop Firm 2026 (FTMO, The5ers, Goat Funded Trader, E8 Markets): Kiểm chứng Luật Drawdown, Đồng hồ Reset VN & Rủi ro Đối tác",
    subtitle:
      "Kiểm toán chéo 32 gói sản phẩm từ dữ liệu gốc 10/2026 sang trạng thái mùa đông 05/12/2026: giải mã công thức sàn ngày max(Balance, Equity) của The5ers & GFT so với khoản $ cố định của FTMO & E8, cập nhật cap lãi $4.000/ngày + Instant Daily trên GFT, bổ sung E8 Classic (v.2) & hạn mức KYC Việt Nam $200K, đồng hồ reset 05:00/06:00 VN và hồ sơ Trustpilot thực tế.",
    excerpt:
      "Bản đồ so sánh và kiểm toán độc lập 4 quỹ prop firm lớn (Goat Funded Trader, FTMO, The5ers, E8 Markets) cập nhật 05/12/2026: phân tích 4 kiểu sàn tổng, 2 họ công thức sàn ngày, gói mới GFT Instant Daily & E8 Classic (v.2), bộ mô phỏng tính đệm lỗ thực qua giờ reset Việt Nam, giải quyết 8 mâu thuẫn từng bỏ ngỏ và đối chiếu điểm Trustpilot 12/2026.",
    category: "prop-firms",
    categoryName: "Nghiên cứu Quỹ Prop · Đối chiếu 4 Quỹ",
    themeColor: "indigo",
    readTime: "28 phút đọc",
    date: "5 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/ban-do-4-quy-prop-firm-2026-gft-ftmo-the5ers-e8-markets/cover.jpg",
    featured: true,
    tags: [
      "Prop Firm",
      "FTMO",
      "The5ers",
      "Goat Funded Trader",
      "E8 Markets",
      "Drawdown",
      "SimFi",
      "Trustpilot",
      "Giờ Reset VN",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Phạm vi kiểm toán", value: "4 Quỹ · 32 Gói (10–12/2026)" },
      { label: "Reset VN (Mùa đông)", value: "05:00 (GFT/5ers/E8) · 06:00 (FTMO)" },
      { label: "Trustpilot 12/2026", value: "FTMO 4,8 · 5ers 4,8 · GFT 3,5 · E8 Flagged" },
    ],
  },
  {
    slug: "chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026",
    title: "Chọn Quỹ Prop Firm Vừa Túi Tiền & Kiếm 'Rau Dưa' 2026: Kiểm chứng FAQ 17 Quỹ (12 CFD + 5 Crypto), Top Gói Theo Ngân Sách & Lộ Trình Giữ Tài Khoản",
    subtitle:
      "Phân tích thực dụng từ FAQ chính thức của 17 quỹ Prop Firm (The5ers, FTMO, Maven Trading, Breakout Prop, Propr, HyroTrader, Hola Prime, E8 Markets, IQ Capital, The Trading Pit, CFT, MFF, UZO, Next Level Funded, Funding Traders, Equity Edge, Vest Markets): công thức Chi phí / $100 Drawdown thực, bộ lọc chọn gói tương tác và danh sách 6 quỹ cần tránh khi vốn mỏng.",
    excerpt:
      "Cẩm nang chọn quỹ Prop Firm vừa túi tiền cho trader muốn kiếm dòng tiền phụ ('rau dưa') ổn định cuối năm 2026: đối chiếu FAQ 12 quỹ CFD và 5 quỹ Crypto, vạch trần bẫy giá rẻ $9,90–$20, đề xuất Top gói theo 3 tầng ngân sách ($22–$250), lộ trình 'lấy mỡ nó rán nó' từ $5K lên $10K–$25K và bộ lọc tương tác tính rủi ro 0,5%/lệnh.",
    category: "prop-firms",
    categoryName: "Cẩm nang Chọn Quỹ · 17 Prop Firms",
    themeColor: "emerald",
    readTime: "24 phút đọc",
    date: "4 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Quản trị Rủi ro",
    },
    coverImage: "/images/blog/chon-quy-prop-firm-vua-tui-tien-kiem-rau-dua-2026/cover.jpg",
    featured: false,
    tags: [
      "Prop Firm",
      "The5ers",
      "FTMO",
      "Maven Trading",
      "Breakout Prop",
      "Propr",
      "HyroTrader",
      "Quỹ Giá Rẻ",
      "Kiếm Rau Dưa",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Phạm vi rà soát FAQ", value: "17 Quỹ · 12 CFD + 5 Crypto" },
      { label: "Điểm ngọt ngân sách", value: "$35–$89 · Cỡ $5K–$10K Static" },
      { label: "Mục tiêu rau dưa", value: "3%–5%/tháng · Rủi ro 0,5%/lệnh" },
    ],
  },
  {
    slug: "hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026",
    title: "Giải mã Hypernova (hypernova.xyz): Quỹ Perps On-Chain trên Arbitrum, Rulebook v1.6, Số liệu Thực & Cơ chế Payout 6 Giây",
    subtitle:
      "Nghiên cứu kiểm toán trực tiếp từ Rulebook v1.6 (28/11/2026), biểu phí mới 04/12/2026 và dữ liệu on-chain trực tiếp trên hypernova.xyz/stats: pháp nhân Hypernova Systems (Cayman), vòng $3M Pre-Seed (Lemniscap), giải phẫu $4,33M payout & $638,1K dự trữ, nghịch lý tuổi thọ 0,2 ngày ở gói Tight Risk, 4 hạng rủi ro Static Drawdown, Nova Score giảm tới 80% phí thi và 9 điều khoản cấm vĩnh viễn.",
    excerpt:
      "Báo cáo nghiên cứu toàn diện quỹ Hypernova (hypernova.xyz) cập nhật 04/12/2026: kiến trúc 3 tầng Hyperliquid – Risk Engine – Arbitrum Smart Contracts, phễu thực tế 14.122 trader & $4,33M payout tốc độ 6,2 giây, biểu phí 4 hạng Tight/Low/Medium/High, bộ mô phỏng gói thi + add-on 90/10, 108 thị trường 24/7, Nova Score giảm giá ví Hyperliquid và đối chiếu trực tiếp với Propr.",
    category: "prop-firms",
    categoryName: "Nghiên cứu Quỹ Prop · Hypernova",
    themeColor: "indigo",
    readTime: "25 phút đọc",
    date: "4 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/hypernova-onchain-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    sourceUrl: "https://hypernova.xyz/docs/rulebook",
    featured: false,
    tags: [
      "Hypernova",
      "Prop Firm",
      "Hyperliquid",
      "Arbitrum",
      "On-Chain Payout",
      "Static Drawdown",
      "Nova Score",
      "Perpetual Futures",
      "Rulebook v1.6",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Payout & Tốc độ", value: "$4,33M · 6,2s Arbitrum" },
      { label: "Dự trữ & Quy mô", value: "$638,1K USDC · $9,57M AuM" },
      { label: "Cơ chế & Chia lời", value: "1-Step Static · 80%–90%" },
    ],
  },
  {
    slug: "equity-edge-prop-firm-luat-so-lieu-va-co-che-2026",
    title: "Giải mã Equity Edge (equityedge.io): Ma trận 7 mô hình, bộ luật Trailing–Consistency 15% & Kiểm chứng độc lập 2026",
    subtitle:
      "Nghiên cứu kiểm toán trực tiếp từ bộ luật gốc trên equityedge.io và dữ liệu cộng đồng 12/2026: pháp nhân Equity Edge Ltd (Saint Lucia #2025-00306), phân tích định lượng 7 gói Legacy/Swift/Flagship/Instant, bẫy Trailing Drawdown theo Equity, Consistency 15%, luật tin ±2p/±5p/±8p, thời lượng > 2 phút, Scaling Plan VIP $2M và bộ mô phỏng Payout tương tác.",
    excerpt:
      "Báo cáo nghiên cứu toàn diện quỹ Equity Edge (equityedge.io) cập nhật 12/2026: hồ sơ pháp lý Saint Lucia, bảng phí & hoa hồng $3/$6/lot, so sánh 7 mô hình cấp vốn (chỉ ra vì sao 2-Step Flagship Static 10% tối ưu nhất), bộ mô phỏng tương tác Trailing Drawdown & Consistency 15%, 9 điều khoản sống còn, bản đồ đòn bẩy 1:100 và kiểm chứng Trustpilot / PropFirmMatch.",
    category: "prop-firms",
    categoryName: "Nghiên cứu Quỹ Prop · Equity Edge",
    themeColor: "emerald",
    readTime: "24 phút đọc",
    date: "4 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/equity-edge-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    sourceUrl: "https://equityedge.io/trading-rules/trading-rules-and-guidelines",
    featured: false,
    tags: [
      "Equity Edge",
      "Prop Firm",
      "2-Step Flagship",
      "Instant Account",
      "Trailing Drawdown",
      "Consistency 15%",
      "News Trading",
      "Scaling Plan",
      "Trader Việt Nam",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Quy mô tự công bố", value: "$1M+ Payout · 280K+ Trader" },
      { label: "Cấu trúc & Trần vốn", value: "7 Mô hình · $200K + $300K" },
      { label: "Split & Thanh toán", value: "80%–90% · 14 ngày / 48h" },
    ],
  },
  {
    slug: "e8-markets-prop-firm-luat-so-lieu-va-co-che-2026",
    title: "Giải mã E8 Markets (help.e8markets.com): Toàn bộ luật 5 gói SimFi™ 1-Phase, cơ chế Drawdown–Buffer, số liệu 12/2026 & Bẫy cho Trader Việt",
    subtitle:
      "Nghiên cứu kiểm toán trực tiếp từ 18 tài liệu gốc trên help.e8markets.com/en/ và hồ sơ Trustpilot 04/12/2026: giải phẫu E8 One, E8 Pro, E8 Classic (v.2), E8 Signature & E8 Zero, cơ chế khóa sàn sau Payout 1, cửa sổ tin tức ±5 phút, trần $200.000 và lệnh cấm Futures đối với KYC Việt Nam.",
    excerpt:
      "Bản phân tích toàn diện quỹ E8 Markets (tiền thân E8 Funding, thành lập 2021 tại Dallas): đối chiếu thông số 5 dòng tài khoản 1-Phase SimFi™, biểu phí gốc $29–$2.598, 4 biến thể Drawdown, công thức 40%/35% Best Day, cơ chế giữ 50% Buffer + Cap 2%/ngày của E8 Pro, thống kê chi trả $76,7M+ (11h–24h), cảnh báo Trustpilot đang bị ẩn điểm và bộ mô phỏng Payout tương tác.",
    category: "prop-firms",
    categoryName: "Nghiên cứu Quỹ Prop · E8 Markets",
    themeColor: "blue",
    readTime: "26 phút đọc",
    date: "4 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/e8-markets-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    sourceUrl: "https://help.e8markets.com/en/",
    featured: false,
    tags: [
      "E8 Markets",
      "Prop Firm",
      "SimFi",
      "E8 One",
      "E8 Pro",
      "E8 Classic",
      "E8 Signature",
      "Dynamic Drawdown",
      "Best Day Rule",
      "Trader Việt Nam",
    ],
    stats: [
      { label: "Tổng chi trả công bố", value: "$76,7M+ · 22.606 payouts" },
      { label: "Trung vị duyệt / về ví", value: "11h duyệt · 24h (Rise/WM)" },
      { label: "Hạn mức KYC Việt Nam", value: "E8 One $200K · Cấm Futures" },
    ],
  },
  {
    slug: "hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te",
    title: "Học lại căn bản giao dịch Vàng (XAUUSD) từ con số 0: Cứu tâm lý, đọc nến trên dữ liệu thực, 3 Setup chuẩn và bộ 6 Template chỉ báo",
    subtitle:
      "Cẩm nang cấp cứu tinh thần cho trader đang bị Vàng hành hạ: mổ xẻ vì sao biên độ thực $107,99/ngày năm 2026 nghiền nát thói quen SL cũ, hướng dẫn đọc cấu trúc trực tiếp trên 3 biểu đồ nến XAUUSD M15 thực tế (26/11, 02/12 và 03/12/2026), giải phẫu 3 bộ Setup + 6 Template chỉ báo Charterm và máy tính Lot sống còn.",
    excerpt:
      "Bài hướng dẫn thực chiến từ gốc rễ cho người đang bị XAUUSD quay cuồng: giải mã cơ chế biến động $107,99/ngày từ dữ liệu thật, sửa 4 thói quen khiến bạn liên tục dính SL 2 đầu, học trực tiếp trên 3 chart nến XAUUSD M15 thực tế (Thuận Sóng 03/12, Săn Sweep 02/12, Biên VWAP 26/11) với nút chuyển Template chỉ báo ngay trên biểu đồ và phác đồ 14 ngày hồi phục kỷ luật.",
    category: "trading-craft",
    categoryName: "Cẩm nang Thực chiến · XAUUSD",
    themeColor: "amber",
    readTime: "24 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Hướng dẫn Thực chiến · Vàng XAUUSD & Price Action",
    },
    coverImage: "/images/blog/hoc-lai-can-ban-giao-dich-vang-xauusd-tren-chart-thuc-te/cover.jpg",
    featured: false,
    tags: [
      "XAUUSD",
      "Vàng",
      "Căn bản giao dịch",
      "Price Action",
      "Tâm lý giao dịch",
      "EMA 89",
      "Anchored VWAP",
      "Liquidity Sweep",
      "Order Block",
      "Template chỉ báo",
    ],
    stats: [
      { label: "Biên độ D1 thực (20N)", value: "$107,99/ngày (M15: $9,13)" },
      { label: "Dữ liệu thực chiến", value: "3 chart thật 26/11 · 02/12 · 03/12" },
      { label: "Hệ thống thực thi", value: "3 Setup × 6 Template Charterm" },
    ],
  },
  {
    slug: "huong-dan-su-dung-va-ket-hop-chi-bao-charterm",
    title: "Bản đồ 9 chỉ báo & Nghệ thuật Hợp lưu: Hướng dẫn minh họa cách kết hợp để kiếm tiền bền vững",
    subtitle:
      "Từ nguyên lý Hợp lưu Trực giao (Xu hướng × Vị trí × Dòng tiền × Thời điểm) đến 3 bộ combo thực chiến và 6 Preset biểu đồ mới trên Charterm với MTF Dashboard, EMA 89, Anchored VWAP ±1.5σ, Fibonacci Pivot, Order Blocks 50% MT, Liquidity Sweeps và ICT Killzones.",
    excerpt:
      "Hướng dẫn minh họa toàn diện cách sử dụng 9 chỉ báo và 6 Preset trên Charterm: tránh bẫy đa cộng tuyến khi ghép chỉ báo, thực hành tương tác trên biểu đồ XAU/USD M15 (Entry 2638.50 · R:R 1:3,0), 3 công thức kết hợp kiếm tiền theo từng trạng thái thị trường, toán học Expectancy và bộ chấm điểm A+ 9 điểm.",
    category: "trading-craft",
    categoryName: "Chỉ báo & Chiến lược Hợp lưu",
    themeColor: "emerald",
    readTime: "20 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Strategy Desk",
      avatar: "CS",
      role: "Nghiên cứu Hệ thống Chỉ báo & Price Action",
    },
    coverImage: "/images/blog/huong-dan-su-dung-va-ket-hop-chi-bao-charterm/cover.jpg",
    featured: false,
    tags: [
      "Chỉ báo kỹ thuật",
      "Hợp lưu trực giao",
      "EMA 89",
      "Anchored VWAP",
      "Order Blocks",
      "Liquidity Sweep",
      "Fibonacci Pivot",
      "ICT Killzones",
      "A+ Scorecard",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Kiến trúc chỉ báo", value: "9 chỉ báo · 4 lớp trực giao" },
      { label: "Chuẩn lọc kèo", value: "A+ >= 7/9 · R:R >= 2.0:1" },
      { label: "Số bộ chiến lược", value: "3 Combo · 6 Presets" },
    ],
  },
  {
    slug: "giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy",
    title: "Giải phẫu 114 lệnh MT5 XAUUSD: 6 lỗi đắt giá và 7 lời khuyên trên hành trình giao dịch quỹ",
    subtitle:
      "Kiểm toán toàn bộ lịch sử thực chiến tài khoản Goat Funded Phase 1 ($10.000 · Login 476790922 · cập nhật 03/12/2026): hệ thống gốc đã đậu quỹ ở lệnh #74, nhưng thuế can thiệp tay (-$441,04), 9 ngày overtrading (-$685,79) và chuỗi 10 lệnh thua liên tiếp (-$409,04) đã kéo số dư từ $10.747 về $10.312,82.",
    excerpt:
      "Phân tích dữ liệu MT5 thực tế trên 114 lệnh XAUUSD.X (15/10 – 02/12/2026): từ kỷ luật khối lượng 0,04 lot và R:R 1:3 tới 6 lỗ hổng hành vi — vách đá 5+ lệnh/ngày (-$685,79), bất đối xứng 4,2 lần khi đóng tay sớm (-$1.036,04), bắt đáy ngược sóng (-$241,11), hai hố đen khung giờ H06–07 & H15–16 (-$729,59) và chuỗi 10 thua liên tiếp sau cú trượt $10.800,30.",
    category: "trading-craft",
    categoryName: "Tâm lý & Kỷ luật Quỹ",
    themeColor: "amber",
    readTime: "18 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Trade Forensics",
      avatar: "TF",
      role: "Kiểm toán Nhật ký MT5 & Quản trị Rủi ro Quỹ",
    },
    coverImage: "/images/blog/giai-phau-111-lenh-mt5-xauusd-hanh-trinh-giao-dich-quy/cover.jpg",
    featured: false,
    tags: [
      "MT5 Audit",
      "XAUUSD",
      "Prop Firm",
      "Goat Funded",
      "Shadow Counterfactual",
      "Overtrading",
      "Tâm lý giao dịch",
      "Early Exit",
      "Quản trị rủi ro",
      "Set and Forget",
    ],
    stats: [
      { label: "Thực tế vs. Shadow", value: "+$312,82 vs. +$753,86" },
      { label: "Thuế can thiệp tay", value: "-$441,04 (10 EarlyExit)" },
      { label: "Max DD & Chuỗi thua", value: "4,04% · 10 thua (-$409,04)" },
    ],
  },
  {
    slug: "huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k",
    title: "Hướng dẫn giao dịch Futures cho Trader quen CFD XAUUSD: Lộ trình chuyển từ GFT 2-Step GOAT sang TradersYard 25K 1-Step",
    subtitle:
      "Cẩm nang thực hành đổi hệ quy chiếu từ Lot XAUUSD sang hợp đồng CME MGC/GC: giải phẫu Tick Size, độ vênh Basis Spot–Futures, lịch đáo hạn Rollover, sổ lệnh tập trung COMEX, bộ quy đổi khối lượng tự động dưới trần $750 EoD và lộ trình 30 ngày kiểm chứng tài khoản $49.",
    excerpt:
      "Hướng dẫn từng bước cho trader quen đánh CFD XAUUSD muốn chuyển sang giao dịch CME Futures trên quỹ TradersYard $25K 1-Step ($49) từ GFT 2-Step GOAT: cách tính Tick/Point cho MGC và GC, xử lý Basis & Rollover (G/J/M/Q/V/Z), đồng hồ phiên CME theo giờ Việt Nam, bài toán $750 EoD Trailing vs. $2.500 Static + Goat Guard, cách đặt lệnh Bracket/OCO trên WebTrader và lộ trình chuyển dịch 30 ngày không sốc luật.",
    category: "prop-firms",
    categoryName: "Hướng dẫn Thực chiến · CME Futures",
    themeColor: "amber",
    readTime: "26 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Hướng dẫn Thực chiến · CME Futures & Quỹ Prop",
    },
    coverImage: "/images/blog/huong-dan-giao-dich-futures-tu-cfd-xauusd-sang-tradersyard-25k/cover.jpg",
    sourceUrl: "https://www.cmegroup.com/markets/metals/precious/e-micro-gold.contractSpecs.html",
    featured: false,
    tags: [
      "CME Futures",
      "MGC",
      "GC",
      "XAUUSD",
      "TradersYard 25K",
      "GFT 2-Step GOAT",
      "EoD Trailing",
      "Order Book",
      "Rollover",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Quy đổi Vàng cốt lõi", value: "1 MGC = 0,10 lot · 1 GC = 1,00 lot" },
      { label: "Phí $25K & Max DD", value: "$49 ($750 EoD) vs. $79–$158 ($2.500)" },
      { label: "Cửa sổ sống còn (VN)", value: "Đóng trước 04:55 · Cấm tin -10/+5p" },
    ],
  },
  {
    slug: "tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd",
    title: "Giải mã TradersYard (tradersyard.com): Quỹ 100% Futures, bộ luật Standard/Premium 2026 và khác biệt cốt lõi với CFD",
    subtitle:
      "Nghiên cứu pháp nhân TradersYard GmbH (Vienna), cú chuyển trục bỏ hẳn FX/CFD sau 30/09/2026, giấy phép dữ liệu CME $117.120/năm, số liệu ví on-chain $65.209, toàn bộ quy tắc EoD Trailing 0% – Consistency – Move to Live và đối chiếu định lượng với quỹ CFD.",
    excerpt:
      "Bản phân tích toàn diện quỹ TradersYard (tradersyard.com): hồ sơ công ty tại Áo & hậu thuẫn Andromeda Capital Partners, dữ liệu thanh toán on-chain và cảnh báo Trustpilot, bảng thông số 8 gói Standard/Premium ($49–$699, 0% Daily DD), bẫy cộng dồn Consistency, cơ chế rút 50% Carry-Forward, lộ trình Move to Live $12.750 và giải đáp chi tiết quỹ Futures khác gì quỹ CFD.",
    category: "prop-firms",
    categoryName: "Hạ tầng Quỹ & CME Futures",
    themeColor: "emerald",
    readTime: "24 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/tradersyard-futures-prop-firm-luat-so-lieu-va-so-sanh-cfd/cover.jpg",
    sourceUrl: "https://tradersyard.com/rules",
    featured: false,
    tags: [
      "TradersYard",
      "Futures Prop Firm",
      "CME Group",
      "EoD Trailing Drawdown",
      "CFD vs Futures",
      "Consistency Rule",
      "Move to Live",
      "Quản trị rủi ro",
      "Carry-Forward",
      "Prop Firm Việt Nam",
    ],
    stats: [
      { label: "Giấy phép CME", value: "$117.120/năm · 66 hợp đồng" },
      { label: "Cấu trúc & Drawdown", value: "1-Step · 0% Daily · EoD 3–4%" },
      { label: "Payout On-Chain (30N)", value: "$65.209 · 39 lệnh · 8,5/10" },
    ],
  },
  {
    slug: "so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k",
    title: "So sánh GFT (Goat Funded Trader) vs. TradersYard: Cách giao dịch khác nhau ra sao trên cùng 1 tài khoản $25.000?",
    subtitle:
      "Đặt cạnh nhau 4 gói $25K (GFT 2-Step GOAT, 1-Step vs. TradersYard Standard, Premium): sức chịu lỗ thực $2.500 Static vs. $750 EoD, bẫy Goat Guard -$500, đòn bẩy giảm 50% trên Funded, luật giữ lệnh 120s vs. 10s, bộ mô phỏng vào lệnh XAU/MGC – MNQ và dòng tiền payout 3 chu kỳ.",
    excerpt:
      "Phân tích thực chiến sự khác biệt khi cầm cùng một tài khoản $25.000 tại GFT (CFD đa nền tảng) và TradersYard (100% CME Futures): từ cách chia lot XAUUSD/NAS100 sang Micros MGC/MNQ, đòn bẩy Funded, ngưỡng Goat Guard 2%, quy tắc đánh tin và qua đêm, tới tổng tiền rút qua 3 chu kỳ ($3.600 vs. $2.565–$2.961 + xét Move to Live).",
    category: "prop-firms",
    categoryName: "So sánh Quỹ Prop · $25K",
    themeColor: "amber",
    readTime: "22 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/so-sanh-gft-goat-funded-trader-va-tradersyard-tai-khoan-25k/cover.jpg",
    sourceUrl: "https://help.goatfundedtrader.com/en/articles/13575348-2-step-goat-model",
    featured: false,
    tags: [
      "GFT",
      "Goat Funded Trader",
      "TradersYard",
      "Tài khoản 25K",
      "Goat Guard",
      "CFD vs Futures",
      "XAUUSD vs MGC",
      "Quản trị rủi ro",
      "EoD Trailing",
      "Prop Firm",
    ],
    stats: [
      { label: "Max DD thực ($25K)", value: "$2.500 Static vs. $750 EoD" },
      { label: "Payout On-Chain (30N)", value: "$1,16M (94) vs. $65,2K (74)" },
      { label: "Khác biệt cốt lõi", value: "Goat Guard 2% vs. 0% Daily" },
    ],
  },
  {
    slug: "iq-capital-prop-firm-luat-so-lieu-va-co-che-2026",
    title: "Giải mã IQ Capital (iqcapital.io): Hệ sinh thái Crypto–CFD–Futures, bộ luật Core/Flex/Rapid 2026 và những cái bẫy chữ nhỏ",
    subtitle:
      "Nghiên cứu pháp nhân BEYOND IQ CAPITAL Ltd. (Saint Lucia) – luật UAE (Dubai), nhà sáng lập Christoph Radecker, kiểm toán Trustpilot 4,7/5 (697 đánh giá), giải phẫu 4 dòng gói Core/Flex/Rapid/Instant, cơ chế EoD khóa sàn sau payout đầu, Max Position Loss 0,5% (3 Strikes), biểu phí MT5 vs. Volumetrica và lộ trình vốn thật IQ Elite.",
    excerpt:
      "Bản phân tích toàn diện quỹ IQ Capital (iqcapital.io) cập nhật 12/2026: hồ sơ pháp lý & mâu thuẫn số liệu, bộ mô phỏng chi phí thực (gồm Activation Fee $129–$999), cơ chế EoD Trailing & Max Position Loss 0,5%, luật Consistency 30%, Scalping 15 giây, 8-Day Inactivity, bảng hoa hồng Volumetrica vs. MT5, lộ trình IQ Elite và chiến thuật tối ưu cho trader Việt Nam.",
    category: "prop-firms",
    categoryName: "Nghiên cứu Quỹ Prop · Đa tài sản",
    themeColor: "blue",
    readTime: "24 phút đọc",
    date: "3 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/iq-capital-prop-firm-luat-so-lieu-va-co-che-2026/cover.jpg",
    sourceUrl: "https://www.iqcapital.io/general-rules",
    featured: false,
    tags: [
      "IQ Capital",
      "Prop Firm",
      "Crypto Prop Firm",
      "Futures Prop Firm",
      "EoD Trailing Drawdown",
      "Max Position Loss",
      "Consistency Rule",
      "IQ Elite",
      "Volumetrica",
      "Quản trị rủi ro",
    ],
    stats: [
      { label: "Quy mô công bố", value: "20.000+ Trader · $5,5M+ Payout" },
      { label: "Trustpilot (697)", value: "4,7/5 (89% 5 sao · 12% reply)" },
      { label: "Split & Đệm rủi ro", value: "90/10 phẳng · EoD khóa vốn gốc" },
    ],
  },
  {
    slug: "propr-hyperliquid-prop-firm-luat-va-so-lieu",
    title: "Giải mã Propr (propr.xyz): Quỹ Perps trên Hyperliquid, bộ luật v1.0.5 và dữ liệu onchain 2026",
    subtitle:
      "Nghiên cứu chuyên sâu từ Official Rulebook 24 mục và dữ liệu thời gian thực trên Transparency Dashboard: $7,02M doanh thu, $4,58M chi trả USDC, tỷ lệ đậu 14,05%, tuổi thọ trung vị 1,32 ngày và cẩm nang sống sót trước hai sàn Equity.",
    excerpt:
      "Bản phân tích toàn diện quỹ cấp vốn Propr trên hạ tầng Hyperliquid: bảng phí 5 gói Challenge (từ $25 đến gói 1-Step Max 40x Nasdaq/S&P 500), công thức Max Daily Loss v1.0.5, đối chiếu Static vs. Trailing HWM Drawdown, cơ chế Full Profit Sweep khi rút tiền USDC 80%, tỷ trọng thực thi 97,7% B-Book / 2,3% A-Book và 12 ranh giới đỏ Anti-Farming.",
    category: "prop-firms",
    categoryName: "Hạ tầng Quỹ & Perps Onchain",
    themeColor: "emerald",
    readTime: "22 phút đọc",
    date: "2 Tháng 12, 2026",
    author: {
      name: "Charterm Research Desk",
      avatar: "CR",
      role: "Nghiên cứu Quỹ Prop & Cấu trúc Thị trường",
    },
    coverImage: "/images/blog/propr-hyperliquid-prop-firm-luat-va-so-lieu/cover.jpg",
    sourceUrl: "https://www.propr.xyz/rules",
    featured: false,
    tags: [
      "Propr",
      "Prop Firm",
      "Hyperliquid",
      "Perpetual Futures",
      "Quản trị rủi ro",
      "Drawdown",
      "USDC Payout",
      "A-Book B-Book",
      "1-Step Max",
      "Onchain Transparency",
    ],
    stats: [
      { label: "Chi trả onchain", value: "$4,58M USDC · 8.155 lệnh" },
      { label: "Tỷ lệ đậu trả phí", value: "14,05% · Trung vị 1,32 ngày" },
      { label: "Phiên bản luật", value: "Rulebook v1.0.5 · 24 mục" },
    ],
  },
  {
    slug: "ba-tang-mien-tru-bo-luat-hinh-su-2026",
    title: "Ba tầng miễn trừ: Một bộ máy tự bảo hiểm trong Bộ luật Hình sự 2026",
    subtitle:
      "Tám tháng, bốn văn bản, một cấu trúc: người trong guồng máy được luật che trước, người ngoài guồng máy bị siết sau — giải phẫu gói hình sự 2026, Điều 26a, Nghị quyết 37/2026/QH16 và gói đãi ngộ lực lượng vũ trang",
    excerpt:
      "Bản đọc thẳng Bộ luật Hình sự (sửa đổi) 2026 và gói văn bản đi kèm: cơ chế loại trừ trách nhiệm hình sự (Điều 26a dự thảo), hành lang tạm hoãn 2+1 năm và hồi tố Nghị quyết 37/2026/QH16, miễn kỷ luật Đảng – Nhà nước theo Điều 9, gói phụ cấp 15–45% và hưu sớm theo NĐ 370 & 426/2026, cùng phân tích cách guồng máy đơn đảng chuyển kiểm soát pháp lý thành kiểm soát chính trị nội bộ.",
    category: "social-political-analysis",
    categoryName: "Tư pháp & Thể chế Chính trị",
    themeColor: "red",
    readTime: "24 phút đọc",
    date: "2 Tháng 12, 2026",
    author: {
      name: "Charterm Legal Desk",
      avatar: "CL",
      role: "Phân tích Thể chế & Pháp lý",
    },
    coverImage: "/images/blog/ba-tang-mien-tru-blhs-2026/cover.jpg",
    featured: true,
    tags: [
      "Bộ luật Hình sự 2026",
      "Điều 26a",
      "Nghị quyết 37/2026/QH16",
      "Nghị định 370/2026",
      "Nghị định 426/2026",
      "Miễn trừ trách nhiệm",
      "Tạm hoãn truy cứu",
      "Lực lượng vũ trang",
      "Đốt lò",
      "Thể chế",
    ],
    stats: [
      { label: "Phiếu thuận Quốc hội", value: "463 / 472 (92,79%)" },
      { label: "Quy mô bộ luật", value: "417 Điều · Hiệu lực 01/03/2027" },
      { label: "Phụ cấp đặc thù CAND", value: "15–45% (23 nhóm · NĐ 370)" },
    ],
  },
  {
    slug: "a-new-kind-of-model-for-ai-decision-making",
    title: "A New Kind of Model for AI Decision-Making?",
    subtitle: "Khám phá mô hình System One (Jev của TypeSafe.AI) và phép so sánh trực diện với OpenAI trong bài toán phân loại ý định & ra quyết định",
    excerpt: "Liệu thế hệ mô hình mới (System One Model) được huấn luyện bằng RLCD (Reinforcement Learning for Calibrated Decisions) thay vì RLHF có thể thay thế LLMs trong các bài toán ra quyết định? Thử nghiệm thực chiến trên tập dữ liệu Banking77 so sánh Jev với OpenAI Terra & Luna về độ chính xác, độ trễ và độ tin cậy của xác suất.",
    category: "tech-ai-philosophy",
    categoryName: "Công nghệ, AI & Kỹ nghệ Phần mềm",
    themeColor: "blue",
    readTime: "8 phút đọc",
    date: "21 Tháng 9, 2026",
    author: {
      name: "Mariya Mansurova",
      avatar: "MM",
      role: "Data Scientist & AI Researcher • Towards Data Science",
    },
    coverImage: "/images/blog/a-new-kind-of-model-for-ai-decision-making/cover.webp",
    sourceUrl: "https://towardsdatascience.com/a-new-kind-of-model-for-ai-decision-making/",
    featured: false,
    tags: [
      "TypeSafe.AI",
      "Jev",
      "System One Models",
      "RLCD",
      "RLHF",
      "Confidence Calibration",
      "Decision Making",
      "Banking77",
      "OpenAI",
      "Towards Data Science",
      "LLM Benchmark",
      "Smart Routing",
    ],
    stats: [
      { label: "Tốc độ phản hồi", value: "~2x Nhanh hơn LLM" },
      { label: "Hiệu chuẩn xác suất", value: "Độ tin cậy đơn điệu" },
      { label: "Tập dữ liệu", value: "Banking77 (PolyAI)" },
    ],
  },
  {
    slug: "ai-made-me-5x-faster-it-also-made-me-5x-worse-at-my-job",
    title: "AI Made Me 5x Faster. It Also Made Me 5x Worse at My Job",
    subtitle: "Một cú suýt chết, 4 tháng vận hành AI agents, và nghịch lý của chiếc 'Terminal thứ tư': Bạn thực sự nên làm gì trong khi AI đang cào code?",
    excerpt: "Khảo cứu thực chiến về kỷ nguyên Agentic Coding từ Towards Data Science: Nhanh hơn 5 lần đồng nghĩa với lạc lối nhanh hơn 5 lần. Khi AI biến việc sinh mã thành miễn phí, nút thắt cổ chai đã dời sang 'Đặc tả & Kiểm chứng' (Verification Debt). 7 nguyên tắc để không đánh mất bản lĩnh kỹ sư.",
    category: "tech-ai-philosophy",
    categoryName: "Công nghệ, AI & Kỹ nghệ Phần mềm",
    themeColor: "indigo",
    readTime: "14 phút đọc",
    date: "19 Tháng 9, 2026",
    author: {
      name: "Gursimar Singh",
      avatar: "GS",
      role: "AI & Software Engineer • Towards Data Science",
    },
    coverImage: "/images/blog/ai-made-me-5x-faster/cover.png",
    sourceUrl: "https://towardsdatascience.com/ai-made-me-5x-faster-it-also-made-me-5x-worse-at-my-job/",
    featured: false,
    tags: [
      "Agentic AI",
      "AI Agents",
      "Fourth Terminal",
      "Verification Debt",
      "Towards Data Science",
      "Software Engineering",
      "Code Review",
      "Prompt Engineering",
      "Productivity Trap",
      "Spec First",
      "Technical Debt",
    ],
    stats: [
      { label: "Review PR chậm hơn", value: "+90% (10k+ Devs)" },
      { label: "Ảo giác Code", value: "75% Devs ghi nhận" },
      { label: "Nút thắt kỹ sư", value: "Spec & Verification" },
    ],
  },
  {
    slug: "coding-agents-keep-shipping-silent-failures-here-is-how-to-catch-them",
    title: "Coding Agents Keep Shipping Silent Failures — Here Is How to Catch Them",
    subtitle: "Cách kiểm chứng ứng dụng vận hành đúng ý định của bạn mà không cần đọc dù chỉ một dòng mã tự sinh: Giới thiệu FlowCheck",
    excerpt: "Nghiên cứu đột phá từ Đại học Columbia (DAP Lab): Khi 'vibe coding' tạo ra những lỗi hành vi ngầm (Silent Failures) — giao diện báo thành công nhưng dữ liệu không được lưu. Tại sao LLM-as-a-judge và Unit Test lại bất lực, và cách FlowCheck dịch trực quan ý định trên UI thành truy vấn CodeQL để bắt trọn 100% lỗi.",
    category: "tech-ai-philosophy",
    categoryName: "Công nghệ, AI & Kỹ nghệ Phần mềm",
    themeColor: "purple",
    readTime: "8 phút đọc",
    date: "18 Tháng 9, 2026",
    author: {
      name: "Reya Vir",
      avatar: "RV",
      role: "PhD Researcher at Columbia DAP Lab • Towards Data Science",
    },
    coverImage: "/images/blog/coding-agents-silent-failures/cover.jpeg",
    sourceUrl: "https://towardsdatascience.com/coding-agents-keep-shipping-silent-failures-here-is-how-to-catch-them/",
    featured: true,
    tags: [
      "Vibe Coding",
      "AI Agents",
      "Silent Failures",
      "FlowCheck",
      "CodeQL",
      "Static Analysis",
      "Verification",
      "Columbia University",
      "Towards Data Science",
      "Software Engineering",
    ],
    stats: [
      { label: "Tỷ lệ bắt lỗi FlowCheck", value: "30/30 (100%)" },
      { label: "Mô hình tốt nhất (Opus)", value: "26/30 (87%)" },
      { label: "Phương pháp", value: "UI Intent -> CodeQL" },
    ],
  },
  {
    slug: "viet-nam-trung-quoc-mini-kiem-duyet",
    title: "Việt Nam: Trung Quốc phiên bản mini hay lối đi riêng? Kiểm duyệt, Tự do ngôn luận và Ngụ ngôn Trại súc vật",
    subtitle: "Từ 'Vạn lý Hỏa thành' đến 'Bức tường Tre', Điều 331, lực lượng tác chiến mạng và bài học nhức nhối từ kiệt tác của George Orwell",
    excerpt: "Khảo cứu toàn diện về bức tranh tự do ngôn luận tại Việt Nam: So sánh cơ chế kiểm duyệt 'Bức tường Tre' với Great Firewall của Trung Quốc, hiệu ứng gây tê liệt (chilling effect) của Điều 331 & 117 BLHS, và sự tương đồng đáng kinh ngạc với ngụ ngôn Trại súc vật (Animal Farm).",
    category: "social-political-analysis",
    categoryName: "Xã hội, Kiểm duyệt & Thể chế",
    themeColor: "red",
    readTime: "25 phút đọc",
    date: "17 Tháng 9, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Political Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/viet-nam-trung-quoc-mini-kiem-duyet/cover.jpg",
    featured: false,
    tags: [
      "Việt Nam",
      "Trung Quốc",
      "Kiểm duyệt",
      "Tự do ngôn luận",
      "Trại súc vật",
      "George Orwell",
      "Bức tường Tre",
      "Great Firewall",
      "Điều 331 BLHS",
      "Điều 117 BLHS",
      "Lực lượng 47",
      "Newspeak",
      "Nghị định 147",
      "Self-censorship",
    ],
    stats: [
      { label: "Mô hình đối chiếu", value: "VN vs TQ (2018 - 2026)" },
      { label: "Chế tài trọng tâm", value: "Điều 331 & NĐ 147" },
      { label: "Ẩn dụ chính trị", value: "Animal Farm 1945" },
    ],
  },
  {
    slug: "a-beginners-guide-to-world-models",
    title: "A Beginner’s Guide to World Models",
    subtitle: "Mô phỏng thực tại bằng Python: Giải mã kiến trúc nền tảng cho xe tự hành, robotics và trí tuệ không gian",
    excerpt: "World Model (Mô hình Thế giới) là gì và tại sao Yann LeCun lại khẳng định đây là tương lai của AI thay thế LLM? Khám phá 4 họ kiến trúc cốt lõi (JEPA, RSSM, MuZero, Diffusion Simulators), đỉnh cao công nghệ 2026 (World Labs Marble, Alibaba Happy Oyster, Nvidia Cosmos) và hướng dẫn tự tay xây dựng World Model hoàn chỉnh bằng PyTorch trên tựa game Atari BattleZone.",
    category: "tech-ai-philosophy",
    categoryName: "Công nghệ, AI & Kỹ nghệ Phần mềm",
    themeColor: "blue",
    readTime: "9 phút đọc",
    date: "8 Tháng 9, 2026",
    author: {
      name: "Mauro Di Pietro",
      avatar: "MD",
      role: "Lead Data Scientist & Deep Learning Researcher • Towards Data Science",
    },
    coverImage: "/images/blog/a-beginners-guide-to-world-models/cover.jpg",
    sourceUrl: "https://towardsdatascience.com/a-beginners-guide-to-world-models/",
    featured: false,
    tags: [
      "World Models",
      "Deep Learning",
      "PyTorch",
      "JEPA",
      "Yann LeCun",
      "Robotics",
      "Autonomous Driving",
      "Spatial Intelligence",
      "Nvidia Cosmos",
      "Towards Data Science",
    ],
    stats: [
      { label: "Mô hình thực nghiệm", value: "SGF Architecture (PyTorch)" },
      { label: "Môi trường mô phỏng", value: "Atari BattleZone (ALE)" },
      { label: "Không gian tiềm ẩn", value: "Latent Dimension = 128" },
    ],
  },
  {
    slug: "tham-hoa-cong-ly-vu-an-nguyen-sy",
    title: "Thảm họa công lý: Vụ án “Nguyễn Sỹ Cương-BMW” ngày 30/5/2025",
    subtitle: "Bê bối che giấu tội ác giết người của vợ chồng Lâm Thị Phương Thanh",
    excerpt: "Công trình khảo cứu toàn diện và chấn động của Bocchi981 (r/VietTalk): Từ hiện trường tai nạn BMW 30/5/2025 trên phố Nguyễn Huy Tự, sự đào tẩu của người phụ nữ ghế phụ, màn kịch nồng độ cồn 0.000, mạng lưới quyền lực Hưng Yên - Bộ VHTT-DL, đến phong trào hoa tưởng niệm Gốc cây 55 của Gen Z và phản ứng quốc tế.",
    category: "social-political-analysis",
    categoryName: "Tư pháp & Thể chế Chính trị",
    themeColor: "red",
    readTime: "45 phút đọc",
    date: "23 Tháng 8, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher & Legal Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/tham-hoa-cong-ly-vu-an-nguyen-sy",
    featured: false,
    tags: [
      "Nguyễn Sỹ Cương",
      "Lâm Thị Phương Thanh",
      "Bocchi981",
      "VietTalk",
      "Thảm họa công lý",
      "Gốc cây 55",
      "BMW 30H-369.09",
      "Điều 260 BLHS",
      "Điều 29 BLHS",
      "MCK HVL",
      "Đèo Hải Vân",
      "Gen Z",
      "Chúng tao sẽ không đẻ",
      "Rule of Law",
      "Công an trị",
    ],
    stats: [
      { label: "Dữ liệu khảo cứu", value: "153.000+ Ký tự" },
      { label: "Thời gian che giấu", value: "444+ Ngày" },
      { label: "Thảo luận cõi mạng", value: "1M+ Bài viết" },
    ],
  },
  {
    slug: "understanding-anti-ai-public-opinion",
    title: "Understanding Anti-AI Public Opinion",
    subtitle: "Con người sẵn sàng chấp nhận sự đánh đổi khi thấy được giá trị — Nhưng nếu họ không thấy, điều gì sẽ xảy ra?",
    excerpt: "Tại sao công chúng ghét AI hơn cả cơ quan thực thi di trú ICE, và tại sao Gen Z lại hoài nghi gay gắt nhất? Phân tích xã hội học sắc bén của Stephanie Kirmer: Nghịch lý song đề nơi công sở ('không dùng thì bị đuổi, dùng nhiều thì phá sản vì tiền token'), làn sóng biểu tình chống Data Center bùng nổ khắp nước Mỹ, và lý do tại sao công chúng chấp nhận Walmart hay đường cao tốc nhưng kiên quyết tẩy chay AI.",
    category: "tech-ai-philosophy",
    categoryName: "Công nghệ, AI & Kỹ nghệ Phần mềm",
    themeColor: "amber",
    readTime: "7 phút đọc",
    date: "19 Tháng 8, 2026",
    author: {
      name: "Stephanie Kirmer",
      avatar: "SK",
      role: "Staff Data Scientist & Sociologist of Tech • Towards Data Science",
    },
    coverImage: "/images/blog/understanding-anti-ai-public-opinion/cover.jpeg",
    sourceUrl: "https://towardsdatascience.com/understanding-anti-ai-public-opinion/",
    featured: false,
    tags: [
      "AI Backlash",
      "Public Opinion",
      "Data Centers",
      "Sociology of AI",
      "Gen Z",
      "Workplace Automation",
      "Tradeoffs",
      "Energy Grid",
      "Towards Data Science",
      "Tech Criticism",
    ],
    stats: [
      { label: "Hiện tượng xã hội", value: "Anti-AI Sentiment Surge" },
      { label: "Điểm nóng biểu tình", value: "AI Data Centers" },
      { label: "Nghịch lý nhận thức", value: "Costs > Perceived Value" },
    ],
  },
  {
    slug: "nguyen-sy-cuong-case-study",
    title: "Nghiên cứu vụ việc Nguyễn Sỹ Cương và tác động chính trị - xã hội",
    subtitle: "Biểu tượng pháp lý, khủng hoảng truyền thông, giải mã 'miễn truy cứu TNHS sau 14 tháng' và thử thách niềm tin thể chế",
    excerpt: "Công trình nghiên cứu chuyên sâu: Từ hiện trường tai nạn BMW 30/5/2025, 14 tháng im lặng đến bản tin Thời sự 17/8/2026 về 'miễn truy cứu TNHS'; giải mã kỹ thuật Điều 260 vs Điều 29 K3 BLHS, vũ khí hóa nhãn dán 'phản động', và tác động xói mòn tính chính danh của chế độ.",
    category: "social-political-analysis",
    categoryName: "Xã hội & Tư pháp",
    themeColor: "blue",
    readTime: "20 phút đọc",
    date: "17 Tháng 8, 2026",
    author: {
      name: "Policy & Legal Insights Desk",
      avatar: "PL",
      role: "Nghiên cứu Pháp luật & Chính sách Công",
    },
    coverImage: "/images/blog/nguyen-sy-cuong-cover.jpg",
    featured: false,
    tags: ["Nguyễn Sỹ Cương", "Điều 260 BLHS", "Điều 29 BLHS", "Tư pháp & Pháp luật", "Kiểm duyệt truyền thông", "Cây Công Lý", "Xã hội học", "Chính sách công", "BTI 2026"],
    stats: [
      { label: "Thời gian điều tra", value: "14+ Tháng" },
      { label: "Căn cứ viện dẫn", value: "Khoản 3 Điều 29 BLHS" },
      { label: "Mức độ thảo luận", value: "1M+ Bài viết" },
    ],
  },
  {
    slug: "wall-street-co-may-san-xuat-khung",
    title: "Wall Street: Cỗ máy sản xuất khủng hoảng",
    subtitle: "Lịch sử 80 năm về cách quyền lực, hệ tư tưởng và lòng tham lam định hình nền tài chính hiện đại.",
    excerpt: "Công trình khảo cứu đồ sộ của Bocchi981 (r/VietTalk): Từ Đại suy thoái 1929, bức tường lửa Glass-Steagall, giáo phái tự do Milton Friedman & Hayek, phòng thí nghiệm đẫm máu Chile 1982, cuộc cách mạng chứng khoán hóa (MBS/CDO/CDS), đến vụ nổ Lehman Brothers 2008 và quả bom nợ CLO/Shadow Banking thế kỷ 21.",
    category: "social-political-analysis",
    categoryName: "Tài chính Vĩ mô & Phố Wall",
    themeColor: "emerald",
    readTime: "45 phút đọc",
    date: "16 Tháng 8, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Financial & Political Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/wall-street-co-may-san-xuat-khung/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/wall-street-co-may-san-xuat-khung",
    featured: false,
    tags: [
      "Wall Street",
      "Bocchi981",
      "VietTalk",
      "Khủng hoảng 2008",
      "Lehman Brothers",
      "Securitization",
      "MBS",
      "CDO",
      "CLO",
      "Glass-Steagall",
      "Reaganomics",
      "Tài chính hóa",
      "Shadow Banking",
      "Too Big To Fail",
      "Credit Default Swaps",
      "AIG",
      "Goldman Sachs",
      "Warren Buffett",
      "TARP",
    ],
    stats: [
      { label: "Gói cứu trợ TARP 2008", value: "700 Tỷ USD" },
      { label: "Tài sản phái sinh CDS AIG", value: "527 Tỷ USD" },
      { label: "Thị trường CLO Toàn cầu", value: "1.4+ Nghìn Tỷ USD" },
    ],
  },
  {
    slug: "man-kich-bat-coc-thu-o-e-cuu-mot",
    title: "Màn kịch bắt cóc Thủ đô để cứu một Chaebol nửa mùa khỏi phá sản: Vinfast, Chỉ thị 20, Vành Đai 1 có gì liên quan với nhau?",
    subtitle: "Đây là câu chuyện về một con nợ đầm đìa sẵn sàng làm mọi thứ để sống còn kể cả chà đạp lên người dân và mặt mũi chế độ nuôi nó lớn.",
    excerpt: "Bản khảo cứu địa hạt tài chính - thể chế chính sách của Bocchi981 (r/VietTalk): Từ Chỉ thị 20, nghịch lý sạc xe điện nuôi nhiệt điện than, bẫy ESG quốc tế, đến màn kịch dọn đường cấm xe máy Vành Đai 1 và bức tường nợ nghìn tỷ đè nặng lên hệ sinh thái Vingroup - Vinhomes - VinFast.",
    category: "social-political-analysis",
    categoryName: "Kinh tế Chính trị & Thể chế",
    themeColor: "amber",
    readTime: "35 phút đọc",
    date: "16 Tháng 8, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Geopolitical Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/man-kich-bat-coc-thu-o-e-cuu-mot",
    featured: false,
    tags: [
      "VinFast",
      "Chỉ thị 20",
      "Vành Đai 1",
      "Bocchi981",
      "VietTalk",
      "Vingroup",
      "Vinhomes",
      "Kinh tế Chính trị",
      "Greenwashing",
      "Nhiệt điện than",
      "Tài chính doanh nghiệp",
      "Phạt nguội ANPR",
      "Xanh SM",
    ],
    stats: [
      { label: "Lỗ lũy kế VinFast", value: "190.500+ Tỷ VNĐ (~7.5 tỷ USD)" },
      { label: "Tổng nợ vay Vingroup", value: "222.400+ Tỷ VNĐ" },
      { label: "Trái phiếu quốc tế đáo hạn 4/2026", value: "500 Triệu USD" },
    ],
  },
  {
    slug: "bi-kich-tan-the-gioi",
    title: "Bi kịch tân thế giới",
    subtitle: "Lịch sử luôn lặp lại, lần đầu là bi kịch, lần thứ hai là trò hề — Từ sai số của Columbus, cuộc săn lùng hương liệu đến cái chết của nền dân chủ Venezuela",
    excerpt: "Công trình khảo cứu địa chính trị đồ sộ của Bocchi981 (r/VietTalk): Sai số 25% của Columbus, cơn khát hương liệu 60.000% lợi nhuận, Kỷ nguyên Lãnh chúa Caudillismo, Học thuyết Monroe, và cú trượt dài xuống địa ngục của Venezuela từ Hugo Chávez đến Nicolás Maduro.",
    category: "social-political-analysis",
    categoryName: "Địa chính trị & Lịch sử Kinh tế",
    themeColor: "amber",
    readTime: "45 phút đọc",
    date: "16 Tháng 8, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Geopolitical Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/bi-kich-tan-the-gioi/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/bi-kich-tan-the-gioi",
    featured: false,
    tags: ["Bi kịch tân thế giới", "Bocchi981", "VietTalk", "Địa chính trị", "Venezuela", "Hugo Chávez", "Maduro", "Columbus", "Học thuyết Monroe", "Lời nguyền tài nguyên"],
    stats: [
      { label: "Biên lợi nhuận Hương liệu", value: "6.000% - 60.000%" },
      { label: "Siêu lạm phát Venezuela", value: "1.000.000%+" },
      { label: "Dân số Tị nạn", value: "7.7+ Triệu Người" },
    ],
  },
  {
    slug: "nen-giao-duc-chuyen-tuyen-quang-ctq",
    title: "Nền giáo dục 'Chuyên Tuyên Quang' (CTQ)",
    subtitle: "“Muốn bị cấm thi thì gian lận một mình, Muốn được thi lại thì gian lận có tổ chức”",
    excerpt: "Phân tích toàn diện đại án gian lận thi cử Chuyên Tuyên Quang 2026: Vết nhơ 147 điểm 10 môn Toán, mạng lưới lợi ích nhóm bảo kê con em quan chức, bản chất của kỳ thi 2-trong-1 và cú lừa thế kỷ về sự công bằng khoa cử.",
    category: "social-political-analysis",
    categoryName: "Xã hội & Giáo dục",
    themeColor: "red",
    readTime: "15 phút đọc",
    date: "15 Tháng 8, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/nen-giao-duc-chuyen-tuyen-quang-ctq/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/nen-giao-duc-chuyen-tuyen-quang-ctq",
    featured: false,
    tags: ["Chuyên Tuyên Quang", "CTQ", "Bocchi981", "VietTalk", "Gian lận thi cử", "Kỳ thi 2 trong 1", "Hà Giang 2018", "Giáo dục Việt Nam", "NepoKid"],
    stats: [
      { label: "Điểm 10 Môn Toán", value: "147 / 328 Thí sinh" },
      { label: "Tỷ lệ Điểm 10", value: "95% Toàn Tỉnh" },
      { label: "Điểm TB Môn Toán", value: "9.58 (Top 1 Toàn quốc)" },
    ],
  },
  {
    slug: "zen-psychology",
    title: "Triết lý Zen & Tâm lý Giao dịch — Nghệ thuật Giữ tâm bất biến",
    subtitle: "Giữa cơn giông bão của thị trường, người chiến thắng không phải là người dự đoán được hướng đi của gió, mà là người biết giữ vững ngọn đèn trong tâm.",
    excerpt: "Thị trường tài chính là tấm gương phản chiếu trần trụi nhất bản ngã con người: Lòng tham, sự sợ hãi, hy vọng ảo tưởng và tiếc nuối. Khám phá 4 nguyên lý Zen, ma trận RAIN và lộ trình rèn luyện tâm bất biến.",
    category: "trading-craft",
    categoryName: "Tâm lý Giao dịch",
    themeColor: "emerald",
    readTime: "12 phút đọc",
    date: "14 Tháng 8, 2026",
    author: {
      name: "Zen Trading Desk",
      avatar: "ZT",
      role: "Chuyên gia Tâm lý & Market Behavior",
    },
    coverImage: "/images/blog/zen-psychology-cover.jpg",
    featured: false,
    tags: ["Zen", "Trading Psychology", "FOMO & FUD", "RAIN Matrix", "Discipline", "Mindset"],
    stats: [
      { label: "Yếu tố thành công", value: "80% Tâm lý & QTRR" },
      { label: "Trụ cột cốt lõi", value: "4 Nguyên lý Zen" },
      { label: "Công cụ xử lý", value: "Ma trận R.A.I.N" },
    ],
  },
  {
    slug: "market-structure",
    title: "Cấu trúc Thị trường & Ma trận Thuật toán — Đọc vị Bẫy Thanh khoản",
    subtitle: "Hiểu rõ Order Flow của các tổ chức tài chính lớn, SMC và cách tránh bị 'dừng lỗ ảo'",
    excerpt: "Khám phá cách thuật toán định giá liên ngân hàng IPDA vận hành: Cấu trúc đa khung, Ma trận thanh khoản BSL/SSL, Inducement, High Probability OB, FVG và quy trình 5 bước Sweep & Reclaim.",
    category: "trading-craft",
    categoryName: "Cấu trúc Thị trường",
    themeColor: "amber",
    readTime: "15 phút đọc",
    date: "14 Tháng 8, 2026",
    author: {
      name: "Quant & SMC Research",
      avatar: "QS",
      role: "Institutional Market Analyst",
    },
    coverImage: "/images/blog/market-structure-cover.jpg",
    featured: false,
    tags: ["Market Structure", "SMC", "Liquidity", "Order Flow", "IPDA", "Trading System"],
    stats: [
      { label: "Thuật toán lõi", value: "IPDA & Order Flow" },
      { label: "Phương pháp", value: "SMC Chuyên Sâu" },
      { label: "Mô hình chính", value: "Sweep & Reclaim" },
    ],
  },
  {
    slug: "the-big-con-of-agentic-ai",
    title: "The Big Con of Agentic AI",
    subtitle: "Bài học từ sự phụ thuộc thái quá vào tư vấn quản trị nhắc nhở ta điều gì khi ủy thác trí tuệ cho máy móc?",
    excerpt: "Khi 'chèo ít đi, lái nhiều hơn' biến thành lời nguyền: Bài học từ cuốn sách The Big Con của Mariana Mazzucato soi chiếu vào làn sóng Agentic AI. Tại sao việc ủy thác tư duy dẫn tới 'nợ nhận thức' (Cognitive Debt), hiện tượng 'Nhân mã ngược' (Reverse Centaur), và khung hành động 3 cấp độ để phục hồi quyền tự chủ nhận thức.",
    category: "tech-ai-philosophy",
    categoryName: "Công nghệ, AI & Kỹ nghệ Phần mềm",
    themeColor: "amber",
    readTime: "20 phút đọc",
    date: "10 Tháng 7, 2026",
    author: {
      name: "Chinmay Kakatkar",
      avatar: "CK",
      role: "AI Strategy & Tech Governance Researcher • Towards Data Science",
    },
    coverImage: "/images/blog/the-big-con-of-agentic-ai/cover.jpg",
    sourceUrl: "https://towardsdatascience.com/the-big-con-of-agentic-ai/",
    featured: false,
    tags: [
      "Agentic AI",
      "The Big Con",
      "Deskilling",
      "Skill Atrophy",
      "Cognitive Debt",
      "Management Consulting",
      "Reverse Centaur",
      "Appropriate Technology",
      "AI Governance",
      "Towards Data Science",
    ],
    stats: [
      { label: "Hiện tượng cốt lõi", value: "Deskilling & Cognitive Debt" },
      { label: "Mô hình nhận thức", value: "Centaur vs Reverse Centaur" },
      { label: "Độ dài tiểu luận", value: "~20 phút đọc (~4.500 từ)" },
    ],
  },
  {
    slug: "chu-heo-chan-cuu",
    title: "Chú heo chăn cừu",
    subtitle: "Anh hùng trong mắt cừu, quái thai trong mắt đời — Giải mã quyền lực, bẫy học thuật và bản năng sinh tồn",
    excerpt: "Một con heo có thể chăn cừu được không? Bài luận châm biếm sâu sắc của Bocchi981 (r/VietTalk) về sự ngụy biện dựa vào thẩm quyền (Argument from Authority), chi phí bạo lực của nhà nước, và nghệ thuật 'Hòa nhập nhưng không hòa tan'.",
    category: "social-political-analysis",
    categoryName: "Triết học Xã hội & Quyền lực",
    themeColor: "emerald",
    readTime: "12 phút đọc",
    date: "12 Tháng 1, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/chu-heo-chan-cuu/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/chu-heo-chan-cuu",
    featured: false,
    tags: ["Chú Heo Chăn Cừu", "Bocchi981", "VietTalk", "Khế ước xã hội", "Triết học Xã hội", "Bạo lực & Pháp luật", "Cui Bono", "Bản năng sinh tồn"],
    stats: [
      { label: "Tác giả / Diễn đàn", value: "Bocchi981 • r/VietTalk" },
      { label: "Lăng kính cốt lõi", value: "Cui Bono & Power Dynamics" },
      { label: "Chủ đề chính", value: "Bản năng vs Thẩm quyền" },
    ],
  },
  {
    slug: "trai-suc-vat-ky-thuat-so-digital",
    title: "Trại súc vật kỹ thuật số (Digital Panopticon)",
    subtitle: "Là cơn ác mộng hay địa đàng trần gian? — Giải mã huyền thoại Social Credit, Estonia X-Road, và tham vọng Siêu ứng dụng VNeID",
    excerpt: "Công trình khảo cứu chuyên sâu của Bocchi981 (r/VietTalk): Bóc trần huyền thoại Social Credit Trung Quốc vs thực tế, thí nghiệm bi hài Vinh Thành, kiến trúc X-Road của Estonia và công nghệ SplitKey, đến bài toán kiến trúc hệ thống, Single Point of Failure và tham vọng biến VNeID thành siêu ứng dụng kiểm soát công dân.",
    category: "social-political-analysis",
    categoryName: "Xã hội, Công nghệ & Thể chế",
    themeColor: "indigo",
    readTime: "35 phút đọc",
    date: "6 Tháng 1, 2026",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher & Tech Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/trai-suc-vat-ky-thuat-so-digital/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/trai-suc-vat-ky-thuat-so-digital",
    featured: false,
    tags: [
      "Digital Panopticon",
      "Trại súc vật kỹ thuật số",
      "Bocchi981",
      "VietTalk",
      "Social Credit",
      "VNeID",
      "Estonia X-Road",
      "Cybernetica",
      "SplitKey",
      "Quyết định 2345",
      "Sinh trắc học",
      "Sesame Credit",
      "Jack Ma",
      "Ant Group",
      "Laolai",
      "Kiến trúc hệ thống",
    ],
    stats: [
      { label: "Dữ liệu phân tích", value: "78.000+ Ký tự" },
      { label: "Tài khoản Laolai TQ", value: "13+ Triệu người" },
      { label: "Thời gian đối chiếu", value: "2014 - 2026" },
    ],
  },
  {
    slug: "con-nguoi-khong-thuc-su-them-khat",
    title: "Con người không thực sự thèm khát tự do, mà muốn được cai trị",
    subtitle: "Vì tự do đi kèm với gánh nặng của trách nhiệm khủng khiếp và bắt buộc phải tự quyết giữa vô vàn lựa chọn mà chỉ cần sai một cái là rớt xuống vực sâu",
    excerpt: "Bài luận triết học chính trị kinh điển của Bocchi981: Từ 'Đại Phán Quan' của Dostoevsky, 'Cộng Hòa' của Plato đến nghệ thuật khai thác khủng hoảng để siết chặt quyền lực. Tại sao đám đông luôn tự tay trao tự do cho kẻ cai trị?",
    category: "social-political-analysis",
    categoryName: "Triết học Chính trị & Tâm lý",
    themeColor: "purple",
    readTime: "18 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/con-nguoi-khong-thuc-su-them-khat/cover.png",
    sourceUrl: "https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat",
    featured: false,
    tags: ["Triết học Chính trị", "Bocchi981", "VietTalk", "Dostoevsky", "Đại Phán Quan", "Plato", "Tâm lý Đám đông", "Khắc kỷ Stoicism"],
    stats: [
      { label: "Tác phẩm đối chiếu", value: "The Grand Inquisitor (Dostoevsky)" },
      { label: "Lăng kính triết học", value: "Plato & Chủ nghĩa Khắc kỷ" },
      { label: "Bản chất quyền lực", value: "Khai thác Khủng hoảng & Đồng thuận" },
    ],
  },
  {
    slug: "cuoc-ai-phau-co-may-quoc-gia-172025",
    title: "Cuộc đại phẫu cỗ máy quốc gia 1.7.2025: Ngày 'Phép Vua' Kết Liễu 'Lệ Làng'",
    subtitle: "Muốn biết chuyện gì đã, đang và sẽ xảy ra trong 5-10 năm tới với chính đất nước không? Đừng bỏ qua bài viết này",
    excerpt: "Phân tích chiến lược bước ngoặt 1.7.2025: Tinh giản bộ máy, sáp nhập tỉnh huyện xã, thu hồi ngân sách và quyền tài phán về Trung ương. Kết thúc kỷ nguyên 'Sứ quân tỉnh lẻ' và tái định hình toàn diện kinh tế, đất đai, quản trị số.",
    category: "social-political-analysis",
    categoryName: "Cải cách Thể chế & Kinh tế",
    themeColor: "amber",
    readTime: "20 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/cover.png",
    sourceUrl: "https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025",
    featured: false,
    tags: ["Cải cách thể chế", "Bocchi981", "VietTalk", "1.7.2025", "Tinh giản bộ máy", "Phép Vua Lệ Làng", "Kinh tế vĩ mô", "Số hóa VNeID"],
    stats: [
      { label: "Thời điểm bước ngoặt", value: "1.7.2025" },
      { label: "Mục tiêu trọng tâm", value: "Xóa bỏ cát cứ địa phương & Tinh giản" },
      { label: "Tác động dài hạn", value: "Tái cấu trúc Ngân sách, Thuế & BĐS" },
    ],
  },
  {
    slug: "khi-bao-chua-sinh-ra-tu-nen-dan-chu",
    title: "Bạo chúa sinh ra từ nền dân chủ: Nước Mỹ đang giãy chết",
    subtitle: "Lời cảnh báo của Plato cách đây 2400 năm trước trong Book VIII - The Republic về chu kỳ suy vong tất yếu",
    excerpt: "Khi một xã hội 'say xỉn tự do' và rơi vào hỗn loạn, đám đông tuyệt vọng sẽ tự tôn vinh một Kẻ mị dân lên làm Đấng cứu thế. Phân tích chu kỳ suy vong của các thể chế chính trị từ Athens, La Mã đến cuộc khủng hoảng đương đại của nước Mỹ.",
    category: "social-political-analysis",
    categoryName: "Triết học Chính trị Cổ điển",
    themeColor: "blue",
    readTime: "16 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "BC",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/cover.png",
    sourceUrl: "https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu",
    featured: false,
    tags: ["Plato Republic", "Bocchi981", "VietTalk", "Dân chủ & Độc tài", "Demagogue", "Khủng hoảng Nước Mỹ", "Lịch sử La Mã", "Triết học Cổ điển"],
    stats: [
      { label: "Văn bản gốc", value: "Plato's Republic (Book VIII)" },
      { label: "Mô hình diễn tiến", value: "Quý tộc → Dân chủ → Bạo chúa" },
      { label: "Thực tiễn đương đại", value: "Phân cực chính trị & Nợ công Mỹ" },
    ],
  },
];

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

function foldVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

const SOURCE_META_TAGS = new Set(["viettalk", "towards data science"]);

function buildExcludedMetaTags(posts: readonly BlogPost[]): Set<string> {
  const excluded = new Set(SOURCE_META_TAGS);
  for (const post of posts) {
    excluded.add(foldVietnamese(post.author.name));
  }
  return excluded;
}

export function filterBlogPosts(
  posts: readonly BlogPost[],
  category: BlogPostCategory | "all",
  query: string,
): BlogPost[] {
  const trimmed = query.trim();
  const q = trimmed.toLowerCase();
  const qFolded = foldVietnamese(trimmed);
  const matches = (text: string) =>
    text.toLowerCase().includes(q) || foldVietnamese(text).includes(qFolded);

  return posts.filter((post) => {
    if (category !== "all" && post.category !== category) return false;
    if (!q) return true;
    return (
      matches(post.title) ||
      matches(post.subtitle) ||
      matches(post.excerpt) ||
      matches(post.author.name) ||
      matches(post.categoryName) ||
      matches(BLOG_CATEGORY_LABELS[post.category]) ||
      post.tags.some(matches)
    );
  });
}

export function getRelatedBlogPosts(currentSlug: string, limit = 2): BlogPost[] {
  const current = getBlogPostBySlug(currentSlug);
  const others = BLOG_POSTS.filter((post) => post.slug !== currentSlug);
  if (!current) return others.slice(0, limit);

  const excludedMeta = buildExcludedMetaTags(BLOG_POSTS);
  const currentTopicalTags = new Set(
    current.tags.map((t) => foldVietnamese(t)).filter((t) => !excludedMeta.has(t)),
  );

  return others
    .map((post, idx) => {
      const sameCategory = post.category === current.category ? 100 : 0;
      let sharedTags = 0;
      for (const tag of post.tags) {
        const folded = foldVietnamese(tag);
        if (!excludedMeta.has(folded) && currentTopicalTags.has(folded)) {
          sharedTags += 1;
        }
      }
      const sameAuthor = post.author.name === current.author.name ? 2 : 0;
      const score = sameCategory + sharedTags * 10 + sameAuthor;
      return { post, idx, score, dateMs: parseVietnameseDateMs(post.date) };
    })
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      if (a.dateMs !== b.dateMs) return b.dateMs - a.dateMs;
      return a.idx - b.idx;
    })
    .slice(0, limit)
    .map((entry) => entry.post);
}

export type BlogSortOption = "featured" | "newest" | "shortest" | "deepest";

export function parseReadMinutes(readTime: string): number {
  const match = readTime.match(/\d+/);
  if (!match) return 0;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseVietnameseDateMs(dateStr: string): number {
  const m = dateStr.trim().match(/^(\d{1,2})\s+Tháng\s+(\d{1,2}),\s+(\d{4})$/i);
  if (!m) return 0;
  const day = Number.parseInt(m[1], 10);
  const month = Number.parseInt(m[2], 10) - 1;
  const year = Number.parseInt(m[3], 10);
  const ms = Date.UTC(year, month, day);
  return Number.isFinite(ms) ? ms : 0;
}

export function sortBlogPosts(
  posts: readonly BlogPost[],
  sortBy: BlogSortOption,
): BlogPost[] {
  const indexed = posts.map((post, idx) => ({
    post,
    idx,
    dateMs: parseVietnameseDateMs(post.date),
  }));

  if (sortBy === "featured") {
    indexed.sort((a, b) => {
      const aFeat = a.post.featured ? 1 : 0;
      const bFeat = b.post.featured ? 1 : 0;
      if (aFeat !== bFeat) return bFeat - aFeat;
      if (a.dateMs !== b.dateMs) return b.dateMs - a.dateMs;
      return a.idx - b.idx;
    });
  } else if (sortBy === "newest") {
    indexed.sort((a, b) => {
      if (a.dateMs !== b.dateMs) return b.dateMs - a.dateMs;
      return a.idx - b.idx;
    });
  } else if (sortBy === "shortest") {
    indexed.sort((a, b) => {
      const diff = parseReadMinutes(a.post.readTime) - parseReadMinutes(b.post.readTime);
      if (diff !== 0) return diff;
      if (a.dateMs !== b.dateMs) return b.dateMs - a.dateMs;
      return a.idx - b.idx;
    });
  } else if (sortBy === "deepest") {
    indexed.sort((a, b) => {
      const diff = parseReadMinutes(b.post.readTime) - parseReadMinutes(a.post.readTime);
      if (diff !== 0) return diff;
      if (a.dateMs !== b.dateMs) return b.dateMs - a.dateMs;
      return a.idx - b.idx;
    });
  }

  return indexed.map((entry) => entry.post);
}

export function getAdjacentBlogPosts(currentSlug: string): {
  prev: BlogPost | null;
  next: BlogPost | null;
} {
  const idx = BLOG_POSTS.findIndex((post) => post.slug === currentSlug);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? BLOG_POSTS[idx - 1] ?? null : null,
    next: idx < BLOG_POSTS.length - 1 ? BLOG_POSTS[idx + 1] ?? null : null,
  };
}

export function getPopularBlogTags(
  posts: readonly BlogPost[],
  limit = 10,
): { tag: string; count: number }[] {
  const excludedMeta = buildExcludedMetaTags(posts);
  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) {
      if (excludedMeta.has(foldVietnamese(tag))) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.tag.localeCompare(b.tag)))
    .slice(0, limit);
}
