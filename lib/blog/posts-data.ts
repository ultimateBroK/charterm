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
      avatar: "🚨",
      role: "Geopolitical Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/man-kich-bat-coc-thu-o-e-cuu-mot/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/man-kich-bat-coc-thu-o-e-cuu-mot",
    featured: true,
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
      avatar: "🌎",
      role: "Geopolitical Analyst • r/VietTalk",
    },
    coverImage: "/images/blog/bi-kich-tan-the-gioi/cover.jpg",
    sourceUrl: "https://viettalk.substack.com/p/bi-kich-tan-the-gioi",
    featured: true,
    tags: ["Bi kịch tân thế giới", "Bocchi981", "VietTalk", "Địa chính trị", "Venezuela", "Hugo Chávez", "Maduro", "Columbus", "Học thuyết Monroe", "Lời nguyền tài nguyên"],
    stats: [
      { label: "Biên lợi nhuận Hương liệu", value: "6.000% - 60.000%" },
      { label: "Siêu lạm phát Venezuela", value: "1.000.000%+" },
      { label: "Dân số Tị nạn", value: "7.7+ Triệu Người" },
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
      avatar: "🏛️",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/con-nguoi-khong-thuc-su-them-khat/cover.png",
    sourceUrl: "https://viettalk.substack.com/p/con-nguoi-khong-thuc-su-them-khat",
    featured: true,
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
      avatar: "⚙️",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/cuoc-ai-phau-co-may-quoc-gia-172025/cover.png",
    sourceUrl: "https://viettalk.substack.com/p/cuoc-ai-phau-co-may-quoc-gia-172025",
    featured: true,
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
      avatar: "🦅",
      role: "Philosopher • r/VietTalk",
    },
    coverImage: "/images/blog/khi-bao-chua-sinh-ra-tu-nen-dan-chu/cover.png",
    sourceUrl: "https://viettalk.substack.com/p/khi-bao-chua-sinh-ra-tu-nen-dan-chu",
    featured: true,
    tags: ["Plato Republic", "Bocchi981", "VietTalk", "Dân chủ & Độc tài", "Demagogue", "Khủng hoảng Nước Mỹ", "Lịch sử La Mã", "Triết học Cổ điển"],
    stats: [
      { label: "Văn bản gốc", value: "Plato's Republic (Book VIII)" },
      { label: "Mô hình diễn tiến", value: "Quý tộc ➔ Dân chủ ➔ Bạo chúa" },
      { label: "Thực tiễn đương đại", value: "Phân cực chính trị & Nợ công Mỹ" },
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
    coverImage: "/images/blog/nen-giao-duc-chuyen-tuyen-quang-ctq/cover.jpg",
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
    coverImage: "/images/blog/chu-heo-chan-cuu/cover.jpg",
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
