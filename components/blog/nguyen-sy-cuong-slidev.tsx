"use client";

import React from "react";
import { SlideDeck, SlideItem } from "./slide-deck";

export type SlideData = SlideItem;

/* ------------------------------------------------------------------ */
/* 10 Defined Slides for Nguyen Sy Cuong Case Study                   */
/* ------------------------------------------------------------------ */

export const SLIDES_DATA: SlideData[] = [
  {
    id: 1,
    badge: "SLIDE 1",
    category: "TRANG CHỦ",
    title: "Nghiên cứu vụ việc Nguyễn Sỹ Cương và tác động chính trị - xã hội",
    subtitle: "Sự cố niềm tin, kiểm duyệt truyền thông và bài học về tính chính danh",
    presenterInfo: "Ban Nghiên cứu Chính sách & Thể chế / Tháng 8/2026",
    points: [
      {
        label: "Đối tượng nghiên cứu",
        content: "Vụ tai nạn giao thông nghiêm trọng ngày 30/5/2025 liên quan đến cựu ĐBQH Nguyễn Sỹ Cương và phản ứng thể chế trong suốt 14+ tháng.",
      },
      {
        label: "Khung phân tích",
        content: "Xung lực giữa ba trục: Pháp quyền tư pháp, Giám sát truyền thông trong kỷ nguyên số, và Tính chính danh của chiến dịch chống tham nhũng.",
        highlight: true,
      },
      {
        label: "Phạm vi tác động",
        content: "Định vị bản chất: 'Sự cố niềm tin nghiêm trọng' trong cấu trúc xã hội số, chưa đe dọa sinh mạng chính trị chế độ.",
      },
    ],
    speakerNotes: "Mở đầu báo cáo nghiên cứu: Nhấn mạnh đây là bài phân tích khoa học chính trị và truyền thông, tập trung vào cấu trúc quyền lực và phản ứng của dư luận Gen Z trên mạng xã hội sau 14 tháng sự việc diễn ra.",
    imageSrc: "/images/blog/nguyen-sy-cuong-cover.jpg",
    imageAlt: "Biểu tượng Cán cân Tư pháp và Thể chế tại Hà Nội",
    imageCaption: "Ảnh tư liệu: Biểu tượng Cán cân Tư pháp & Thể chế Chính sách",
    themeGradient: "from-blue-600/20 via-indigo-600/10 to-slate-900/40",
    accentColor: "text-blue-400 border-blue-500/40",
  },
  {
    id: 2,
    badge: "SLIDE 2",
    category: "TỔNG QUAN VỀ VỤ VIỆC",
    title: "Nguyễn Sỹ Cương là ai và sự việc xảy ra như thế nào?",
    points: [
      {
        label: "Nhân vật",
        content: "Nguyễn Sỹ Cương (SN 1961), cựu Đại biểu Quốc hội khóa XIII, XIV (đoàn Ninh Thuận), nguyên Phó Chủ nhiệm Ủy ban Đối ngoại của Quốc hội, cựu Chánh Thanh tra Bộ Nội vụ.",
      },
      {
        label: "Hình ảnh công chúng",
        content: "Từng được biết đến là đại biểu 'nói thẳng', tích cực chất vấn gay gắt trên nghị trường về đất đai, buôn lậu và tai nạn giao thông.",
      },
      {
        label: "Mối liên hệ quyền lực",
        content: "Vợ là bà Lâm Thị Phương Thanh — Ủy viên Trung ương Đảng, Bộ trưởng Bộ Văn hóa, Thể thao và Du lịch (bổ nhiệm từ 4/2026). Con trai là ca sĩ Lâm Phúc.",
        highlight: true,
      },
      {
        label: "Sự kiện cốt lõi",
        content: "Chiều 30/5/2025, ông Cương điều khiển xe BMW tông tử vong một nữ sinh 18 tuổi tại Hà Nội.",
      },
    ],
    speakerNotes: "Mỗi slide nên đi kèm hình ảnh minh họa: Slide 2 dùng ảnh chụp nghị trường Quốc hội của NSC khi còn đương chức phát biểu, đối chiếu với sơ đồ mạng lưới quyền lực gia đình.",
    imageSrc: "/images/blog/slide-quoc-hoi-nsc.jpg",
    imageAlt: "Nghị trường Quốc hội Việt Nam",
    imageCaption: "Ảnh minh họa: Phiên chất vấn tại Hội trường Quốc hội Việt Nam",
    themeGradient: "from-indigo-600/20 via-blue-600/10 to-slate-900/40",
    accentColor: "text-indigo-400 border-indigo-500/40",
  },
  {
    id: 3,
    badge: "SLIDE 3",
    category: "DIỄN BIẾN & XỬ LÝ BAN ĐẦU",
    title: "Sự im lặng bất thường của cơ quan chức năng",
    points: [
      {
        label: "Tai nạn (30/5/2025)",
        content: "Xe BMW X3 lao sang làn ngược chiều, tông xe máy. Nữ sinh bị đứt lìa chân, tử vong rạng sáng 7/6/2025 sau nhiều ngày cấp cứu.",
      },
      {
        label: "Xử lý ban đầu (5/2025)",
        content: "Công an kiểm tra nồng độ cồn (kết quả: không vi phạm). Báo chí trong nước chỉ đưa tin với tên viết tắt 'N.S.C'.",
      },
      {
        label: "Thông tin 17/8/2026",
        content: "Sau 14+ tháng im lặng, truyền thông nêu kết luận đi sai làn nhưng gia đình nạn nhân 'đề nghị miễn truy cứu TNHS' theo Khoản 3 Điều 29 BLHS sau khi nhận bồi thường dân sự.",
        highlight: true,
      },
      {
        label: "Bản chất pháp lý",
        content: "Điều 260 BLHS không phải tội khởi tố theo yêu cầu bị hại (Đ155 BLTTHS). Điều 29 K3 chỉ quy định 'CÓ THỂ được miễn' — quyền định đoạt thuộc cơ quan tố tụng.",
      },
    ],
    speakerNotes: "Nhấn mạnh mốc thời gian vi phạm tố tụng: 20 ngày vs 14+ tháng (hơn 420 ngày). Việc viện dẫn hòa giải dân sự để miễn trách nhiệm hình sự sau 14 tháng tạo dư chấn bất bình đẳng pháp luật.",
    imageSrc: "/images/blog/slide-timeline-hien-truong.jpg",
    imageAlt: "Hiện trường khám nghiệm điều tra tai nạn giao thông tại Hà Nội",
    imageCaption: "Ảnh minh họa: Khám nghiệm hiện trường vụ án & Quy trình tố tụng hình sự",
    themeGradient: "from-amber-600/20 via-orange-600/10 to-slate-900/40",
    accentColor: "text-amber-400 border-amber-500/40",
  },
  {
    id: 4,
    badge: "SLIDE 4",
    category: "LÀN SÓNG PHẢN ỨNG XÃ HỘI",
    title: "Từ 'chìm xuồng' đến bùng nổ 'Cây Công Lý'",
    points: [
      {
        label: "Làn sóng 1 (Tháng 5–6/2025)",
        content: "Dư luận phẫn nộ nhưng bị kiểm duyệt. Báo chí điều chỉnh nội dung, sự việc dần chìm vào quên lãng sau vài tuần.",
      },
      {
        label: "Làn sóng 2 (Tháng 8/2026)",
        content: "Bùng nổ dữ dội do chuỗi sự kiện cộng hưởng:",
        subpoints: [
          "Vợ ông Cương lên làm Bộ trưởng Bộ Văn hóa, Thể thao và Du lịch.",
          "Sở VH-TP.HCM ép rapper MCK gỡ bỏ album âm nhạc 'nhạy cảm'.",
          "Người hâm mộ phát hiện Lâm Phúc (con trai NSC) có phát ngôn châm biếm vụ 'ba tông chết người'.",
        ],
        highlight: true,
      },
      {
        label: "Phong trào mạng",
        content: "Hơn 1 triệu bài viết thảo luận trên Threads. Đánh dấu địa điểm 'Cây BMW NSC 30525' trên Google Maps. Người dân đến đặt hoa tưởng niệm tại hiện trường ('Cây Công Lý').",
      },
      {
        label: "Phản ứng chính quyền",
        content: "Bộ VH-TT&DL và Bộ Công an yêu cầu chặn hiển thị trên mạng xã hội. Lực lượng chức năng dọn dẹp hoa, cử người canh gác tại hiện trường.",
      },
    ],
    speakerNotes: "Gợi ý hình ảnh: Slide 4 dùng ảnh chụp màn hình Google Maps 'Cây BMW NSC 30525' hoặc bức ảnh người dân đặt hoa tưởng niệm tại hiện trường 'Cây Công Lý'.",
    imageSrc: "/images/blog/justice-tree-memorial.jpg",
    imageAlt: "Hiện trường hoa tưởng niệm Cây Công Lý tại Hà Nội",
    imageCaption: "Ảnh tư liệu: Hoa tưởng niệm & Tọa độ 'Cây Công Lý' trên bản đồ số",
    themeGradient: "from-rose-600/20 via-pink-600/10 to-slate-900/40",
    accentColor: "text-rose-400 border-rose-500/40",
  },
  {
    id: 5,
    badge: "SLIDE 5",
    category: "TÁC ĐỘNG (1) - UY TÍN TƯ PHÁP VÀ PHÁP LUẬT",
    title: "Khoảng hụt giữa 'Luật trên giấy' và 'Thực tiễn thực thi'",
    points: [
      {
        label: "Mất tính nhất quán",
        content: "Các vụ tai nạn tương tự do người không có thân thế gây ra đều bị khởi tố nhanh chóng (VD: Vụ cựu Phó Cục trưởng C05 Nguyễn Văn Sáu — xử lý sau 3 tháng; Vụ nữ sinh 14 tuổi tại Vĩnh Long).",
      },
      {
        label: "Niềm tin công lý bị sứt mẻ",
        content: "Sự bất bình đẳng trước pháp luật trở nên hiển hiện rõ rệt trong nhận thức của quần chúng nhân dân.",
        highlight: true,
      },
      {
        label: "Hệ thống tư pháp bị đặt nghi vấn",
        content: "Chậm trễ kéo dài bất thường tạo cảm giác 'quyền lực đè lấn pháp luật' và tiêu chuẩn kép trong xử lý vi phạm hình sự.",
      },
      {
        label: "Trớ trêu lịch sử",
        content: "Năm 2020, chính ông Cương từng phản đối gay gắt nhận định 'niềm tin vào tư pháp thấp nhất', gọi đó là 'sự phủ nhận trắng trợn ngành tư pháp'.",
      },
    ],
    speakerNotes: "Tập trung vào tính đối lập gay gắt giữa phát ngôn năm 2020 của chính NSC và thực trạng pháp lý 2025-2026 của ông.",
    imageSrc: "/images/blog/slide-tu-phap-phap-luat.jpg",
    imageAlt: "Cán cân công lý và bộ luật tố tụng hình sự",
    imageCaption: "Ảnh minh họa: Cán cân tư pháp & Khoảng hụt giữa văn bản luật và thực thi",
    themeGradient: "from-blue-600/20 via-cyan-600/10 to-slate-900/40",
    accentColor: "text-cyan-400 border-cyan-500/40",
  },
  {
    id: 6,
    badge: "SLIDE 6",
    category: "TÁC ĐỘNG (2) - TRUYỀN THÔNG VÀ KIỂM DUYỆT",
    title: "Nghịch lý kiểm duyệt trong kỷ nguyên số",
    points: [
      {
        label: "Chiến lược thất bại",
        content: "Im lặng báo chí và chặn hiển thị mạng xã hội (bởi chính cơ quan do vợ nghi can điều hành) tạo ra 'khoảng trống thông tin' nguy hiểm.",
      },
      {
        label: "Hiệu ứng bánh xe (Streisand Effect)",
        content: "Sự kiểm duyệt càng làm dư luận tò mò và phẫn nộ hơn, đẩy phong trào lan sang nhiều nền tảng xuyên biên giới (Reddit, TikTok, YouTube, VOZ).",
        highlight: true,
      },
      {
        label: "Quốc tế hóa vấn đề",
        content: "Xuất hiện các bản dịch tiếng Anh, bài viết phân tích trên The Vietnamese, Luật Khoa Tạp Chí, thu hút sự chú ý của cộng đồng quốc tế và giới quan sát ngoại giao.",
      },
      {
        label: "Hệ quả thể chế",
        content: "Bộc lộ giới hạn của bộ máy kiểm duyệt tập trung khi đối mặt với luồng thông tin phi tập trung và thế hệ Gen Z thành thạo công nghệ lách thuật toán.",
      },
    ],
    speakerNotes: "Phân tích mô hình hiệu ứng Streisand: Càng chặn gỡ từ khóa thì mức độ lan tỏa sang Reddit và các kênh tiếng Anh càng mạnh mẽ.",
    imageSrc: "/images/blog/slide-kiem-duyet-streisand.jpg",
    imageAlt: "Mạng lưới truyền thông xã hội và luồng thông tin xuyên biên giới",
    imageCaption: "Ảnh minh họa: Luồng thông tin phi tập trung & Nghịch lý kiểm duyệt Streisand",
    themeGradient: "from-purple-600/20 via-fuchsia-600/10 to-slate-900/40",
    accentColor: "text-purple-400 border-purple-500/40",
  },
  {
    id: 7,
    badge: "SLIDE 7",
    category: "TÁC ĐỘNG (3) - CHIẾN DỊCH CHỐNG THAM NHŨNG",
    title: "Rạn nứt tính chính danh của chiến dịch 'Đốt lò'",
    points: [
      {
        label: "Bối cảnh chính trị",
        content: "Tổng Bí thư Tô Lâm tiếp tục đẩy mạnh chiến dịch chống tham nhũng, tiêu cực với thông điệp 'không có vùng cấm, không có ngoại lệ'.",
      },
      {
        label: "Sự đối lập gay gắt",
        content: "Một cựu quan chức cấp cao gây tai nạn chết người nhưng 'trượt khỏi lò' gây tổn hại nghiêm trọng đến tính nhất quán của thông điệp chính thức.",
        highlight: true,
      },
      {
        label: "Công cụ chính trị hay minh bạch?",
        content: "Củng cố nhận thức của công chúng rằng chiến dịch có thể có tính chọn lọc, phụ thuộc vào réseaux (mạng lưới quyền lực) thay vì nguyên tắc pháp luật phổ quát (Universel).",
      },
      {
        label: "Hệ lụy niềm tin",
        content: "Làm suy yếu một trong những trụ cột quan trọng nhất lý giải tính chính danh cầm quyền của ĐCSVN hiện tại trong mắt người dân.",
      },
    ],
    speakerNotes: "Phân tích mối quan hệ giữa chiến dịch 'Đốt lò' của Tô Lâm và sự kiên nhẫn của xã hội trước các trường hợp 'vùng cấm vô hình'.",
    imageSrc: "/images/blog/slide-dot-lo-to-lam.jpg",
    imageAlt: "Ngọn lửa lò chống tham nhũng và con dấu công lý",
    imageCaption: "Ảnh minh họa: Ngọn lửa 'Đốt lò' & Tính chính danh phòng chống tham nhũng",
    themeGradient: "from-amber-600/20 via-red-600/10 to-slate-900/40",
    accentColor: "text-amber-400 border-amber-500/40",
  },
  {
    id: 8,
    badge: "SLIDE 8",
    category: "SO SÁNH QUỐC TẾ - VỤ LÝ CƯƠNG (TRUNG QUỐC)",
    title: "Bài học từ 'Quan nhị đại' bên kia biên giới",
    points: [
      {
        label: "Sự kiện gốc (Trung Quốc 2010)",
        content: "Lý Khởi Minh (con trai Phó Cục trưởng Công an Lý Cương) say xỉn lái xe trong khuôn viên đại học tông chết sinh viên, ngông cuồng thét lớn: 'Bố ta là Lý Cương!'.",
      },
      {
        label: "Điểm tương đồng",
        content: "Cả hai vụ việc đều bộc lộ đặc quyền đặc lợi của giới cầm quyền và nhanh chóng trở thành biểu tượng văn hóa mạng về sự bất bình đẳng trước pháp luật.",
      },
      {
        label: "Điểm khác biệt cốt lõi trong xử lý",
        content: "Trung Quốc nhanh chóng khởi tố, kết án và cho phép báo chí đưa tin kiểm soát; Việt Nam chọn cách im lặng tuyệt đối.",
        subpoints: [
          "Trung Quốc: Nhanh chóng khởi tố, ban đầu tuyên án tử hình (sau đổi 6 năm tù). Truyền thông nhà nước được phép đưa tin để giải tỏa áp lực phẫn nộ.",
          "Việt Nam: Chọn cách im lặng, kiểm duyệt chặt chẽ. Rủi ro cao hơn vì tạo 'khoảng trống thông tin' cho các diễn ngôn phản biện chính trị lấp đầy.",
        ],
        highlight: true,
      },
    ],
    speakerNotes: "Slide 8 dùng hình ảnh báo chí Trung Quốc đưa tin xử án vụ Lý Cương và phong trào chế ảnh 'Ngã ba thị Lý Cương' bên kia biên giới để so sánh bài học truyền thông khủng hoảng.",
    imageSrc: "/images/blog/slide-ly-cuong-china.jpg",
    imageAlt: "Tư liệu báo chí phòng xử án Trung Quốc đưa tin vụ Lý Cương năm 2010",
    imageCaption: "Ảnh tư liệu: Báo chí Trung Quốc đưa tin trực tiếp phiên tòa vụ Lý Cương (2010)",
    themeGradient: "from-red-600/20 via-rose-600/10 to-slate-900/40",
    accentColor: "text-red-400 border-red-500/40",
  },
  {
    id: 9,
    badge: "SLIDE 9",
    category: "ĐÁNH GIÁ MỨC ĐỘ TÁC ĐỘNG ĐẾN CHẾ ĐỘ",
    title: "'Sự cố niềm tin' hay 'Khủng hoảng tồn vong'?",
    points: [
      {
        label: "Không đe dọa sinh mạng chế độ",
        content: "Trong cấu trúc chính trị hiện tại (kiểm soát quân đội, công an, truyền thông, không có đối thủ chính trị tổ chức), vụ việc nằm trong phạm trù 'sự cố niềm tin' chứ chưa chuyển thành khủng hoảng chính trị tồn vong.",
      },
      {
        label: "Tuy nhiên, tạo rạn nứt sâu sắc ở 3 trụ cột",
        content: "Làm suy yếu nền tảng vận hành ổn định lâu dài:",
        subpoints: [
          "1. Nguyên tắc thượng tôn pháp luật và tính bình đẳng trước tòa án.",
          "2. Vai trò giám sát, giải tỏa áp lực xã hội của cơ quan truyền thông.",
          "3. Tính chính danh đạo đức của chiến dịch chống tham nhũng, tiêu cực.",
        ],
        highlight: true,
      },
      {
        label: "Tác động dài hạn",
        content: "Thay đổi căn bản nhận thức của thế hệ trẻ (Gen Z), chuyển từ sự phẫn nộ đối với một cá nhân cụ thể sang tâm lý hoài nghi về toàn bộ cấu trúc quyền lực chung.",
      },
    ],
    speakerNotes: "Đánh giá mức độ: Không phóng đại thành 'sụp đổ', nhưng không đánh giá thấp sự chuyển biến trong tâm lý thế hệ Gen Z.",
    imageSrc: "/images/blog/slide-3-tru-cot-the-che.jpg",
    imageAlt: "Biểu tượng 3 trụ cột thể chế pháp quyền, truyền thông và tính chính danh",
    imageCaption: "Ảnh minh họa: Ba trụ cột thể chế chịu tác động (Pháp luật - Truyền thông - Chính danh)",
    themeGradient: "from-emerald-600/20 via-teal-600/10 to-slate-900/40",
    accentColor: "text-emerald-400 border-emerald-500/40",
  },
  {
    id: 10,
    badge: "SLIDE 10",
    category: "KẾT LUẬN & DỰ BÁO",
    title: "Hướng đi sắp tới của chính quyền Việt Nam",
    points: [
      {
        label: "Kịch bản khả năng cao xảy ra",
        content: "Chính quyền sẽ có các biện pháp 'gỡ rối' vào thời điểm thích hợp để khôi phục uy tín mà không nhượng bộ cấu trúc quyền lực:",
        subpoints: [
          "Khởi tố hình sự muộn nhưng vẫn diễn ra.",
          "Áp dụng hình thức kỷ luật Đảng đối với các bên liên quan.",
          "Điều chỉnh nhân sự tại Bộ VH-TT&DL (thuyên chuyển vị trí hoặc cho thôi chức).",
        ],
        highlight: true,
      },
      {
        label: "Tăng cường kiểm soát không gian mạng",
        content: "Siết chặt hơn nữa các nền tảng xuyên biên giới (Threads, Reddit) và nâng cấp hệ thống thuật toán kiểm duyệt nội dung tự động bằng AI.",
      },
      {
        label: "Bài học cốt lõi",
        content: "Trong thời đại mạng xã hội, việc áp dụng mô hình kiểm duyệt 'bưng bít' truyền thống có thể tạo tác dụng ngược, biến một vụ án hình sự đơn thuần thành một cuộc khủng hoảng niềm tin chính trị quy mô lớn.",
      },
    ],
    speakerNotes: "Tổng kết bài thuyết trình: Nhắc lại bài học về quản trị truyền thông nhà nước trong kỷ nguyên số. Mở phần Q&A thảo luận cùng thính giả.",
    imageSrc: "/images/blog/slide-du-phong-tuong-lai.jpg",
    imageAlt: "Bàn hoạch định chiến lược và dự báo chính sách công",
    imageCaption: "Ảnh minh họa: Ma trận kịch bản chính sách & Quản trị rủi ro truyền thông",
    themeGradient: "from-teal-600/20 via-blue-600/10 to-slate-900/40",
    accentColor: "text-teal-400 border-teal-500/40",
  },
];

/* ------------------------------------------------------------------ */
/* NguyenSyCuongSlidev Component (Wraps Reusable SlideDeck)           */
/* ------------------------------------------------------------------ */

export function NguyenSyCuongSlidev({ className }: { className?: string }) {
  return (
    <SlideDeck
      slides={SLIDES_DATA}
      deckTitle="Slidev Deck"
      deckSubtitle="Nghiên cứu thể chế: Vụ án Nguyễn Sỹ Cương"
      versionTag="v2026.08"
      className={className}
    />
  );
}
