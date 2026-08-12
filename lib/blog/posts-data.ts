export type BlogPostCategory = "game-philosophy" | "trading-psychology" | "market-structure";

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
  coverImage?: string;
  featured?: boolean;
  tags: string[];
  stats?: { label: string; value: string }[];
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "mirrors-edge",
    title: "Mirror's Edge — Nghiên cứu Ẩn dụ & Bài học Cuộc sống",
    subtitle: "Kể chuyện bằng chuyển động, lồng kính dystopia và triết lý chạy giữa những mái nhà",
    excerpt: "Một góc nhìn sâu sắc về Mirror's Edge (2008) & Catalyst (2016): Cách DICE dùng parkour góc nhìn thứ nhất, gam màu tương phản và hình ảnh lồng kính Glass để nói về tự do, quyền kiểm soát và lòng trung thành.",
    category: "game-philosophy",
    categoryName: "Triết học & Game",
    readTime: "12 phút đọc",
    date: "12 Tháng 8, 2026",
    author: {
      name: "Faith Connors & Research Desk",
      avatar: "🔴",
      role: "Phân tích Văn hóa & Game Design",
    },
    featured: true,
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
    subtitle: "Giải mã FOMO, kiềm chế bản năng bầy đàn và duy trì kỷ luật thép giữa thị trường biến động",
    excerpt: "Thị trường tài chính không đánh bại trader bằng con số — nó đánh bại bằng cảm xúc. Khám phá sự kết hợp giữa triết lý Khắc kỷ (Stoicism), thiền Zen và tâm lý học giao dịch hiện đại.",
    category: "trading-psychology",
    categoryName: "Tâm lý Giao dịch",
    readTime: "8 phút đọc",
    date: "10 Tháng 8, 2026",
    author: {
      name: "Zen Trading Desk",
      avatar: "🧘",
      role: "Chuyên gia Tâm lý & Market Behavior",
    },
    featured: false,
    tags: ["Zen", "Trading Psychology", "Stoicism", "Discipline", "Mindset"],
    stats: [
      { label: "Yếu tố quyết định", value: "80% Tâm lý" },
      { label: "Kinh nghiệm tích lũy", value: "10+ Năm" },
      { label: "Phương pháp", value: "Zen Mindset" },
    ],
  },
  {
    slug: "market-structure",
    title: "Cấu trúc Thị trường & Ma trận Thuật toán — Đọc vị Bẫy Thanh khoản",
    subtitle: "Hiểu rõ Order Flow của các tổ chức tài chính lớn, SMC và cách tránh bị 'dừng lỗ ảo'",
    excerpt: "Phân tích cách các thuật toán định giá Smart Money (IPDA) tạo ra bẫy thanh khoản, Sweep Liquidity và cách Trader cá nhân có thể nương theo dòng tiền lớn một cách an toàn.",
    category: "market-structure",
    categoryName: "Cấu trúc Thị trường",
    readTime: "10 phút đọc",
    date: "08 Tháng 8, 2026",
    author: {
      name: "Quant & SMC Research",
      avatar: "⚡",
      role: "Institutional Market Analyst",
    },
    featured: false,
    tags: ["Market Structure", "SMC", "Liquidity", "Order Flow", "Trading System"],
    stats: [
      { label: "Khái niệm chính", value: "SMC / IPDA" },
      { label: "Mục tiêu", value: "Bẫy Thanh khoản" },
      { label: "Độ phức tạp", value: "Nâng cao" },
    ],
  },
];
