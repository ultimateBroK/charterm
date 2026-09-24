"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  BrainIcon,
  CpuIcon,
  CompassIcon,
  LayersIcon,
  Code2Icon,
  PlayIcon,
  CheckCircle2Icon,
  SparklesIcon,
  ExternalLinkIcon,
  ChevronRightIcon,
  ActivityIcon,
  ZapIcon,
  RotateCcwIcon,
  TerminalIcon,
  Gamepad2Icon,
  EyeIcon,
  NetworkIcon,
  WorkflowIcon,
  BinaryIcon,
  BoxesIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BlogArticleShell,
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleImage,
  type BlogSectionItem,
} from "../blog-article-shell";

/* ------------------------------------------------------------------ */
/* Table of Contents Sections                                         */
/* ------------------------------------------------------------------ */

const SECTIONS: BlogSectionItem[] = [
  { id: "khoi-nguon-world-models", label: "World Model Là Gì? Từ 1990 Đến JEPA Của Yann LeCun", icon: BrainIcon, cat: "Khái niệm", badge: "01" },
  { id: "state-of-the-art-2026", label: "Đỉnh Cao Công Nghệ 2026: Marble, Happy Oyster & Nvidia Cosmos", icon: SparklesIcon, cat: "Công nghệ", badge: "02" },
  { id: "bon-ho-kien-truc", label: "Phân Loại 4 Họ Kiến Trúc: JEPA, RSSM, MuZero & Diffusion", icon: LayersIcon, cat: "Cấu trúc", badge: "03" },
  { id: "thuc-hanh-pytorch", label: "Tự Tay Xây Dựng World Model: Encoder, Dynamics & Decoder", icon: Code2Icon, cat: "Code PyTorch", badge: "04" },
  { id: "ket-qua-so-sanh", label: "Huấn Luyện & Kiểm Thử Trên Atari BattleZone", icon: Gamepad2Icon, cat: "Thực nghiệm", badge: "05" },
];

/* ------------------------------------------------------------------ */
/* Interactive Simulator: Latent Dynamics Pipeline Explorer           */
/* ------------------------------------------------------------------ */

type SimulationAction = "turn_left" | "turn_right" | "move_forward" | "fire_cannon";

interface ActionDetail {
  id: SimulationAction;
  name: string;
  code: string;
  actionIdx: number;
  dynamicsPredict: string;
  visualEffect: string;
  latentShift: string;
}

const ACTION_DETAILS: Record<SimulationAction, ActionDetail> = {
  turn_left: {
    id: "turn_left",
    name: "Rẽ Trái (Turn Left)",
    code: "action = 2 # Discrete Action Space (ALE)",
    actionIdx: 2,
    dynamicsPredict: "Ma trận xoay góc nhìn camera ngược chiều kim đồng hồ, dịch chuyển tọa độ các vật thể sang bên phải màn hình.",
    visualEffect: "Dãy núi và xe tăng địch dạt sang phải; radar định vị góc quét mới.",
    latentShift: "Δz tập trung ở các chiều [12..28] mã hóa góc phương vị không gian.",
  },
  turn_right: {
    id: "turn_right",
    name: "Rẽ Phải (Turn Right)",
    code: "action = 3 # Discrete Action Space (ALE)",
    actionIdx: 3,
    dynamicsPredict: "Góc nhìn xoay thuận chiều kim đồng hồ, vật thể trượt sang trái trường quan sát.",
    visualEffect: "Cảnh quan trượt sang trái; phát hiện vật thể lạ xuất hiện ở rìa phải.",
    latentShift: "Δz đối xứng ngược hướng với hành động Turn Left.",
  },
  move_forward: {
    id: "move_forward",
    name: "Tiến Lên (Move Forward)",
    code: "action = 1 # Discrete Action Space (ALE)",
    actionIdx: 1,
    dynamicsPredict: "Quy luật phối cảnh xa gần: Tăng tỷ lệ kích thước vật thể phía trước, lưới mặt đất cuộn lùi về sau.",
    visualEffect: "Chướng ngại vật và xe tăng địch phóng to dần; cự ly thu hẹp.",
    latentShift: "Δz biến thiên mạnh ở các kênh biểu diễn chiều sâu và tỷ lệ cự ly z_depth.",
  },
  fire_cannon: {
    id: "fire_cannon",
    name: "Khai Hỏa (Fire Cannon)",
    code: "action = 10 # Discrete Action Space (ALE)",
    actionIdx: 10,
    dynamicsPredict: "Khởi tạo một thực thể đạn mới tại tâm ngắm tọa độ (x_0, y_0) với vector vận tốc tiến thẳng về phía trước.",
    visualEffect: "Đốm đạn laser xuất hiện ở giữa màn hình và thu nhỏ dần theo cự ly xa.",
    latentShift: "Kích hoạt cụm neuron đặc trưng cho vật thể động mới sinh trong không gian tiềm ẩn.",
  },
};

