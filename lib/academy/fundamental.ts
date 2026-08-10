import type { Chapter } from "./types";

/**
 * Chương fundamental — Phân tích cơ bản (Fundamental Analysis).
 * Bài giảng dài: mỗi khái niệm đi kèm định nghĩa, ví dụ, công thức (nếu có)
 * và lưu ý thực chiến. Song ngữ en/vi.
 */
export const fundamentalChapter: Chapter = {
  slug: "fundamental",
  icon: "landmark",
  title: { en: "Fundamental Analysis", vi: "Phân tích cơ bản" },
  tagline: {
    en: "Why currencies move: central banks, interest rates, economic data and the macro forces that drive long-term trends.",
    vi: "Vì sao tiền tệ di chuyển: ngân hàng trung ương, lãi suất, dữ liệu kinh tế và các lực lượng vĩ mô dẫn dắt xu hướng dài hạn.",
  },
  sections: [
    {
      id: "tong-quan",
      title: { en: "What is Fundamental Analysis?", vi: "Phân tích cơ bản là gì" },
      lead: {
        en: "Fundamental analysis (FA) studies the economy behind a currency — growth, inflation, employment and policy — to judge whether a currency is getting stronger or weaker over time.",
        vi: "Phân tích cơ bản (FA) nghiên cứu nền kinh tế đằng sau một đồng tiền — tăng trưởng, lạm phát, việc làm và chính sách — để đánh giá đồng tiền đó đang mạnh lên hay yếu đi theo thời gian.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "A currency is not a company with a balance sheet — it is a claim on an entire economy. Its value reflects how investors collectively rate that economy's growth, inflation, trade balance and the credibility of its central bank. When the data improves, capital flows in and the currency appreciates; when it deteriorates, capital leaves and the currency falls.\\n\\nUnlike technical analysis, which reads price itself, FA asks *why* price moves. It works on the logic of supply and demand for money: strong growth attracts foreign investment, which requires buying the local currency; high inflation erodes purchasing power and pushes the central bank to act; higher interest rates reward holding that currency. Every major trend in forex — the dollar's surges, the yen's decades of weakness — can be traced back to these fundamentals.\\n\\n**The practical trader's view:** FA is the engine, TA is the steering wheel. Fundamentals tell you the direction and the fuel; technicals tell you when to enter and where to place the stop. The most dangerous trader is the one who uses only one of the two.",
            vi: "Một đồng tiền không phải công ty có bảng cân đối kế toán — nó là quyền đòi nợ đối với cả một nền kinh tế. Giá trị của nó phản ánh cách nhà đầu tư tập thể chấm điểm tăng trưởng, lạm phát, cán cân thương mại và độ tin cậy của ngân hàng trung ương nước đó. Khi dữ liệu cải thiện, dòng vốn chảy vào và đồng tiền lên giá; khi dữ liệu xấu đi, dòng vốn rút ra và đồng tiền mất giá.\\n\\nKhác với phân tích kỹ thuật vốn chỉ đọc giá, FA hỏi *vì sao* giá di chuyển. Nó dựa trên logic cung cầu của tiền: tăng trưởng mạnh thu hút đầu tư nước ngoài, mà đầu tư nước ngoài thì phải mua đồng nội tệ; lạm phát cao bào mòn sức mua và buộc ngân hàng trung ương hành động; lãi suất cao hơn khiến việc nắm giữ đồng tiền đó trở nên hấp dẫn. Mọi xu hướng lớn của forex — cơn sốt đồng đô la, hàng thập kỷ yếu kém của đồng yên — đều truy được về những yếu tố cơ bản này.\\n\\n**Góc nhìn của trader thực chiến:** FA là động cơ, TA là tay lái. Yếu tố cơ bản cho bạn hướng đi và nhiên liệu; kỹ thuật cho bạn thời điểm vào lệnh và chỗ đặt stop. Trader nguy hiểm nhất là người chỉ dùng một trong hai.",
          },
        },
        {
          type: "definition",
          term: { en: "Macro fundamentals", vi: "Yếu tố cơ bản vĩ mô" },
          body: {
            en: "Economy-wide forces that shape currency value: GDP growth, inflation, employment, interest rates, trade balances and political stability. They change slowly but their effects compound over weeks and months.",
            vi: "Các lực lượng cấp nền kinh tế định hình giá trị tiền tệ: tăng trưởng GDP, lạm phát, việc làm, lãi suất, cán cân thương mại và ổn định chính trị. Chúng thay đổi chậm nhưng hiệu ứng tích lũy qua nhiều tuần, nhiều tháng.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "**Slow but durable** — a fundamental shift can drive a trend for months; a news spike lasts minutes",
              vi: "**Chậm nhưng bền** — một sự thay đổi cơ bản có thể dẫn dắt xu hướng hàng tháng; cú sốc tin tức chỉ kéo dài vài phút",
            },
            {
              en: "**Causes, not symptoms** — FA explains why the chart looks the way it does",
              vi: "**Nguyên nhân, không phải triệu chứng** — FA giải thích vì sao biểu đồ lại trông như vậy",
            },
            {
              en: "**Works best on H4–W1** — macro themes need time and space to play out",
              vi: "**Hiệu quả nhất trên H4–W1** — chủ đề vĩ mô cần thời gian và không gian để bung ra",
            },
            {
              en: "**Hard to time** — the market often prices in good news before it is official",
              vi: "**Khó canh thời điểm** — thị trường thường định giá tin tốt trước khi tin chính thức được công bố",
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "The limits of FA for short-term trading", vi: "Giới hạn của FA với giao dịch ngắn hạn" },
          body: {
            en: "On M15–H1, fundamentals are mostly noise: the market already knows the GDP number, so the reaction is about the *difference* from expectation, not the number itself. FA tells you which way the tide flows; it cannot tell you when the next wave arrives. Day traders should use FA as context and TA as the trigger.",
            vi: "Trên M15–H1, yếu tố cơ bản gần như là nhiễu: thị trường đã biết con số GDP rồi, nên phản ứng nằm ở *chênh lệch* so với kỳ vọng, chứ không phải bản thân con số. FA cho bạn biết thủy triều chảy về đâu; nó không thể cho bạn biết con sóng tiếp theo đến khi nào. Trader trong ngày nên dùng FA làm bối cảnh và TA làm cò súng.",
          },
        },
      ],
    },
    {
      id: "lai-suat",
      title: { en: "Interest Rates and Central Banks", vi: "Lãi suất và ngân hàng trung ương" },
      lead: {
        en: "Interest rates are the single most important driver of currency value. Central banks set them, and every FX trader watches the four giants: the Fed, the ECB, the BoJ and the BoE.",
        vi: "Lãi suất là động lực quan trọng nhất đối với giá trị tiền tệ. Ngân hàng trung ương quyết định chúng, và mọi trader FX đều theo dõi bốn gã khổng lồ: Fed, ECB, BoJ và BoE.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Why does a rate change move a currency? Because money flows toward yield. If US rates rise while Japanese rates stay at zero, an investor can borrow yen cheaply and buy dollars to earn the difference — demand for dollars rises, and USDJPY climbs. This is the **interest rate differential** at work, and it is the backbone of every major currency move.\\n\\nCentral banks steer rates to balance two goals: price stability (low, stable inflation) and maximum sustainable employment. When inflation runs hot, they hike to cool demand; when the economy stalls, they cut to stimulate borrowing. Markets do not wait for the decision — they trade the *expectation* of it, which is why rate speculation (\"will they hike 25bp or 50bp?\") often moves price more than the decision itself.\\n\\nThe four giants differ in style. The **Fed** is the world's most influential central bank — USD is on one side of ~88% of all FX trades, so Fed policy sets the global tone. The **ECB** manages the eurozone, a bloc of 20 countries, which makes its decisions slow and political. The **BoJ** has run ultra-loose policy for decades, keeping rates near zero or negative; when the BoJ even hints at tightening, the whole carry-trade universe trembles. The **BoE** is data-driven and reacts sharply to UK inflation, which is famously volatile.",
            vi: "Vì sao thay đổi lãi suất làm đồng tiền di chuyển? Vì dòng tiền chảy về nơi có lợi suất cao. Nếu lãi suất Mỹ tăng trong khi lãi suất Nhật vẫn ở 0%, nhà đầu tư có thể vay yên rẻ và mua đô la để hưởng chênh lệch — nhu cầu đô la tăng, và USDJPY leo dốc. Đây chính là **chênh lệch lãi suất (interest rate differential)** đang vận hành, và nó là xương sống của mọi biến động tiền tệ lớn.\\n\\nNgân hàng trung ương điều khiển lãi suất để cân bằng hai mục tiêu: ổn định giá cả (lạm phát thấp, ổn định) và việc làm bền vững ở mức tối đa. Khi lạm phát nóng, họ tăng lãi suất để hạ nhiệt cầu; khi kinh tế trì trệ, họ hạ lãi suất để kích thích vay mượn. Thị trường không chờ quyết định — họ giao dịch *kỳ vọng* về nó, đó là lý do việc đồn đoán lãi suất (\"họ sẽ tăng 25bp hay 50bp?\") thường đẩy giá mạnh hơn chính quyết định.",
          },
        },
        {
          type: "definition",
          term: { en: "Hawkish / Dovish", vi: "Diều hâu / Bồ câu" },
          body: {
            en: "Hawkish means leaning toward tighter policy — raising rates or reducing stimulus to fight inflation — which tends to strengthen the currency. Dovish means leaning toward looser policy — cutting rates or adding stimulus to support growth — which tends to weaken it.",
            vi: "Diều hâu (hawkish) nghĩa là nghiêng về chính sách thắt chặt — tăng lãi suất hoặc thu hẹp kích thích để chống lạm phát — thường làm đồng tiền mạnh lên. Bồ câu (dovish) nghĩa là nghiêng về chính sách nới lỏng — hạ lãi suất hoặc bơm thêm kích thích để hỗ trợ tăng trưởng — thường làm đồng tiền yếu đi.",
          },
        },
        {
          type: "formula",
          label: { en: "Interest rate differential (example: AUDJPY)", vi: "Chênh lệch lãi suất (ví dụ: AUDJPY)" },
          body: "differential = r(base) − r(quote)\n= r(AUD) − r(JPY)\n= 4.10% − 0.10% = +4.00% (positive → AUD tends to strengthen vs JPY)",
        },
        {
          type: "prose",
          body: {
            en: "The market does not just trade today's rate — it trades the **whole expected path** of future rates. A central bank statement that sounds even slightly more hawkish than expected (\"we remain vigilant about upside risks to inflation\") can rally a currency for days, even if the rate itself is unchanged. That is why traders read every sentence of the policy statement and the press conference, not just the headline number.\\n\\nRate decisions are published on a fixed schedule — the Fed eight times a year, the ECB and BoE eight, the BoJ eight — always with a statement, and for the Fed/ECB/BoE, a press conference after. Around those moments, volatility explodes and spreads widen; professional traders either stand aside or position well in advance.",
            vi: "Thị trường không chỉ giao dịch lãi suất hôm nay — họ giao dịch **toàn bộ lộ trình kỳ vọng** của lãi suất tương lai. Một tuyên bố của ngân hàng trung ương nghe có vẻ diều hâu hơn kỳ vọng dù chỉ một chút (\"chúng tôi vẫn cảnh giác với rủi ro lạm phát tăng\") có thể đẩy đồng tiền tăng nhiều ngày, kể cả khi lãi suất không đổi. Đó là lý do trader đọc từng câu trong tuyên bố chính sách và buổi họp báo, chứ không chỉ con số tiêu đề.\\n\\nLịch họp lãi suất được công bố cố định — Fed 8 lần/năm, ECB và BoE 8 lần, BoJ 8 lần — luôn kèm tuyên bố, và với Fed/ECB/BoE còn có họp báo sau đó. Quanh những thời điểm này, biến động bùng nổ và spread nới rộng; trader chuyên nghiệp hoặc đứng ngoài, hoặc định vị từ trước.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "The surprise, not the number", vi: "Điều bất ngờ, không phải con số" },
          body: {
            en: "A 25bp hike can crash a currency if the market priced in 50bp. The reaction depends on the gap between expectation and reality — what traders call \"priced in\". Before any rate decision, ask: what is the consensus, and what has the market already paid for? Trade the delta, not the headline.",
            vi: "Tăng 25bp có thể làm đồng tiền lao dốc nếu thị trường đã định giá 50bp. Phản ứng phụ thuộc khoảng cách giữa kỳ vọng và thực tế — thứ trader gọi là \"đã định giá trước\" (priced in). Trước mọi quyết định lãi suất, hãy hỏi: kỳ vọng đồng thuận là gì, và thị trường đã trả tiền cho điều gì? Giao dịch phần chênh lệch, không giao dịch con số tiêu đề.",
          },
        },
      ],
    },
    {
      id: "du-lieu-kinh-te",
      title: { en: "Key Economic Data", vi: "Dữ liệu kinh tế quan trọng" },
      lead: {
        en: "Between rate decisions, economic releases are the heartbeat of FX. Five numbers matter most: CPI, NFP, GDP, PMI and retail sales.",
        vi: "Giữa các kỳ họp lãi suất, các bản tin kinh tế là nhịp đập của FX. Năm con số quan trọng nhất: CPI, NFP, GDP, PMI và doanh số bán lẻ.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Economic data is how the market verifies its view of the economy between rate decisions. Each release is a test: does reality match the consensus forecast? A beat (better than expected) generally lifts the currency; a miss (worse than expected) weighs on it — but only if the surprise is big enough to change the rate path. A CPI miss of 0.1% means little; a CPI surprise of 0.4% can repaint the entire rate outlook and move EURUSD 100+ pips in minutes.\\n\\n**CPI (Consumer Price Index)** measures inflation — the single most watched number in FX because it directly drives rate policy. **NFP (Non-Farm Payrolls)** counts US jobs added outside farming, released on the first Friday of the month; strong jobs mean a strong economy and a more hawkish Fed. **GDP** is the broadest growth gauge but is quarterly and heavily revised, so its market impact is usually muted. **PMI** (Purchasing Managers' Index) surveys business activity monthly; above 50 means expansion, below 50 contraction, and it leads GDP by months. **Retail sales** measure consumer spending, which is ~70% of the US economy.",
            vi: "Dữ liệu kinh tế là cách thị trường kiểm chứng quan điểm về nền kinh tế giữa các kỳ họp lãi suất. Mỗi bản tin là một bài kiểm tra: thực tế có khớp dự báo đồng thuận không? Vượt kỳ vọng (beat) thường đẩy đồng tiền lên; hụt kỳ vọng (miss) thường kéo đồng tiền xuống — nhưng chỉ khi mức bất ngờ đủ lớn để thay đổi lộ trình lãi suất. CPI hụt 0,1% chẳng nghĩa lý gì; CPI bất ngờ 0,4% có thể vẽ lại toàn bộ triển vọng lãi suất và đẩy EURUSD 100+ pip chỉ trong vài phút.\\n\\n**CPI (Chỉ số giá tiêu dùng)** đo lạm phát — con số được theo dõi nhiều nhất trong FX vì nó trực tiếp dẫn dắt chính sách lãi suất. **NFP (bảng lương phi nông nghiệp)** đếm số việc làm mới của Mỹ ngoài khu vực nông nghiệp, công bố vào thứ Sáu đầu tiên của tháng; việc làm mạnh nghĩa là nền kinh tế khỏe và Fed nghiêng về diều hâu hơn. **GDP** là thước đo tăng trưởng rộng nhất nhưng công bố theo quý và bị điều chỉnh nhiều, nên tác động thị trường thường nhạt. **PMI (chỉ số nhà quản trị mua hàng)** khảo sát hoạt động kinh doanh hằng tháng; trên 50 là mở rộng, dưới 50 là thu hẹp, và nó dẫn dắt GDP trước vài tháng. **Doanh số bán lẻ** đo chi tiêu tiêu dùng — chiếm khoảng 70% nền kinh tế Mỹ.",
          },
        },
        {
          type: "table",
          caption: { en: "Key US releases every FX trader should know", vi: "Các bản tin Mỹ quan trọng mọi trader FX nên biết" },
          headers: [
            { en: "Indicator", vi: "Chỉ báo" },
            { en: "What it measures", vi: "Đo lường gì" },
            { en: "Why FX cares", vi: "Vì sao FX quan tâm" },
          ],
          rows: [
            [
              { en: "CPI / Core CPI", vi: "CPI / CPI lõi" },
              { en: "Change in consumer prices, monthly and yearly", vi: "Thay đổi giá tiêu dùng theo tháng và theo năm" },
              { en: "Direct input to Fed rate decisions; hottest driver of USD", vi: "Đầu vào trực tiếp cho quyết định lãi suất của Fed; động lực nóng nhất của USD" },
            ],
            [
              { en: "Non-Farm Payrolls (NFP)", vi: "Bảng lương phi nông nghiệp (NFP)" },
              { en: "Jobs added outside farming, prior month", vi: "Số việc làm tăng thêm ngoài nông nghiệp, tháng trước" },
              { en: "Signal of economic strength; big moves on beats/misses", vi: "Tín hiệu sức khỏe kinh tế; biến động lớn khi vượt/hụt kỳ vọng" },
            ],
            [
              { en: "Unemployment rate", vi: "Tỷ lệ thất nghiệp" },
              { en: "Share of the labor force without work", vi: "Tỷ trọng lực lượng lao động không có việc" },
              { en: "Comes with NFP; gauges slack in the jobs market", vi: "Công bố cùng NFP; đo độ trùng của thị trường lao động" },
            ],
            [
              { en: "GDP (advance/revised)", vi: "GDP (sơ bộ/điều chỉnh)" },
              { en: "Total output of the economy, quarterly", vi: "Tổng sản lượng nền kinh tế, theo quý" },
              { en: "Broad growth gauge; muted impact due to revisions", vi: "Thước đo tăng trưởng rộng; tác động nhạt do hay bị điều chỉnh" },
            ],
            [
              { en: "ISM PMI", vi: "PMI ISM" },
              { en: "Survey of manufacturing/service activity", vi: "Khảo sát hoạt động sản xuất/dịch vụ" },
              { en: "Leading indicator; >50 expansion, <50 contraction", vi: "Chỉ báo dẫn dắt; >50 mở rộng, <50 thu hẹp" },
            ],
            [
              { en: "Retail sales", vi: "Doanh số bán lẻ" },
              { en: "Consumer spending at stores and online", vi: "Chi tiêu tiêu dùng tại cửa hàng và trực tuyến" },
              { en: "~70% of the US economy is consumption", vi: "Khoảng 70% nền kinh tế Mỹ là tiêu dùng" },
            ],
            [
              { en: "Jobless claims", vi: "Đơn xin trợ cấp thất nghiệp" },
              { en: "Weekly new unemployment claims", vi: "Số đơn xin trợ cấp mới hằng tuần" },
              { en: "High-frequency health check of the labor market", vi: "Kiểm tra sức khỏe thị trường lao động tần suất cao" },
            ],
          ],
        },
        {
          type: "definition",
          term: { en: "Beat / Miss / In line", vi: "Vượt kỳ vọng / Hụt kỳ vọng / Đúng kỳ vọng" },
          body: {
            en: "The actual release compared with the consensus forecast. A beat is better than expected, a miss is worse, in line is as expected. The market reaction tracks the size of the surprise relative to expectations — a small beat after a huge run-up can still trigger a selloff.",
            vi: "Con số công bố thực tế so với dự báo đồng thuận. Vượt kỳ vọng (beat) là tốt hơn kỳ vọng, hụt kỳ vọng (miss) là tệ hơn, đúng kỳ vọng (in line) là khớp. Phản ứng thị trường theo độ lớn của bất ngờ so với kỳ vọng — một cú beat nhỏ sau chuỗi tăng dài vẫn có thể kích hoạt đợt bán tháo.",
          },
        },
        {
          type: "prose",
          body: {
            en: "The market's reaction to a release is not mechanical — it depends on the *context*. A 200K NFP print is bullish in a cooling economy but bearish if it forces the Fed to stay tight for longer. Traders also watch the components: average hourly earnings (wage inflation feeds into CPI), the participation rate, and revisions to prior months. A headline that looks great can hide a weak internals story — and vice versa.\\n\\n**A practical rule:** the bigger the surprise, the more violent the initial move — and the more likely it is to reverse. The first 60 seconds of a major release are dominated by algorithms and liquidity takers; the directional move often comes in the second wave, 5–15 minutes later, when the market has digested the full report.",
            vi: "Phản ứng thị trường với một bản tin không máy móc — nó phụ thuộc vào *bối cảnh*. NFP 200K là tín hiệu tăng giá trong nền kinh tế đang hạ nhiệt, nhưng lại là tín hiệu giảm giá nếu nó buộc Fed giữ chính sách thắt chặt lâu hơn. Trader cũng theo dõi các cấu phần: thu nhập bình quân mỗi giờ (lạm phát tiền lương chảy vào CPI), tỷ lệ tham gia lực lượng lao động, và số điều chỉnh của các tháng trước. Một con số tiêu đề đẹp có thể che giấu câu chuyện nội tại yếu — và ngược lại.\\n\\n**Quy tắc thực tế:** mức bất ngờ càng lớn, cú lao ban đầu càng dữ dội — và khả năng đảo chiều càng cao. 60 giây đầu của một bản tin lớn bị thống trị bởi thuật toán và dòng thanh khoản; cú đi có hướng thường đến ở làn sóng thứ hai, sau 5–15 phút, khi thị trường đã tiêu hóa trọn bộ báo cáo.",
          },
        },
      ],
    },
    {
      id: "lich-kinh-te",
      title: { en: "The Economic Calendar", vi: "Lịch kinh tế" },
      lead: {
        en: "The economic calendar is the trader's map of the week — every release, its time, its consensus, and its expected volatility.",
        vi: "Lịch kinh tế là tấm bản đồ tuần của trader — từng bản tin, giờ công bố, kỳ vọng đồng thuận và mức biến động dự kiến.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Every serious trader starts the week by scanning the calendar: which releases matter, when they hit, and which pairs they affect. Calendar events carry a **volatility rating** (low/medium/high) that tells you how much the market typically moves around them. High-impact events — US CPI, Fed decisions, NFP — can move majors 50–150 pips; low-impact releases are usually safe to ignore unless you trade that exact currency.\\n\\nThe calendar shows three numbers per event: **forecast** (the consensus), **previous** (last month's print) and **actual** (what is released). The spread between forecast and actual is what moves the market. Note that the consensus itself moves before the release — if a string of strong data comes in, analysts revise forecasts up, and the bar for a \"beat\" rises with them.",
            vi: "Mọi trader nghiêm túc bắt đầu tuần bằng việc quét lịch: bản tin nào quan trọng, công bố lúc nào, ảnh hưởng cặp nào. Sự kiện trên lịch có **xếp hạng biến động** (thấp/trung bình/cao) cho biết thị trường thường di chuyển bao nhiêu quanh nó. Sự kiện tác động cao — CPI Mỹ, quyết định Fed, NFP — có thể đẩy cặp chính 50–150 pip; bản tin tác động thấp thường an toàn để bỏ qua trừ khi bạn giao dịch đúng đồng tiền đó.\\n\\nLịch hiển thị ba con số cho mỗi sự kiện: **dự báo (forecast)** — kỳ vọng đồng thuận, **kỳ trước (previous)** — con số tháng trước, và **thực tế (actual)** — con số vừa công bố. Khoảng cách giữa dự báo và thực tế chính là thứ đẩy giá. Lưu ý rằng bản thân kỳ vọng đồng thuận cũng di chuyển trước khi công bố — nếu một chuỗi dữ liệu mạnh xuất hiện, nhà phân tích nâng dự báo, và mức chuẩn cho một cú \"beat\" cũng tăng theo.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Don't trade the spike — wait for the retest", vi: "Đừng nhảy vào cú lao — chờ cú retest" },
          body: {
            en: "The first seconds after a major release are a liquidity war: spreads blow out to 10–20x normal, stops get hunted, and price can spike both ways before settling. Professionals wait for the initial move to complete, then trade the retest — price returning to a key level after the dust settles. Slippage on a news market order can be 20–50 pips worse than the quoted price.",
            vi: "Những giây đầu sau một bản tin lớn là cuộc chiến thanh khoản: spread nổ ra gấp 10–20 lần bình thường, stop bị săn, và giá có thể lao cả hai hướng trước khi ổn định. Chuyên gia chờ cú lao ban đầu hoàn tất, rồi giao dịch cú retest — giá quay lại mức quan trọng sau khi bụi lắng xuống. Slippage trên lệnh market lúc có tin có thể tệ hơn giá niêm yết 20–50 pip.",
          },
        },
        {
          type: "prose",
          body: {
            en: "The best news trades are not reactions — they are **preparations**. You know the release time, the consensus, and the levels. The question is only where you will enter if the surprise is bullish, and where if it is bearish. Some traders use straddle-style setups (pending orders on both sides of a key level, one gets filled, the other is cancelled). Others wait for the first 15-minute candle to close and trade the follow-through in the direction of the break.\\n\\nThree habits separate professionals from gamblers around news: (1) reduce position size when a high-impact event is on the calendar, (2) never hold an oversized position into a release you cannot monitor, and (3) treat the event itself as a risk-management question first — where is my stop if this goes violently against me?",
            vi: "Giao dịch tin tốt nhất không phải phản ứng — chúng là **sự chuẩn bị**. Bạn biết giờ công bố, kỳ vọng đồng thuận và các mức giá. Câu hỏi chỉ còn là: vào lệnh ở đâu nếu bất ngờ là tăng giá, và ở đâu nếu là giảm giá. Một số trader dùng kiểu straddle — đặt lệnh chờ hai phía của một mức quan trọng, một lệnh được khớp, lệnh kia bị hủy. Số khác chờ nến 15 phút đầu đóng rồi giao dịch cú nối tiếp theo hướng phá vỡ.\\n\\nBa thói quen tách biệt chuyên gia khỏi kẻ đánh bạc quanh tin tức: (1) giảm khối lượng khi có sự kiện tác động cao trên lịch, (2) không bao giờ giữ vị thế quá lớn qua một bản tin bạn không thể theo dõi, và (3) coi sự kiện là câu hỏi quản trị rủi ro trước tiên — stop của tôi ở đâu nếu giá lao ngược tôi một cách dữ dội?",
          },
        },
      ],
    },
    {
      id: "carry-trade",
      title: { en: "The Carry Trade", vi: "Giao dịch carry (carry trade)" },
      lead: {
        en: "The carry trade is the purest expression of the interest rate differential: borrow a low-yield currency, buy a high-yield one, and collect the difference.",
        vi: "Carry trade là biểu hiện thuần khiết nhất của chênh lệch lãi suất: vay đồng tiền lãi suất thấp, mua đồng tiền lãi suất cao, và hưởng phần chênh lệch.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "In forex, every open position pays or charges **rollover** (swap) — the interest difference between the two currencies, applied at the daily roll. If you buy a currency paying 5% against one paying 0.5%, you earn roughly 4.5% per year just for holding the position, in addition to any price gain. When rates are stable, this \"carry\" becomes a self-reinforcing force: yield-hungry investors keep buying the high-yielder, pushing its price higher still.\\n\\nThe classic carry pairs pair a high-yielder with a funding currency: **AUDJPY, NZDJPY, AUDCHF** and, historically, **GBPJPY**. The Japanese yen has been the world's favorite funding currency for decades because of ultra-low BoJ rates; the Australian and New Zealand dollars have been the favorite targets because of relatively high rates. For years this trade printed money — until it didn't.",
            vi: "Trong forex, mọi vị thế mở đều trả hoặc nhận **rollover (swap)** — phần chênh lệch lãi suất giữa hai đồng tiền, áp dụng mỗi ngày khi roll. Nếu bạn mua đồng tiền trả 5% so với đồng tiền trả 0,5%, bạn kiếm khoảng 4,5%/năm chỉ vì nắm giữ vị thế, cộng thêm bất kỳ lợi nhuận giá nào. Khi lãi suất ổn định, \"carry\" này trở thành lực tự củng cố: nhà đầu tư khát lợi suất cứ mua mãi đồng tiền lãi suất cao, đẩy giá nó lên cao hơn nữa.\\n\\nCác cặp carry kinh điển ghép một đồng tiền lãi suất cao với một đồng tiền cấp vốn: **AUDJPY, NZDJPY, AUDCHF** và về lịch sử là **GBPJPY**. Yên Nhật là đồng tiền cấp vốn được ưa chuộng nhất thế giới hàng thập kỷ vì lãi suất BoJ cực thấp; đô la Úc và đô la New Zealand là mục tiêu được ưa chuộng nhất vì lãi suất tương đối cao. Trong nhiều năm, giao dịch này in tiền — cho đến khi nó không còn in tiền nữa.",
          },
        },
        {
          type: "formula",
          label: { en: "Daily rollover (swap) for a long position", vi: "Rollover hằng ngày (swap) cho vị thế mua" },
          body: "swap = notional × (r(long) − r(short)) ÷ 365\nví dụ: 100,000 AUDJPY, AUD 4.10% − JPY 0.10%\n= 100,000 × 4.00% ÷ 365 ≈ +10.96 AUD/day (bạn nhận)",
        },
        {
          type: "prose",
          body: {
            en: "The carry trade's dark side is the **unwind**. Because the trade is built on borrowed money, it is fragile by construction: the moment the high-yielder starts falling, investors close positions to protect profits, selling the high-yielder and buying back the funding currency — which accelerates the fall. Leverage turns this into a stampede.\\n\\nThe textbook example is **2008**. For years investors borrowed yen at ~0.5% to buy Australian and New Zealand dollars. When the global financial crisis hit, risk collapsed, leveraged funds were forced to sell everything, and the unwinding was violent: AUDJPY crashed from above 107 in July 2008 to below 55 in October 2008 — roughly a 50% collapse in three months. The currency you borrowed, the yen, soared against everything. The carry trade does not fail slowly; it fails in a cascade.",
            vi: "Mặt tối của carry trade là **cú tháo (unwind)**. Vì giao dịch được xây trên tiền vay, nó mong manh ngay từ cấu trúc: khoảnh khắc đồng tiền lãi suất cao bắt đầu giảm, nhà đầu tư đóng vị thế để bảo vệ lợi nhuận, bán đồng tiền lãi suất cao và mua lại đồng tiền cấp vốn — điều này làm cú giảm tăng tốc. Đòn bẩy biến nó thành cơn giẫm đạp.\\n\\nVí dụ kinh điển là **năm 2008**. Trong nhiều năm, nhà đầu tư vay yên ở mức ~0,5% để mua đô la Úc và đô la New Zealand. Khi khủng hoảng tài chính toàn cầu ập đến, khẩu vị rủi ro sụp đổ, quỹ đòn bẩy bị ép bán mọi thứ, và cú tháo diễn ra dữ dội: AUDJPY lao từ trên 107 vào tháng 7/2008 xuống dưới 55 vào tháng 10/2008 — sụp đổ khoảng 50% chỉ trong ba tháng. Đồng tiền bạn vay, đồng yên, tăng vọt so với mọi thứ. Carry trade không thất bại từ từ; nó thất bại theo kiểu thác đổ.",
          },
        },
        {
          type: "definition",
          term: { en: "Carry unwind", vi: "Cú tháo carry" },
          body: {
            en: "A rapid closing of carry positions triggered by a fall in the high-yield currency or a rise in risk aversion, causing the funding currency (typically JPY or CHF) to strengthen sharply against high-yielders like AUD, NZD or ZAR.",
            vi: "Việc đóng ồ ạt các vị thế carry khi đồng tiền lãi suất cao giảm hoặc tâm lý ngại rủi ro dâng cao, khiến đồng tiền cấp vốn (thường là JPY hoặc CHF) mạnh lên chớp nhoáng so với các đồng tiền lãi suất cao như AUD, NZD hay ZAR.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Carry is a reward for risk, not free money", vi: "Carry là phần thưởng cho rủi ro, không phải tiền miễn phí" },
          body: {
            en: "You are being paid to hold a currency that tends to fall in bad times. The swap you collect every day is the insurance premium the market pays you for bearing that risk. Never size a carry trade larger than you can survive a violent unwind — the daily interest is small, the unwind can be 50%.",
            vi: "Bạn được trả tiền để nắm giữ một đồng tiền có xu hướng giảm trong thời kỳ xấu. Phần swap bạn nhận mỗi ngày chính là phí bảo hiểm thị trường trả cho bạn vì đã gánh rủi ro đó. Đừng bao giờ đặt khối lượng carry lớn hơn mức bạn có thể sống sót qua một cú tháo dữ dội — lãi hằng ngày nhỏ, còn cú tháo có thể lên tới 50%.",
          },
        },
        {
          type: "accordion",
          items: [
            {
              title: { en: "How do brokers calculate swap?", vi: "Sàn môi giới tính swap thế nào?" },
              body: {
                en: "Brokers use the interbank interest rates of the two currencies, add or subtract a small markup, and apply the result to your position each day at the rollover time (usually 22:00–00:00 server time, depending on the broker). Rates differ per pair and per direction. A triple swap is charged on Wednesday nights to cover the weekend, since positions held over Saturday/Sunday accrue three days of interest.",
                vi: "Sàn dùng lãi suất liên ngân hàng của hai đồng tiền, cộng/trừ một khoản phụ phí nhỏ, rồi áp vào vị thế của bạn mỗi ngày vào giờ rollover (thường 22:00–00:00 giờ server, tùy sàn). Lãi suất khác nhau theo từng cặp và từng hướng. Swap nhân ba được tính vào đêm thứ Tư để bù cuối tuần, vì vị thế giữ qua thứ Bảy/Chủ nhật tích lũy ba ngày lãi.",
              },
            },
            {
              title: { en: "Why is the yen the classic funding currency?", vi: "Vì sao yên là đồng tiền cấp vốn kinh điển?" },
              body: {
                en: "Japan ran ultra-low or negative rates for over two decades, making the yen almost free to borrow. Two additional features make it ideal: Japan is the world's largest creditor nation, so the yen is abundant globally, and Japanese institutions (insurers, pension funds) constantly invest abroad, recycling yen into foreign assets. When risk appetite dies, these flows reverse — money returns home to Japan — and the yen strengthens violently.",
                vi: "Nhật Bản duy trì lãi suất cực thấp hoặc âm hơn hai thập kỷ, khiến việc vay yên gần như miễn phí. Hai đặc điểm nữa khiến nó trở nên lý tưởng: Nhật là chủ nợ lớn nhất thế giới nên yên dồi dào toàn cầu, và các tổ chức Nhật (bảo hiểm, quỹ hưu trí) liên tục đầu tư ra nước ngoài, tái chế yên thành tài sản ngoại tệ. Khi khẩu vị rủi ro chết, các dòng này đảo chiều — tiền chảy về Nhật — và đồng yên mạnh lên dữ dội.",
              },
            },
          ],
        },
      ],
    },
    {
      id: "vang-hang-hoa",
      title: { en: "Gold, Commodities and Risk Sentiment", vi: "Vàng, hàng hóa và tâm lý rủi ro" },
      lead: {
        en: "Gold is the USD's mirror, oil is the inflation gauge, and commodity currencies translate raw materials into FX moves.",
        vi: "Vàng là tấm gương của USD, dầu là thước đo lạm phát, và các đồng tiền hàng hóa chuyển nguyên liệu thô thành biến động FX.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "**Gold (XAUUSD)** pays no interest, so its fair value is set against the *real* yield — the yield you actually keep after inflation. When real rates fall, holding gold becomes relatively attractive and gold rises; when real rates rise, gold falls. This makes gold the market's honest opinion of the Fed: if traders believe rates will stay low in real terms, gold climbs regardless of the nominal headline. Gold is also the classic crisis hedge — when equity markets crash, money flows into gold.\\n\\n**Oil** matters differently: it is the world's most important input cost. Rising oil squeezes consumers and raises inflation, which pressures central banks toward tighter policy. For currencies, oil is a terms-of-trade story — exporters benefit when it rises, importers suffer. **Natural gas** plays the same role for Norway and, to a degree, the US. The rule of thumb: rising commodities favor commodity exporters (AUD, CAD, NOK, NZD) and hurt big importers (JPY is the classic victim of high oil, since Japan imports nearly all its energy).",
            vi: "**Vàng (XAUUSD)** không trả lãi, nên giá trị hợp lý của nó được định giá dựa trên *lợi suất thực* — lợi suất bạn thực sự giữ lại sau lạm phát. Khi lãi suất thực giảm, nắm giữ vàng trở nên tương đối hấp dẫn và vàng tăng; khi lãi suất thực tăng, vàng giảm. Điều này khiến vàng trở thành nhận định thành thật của thị trường về Fed: nếu trader tin lãi suất sẽ ở mức thấp trên phương diện thực, vàng leo dốc bất kể con số danh nghĩa thế nào. Vàng cũng là kênh phòng thủ kinh điển — khi thị trường chứng khoán sụp đổ, tiền chảy vào vàng.\\n\\n**Dầu** quan trọng theo cách khác: nó là chi phí đầu vào quan trọng nhất thế giới. Dầu tăng siết người tiêu dùng và đẩy lạm phát lên, gây áp lực ngân hàng trung ương thắt chặt hơn. Với tiền tệ, dầu là câu chuyện tỷ lệ thương mại — nước xuất khẩu hưởng lợi khi dầu tăng, nước nhập khẩu chịu thiệt. **Khí tự nhiên** đóng vai trò tương tự với Na Uy và ở mức độ nào đó với Mỹ. Quy tắc chung: hàng hóa tăng có lợi cho nước xuất khẩu hàng hóa (AUD, CAD, NOK, NZD) và gây hại cho nước nhập khẩu lớn (JPY là nạn nhân kinh điển của dầu cao, vì Nhật nhập gần như toàn bộ năng lượng).",
          },
        },
        {
          type: "definition",
          term: { en: "Risk-on / Risk-off", vi: "Risk-on / Risk-off" },
          body: {
            en: "A market mood gauge. Risk-on: investors chase growth assets — equities, high-yield currencies, commodities — and the JPY/CHF and gold tend to fall. Risk-off: investors flee to safety — bonds, USD, JPY, CHF, gold — and high-yielders like AUD, NZD and emerging currencies get sold.",
            vi: "Một thước đo tâm lý thị trường. Risk-on: nhà đầu tư đuổi theo tài sản tăng trưởng — cổ phiếu, đồng tiền lãi suất cao, hàng hóa — và JPY/CHF cùng vàng có xu hướng giảm. Risk-off: nhà đầu tư chạy về nơi an toàn — trái phiếu, USD, JPY, CHF, vàng — còn các đồng tiền lãi suất cao như AUD, NZD và tiền tệ mới nổi bị bán.",
          },
        },
        {
          type: "table",
          caption: { en: "Commodity currencies and their drivers", vi: "Các đồng tiền hàng hóa và động lực của chúng" },
          headers: [
            { en: "Currency", vi: "Đồng tiền" },
            { en: "Key commodity", vi: "Hàng hóa chính" },
            { en: "Trading logic", vi: "Logic giao dịch" },
          ],
          rows: [
            [
              { en: "AUD (Australian dollar)", vi: "AUD (đô la Úc)" },
              { en: "Iron ore, coal, LNG", vi: "Quặng sắt, than, LNG" },
              { en: "Proxy for China demand + risk appetite; sensitive to global growth", vi: "Đại diện cho nhu cầu Trung Quốc + khẩu vị rủi ro; nhạy với tăng trưởng toàn cầu" },
            ],
            [
              { en: "CAD (Canadian dollar)", vi: "CAD (đô la Canada)" },
              { en: "Oil (crude)", vi: "Dầu thô" },
              { en: "Strong positive correlation with WTI; oil spike lifts CAD", vi: "Tương quan dương mạnh với WTI; dầu tăng đẩy CAD lên" },
            ],
            [
              { en: "NZD (New Zealand dollar)", vi: "NZD (đô la New Zealand)" },
              { en: "Dairy, meat, wool", vi: "Sữa, thịt, len" },
              { en: "Tracks global dairy auctions; small, volatile, high-yield", vi: "Theo các phiên đấu giá sữa toàn cầu; nhỏ, biến động mạnh, lãi suất cao" },
            ],
            [
              { en: "NOK (Norwegian krone)", vi: "NOK (krone Na Uy)" },
              { en: "Oil, natural gas", vi: "Dầu, khí tự nhiên" },
              { en: "Oil-driven; also a high-yielder that falls hard in risk-off", vi: "Do dầu dẫn dắt; cũng là đồng tiền lãi suất cao, giảm mạnh khi risk-off" },
            ],
          ],
        },
        {
          type: "tip",
          tone: "success",
          title: { en: "XAUUSD as the USD/real-rates barometer", vi: "XAUUSD như phong vũ biểu của USD/lãi suất thực" },
          body: {
            en: "When XAUUSD trends up steadily, it often signals the market doubts the dollar's real value — a leading hint for USD weakness across the board. Watch gold around Fed decisions and CPI: the same report that moves EURUSD usually moves gold in the opposite direction of real yields. A rising gold + falling USDJPY combo is a classic risk-off fingerprint.",
            vi: "Khi XAUUSD tăng đều đặn, nó thường báo hiệu thị trường nghi ngờ giá trị thực của đồng đô la — gợi ý dẫn dắt cho sự yếu đi của USD trên diện rộng. Hãy theo dõi vàng quanh quyết định Fed và CPI: bản báo cáo làm EURUSD di chuyển thường cũng đẩy vàng đi theo hướng ngược lợi suất thực. Tổ hợp vàng tăng + USDJPY giảm là dấu vân tay kinh điển của risk-off.",
          },
        },
      ],
    },
    {
      id: "dia-chinh-tri",
      title: { en: "Geopolitics and Black Swans", vi: "Địa chính trị và thiên nga đen" },
      lead: {
        en: "Wars, sanctions, elections and sudden shocks move markets faster than any data release — and they punish the unprepared.",
        vi: "Chiến tranh, trừng phạt, bầu cử và các cú sốc bất ngờ đẩy thị trường nhanh hơn bất kỳ bản tin nào — và chúng trừng phạt kẻ không chuẩn bị.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Geopolitics is fundamental analysis at its most violent. When a crisis erupts, the market does not wait for data — it reprices risk in minutes. The template is remarkably consistent: **safe havens rally** (USD, JPY, CHF, gold, US Treasuries), **risk assets fall** (equities, high-yield currencies, oil-importing countries' currencies), and **volatility explodes** across every instrument. The Ukrainian conflict in 2022 pushed gold to all-time highs, oil above $120, and sent the ruble into freefall; each move was a textbook safe-haven rotation.\\n\\nThe currencies that benefit are the ones with deep, liquid, trusted markets: the dollar as the world's reserve currency, the yen because Japanese investors repatriate capital in crises, the franc as Europe's perennial bolt-hole. The currencies that suffer are the leveraged and the vulnerable: high-yielders like AUD/NZD, emerging currencies, and currencies of directly involved countries. Oil adds a twist — a crisis in an oil-producing region lifts oil, which complicates the picture for importers and exporters alike.",
            vi: "Địa chính trị là phân tích cơ bản ở dạng dữ dội nhất. Khi khủng hoảng bùng nổ, thị trường không chờ dữ liệu — nó định giá lại rủi ro trong vài phút. Khuôn mẫu nhất quán một cách đáng kinh ngạc: **tài sản trú ẩn tăng** (USD, JPY, CHF, vàng, trái phiếu kho bạc Mỹ), **tài sản rủi ro giảm** (cổ phiếu, đồng tiền lãi suất cao, tiền tệ nước nhập khẩu dầu), và **biến động bùng nổ** trên mọi công cụ. Xung đột Ukraine năm 2022 đẩy vàng lên đỉnh lịch sử, dầu vượt 120 USD, và đưa đồng rúp vào cú lao tự do; mỗi cú đi đều là một vòng xoay trú ẩn an toàn chuẩn mực.\\n\\nNhững đồng tiền hưởng lợi là những đồng tiền có thị trường sâu, thanh khoản và được tin cậy: đô la với vai trò dự trữ thế giới, yên vì nhà đầu tư Nhật hồi hương vốn trong khủng hoảng, franc vì là nơi trú ẩn lâu đời của châu Âu. Những đồng tiền chịu thiệt là những đồng tiền đòn bẩy và dễ tổn thương: các đồng lãi suất cao như AUD/NZD, tiền tệ mới nổi, và tiền tệ của các nước trực tiếp dính líu. Dầu thêm một tầng phức tạp — khủng hoảng ở vùng sản xuất dầu đẩy dầu tăng, làm bức tranh của cả nước nhập khẩu lẫn xuất khẩu trở nên rối hơn.",
          },
        },
        {
          type: "list",
          ordered: true,
          items: [
            {
              en: "**Risk management first** — reduce size or stand aside entirely when a major geopolitical event is pending or unfolding; the goal is survival, not profit",
              vi: "**Quản trị rủi ro trước tiên** — giảm khối lượng hoặc đứng ngoài hoàn toàn khi sự kiện địa chính trị lớn đang chờ hoặc đang diễn ra; mục tiêu là sống sót, không phải lợi nhuận",
            },
            {
              en: "**Identify your exposure** — which of your open positions are on the wrong side of a safe-haven rotation? Cut the leverage, not necessarily the trade",
              vi: "**Xác định mức phơi nhiễm của bạn** — vị thế nào đang mở nằm sai phía của vòng xoay trú ẩn? Hãy cắt đòn bẩy, chứ không nhất thiết cắt lệnh",
            },
            {
              en: "**Let the first move settle** — gap risk and slippage are extreme; chasing a crash entry often means buying the exact local top of the panic",
              vi: "**Để cú lao đầu tiên lắng xuống** — rủi ro gap và slippage cực độ; đuổi theo điểm vào lúc sụp đổ thường đồng nghĩa mua đúng đỉnh cục bộ của cơn hoảng loạn",
            },
            {
              en: "**Do not fight the trend of fear** — until headlines stop worsening, assume the safe-haven move is not finished",
              vi: "**Đừng chống lại xu hướng của nỗi sợ** — cho đến khi tin tức ngừng xấu đi, hãy giả định cú đi trú ẩn vẫn chưa kết thúc",
            },
          ],
        },
        {
          type: "definition",
          term: { en: "Black swan", vi: "Thiên nga đen" },
          body: {
            en: "An unpredictable event with massive market impact — a war outbreak, a sudden default, a policy bombshell. By definition it cannot be forecast, only prepared for: position sizing that survives a 5% gap, stops that are not suicidal, and capital you can afford to lose.",
            vi: "Sự kiện không thể dự đoán nhưng tác động thị trường khổng lồ — chiến tranh bùng nổ, vỡ nợ bất ngờ, cú sốc chính sách. Về bản chất nó không thể dự báo, chỉ có thể chuẩn bị: khối lượng lệnh sống sót qua gap 5%, stop không tự sát, và số vốn bạn đủ khả năng mất.",
          },
        },
        {
          type: "prose",
          body: {
            en: "Black swans are rare, but the *conditions* that produce them are visible. A stretched market — record leverage, compressed volatility, crowded carry trades — is a loaded spring. When the spring releases, the moves are geometric: the VIX index (fear gauge) can triple in a week, EURCHF was famously pegged then unpegged in a single day in 2015, and GBPUSD crashed 8% in minutes after the Brexit vote in 2016.\\n\\nNone of these were forecast by the consensus — that is the point. What separated the survivors from the wiped-out was not prediction but **preparation**: smaller size into events, stops that respect gap risk, no single trade large enough to end an account. Position sizing is the only hedge that works for every black swan.",
            vi: "Thiên nga đen hiếm, nhưng những *điều kiện* tạo ra chúng thì nhìn thấy được. Một thị trường căng giãn — đòn bẩy kỷ lục, biến động bị nén, carry trade dồn cục — là một lò xo đã lên nòng. Khi lò xo nhả ra, các cú đi mang tính cấp số nhân: chỉ số VIX (thước đo nỗi sợ) có thể tăng gấp ba trong một tuần, EURCHF nổi tiếng được neo rồi thả neo ngay trong một ngày năm 2015, và GBPUSD lao 8% chỉ trong vài phút sau cuộc bỏ phiếu Brexit năm 2016.\\n\\nKhông sự kiện nào trong số đó được dự báo bởi giới đồng thuận — đó chính là vấn đề. Thứ tách biệt người sống sót khỏi kẻ trắng tay không phải khả năng dự đoán mà là **sự chuẩn bị**: khối lượng nhỏ hơn khi có sự kiện, stop tôn trọng rủi ro gap, không có lệnh nào đủ lớn để kết liễu một tài khoản. Quản trị khối lượng là hàng rào duy nhất có tác dụng với mọi thiên nga đen.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Position sizing across news events", vi: "Khối lượng lệnh qua các sự kiện tin tức" },
          body: {
            en: "A practical rule: cut your usual size by half for a high-impact release, and by two-thirds for a geopolitical escalation in progress. Your edge on a news trade is smaller than your edge on a quiet setup — the market is faster, slippage is larger, and everyone is on the same side of the flow. Survive the event first, profit from the aftermath second.",
            vi: "Quy tắc thực tế: cắt khối lượng thường dùng đi một nửa khi có bản tin tác động cao, và đi hai phần ba khi xung đột địa chính trị đang leo thang. Lợi thế của bạn trong lệnh tin tức nhỏ hơn trong setup thị trường yên tĩnh — thị trường nhanh hơn, slippage lớn hơn, và ai cũng đứng cùng một phía dòng tiền. Sống sót qua sự kiện trước, kiếm lời từ hậu quả sau.",
          },
        },
      ],
    },
  ],
};
