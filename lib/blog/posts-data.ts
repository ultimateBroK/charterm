export type BlogPostCategory = "game-philosophy" | "trading-psychology" | "market-structure" | "social-political-analysis";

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
    slug: "con-nguoi-khong-thuc-su-them-khat",
    title: "Con người không thực sự thèm khát tự do, mà muốn được cai trị",
    subtitle: "Gánh nặng của tự do, Nghịch lý Grand Inquisitor và Sự giải thoát khỏi trách nhiệm tự quyết",
    excerpt: "Tại sao con người luôn miệng đòi tự do nhưng lại vô thức tìm kiếm một kẻ độc tài để quy phục? Phân tích sâu sắc qua lăng kính Dostoevsky, Thomas Hobbes, Erich Fromm và cấu trúc quyền lực hiện đại.",
    category: "social-political-analysis",
    categoryName: "Triết học & Tâm lý Xã hội",
    themeColor: "purple",
    readTime: "18 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "🧠",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/them-khat-tu-do-cover.png",
    sourceUrl: "https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat",
    featured: true,
    tags: ["Tự do & Trách nhiệm", "Bocchi981", "VietTalk", "Dostoevsky", "Grand Inquisitor", "Thomas Hobbes", "Erich Fromm", "Tâm lý học quyền lực"],
    stats: [
      { label: "Lăng kính", value: "Dostoevsky & Hobbes" },
      { label: "Chủ đề", value: "Escape from Freedom" },
      { label: "Nghịch lý", value: "Bánh mì vs Tự do" },
    ],
  },
  {
    slug: "cuoc-ai-phau-co-may-quoc-gia-172025",
    title: "Cuộc đại phẫu cỗ máy quốc gia 1.7.2025: Ngày 'Phép Vua' Kết Liễu 'Lệ Làng'",
    subtitle: "Tái cấu trúc quyền lực, Sinh trắc học tài chính, Sáp nhập tỉnh thành và Cục diện 5-10 năm tới",
    excerpt: "Phân tích toàn diện cột mốc 1/7/2025: Cú siết sinh trắc học ngân hàng, định danh số toàn diện, cuộc sáp nhập đơn vị hành chính lớn nhất lịch sử và sự cáo chung của các 'vua con' địa phương.",
    category: "social-political-analysis",
    categoryName: "Thể chế & Kinh tế Chính trị",
    themeColor: "red",
    readTime: "20 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "⚙️",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/dai-phau-co-may-cover.png",
    sourceUrl: "https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025",
    featured: true,
    tags: ["Cải cách thể chế", "Bocchi981", "VietTalk", "1/7/2025", "Sinh trắc học", "Sáp nhập tỉnh", "Luật Đất đai", "Phép vua lệ làng"],
    stats: [
      { label: "Cột mốc", value: "1 Tháng 7, 2025" },
      { label: "Mô hình", value: "Tập quyền Tuyệt đối" },
      { label: "Tác động", value: "Kinh tế & Xã hội 10 năm" },
    ],
  },
  {
    slug: "maga-con-quai-vat-sinh-ra-tu-toan",
    title: "MAGA – Con Quái Vật Sinh Ra Từ Toàn Cầu Hóa, Nuốt Luôn Những Kẻ Đẻ Ra Nó",
    subtitle: "Cái giá của việc bỏ rơi Rust Belt, Sự tham lam của Tinh hoa Wall Street và Cơn bão phản vệ của nền kinh tế Mỹ",
    excerpt: "Đừng hỏi vì sao có MAGA. Hãy nhìn vào 40 năm toàn cầu hóa hoang dã khi giới tài phiệt xuất khẩu hàng triệu việc làm sang châu Á, tạo ra vùng hoang phế Rust Belt và kích hoạt quả bom phẫn nộ không thể đảo ngược.",
    category: "social-political-analysis",
    categoryName: "Địa chính trị & Kinh tế",
    themeColor: "amber",
    readTime: "22 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "🦅",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/maga-quai-vat-cover.png",
    sourceUrl: "https://viettalk.substack.com/p/maga-con-quai-vat-sinh-ra-tu-toan",
    featured: true,
    tags: ["MAGA", "Bocchi981", "VietTalk", "Toàn cầu hóa", "Rust Belt", "Chiến tranh thương mại", "Wall Street", "Phân hóa xã hội"],
    stats: [
      { label: "Gốc rễ", value: "Rust Belt & Deindustrialization" },
      { label: "Động lực", value: "Phẫn nộ Giai cấp" },
      { label: "Bản chất", value: "Phản ứng tự vệ Toàn cầu hóa" },
    ],
  },
  {
    slug: "khi-bao-chua-sinh-ra-tu-nen-dan-chu",
    title: "Bạo chúa sinh ra từ nền dân chủ: Nước Mỹ đang giãy chết",
    subtitle: "Lời cảnh báo 2400 năm trước từ Book VIII - The Republic của Plato về quy luật thoái hóa chính thể",
    excerpt: "Aristocracy ➔ Oligarchy ➔ Democracy ➔ Tyranny: Tại sao sự tự do quá đà và chủ nghĩa mị dân luôn dẫn đường cho một bạo chúa xuất hiện? Đối chiếu lời tiên tri của Plato với thực trạng chính trị Mỹ hiện đại.",
    category: "social-political-analysis",
    categoryName: "Triết học Chính trị",
    themeColor: "indigo",
    readTime: "16 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "🏛️",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/bao-chua-dan-chu-cover.png",
    sourceUrl: "https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu",
    featured: true,
    tags: ["Plato", "The Republic", "Bocchi981", "VietTalk", "Dân chủ & Bạo chúa", "Triết học Chính trị", "Mị dân", "Suy thoái chính thể"],
    stats: [
      { label: "Cội nguồn", value: "Plato • The Republic" },
      { label: "Chu trình", value: "4 Bước thoái hóa" },
      { label: "Hồi kết", value: "Democracy ➔ Tyranny" },
    ],
  },
  {
    slug: "huyen-thoai-thien-tai-it-13-tuoi",
    title: "Huyền thoại 'Thiên tài IT 13 tuổi' chỉ là trò thổi phồng quảng cáo bịp bợm",
    subtitle: "Bóc trần cỗ máy PR: Mượn con nít đóng vai 'CGO' để hoãn gọi vốn Series A và chiêu trò bán combo SaaS",
    excerpt: "Mổ xẻ vụ việc thần đồng IT 13 tuổi CGO OplaCRM: Từ agency booking bài viết, mượn danh MIT qua khóa học online, đến sự thật về cấu trúc ESOP và mục đích cứu cánh cho một hệ sinh thái game đang thua lỗ.",
    category: "social-political-analysis",
    categoryName: "Công nghệ & Bóc trần PR",
    themeColor: "blue",
    readTime: "15 phút đọc",
    date: "2 Tháng 7, 2025",
    author: {
      name: "Bocchi981",
      avatar: "💻",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/thien-tai-it-cover.png",
    sourceUrl: "https://viettalk.substack.com/p/huyen-thoai-thien-tai-it-13-tuoi",
    featured: true,
    tags: ["Bóc phốt Startup", "Bocchi981", "VietTalk", "OplaCRM", "GOSU", "Thần đồng IT", "PR Bịp bợm", "ESOP", "B2B SaaS"],
    stats: [
      { label: "Vụ án", value: "OplaCRM / BowNow PR Deal" },
      { label: "Thực chất", value: "Puppet truyền thông & Delay Series A" },
      { label: "Bản chất", value: "Bán hàng SaaS qua Storytelling" },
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
      avatar: "🎓",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/ctq-education-cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/nen-giao-duc-chuyen-tuyen-quang-ctq",
    featured: true,
    tags: ["Chuyên Tuyên Quang", "CTQ", "Bocchi981", "VietTalk", "Gian lận thi cử", "Kỳ thi 2 trong 1", "Hà Giang 2018", "Giáo dục Việt Nam", "NepoKid"],
    stats: [
      { label: "Điểm 10 Môn Toán", value: "147 / 328 Thí sinh" },
      { label: "Tỷ lệ Điểm 10", value: "95% Toàn Tỉnh" },
      { label: "Điểm TB Môn Toán", value: "9.58 (Top 1 Toàn quốc)" },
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
      avatar: "🐷",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/chu-heo-chan-cuu-cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/chu-heo-chan-cuu",
    featured: true,
    tags: ["Chú Heo Chăn Cừu", "Bocchi981", "VietTalk", "Khế ước xã hội", "Triết học Xã hội", "Bạo lực & Pháp luật", "Cui Bono", "Bản năng sinh tồn"],
    stats: [
      { label: "Tác giả / Diễn đàn", value: "Bocchi981 • r/VietTalk" },
      { label: "Lăng kính cốt lõi", value: "Cui Bono & Power Dynamics" },
      { label: "Chủ đề chính", value: "Bản năng vs Thẩm quyền" },
    ],
  },
  {
    slug: "nguyen-sy-cuong-case-study",
    title: "Nghiên cứu vụ việc Nguyễn Sỹ Cương và tác động chính trị - xã hội",
    subtitle: "Biểu tượng pháp lý, khủng hoảng truyền thông, cơ chế kiểm duyệt và thử thách niềm tin công chúng",
    excerpt: "Phân tích toàn diện vụ việc cựu ĐBQH Nguyễn Sỹ Cương: Góc nhìn thể chế, đối chiếu tố tụng hình sự, làn sóng phản ứng xã hội từ 'Cây công lý' đến không gian mạng, và bài học so sánh quốc tế.",
    category: "social-political-analysis",
    categoryName: "Xã hội & Tư pháp",
    themeColor: "blue",
    readTime: "16 phút đọc",
    date: "15 Tháng 8, 2026",
    author: {
      name: "Policy & Legal Insights Desk",
      avatar: "⚖️",
      role: "Nghiên cứu Pháp luật & Chính sách Công",
    },
    coverImage: "/images/blog/nguyen-sy-cuong-cover.jpg",
    featured: true,
    tags: ["Nguyễn Sỹ Cương", "Tư pháp & Pháp luật", "Kiểm duyệt truyền thông", "Xã hội học", "Chính sách công", "BTI 2026"],
    stats: [
      { label: "Thời gian chưa khởi tố", value: "14+ Tháng" },
      { label: "Quy định Đ147 BLTTHS", value: "Tối đa 4 Tháng" },
      { label: "Mức độ thảo luận", value: "1M+ Bài viết" },
    ],
  },
  {
    slug: "mirrors-edge",
    title: "Mirror's Edge — Nghiên cứu Ẩn dụ & Bài học Cuộc sống",
    subtitle: "Kể chuyện bằng chuyển động, lồng kính dystopia và triết lý chạy giữa những mái nhà",
    excerpt: "Một góc nhìn sâu sắc về Mirror's Edge (2008) & Catalyst (2016): Cách DICE dùng parkour góc nhìn thứ nhất, gam màu tương phản và hình ảnh lồng kính Glass để nói về tự do, quyền kiểm soát và lòng trung thành.",
    category: "game-philosophy",
    categoryName: "Triết học & Game",
    themeColor: "red",
    readTime: "12 phút đọc",
    date: "12 Tháng 8, 2026",
    author: {
      name: "Faith Connors & Research Desk",
      avatar: "🔴",
      role: "Phân tích Văn hóa & Game Design",
    },
    coverImage: "/images/blog/mirrors-edge-cover.jpg",
    featured: false,
    tags: ["Mirror's Edge", "Game Philosophy", "Dystopia", "Parkour", "Freedom"],
    stats: [
      { label: "Năm ra mắt", value: "2008 & 2016" },
      { label: "Chủ đề cốt lõi", value: "Tự do vs. An toàn" },
      { label: "Điểm độc đáo", value: "Momentum & Parkour" },
    ],
  },
  {
    slug: "zen-psychology",
    title: "Triết lý Zen & Tâm lý Giao dịch — Nghệ thuật Giữ tâm bất biến",
    subtitle: "Giữa cơn giông bão của thị trường, người chiến thắng không phải là người dự đoán được hướng đi của gió, mà là người biết giữ vững ngọn đèn trong tâm.",
    excerpt: "Thị trường tài chính là tấm gương phản chiếu trần trụi nhất bản ngã con người: Lòng tham, sự sợ hãi, hy vọng ảo tưởng và tiếc nuối. Khám phá 4 nguyên lý Zen, ma trận RAIN và lộ trình rèn luyện tâm bất biến.",
    category: "trading-psychology",
    categoryName: "Tâm lý Giao dịch",
    themeColor: "emerald",
    readTime: "12 phút đọc",
    date: "14 Tháng 8, 2026",
    author: {
      name: "Zen Trading Desk",
      avatar: "🧘",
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
    category: "market-structure",
    categoryName: "Cấu trúc Thị trường",
    themeColor: "amber",
    readTime: "15 phút đọc",
    date: "14 Tháng 8, 2026",
    author: {
      name: "Quant & SMC Research",
      avatar: "⚡",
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
];
