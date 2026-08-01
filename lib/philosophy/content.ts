/**
 * Trader's Philosophy — nội dung cốt lõi, dùng chung cho trang Triết lý giao dịch
 * và inject vào system prompt của trợ lý AI (để AI tư vấn đúng tinh thần này).
 * Sửa nội dung tại đây — trang và prompt tự đồng bộ.
 */

export type PhilosophyPrinciple = {
  title: { en: string; vi: string };
  body: { en: string; vi: string };
};

export type PhilosophySection = {
  id: string;
  icon: string;
  title: { en: string; vi: string };
  intro?: { en: string; vi: string };
  principles: PhilosophyPrinciple[];
};

const S = (
  en: string,
  vi: string,
): { en: string; vi: string } => ({ en, vi });

export const PHILOSOPHY_MANIFESTO = S(
  "Markets pay for process, not prediction. Trade what the chart gives you, never what you hope it will give you. Risk is managed before entry — everything after is execution.",
  "Thị trường trả công cho quy trình, không phải dự đoán. Giao dịch những gì biểu đồ cho bạn, không bao giờ giao dịch điều bạn hy vọng. Rủi ro được quản lý TRƯỚC khi vào lệnh — mọi thứ sau đó chỉ là thực thi.",
);

export const PHILOSOPHY_SECTIONS: PhilosophySection[] = [
  {
    id: "edge",
    icon: "compass",
    title: S("Edge & Process", "Lợi thế & Quy trình"),
    intro: S(
      "A repeatable process beats a lucky guess every week. Define your edge, then execute it mechanically.",
      "Một quy trình lặp lại được đánh bại mọi dự đoán may mắn. Xác định lợi thế, rồi thực thi nó một cách máy móc.",
    ),
    principles: [
      {
        title: S("Top-Down first", "Top-Down trước tiên"),
        body: S(
          "Bias từ H1, vùng giao dịch từ M15, tín hiệu vào lệnh từ M5. Không bao giờ đảo ngược thứ tự này.",
          "Bias từ H1, vùng giao dịch từ M15, tín hiệu vào lệnh từ M5. Không bao giờ đảo ngược thứ tự này.",
        ),
      },
      {
        title: S("One setup, one decision", "Một setup, một quyết định"),
        body: S(
          "Mỗi giao dịch phải có lý do viết ra được: bias, vùng POI, trigger, invalidation. Không có lý do → không có lệnh.",
          "Mỗi giao dịch phải có lý do viết ra được: bias, vùng POI, trigger, invalidation. Không có lý do → không có lệnh.",
        ),
      },
      {
        title: S("News is context, not noise", "Tin tức là bối cảnh, không phải nhiễu"),
        body: S(
          "Lịch kinh tế quyết định khi nào KHÔNG giao dịch. Tránh high-impact releases nếu setup không có sẵn từ trước.",
          "Lịch kinh tế quyết định khi nào KHÔNG giao dịch. Tránh các tin high-impact nếu setup không có sẵn từ trước.",
        ),
      },
    ],
  },
  {
    id: "risk",
    icon: "shield",
    title: S("Risk & Money Management", "Quản trị rủi ro & vốn"),
    principles: [
      {
        title: S("Risk 1–2% per trade", "Rủi ro 1–2% mỗi lệnh"),
        body: S(
          "Số tiền rủi ro cố định trên mỗi lệnh, không đổi theo cảm xúc. R:R tối thiểu 1:2 trước khi cân nhắc vào lệnh.",
          "Số tiền rủi ro cố định trên mỗi lệnh, không đổi theo cảm xúc. R:R tối thiểu 1:2 trước khi cân nhắc vào lệnh.",
        ),
      },
      {
        title: S("SL là hợp đồng", "SL là hợp đồng"),
        body: S(
          "Stop loss đặt theo cấu trúc, không theo khả năng chịu đựng. Một khi vào lệnh, SL bất khả xâm phạm.",
          "Stop loss đặt theo cấu trúc, không theo khả năng chịu đựng. Một khi vào lệnh, SL bất khả xâm phạm.",
        ),
      },
      {
        title: S("Weekly loss limit", "Giới hạn lỗ tuần"),
        body: S(
          "Chạm giới hạn lỗ tuần → ngừng giao dịch đến tuần sau. Bảo vệ vốn quan trọng hơn mọi cơ hội.",
          "Chạm giới hạn lỗ tuần → ngừng giao dịch đến tuần sau. Bảo vệ vốn quan trọng hơn mọi cơ hội.",
        ),
      },
      {
        title: S("Never average a losing trade", "Không bao giờ bình quân lệnh lỗ"),
        body: S(
          "Không gấp lệnh, không hạ SL, không đổ thêm vốn vào một vị thế đang đi ngược kế hoạch.",
          "Không gấp lệnh, không hạ SL, không đổ thêm vốn vào một vị thế đang đi ngược kế hoạch.",
        ),
      },
    ],
  },
  {
    id: "discipline",
    icon: "brain",
    title: S("Discipline & Psychology", "Kỷ luật & Tâm lý"),
    principles: [
      {
        title: S("Process over outcome", "Quy trình trên kết quả"),
        body: S(
          "Một lệnh thắng do vi phạm quy trình là một lệnh thua trong dài hạn. Đánh giá giao dịch bằng chất lượng quyết định, không phải P&L.",
          "Một lệnh thắng do vi phạm quy trình là một lệnh thua trong dài hạn. Đánh giá giao dịch bằng chất lượng quyết định, không phải P&L.",
        ),
      },
      {
        title: S("Patience is a position", "Kiên nhẫn là một vị thế"),
        body: S(
          "Không giao dịch cũng là một giao dịch. Ngồi ngoài thị trường không rõ ràng là một quyết định hợp lệ.",
          "Không giao dịch cũng là một giao dịch. Ngồi ngoài thị trường không rõ ràng là một quyết định hợp lệ.",
        ),
      },
      {
        title: S("Revenge trading kills accounts", "Giao dịch trả thù phá tài khoản"),
        body: S(
          "Sau lệnh lỗ: dừng, ghi journal, nghỉ. Không bao giờ vào lệnh để 'gỡ' lệnh trước.",
          "Sau lệnh lỗ: dừng, ghi journal, nghỉ. Không bao giờ vào lệnh để 'gỡ' lệnh trước.",
        ),
      },
      {
        title: S("Journal every trade", "Ghi journal mọi lệnh"),
        body: S(
          "Không có dữ liệu thì không có cải thiện. Ghi lý do vào, lý do ra, cảm xúc, và kết quả của từng lệnh.",
          "Không có dữ liệu thì không có cải thiện. Ghi lý do vào, lý do ra, cảm xúc, và kết quả của từng lệnh.",
        ),
      },
    ],
  },
  {
    id: "week",
    icon: "calendar",
    title: S("Weekly Review Ritual", "Nghi thức cuối tuần"),
    intro: S(
      "Thị trường đóng cửa — bàn làm việc không đóng cửa. Tổng kết tuần trước khi bắt đầu tuần mới.",
      "Thị trường đóng cửa — bàn làm việc không đóng cửa. Tổng kết tuần trước khi bắt đầu tuần mới.",
    ),
    principles: [
      {
        title: S("Read the week, not the day", "Đọc tuần, không đọc ngày"),
        body: S(
          "Sau khi thị trường đóng cửa cuối tuần: tổng hợp tin tức, sự kiện kinh tế, số liệu báo cáo và diễn biến kỹ thuật của tuần trước khi lập kế hoạch tuần sau.",
          "Sau khi thị trường đóng cửa cuối tuần: tổng hợp tin tức, sự kiện kinh tế, số liệu báo cáo và diễn biến kỹ thuật của tuần trước khi lập kế hoạch tuần sau.",
        ),
      },
      {
        title: S("Plan Monday on Friday", "Lên kế hoạch thứ Hai ngay thứ Sáu"),
        body: S(
          "Bias tuần mới, các mốc giá quan trọng, và danh sách tin trong tuần — chuẩn bị xong trước khi thị trường mở cửa.",
          "Bias tuần mới, các mốc giá quan trọng, và danh sách tin trong tuần — chuẩn bị xong trước khi thị trường mở cửa.",
        ),
      },
    ],
  },
];

export type Philosophy = {
  manifesto: { en: string; vi: string };
  sections: PhilosophySection[];
};
