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
  featured?: boolean;
  tags: string[];
  stats?: { label: string; value: string }[];
};

export const BLOG_POSTS: BlogPost[] = [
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