export function BeginnersGuideToWorldModelsArticle() {
  const [selectedAction, setSelectedAction] = useState<SimulationAction>("move_forward");
  const actionInfo = ACTION_DETAILS[selectedAction];

  return (
    <BlogArticleShell
      sections={SECTIONS}
      themeColor="blue"
      topicLabel="Deep Learning & Trí tuệ Không gian"
    >
      {/* ============================================================ */}
      {/* HERO INTRODUCTION                                           */}
      {/* ============================================================ */}
      <div className="space-y-6">
        <ArticleParagraph>
          Trong lĩnh vực Học máy (Machine Learning), một <strong>Mô hình Thế giới (World Model)</strong> là một hệ thống thần kinh có khả năng xây dựng một <strong>biểu diễn nội tại (internal representation)</strong> về môi trường xung quanh và dự đoán môi trường đó sẽ thay đổi ra sao theo thời gian để đáp ứng lại các hành động của tác tử.
        </ArticleParagraph>

        <ArticleParagraph>
          Nói một cách mộc mạc nhất: <strong>World Model là mô hình AI mô phỏng các quy luật vận động của thực tại — bao gồm vật lý học, tương tác va chạm giữa các vật thể và quan hệ nhân quả.</strong>
        </ArticleParagraph>

        {/* Cover Image with caption */}
        <ArticleImage
          src="/images/blog/a-beginners-guide-to-world-models/cover.jpg"
          alt="AI World Models - Latent Space & Physical Simulation"
          caption="Mô hình Thế giới (World Model): AI không chỉ ghi nhớ dữ liệu mà xây dựng một bản đồ mô phỏng tâm trí, dự đoán tương lai trước khi hành động."
        />

        <ArticleParagraph>
          Hiện nay, các World Model đang là trái tim cung cấp sức mạnh cho <strong>robot học (robotics), xe tự hành (autonomous driving)</strong> và các hệ sinh thái <strong>sinh video tương tác thời gian thực</strong>. Lý do là vì chúng cho phép trí tuệ nhân tạo có thể <em>&quot;suy nghĩ thấu đáo trước khi hành động&quot;</em> thông qua việc chạy hàng ngàn mô phỏng tâm trí (mental simulations) trong không gian số trước khi thực hiện một cử động cơ học thực tế.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
          <Card className="p-4 bg-muted/30 border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
              <ZapIcon className="size-3.5" /> Bản Chất Cốt Lõi
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Học quy luật nhân quả s_t, a_t → s_(t+1): Nếu tôi đang ở trạng thái này và làm hành động kia, thế giới sẽ biến chuyển thế nào?
            </p>
          </Card>

          <Card className="p-4 bg-muted/30 border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <BrainIcon className="size-3.5" /> Không Phải Transformer
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Dự đoán các khái niệm trừu tượng trong <strong>không gian tiềm ẩn liên tục (continuous latent space)</strong> thay vì đoán từng token chữ hoặc từng pixel bề mặt.
            </p>
          </Card>

          <Card className="p-4 bg-muted/30 border-border/80 space-y-2">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
              <CompassIcon className="size-3.5" /> Trí Tuệ Không Gian
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Cánh cổng bước sang AGI thế hệ mới: Đưa AI thoát khỏi chiếc hộp văn bản thuần túy để hiểu thế giới vật lý 3 chiều thực thụ.
            </p>
          </Card>
        </div>
      </div>

      {/* ============================================================ */}
      {/* SECTION 1: ORIGINS & YANN LECUN JEPA                         */}
      {/* ============================================================ */}
      <ArticleSection
        id="khoi-nguon-world-models"
        sectionBadge="01"
        title="World Model Là Gì? Từ 1990 Đến JEPA Của Yann LeCun"
        subtitle="Hành trình từ mạng hồi quy thập niên 90 tới tuyên ngôn kiến trúc tự chủ của giám đốc AI Meta."
        icon={BrainIcon}
        themeColor="blue"
      >
        <ArticleParagraph>
          Những ý tưởng sơ khai nhất về World Model đã xuất hiện từ thập niên 1990, khi các nhà nghiên cứu người Đức (tiêu biểu là Jürgen Schmidhuber) thiết kế các Mạng Nơ-ron Hồi quy (RNN) để dự đoán trạng thái tương lai từ chuỗi quan sát. Mục tiêu khi đó là huấn luyện các tác tử (agents) trong môi trường ảo mà không cần phải trải qua quá trình thử-và-sai tốn kém, nguy hiểm ngoài đời thực.
        </ArticleParagraph>

        <ArticleParagraph>
          Đến năm 2022, <strong>Yann LeCun</strong> (Giám đốc Khoa học AI của Meta, người đoạt giải Turing) đã làm sống lại toàn bộ làn sóng này bằng một tuyên ngôn mạnh mẽ: <strong>Trí tuệ nhân tạo đích thực đòi hỏi các mô hình có khả năng dự đoán thế giới, chứ không thể chỉ dựa vào việc khớp mẫu bề mặt (pure pattern matching) như các Large Language Model (LLM) hiện nay.</strong>
        </ArticleParagraph>

        <ArticleQuote
          quote="LLMs chỉ đoán từ tiếp theo mà không hiểu tính vật lý cơ bản. Trí tuệ thực sự cần một World Model để mô phỏng và suy luận nhân quả trong không gian tiềm ẩn."
          context="Yann LeCun — A Path Towards Autonomous Machine Intelligence (2022)"
        />

        <ArticleCallout variant="info" title="Đột phá mang tên JEPA (Joint Embedding Predictive Architecture)" icon={LayersIcon}>
          <p className="text-sm leading-relaxed">
            Mô hình World Model đầu tiên do Yann LeCun đề xuất chính là <strong>JEPA</strong>. Ý tưởng mang tính cách mạng của JEPA là: Mô hình học cách thế giới vận hành bằng cách <strong>dự đoán các biểu diễn trừu tượng trong không gian tiềm ẩn (latent space)</strong> thay vì cố gắng đoán từng pixel hình ảnh.
          </p>
          <p className="text-sm mt-2 leading-relaxed">
            Tại sao điều này lại tối quan trọng? Nếu bạn yêu cầu một mô hình sinh pixel dự đoán tương lai của một cái cây trong cơn gió, nó sẽ phí phạm hàng tỷ phép tính để đoán xem từng chiếc lá li ti rung rinh ra sao — một chi tiết hoàn toàn vô ích. JEPA loại bỏ sự lãng phí này, buộc AI chỉ tập trung vào các quy luật động lực học vĩ mô thực sự quan trọng.
          </p>
        </ArticleCallout>

        <ArticleParagraph>
          Năm 2024, Google công bố World Model <strong>Genie</strong> — một nguyên mẫu nghiên cứu cho phép bạn tạo ra và khám phá các thế giới game 2D tương tác vô tận chỉ từ một bức ảnh đơn lẻ. Hãng taxi tự hành Waymo (thuộc Alphabet) đã lập tức kế thừa nền tảng của Genie để xây dựng <em>Waymo World Model</em> phục vụ công tác mô phỏng hàng triệu kịch bản giao thông hiểm hóc cho xe không người lái.
        </ArticleParagraph>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 2: STATE OF THE ART 2026                             */}
      {/* ============================================================ */}
      <ArticleSection
        id="state-of-the-art-2026"
        sectionBadge="02"
        title="Đỉnh Cao Công Nghệ 2026: Marble, Happy Oyster & Nvidia Cosmos"
        subtitle="Khi những thế giới 3D tương tác thực thụ được sinh ra trong nháy mắt từ văn bản và trọng số mở."
        icon={SparklesIcon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Bước sang năm 2026, lĩnh vực World Models đã bùng nổ với những cột mốc chấn động từ các viện nghiên cứu và tập đoàn công nghệ hàng đầu:
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 my-6">
          <Card className="p-5 bg-card border-border/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-amber-400">World Labs (Fei-Fei Li)</span>
              <Badge variant="outline" className="text-amber-400 border-amber-500/30">Marble</Badge>
            </div>
            <h4 className="text-base font-bold text-foreground">Trí tuệ Không gian (Spatial Intelligence)</h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Được sáng lập bởi GS. Fei-Fei Li (mẹ đẻ ImageNet). <em>Marble</em> cho phép tạo ra các môi trường 3D hoàn chỉnh, có tính nhất quán vật lý cao và người dùng có thể đi dạo khám phá tự do chỉ từ các câu lệnh prompt.
            </p>
          </Card>

          <Card className="p-5 bg-card border-border/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-blue-400">Alibaba Cloud</span>
              <Badge variant="outline" className="text-blue-400 border-blue-500/30">Happy Oyster</Badge>
            </div>
            <h4 className="text-base font-bold text-foreground">Kiến tạo Thế giới Thời gian thực</h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Mô hình của Alibaba cho phép nhập prompt ngắn và sinh ra tức thì một thế giới mini 3D khép kín để người chơi tương tác như một tựa game sandbox trong thời gian thực.
            </p>
          </Card>

          <Card className="p-5 bg-card border-border/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-emerald-400">Nvidia (Tháng 6/2026)</span>
              <Badge variant="outline" className="text-emerald-400 border-emerald-500/30">Cosmos</Badge>
            </div>
            <h4 className="text-base font-bold text-foreground">Mô phỏng Trọng số Mở Toàn diện</h4>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Họ mô hình mở tối tân nhất hiện nay của Nvidia, kết hợp suy luận vật lý (physical reasoning), mô phỏng thế giới và tự động phát sinh hành động cho cánh tay robot và xe tự hành.
            </p>
          </Card>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 3: 4 ARCHITECTURES                                   */}
      {/* ============================================================ */}
      <ArticleSection
        id="bon-ho-kien-truc"
        sectionBadge="03"
        title="Phân Loại 4 Họ Kiến Trúc: JEPA, RSSM, MuZero & Diffusion"
        subtitle="Mổ xẻ 4 trường phái thiết kế mô hình thế giới đang định hình toàn bộ nền học máy hiện đại."
        icon={LayersIcon}
        themeColor="amber"
      >
        <ArticleParagraph>
          Mặc dù cùng chia sẻ mục tiêu xây dựng một bộ máy mô phỏng nội tại về môi trường, các kỹ sư AI đã phát triển 4 trường phái kiến trúc khác biệt rõ rệt về mặt toán học:
        </ArticleParagraph>

        <div className="space-y-4 my-6">
          <ArticlePillarCard
            pillarNumber="01"
            title="JEPA — Joint Embedding Predictive Architecture"
            badgeColor="blue"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Triệt tiêu hoàn toàn bộ giải mã pixel (Generative Decoder).
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground pt-1.5 leading-relaxed">
              Thay vì render lại ảnh, JEPA chỉ tính khoảng cách sai số giữa vector dự đoán và vector mục tiêu trong không gian biểu diễn ẩn. Giúp mô hình cực kỳ nhẹ, nhanh và tập trung 100% sức mạnh vào quy luật nhân quả lớn. Đại diện tiêu biểu: <strong>Meta V-JEPA</strong>.
            </p>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="02"
            title="RSSM — Recurrent Stochastic State Models"
            badgeColor="emerald"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Phân tách trạng thái thành Ký ức Xác định (Belief) & Yếu tố Ngẫu nhiên (Stochastic).
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground pt-1.5 leading-relaxed">
              Xử lý dữ liệu chuỗi thời gian bằng cách tách một nhánh <em>deterministic RNN state</em> (lưu trữ ký ức dài hạn) và một nhánh <em>stochastic state</em> (nắm bắt tính bất định và ngẫu nhiên của môi trường vật lý). Đại diện tiêu biểu: Dự án mã nguồn mở <strong>Dreamer / DreamerV3</strong> của Danijar Hafner.
            </p>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="03"
            title="Tree-Search Models (Mô Hình Cây Tìm Kiếm)"
            badgeColor="indigo"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Dự đoán trạng thái ẩn, giá trị hành động và phần thưởng để lập kế hoạch.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground pt-1.5 leading-relaxed">
              Không cần quan tâm khung hình tiếp theo trông thế nào. Mô hình chỉ dự đoán vector trạng thái ẩn tiếp theo, giá trị chiến lược ($V$) và phần thưởng tức thì ($r$), kết hợp thuật toán duyệt cây Monte Carlo (MCTS) để nhìn trước hàng chục nước đi. Đại diện tiêu biểu: <strong>Google DeepMind MuZero</strong>.
            </p>
          </ArticlePillarCard>

          <ArticlePillarCard
            pillarNumber="04"
            title="Generative Foundation Simulators (Bộ Mô Phỏng Khuếch Tán Nền Tảng)"
            badgeColor="purple"
          >
            <p className="text-sm text-foreground/90 font-medium">
              Sử dụng Diffusion Transformers (DiT) tự hồi quy trên kho video internet quy mô khổng lồ.
            </p>
            <p className="text-xs sm:text-sm text-muted-foreground pt-1.5 leading-relaxed">
              Vận hành như một engine đồ họa game thời gian thực do mạng nơ-ron điều khiển. Nhận prompt văn bản, hình ảnh và hành động điều khiển để sinh ra các khung hình video chân thực, mượt mà và bảo toàn tính nhất quán không gian-thời gian. Đại diện tiêu biểu: <strong>Google Genie</strong> và <strong>Nvidia Cosmos</strong>.
            </p>
          </ArticlePillarCard>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 4: BUILD A WORLD MODEL IN PYTORCH                     */}
      {/* ============================================================ */}
      <ArticleSection
        id="thuc-hanh-pytorch"
        sectionBadge="04"
        title="Tự Tay Xây Dựng World Model: Encoder, Dynamics & Decoder"
        subtitle="Hiện thực hóa mô hình SGF (Simple, Good, Fast) trên môi trường game kinh điển Atari BattleZone."
        icon={Code2Icon}
        themeColor="emerald"
      >
        <ArticleParagraph>
          Phương pháp dễ tiếp cận và trực quan nhất để học lập trình World Model chính là kiến trúc <strong>SGF (Simple, Good, Fast)</strong> (công bố tại arXiv:2506.02612v1). Đây là một mô hình động lực học tiềm ẩn đơn giản hóa, không dùng các vòng lặp hồi quy phức tạp (như LSTM), kết hợp với cấu trúc Autoencoder 3 thành phần kinh điển của David Ha & Jürgen Schmidhuber (2018).
        </ArticleParagraph>

        <ArticleParagraph>
          Chúng ta sẽ sử dụng tựa game kinh điển <strong>Atari BattleZone</strong> (`pip install ale-py gymnasium torch`): Bạn lái một chiếc xe tăng trong không gian 3D giả lập, đối đầu với xe tăng và tên lửa của đối phương trong không gian rời rạc gồm 18 hành động.
        </ArticleParagraph>

        {/* Observation Image from Notebook */}
        <ArticleImage
          src="/images/blog/a-beginners-guide-to-world-models/output_1.png"
          alt="Atari BattleZone raw observation"
          caption="Quan sát gốc từ môi trường Atari BattleZone: Kích thước 210x160 RGB với 18 hành động điều khiển rời rạc."
        />

        {/* The 3 Modules Explained */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-6">
          <div className="p-4 rounded-xl bg-card border border-blue-500/30 space-y-2">
            <div className="text-xs font-mono font-bold text-blue-400 uppercase">1. Bộ Mã Hóa (Encoder)</div>
            <h5 className="text-sm font-bold text-foreground">&quot;Chuyện gì đang xảy ra lúc này?&quot;</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Nén khung hình ảnh gốc x_t (1×64×64) thành một vector tiềm ẩn cô đọng z_t ∈ R¹²⁸ qua chuỗi tầng tích chập Conv2D.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-card border border-amber-500/30 space-y-2">
            <div className="text-xs font-mono font-bold text-amber-400 uppercase">2. Động Lực Học (Dynamics)</div>
            <h5 className="text-sm font-bold text-foreground">&quot;Điều gì xảy ra nếu ta làm hành động này?&quot;</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              <strong>Trái tim của World Model:</strong> Nhận vector z_t và embedding hành động a_t, dự đoán vector tương lai z_(t+1) mà không cần đụng đến pixel.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-card border border-emerald-500/30 space-y-2">
            <div className="text-xs font-mono font-bold text-emerald-400 uppercase">3. Bộ Giải Mã (Decoder)</div>
            <h5 className="text-sm font-bold text-foreground">&quot;Trạng thái tương lai trông thế nào?&quot;</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dịch ngược vector tiềm ẩn được dự đoán z_(t+1) thành khung hình mắt người có thể nhìn thấy được bằng các tầng ConvTranspose2D.
            </p>
          </div>
        </div>

        {/* Interactive Latent Dynamics Simulator */}
        <div className="my-8 p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-card via-background to-muted/40 border-2 border-primary/30 shadow-xl space-y-6">
          <div className="border-b border-border/60 pb-4">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <WorkflowIcon className="size-4" /> Mô Phỏng Tương Tác
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
              Trình Mô Phỏng Động Lực Học Không Gian Tiềm Ẩn (Latent Dynamics)
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Chọn một hành động điều khiển để xem mạng nơ-ron Dynamics biến đổi không gian tiềm ẩn như thế nào trước khi giải mã ra khung hình tương lai.
            </p>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(ACTION_DETAILS) as SimulationAction[]).map((key) => {
              const item = ACTION_DETAILS[key];
              const isSelected = selectedAction === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedAction(key)}
                  className={cn(
                    "p-3 rounded-xl border text-left transition-all cursor-pointer select-none space-y-1",
                    isSelected
                      ? "bg-primary/10 border-primary shadow-sm text-foreground"
                      : "bg-muted/20 border-border hover:bg-muted/40 text-muted-foreground"
                  )}
                >
                  <div className="text-xs font-mono font-bold">{item.name}</div>
                  <div className="text-[10px] opacity-70 font-mono">Action ID: {item.actionIdx}</div>
                </button>
              );
            })}
          </div>

          {/* Pipeline flow visualizer */}
          <div className="p-5 rounded-xl bg-card border border-border/80 space-y-4 font-mono text-xs sm:text-sm">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-b border-border/60 pb-3">
              <span className="text-amber-400 font-bold flex items-center gap-2">
                <TerminalIcon className="size-4" /> Mã lệnh: {actionInfo.code}
              </span>
              <Badge variant="outline" className="text-primary border-primary/30">
                Latent Tensor z ∈ R¹²⁸
              </Badge>
            </div>

            <div className="space-y-3 text-muted-foreground">
              <div className="p-3 rounded-lg bg-muted/20 border border-border/50">
                <strong className="text-foreground block mb-1">⚡ Dự đoán của Dynamics Network:</strong>
                {actionInfo.dynamicsPredict}
              </div>

              <div className="p-3 rounded-lg bg-muted/20 border border-border/50">
                <strong className="text-foreground block mb-1">📐 Dịch chuyển trong không gian tiềm ẩn (Latent Shift):</strong>
                {actionInfo.latentShift}
              </div>

              <div className="p-3 rounded-lg bg-muted/20 border border-border/50">
                <strong className="text-foreground block mb-1">🖼️ Khung hình tái tạo qua Decoder:</strong>
                {actionInfo.visualEffect}
              </div>
            </div>
          </div>
        </div>

        {/* PyTorch Code Walkthrough */}
        <div className="space-y-4 my-6">
          <h4 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
            <Code2Icon className="size-4 text-emerald-400" /> Hiện Thực Hóa Bằng Mã Nguồn PyTorch
          </h4>

          <div className="p-4 rounded-xl bg-black/90 text-zinc-200 font-mono text-xs overflow-x-auto border border-zinc-800 space-y-2">
            <div className="text-zinc-500">// 1. Khởi tạo Dynamics Module nhận Latent State (128) + Action Embedding (32)</div>
            <pre className="text-emerald-400 leading-relaxed">
{`class Dynamics(nn.Module):
    def __init__(self):
        super().__init__()
        self.action_embedding = nn.Embedding(N_ACTIONS, 32)
        self.net = nn.Sequential(
            nn.Linear(LATENT_SIZE + 32, 256),
            nn.ReLU(),
            nn.Linear(256, 256),
            nn.ReLU(),
            nn.Linear(256, LATENT_SIZE),
        )

    def forward(self, latent, action):
        action_emb = self.action_embedding(action)
        x = torch.cat([latent, action_emb], dim=1)
        return self.net(x)`}
            </pre>
          </div>

          <ArticleCallout variant="neutral" title="Hàm Mất Mát Kép (Dual Loss Function)" icon={BinaryIcon}>
            <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed font-mono">
              Loss = Latent_Loss + 0.5 * Image_Loss
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-1 text-xs text-muted-foreground">
              <li><strong>Latent Loss (MSE):</strong> So khớp vector tiềm ẩn dự đoán z_(t+1) với vector thực tế z_(t+1) trích xuất từ ảnh bước tiếp theo.</li>
              <li><strong>Image Loss (MSE):</strong> So khớp khung hình tái tạo từ Decoder với ảnh quan sát thực tế pixel-by-pixel.</li>
            </ul>
          </ArticleCallout>
        </div>
      </ArticleSection>

      {/* ============================================================ */}
      {/* SECTION 5: EXPERIMENTS & RESULTS                             */}
      {/* ============================================================ */}
      <ArticleSection
        id="ket-qua-so-sanh"
        sectionBadge="05"
        title="Huấn Luyện & Kiểm Thử Trên Atari BattleZone"
        subtitle="Đối chiếu trực tiếp giữa khung hình game thực tế và khung hình do World Model 'tưởng tượng' ra."
        icon={Gamepad2Icon}
        themeColor="purple"
      >
        <ArticleParagraph>
          Sau khi thu thập 20.000 bước chuyển trạng thái vào bộ đệm Replay Buffer và huấn luyện qua 20.000 bước tối ưu hóa Adam, mô hình đã học được cách dự đoán chính xác diễn biến của môi trường:
        </ArticleParagraph>

        {/* Evaluation Image 1: Real vs Preprocessed vs World Model Prediction */}
        <ArticleImage
          src="/images/blog/a-beginners-guide-to-world-models/output_2.png"
          alt="Visual comparison: Real Game vs Preprocessed vs World Model Prediction"
          caption="Kết quả kiểm thử trực quan: (1) Khung hình thực tế của game, (2) Khung hình tiền xử lý xám 64x64, (3) Khung hình do World Model tự suy luận và dự đoán qua không gian tiềm ẩn."
        />

        <ArticleParagraph>
          Quan sát biểu đồ kết quả trên, ta nhận thấy một hiện tượng then chốt: Mặc dù khung hình tái tạo từ Decoder có độ mờ nhẹ (do quá trình nén mất mát thông tin của bộ tích chập xuống kích thước $64\times 64$), nhưng <strong>vị trí hình học của chướng ngại vật, xe tăng đối phương và đường chân trời đã được World Model dự đoán chính xác tuyệt đối</strong> theo đúng hướng di chuyển của hành động được kích hoạt!
        </ArticleParagraph>

        {/* Second Evaluation from author's notebook */}
        <ArticleImage
          src="/images/blog/a-beginners-guide-to-world-models/output_3.png"
          alt="World model prediction test with different action"
          caption="Kiểm thử với hành động ngẫu nhiên khác: Mô hình dự đoán chính xác sự biến mất hoặc dịch chuyển của vật thể khi xe tăng đổi hướng."
        />

        {/* Author Bio Banner */}
        <div className="my-8 pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <div className="text-sm font-bold text-foreground">Tác giả: Mauro Di Pietro</div>
            <p className="text-xs text-muted-foreground">
              Nhà nghiên cứu Khoa học Dữ liệu & AI tại Towards Data Science. Mã nguồn đầy đủ có sẵn trên GitHub.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="https://github.com/mdipietro09/WorldModel/tree/main" target="_blank" rel="noopener noreferrer">
                <Code2Icon className="size-3.5 mr-1.5" /> Mã nguồn GitHub
              </Link>
            </Button>
            <Button variant="default" size="sm" asChild>
              <Link href="https://towardsdatascience.com/a-beginners-guide-to-world-models/" target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon className="size-3.5 mr-1.5" /> Bài gốc TDS
              </Link>
            </Button>
          </div>
        </div>
      </ArticleSection>
    </BlogArticleShell>
  );
}
