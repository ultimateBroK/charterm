"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import {
  FlameIcon,
  RadioIcon,
  MapPinIcon,
  UsersIcon,
  HeartIcon,
  ShieldAlertIcon,
  Flower2Icon,
  Share2Icon,
  Globe2Icon,
  EyeIcon,
  MessageSquareIcon,
  TrendingUpIcon,
  MusicIcon,
  TreeDeciduousIcon,
  BanIcon,
  XCircleIcon,
  BookmarkIcon,
  PaletteIcon,
} from "lucide-react";
import {
  ArticleSection,
  ArticleCard,
  ArticleCallout,
  ArticleParagraph,
  ArticlePillarCard,
  ArticleQuote,
  ArticleImage,
} from "@/components/blog/blog-article-shell";
import { Badge } from "@/components/panelui/badge";
import { Card } from "@/components/panelui/card";
import { cn } from "@/lib/utils";

export function Part4GenZGocCay55VaCuocChienTruyenThong() {
  return (
    <>
      <ArticleSection
        id="gen-z-the-he-so-khong"
        title="Gen Z: Thế Hệ Của Những Con Số 0 & Tuyên Ngôn 'Chúng Tao Sẽ Không Đẻ'"
        subtitle="Tâm lý bất lực của thế hệ trẻ khi chứng kiến đặc quyền vượt trên luật pháp và làn sóng phản kháng im lặng."
        icon={UsersIcon}
      >
        <ArticleParagraph>
          Các thế hệ sinh trong thập niên 1970 - 1990 thường chấp nhận gù lưng thỏa hiệp để giữ yên ổn cho gia đình và tài sản. <strong>Gen Z thì khác: họ là thế hệ của những con số 0</strong>.
        </ArticleParagraph>

        <ArticleImage
          src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-25.jpg"
          alt="Tranh của Anh Trọc Comic: Tất cả là tại Gen Z"
          caption="Tranh biếm họa: Mọi áp lực kinh tế và suy giảm dân số đều bị đổ lên đầu Gen Z"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 my-6">
          <Card className="p-5 sm:p-6 bg-muted/40 border-border">
            <span className="text-[15px] sm:text-base font-bold text-foreground flex items-center gap-1.5 mb-1.5">
              <XCircleIcon className="size-4 text-muted-foreground shrink-0" />
              <span>Không Tài Sản, Không Nhà Ở</span>
            </span>
            <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
              Giá nhà gấp 30-50 lần thu nhập trung bình. Nhịn ăn 50 năm cũng không mua nổi căn hộ ngoại ô trước cơn sốt đất của liên minh quan chức - tài phiệt.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 bg-muted/40 border-border">
            <span className="text-[15px] sm:text-base font-bold text-foreground flex items-center gap-1.5 mb-1.5">
              <XCircleIcon className="size-4 text-muted-foreground shrink-0" />
              <span>Không An Sinh, Bất Bình Đẳng</span>
            </span>
            <p className="text-sm sm:text-[14.5px] text-foreground/80 leading-relaxed">
              Gian lận Chuyên Tuyên Quang cướp mất niềm tin khoa cử. Lương khởi điểm 6-8 triệu nhưng gánh nặng chi phí sinh hoạt và phòng trọ tù túng đè bẹp hy vọng.
            </p>
          </Card>

          <Card className="p-5 sm:p-6 bg-red-500/10 border-red-500/30">
            <span className="text-[15px] sm:text-base font-bold text-red-400 flex items-center gap-1.5 mb-1.5">
              <FlameIcon className="size-4 text-red-400 shrink-0" />
              <span>Không Còn Gì Để Mất</span>
            </span>
            <p className="text-sm sm:text-[14.5px] text-foreground/85 leading-relaxed">
              Thuế má, công an hay dọa mất ghế chỉ hiệu nghiệm với người có tài sản để mất. Gen Z trắng tay, nên họ chẳng còn gì để sợ.
            </p>
          </Card>
        </div>

        <ArticleQuote
          quote="Tao thà không để một đứa trẻ xuất hiện trên đời, còn hơn để nó phải gánh chịu những u uất, bất công và chiếc 'lưng gù' mà thế hệ trước chưa thể nắn thẳng. Chúng tao sẽ không đẻ."
          context="Bocchi981, tuyên ngôn của một thế hệ không nhượng bộ"
        />
      </ArticleSection>

      <ArticleSection
        id="goc-cay-55-va-phan-ung-xa-hoi"
        title="Gốc Cây 55, MCK (HVL), Bão Mạng Threads & Sự Hoảng Loạn Của Kẻ Cai Trị"
        subtitle="Từ những bó hoa tưởng niệm trên phố Nguyễn Huy Tự đến làn sóng thảo luận vượt kiểm duyệt trên không gian mạng."
        icon={TreeDeciduousIcon}
      >
        <ArticleParagraph>
          Cơn bão mạng khởi phát từ hai chuyện tưởng không dính dáng nhau. 500ha rừng đèo Hải Vân bị cạo trọc để phân lô bán nền. Rồi Sở Văn hóa TP.HCM (thuộc quản lý Bộ của bà Thanh) ép rapper MCK gỡ 19/30 bài hát trong album <em>HVL</em>.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-26.jpg"
            alt="Đèo Hải Vân bị ủi phẳng rừng tự nhiên"
            caption="Đèo Hải Vân bị cạo trọc: mồi lửa ban đầu châm ngòi làn sóng phẫn nộ của giới trẻ"
          />

          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-27.png"
            alt="Từ khóa Nguyễn Sỹ Cương top 1 Trending Threads"
            caption="Từ khóa #NguyenSyCuong lọt top 1 Trending Threads với hơn 1 triệu lượt thảo luận"
          />
        </div>

        <ArticleCallout variant="warning" title="Phản đòn mạng xã hội: 'Bịt miệng rapper, thả kẻ giết người?'">
          <p className="text-[15px] sm:text-base leading-relaxed">
            Hành vi bức ép nghệ sĩ trẻ đã kích hoạt câu hỏi ngược lại từ hàng triệu Gen Z: <em>&quot;Rapper hát vài câu bậy bạ thì bị xua sở ngành dập trong một nốt nhạc; còn lão Nguyễn Sỹ Cương (chồng Bộ trưởng Văn hóa) lái BMW đâm chết nữ sinh đứt lìa chân, ngâm án hơn 1 năm trời thì bộ máy giả mù giả điếc?&quot;</em>
          </p>
        </ArticleCallout>

        {/* Phong Trào Đặt Hoa Tưởng Niệm Gốc Cây 55 */}
        <h3 className="text-lg sm:text-xl font-bold text-foreground mt-8 mb-3 flex items-center gap-2">
          <Flower2Icon className="size-5 text-rose-500" />
          Phong Trào Đặt Hoa Tại Gốc Cây 55 & Trò Hề Công An Canh Cây
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-28.png"
            alt="Gốc cây 55 ngập tràn hoa tươi tưởng niệm của các bạn trẻ"
            caption="Chiều 13/8/2026: Hàng trăm bó hoa tươi từ khắp nơi gửi về đặt dưới Gốc cây số 55"
          />

          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-29.png"
            alt="Những dòng thông điệp xót xa gửi tới em Mina"
            caption="Những dòng thư tay và lời nguyện cầu đòi lại công lý cho linh hồn em Mina"
          />
        </div>

        <ArticleParagraph>
          Đến ngày 14/8/2026, nhà chức trách lộ rõ sự hoảng loạn. Họ điều dân phòng, tổ dân phố và công an mặc thường phục ra đứng gác quanh Gốc cây 55, ngăn người dân đặt hoa rồi liên tục gom hoa vứt vào xe rác.
        </ArticleParagraph>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6">
          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-30.jpg"
            alt="Công an và dân phòng đứng canh gác gốc cây 55"
            caption="Lực lượng chức năng mặc thường phục lập chốt canh gác... một gốc cây để ngăn đặt hoa"
          />

          <ArticleImage
            src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-36.png"
            alt="Gốc cây số 55 bị bôi đen số hiệu"
            caption="Gốc cây số 55 bị bôi sơn đen số hiệu nhằm xóa bỏ dấu vết 'Cây Công Lý'"
          />
        </div>

        {/* Kháng Cự Kỹ Thuật Số Phi Tập Trung */}
        <ArticleCard variant="default">
          <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-3">
            <div>
              <h4 className="font-bold text-base sm:text-lg text-foreground">Nghệ thuật phản kháng phi tập trung của Gen Z: Vô hiệu hóa bẫy an ninh</h4>
              <p className="text-sm text-muted-foreground">Khi lòng trắc ẩn chiến thắng bộ máy tuyên truyền và bạo lực</p>
            </div>
            <Badge variant="outline" className="text-xs font-mono">Kháng cự số</Badge>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm text-foreground/85 my-2">
            <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
              <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
                <BookmarkIcon className="size-4 text-primary shrink-0" />
                <span>Nơ trắng trên cặp sách</span>
              </span>
              Học sinh và sinh viên rủ nhau thắt nơ trắng hoặc đen lên balo tưởng nhớ em Mina. Công an khó lòng lục soát hàng triệu chiếc cặp trên đường phố.
            </div>

            <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
              <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
                <Globe2Icon className="size-4 text-info shrink-0" />
                <span>Di tích kỹ thuật số &amp; VPN</span>
              </span>
              Họ dựng website thắp nến số, dịch hồ sơ vụ án sang 5 thứ tiếng (Anh, Trung, Nhật, Hàn) rồi rải lên X, Reddit, VOZ và Internet Archive.
            </div>

            <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
              <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
                <BanIcon className="size-4 text-destructive shrink-0" />
                <span>Né bẫy kích động biểu tình</span>
              </span>
              Họ bỏ qua các bài viết nặc danh xúi giục xuống đường gây rối, khiến xe thùng và dùi cui của lực lượng an ninh không có đất dùng.
            </div>

            <div className="p-3.5 rounded-lg bg-muted/40 border border-border">
              <span className="font-bold text-foreground flex items-center gap-1.5 mb-1 text-[15px]">
                <PaletteIcon className="size-4 text-warning shrink-0" />
                <span>Tranh vẽ &amp; Meme châm biếm</span>
              </span>
              Hàng ngàn bức vẽ (như loạt minh họa của heominiu) và thơ châm biếm lan rộng khắp mạng, dập cách nào cũng không hết.
            </div>
          </div>

          <div className="mt-4">
            <ArticleImage
              src="/images/blog/tham-hoa-cong-ly-vu-an-nguyen-sy/fig-31.png"
              alt="Tranh vẽ tưởng niệm em Mina của heominiu"
              caption="Tác phẩm nghệ thuật tưởng niệm em Mina của nghệ sĩ heominiu: 'Một cánh bướm gãy cánh'"
            />
          </div>
        </ArticleCard>
      </ArticleSection>
    </>
  );
}
