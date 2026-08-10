import type { Chapter } from "./types";

/**
 * Chương technical — Phân tích kỹ thuật (Technical Analysis).
 * Bài giảng dài: triết lý, xu hướng, hỗ trợ/kháng cự, mô hình giá (SVG),
 * Fibonacci, lý thuyết Dow và phân tích đa khung thời gian. Song ngữ en/vi.
 */
export const technicalChapter: Chapter = {
  slug: "technical",
  icon: "trending-up",
  title: { en: "Technical Analysis", vi: "Phân tích kỹ thuật" },
  tagline: {
    en: "Reading the market's own language: trends, levels, patterns and price structures that repeat because human behavior repeats.",
    vi: "Đọc ngôn ngữ của chính thị trường: xu hướng, vùng giá, mô hình và cấu trúc giá lặp lại vì hành vi con người lặp lại.",
  },
  sections: [
    {
      id: "tong-quan",
      title: { en: "What is Technical Analysis?", vi: "Phân tích kỹ thuật là gì" },
      lead: {
        en: "Technical analysis (TA) is the study of price itself — its history, its patterns and its structure — on the assumption that everything the market knows is already reflected in the chart.",
        vi: "Phân tích kỹ thuật (TA) là nghiên cứu bản thân giá — lịch sử, mô hình và cấu trúc của nó — dựa trên giả định rằng mọi thứ thị trường biết đều đã phản ánh trên biểu đồ.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "TA rests on three assumptions. **First, price discounts everything:** every fundamental, every rumor, every order flow — all of it is already inside the price. You do not need to know why the market moved, only that it did and what that implies. **Second, prices move in trends:** once a trend is underway, it tends to persist until a visible force reverses it. **Third, history repeats:** markets are driven by human psychology — fear and greed — and human psychology does not change, so the same patterns appear again and again.\\n\\nThis is the philosophical divide with fundamental analysis. The fundamentalist asks *why*; the technician asks *what and where*: where is the trend, where are the levels, where is the risk. Neither is superior — they answer different questions. The most robust traders use FA to decide direction and TA to decide execution, or trade TA within a fundamental context.\\n\\nThe honest caveat: some TA patterns work because they are *self-fulfilling*. Thousands of traders watch the same head-and-shoulders and place the same orders, so the pattern sometimes completes simply because enough people believe in it. That does not make TA worthless — it makes it a crowd-behavior tool. It works when you understand the crowd, and it fails when the crowd is wrong.",
            vi: "TA dựa trên ba giả định. **Thứ nhất, giá chiết khấu mọi thứ:** mọi yếu tố cơ bản, mọi tin đồn, mọi dòng lệnh — tất cả đã nằm trong giá. Bạn không cần biết vì sao thị trường di chuyển, chỉ cần biết nó đã di chuyển và điều đó ngụ ý gì. **Thứ hai, giá vận động theo xu hướng:** một khi xu hướng đã hình thành, nó có khuynh hướng kéo dài cho đến khi một lực nhìn thấy được đảo ngược nó. **Thứ ba, lịch sử lặp lại:** thị trường bị dẫn dắt bởi tâm lý con người — sợ hãi và tham lam — mà tâm lý con người không thay đổi, nên những mô hình tương tự xuất hiện hết lần này đến lần khác.\\n\\nĐây là ranh giới triết học với phân tích cơ bản. Nhà phân tích cơ bản hỏi *vì sao*; nhà kỹ thuật hỏi *cái gì và ở đâu*: xu hướng ở đâu, vùng giá ở đâu, rủi ro ở đâu. Không bên nào vượt trội — chúng trả lời những câu hỏi khác nhau. Trader vững nhất dùng FA để quyết hướng và TA để quyết khớp lệnh, hoặc giao dịch TA trong bối cảnh cơ bản.\\n\\nLời thú nhận thẳng thắn: một số mô hình TA hoạt động vì chúng *tự ứng nghiệm*. Hàng nghìn trader nhìn cùng một mô hình vai-đầu-vai và đặt cùng những lệnh giống nhau, nên mô hình đôi khi hoàn tất chỉ vì đủ người tin vào nó. Điều đó không làm TA vô giá trị — nó biến TA thành công cụ đọc hành vi đám đông. Nó hoạt động khi bạn hiểu đám đông, và nó thất bại khi đám đông sai.",
          },
        },
        {
          type: "definition",
          term: { en: "Price discounts everything", vi: "Giá chiết khấu mọi thứ" },
          body: {
            en: "The core TA axiom: all known information — economic data, earnings, news, even insider knowledge — is already embedded in the current price. The chart is the final truth of supply and demand; everything else is commentary.",
            vi: "Tiên đề cốt lõi của TA: mọi thông tin đã biết — dữ liệu kinh tế, lợi nhuận, tin tức, thậm chí thông tin nội bộ — đều đã nằm trong giá hiện tại. Biểu đồ là chân lý cuối cùng của cung cầu; mọi thứ khác chỉ là bình luận.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "The self-fulfilling prophecy caveat", vi: "Lưu ý về lời tiên tri tự ứng nghiệm" },
          body: {
            en: "Because TA is shared by millions, some setups trigger their own outcome — a breakout happens because breakout traders all buy at once. This makes TA most reliable at well-known levels on liquid pairs, and least reliable in thin markets where a single player can fake the pattern. Ask yourself: is this pattern real, or is it real because everyone expects it?",
            vi: "Vì TA được hàng triệu người chia sẻ, một số setup tự kích hoạt kết quả của chính nó — cú phá vỡ xảy ra vì mọi trader breakout cùng mua một lúc. Điều này khiến TA đáng tin nhất ở các mức nổi tiếng trên cặp thanh khoản cao, và kém tin cậy nhất ở thị trường mỏng, nơi một tay chơi duy nhất có thể giả mạo mô hình. Hãy tự hỏi: mô hình này thật, hay nó thật vì ai cũng kỳ vọng nó?",
          },
        },
      ],
    },
    {
      id: "xu-huong",
      title: { en: "Trends and Trendlines", vi: "Xu hướng và đường xu hướng" },
      lead: {
        en: "A trend is a series of higher highs and higher lows (up) or lower highs and lower lows (down). Everything else in TA is a variation on this one idea.",
        vi: "Xu hướng là chuỗi đỉnh cao hơn và đáy cao hơn (tăng) hoặc đỉnh thấp hơn và đáy thấp hơn (giảm). Mọi thứ khác trong TA đều là biến thể của một ý tưởng này.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The definition sounds simple but it is rigorously objective: an **uptrend** requires each swing high to exceed the previous swing high, and each swing low to hold above the previous swing low. A **downtrend** is the mirror image. A **sideways market** (range) has neither — highs and lows stay within a band, which is itself a tradable structure. The moment the pattern breaks — a lower low in an uptrend — the trend is suspect; two consecutive breaks and it is likely over.\\n\\nA **trendline** connects the swing points of a trend: at least two touches, ideally three, and the more touches the more valid. For an uptrend you draw the line under the rising lows; for a downtrend, above the falling highs. Price touching the line is a potential entry; a decisive close through it warns of a reversal. The classic mistake is forcing a line through every wiggle — a trendline should be drawn on the *structure*, not the noise.\\n\\n**Breadth** matters too: a trend pushed by a narrow group of names is fragile. The **A/D (advance/decline) ratio** measures how many instruments in the market are rising versus falling — an index making new highs while most stocks fall (negative A/D divergence) is a warning that the rally is not broad and may not last.",
            vi: "Định nghĩa nghe đơn giản nhưng cực kỳ khách quan: một **xu hướng tăng** đòi hỏi mỗi đỉnh swing vượt đỉnh swing trước, và mỗi đáy swing giữ trên đáy swing trước. **Xu hướng giảm** là hình ảnh phản chiếu. **Thị trường đi ngang** (sideways) không có cả hai — đỉnh và đáy nằm trong một dải, bản thân nó cũng là một cấu trúc giao dịch được. Khoảnh khắc mô hình vỡ — một đáy thấp hơn xuất hiện trong xu hướng tăng — xu hướng bị nghi ngờ; hai lần vỡ liên tiếp thì gần như đã kết thúc.\\n\\n**Đường xu hướng (trendline)** nối các điểm swing của xu hướng: ít nhất hai lần chạm, lý tưởng là ba, và càng nhiều lần chạm càng đáng tin. Với xu hướng tăng bạn kẻ đường dưới các đáy đang nhô lên; với xu hướng giảm, kẻ trên các đỉnh đang hạ xuống. Giá chạm đường là điểm vào tiềm năng; đóng cửa xuyên qua nó một cách dứt khoát cảnh báo đảo chiều. Sai lầm kinh điển là ép đường đi qua từng khúc ngoằn ngoèo — đường xu hướng phải kẻ trên *cấu trúc*, không phải trên nhiễu.\\n\\n**Độ rộng (breadth)** cũng quan trọng: xu hướng do một nhóm nhỏ cổ phiếu đẩy lên thì mong manh. **Tỷ lệ A/D (tăng/giảm)** đo có bao nhiêu công cụ trong thị trường đang tăng so với giảm — một chỉ số lập đỉnh mới trong khi đa số cổ phiếu giảm (phân kỳ A/D âm) là cảnh báo rằng cú tăng không lan rộng và có thể không kéo dài.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "**Uptrend** — HH + HL: buy pullbacks to the trendline or to previous resistance turned support",
              vi: "**Xu hướng tăng** — đỉnh cao hơn + đáy cao hơn: mua các cú hồi về đường xu hướng hoặc về kháng cự cũ đã hóa hỗ trợ",
            },
            {
              en: "**Downtrend** — LH + LL: sell rallies to the trendline or to previous support turned resistance",
              vi: "**Xu hướng giảm** — đỉnh thấp hơn + đáy thấp hơn: bán các cú bật lên đường xu hướng hoặc về hỗ trợ cũ đã hóa kháng cự",
            },
            {
              en: "**Range** — equal highs and lows: buy the bottom, sell the top, stand aside in the middle",
              vi: "**Đi ngang** — đỉnh và đáy ngang nhau: mua đáy, bán đỉnh, đứng ngoài ở giữa",
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Trendlines are zones, not laser lines", vi: "Đường xu hướng là vùng, không phải tia laser" },
          body: {
            en: "Treat a trendline as a 0.2–0.5% band, not an exact level. Price often pierces the line slightly before respecting it — a clean rejection of the zone matters more than the tick of touch. And a line is only as good as its construction: draw it once on a high timeframe, then stop redrawing it to fit your bias.",
            vi: "Hãy coi đường xu hướng là một dải 0,2–0,5%, không phải một mức chính xác. Giá thường xuyên chọc thủng đường một chút trước khi tôn trọng nó — một cú từ chối sạch sẽ của vùng quan trọng hơn từng tick chạm. Và đường chỉ tốt khi được vẽ đúng: vẽ một lần trên khung lớn, rồi ngừng vẽ lại để khớp với định kiến của bạn.",
          },
        },
      ],
    },
    {
      id: "ho-tro-khang-cu",
      title: { en: "Support and Resistance", vi: "Hỗ trợ và kháng cự" },
      lead: {
        en: "Support is where buyers have repeatedly stepped in; resistance is where sellers have repeatedly stepped out. Between them, they map the battlefield.",
        vi: "Hỗ trợ là nơi người mua liên tục nhảy vào; kháng cự là nơi người bán liên tục nhảy ra. Giữa chúng, ta có bản đồ chiến trường.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Support and resistance exist because of memory. A level where price reversed three times is burned into the minds of thousands of traders: those who missed the first bounce are waiting to buy there again, those who bought late are waiting to break even, and those who sold early regret it and will sell sooner next time. This is why levels become stronger the more often they are tested — and why the fourth test is often the one that breaks.\\n\\nThe key principle is **role reversal**: when support breaks decisively, it becomes resistance (the trapped longs now want to exit at their entry), and when resistance breaks, it becomes support. This flip is one of the most reliable structures in trading — a retest of the broken level from the other side is a high-quality entry.\\n\\nTwo practical refinements. First, **round numbers** (1.1000, 130.00, 0.9000) act as magnets because stop orders and options cluster there — expect hesitation at the big figure. Second, draw **zones, not lines**: an area of overlapping highs is more meaningful than a single pixel level. The market respects zones; it rarely respects a line drawn from memory.",
            vi: "Hỗ trợ và kháng cự tồn tại vì ký ức. Một mức giá đã đảo chiều ba lần sẽ in sâu vào tâm trí hàng nghìn trader: người lỡ nhịp bật đầu tiên đang chờ mua lại ở đó, người mua muộn đang chờ hòa vốn, và người bán sớm thì tiếc nuối và lần tới sẽ bán sớm hơn nữa. Đây là lý do các mức càng được thử nghiệm nhiều càng mạnh — và lần thử thứ tư thường là lần phá vỡ.\\n\\nNguyên tắc then chốt là **đảo vai trò (role reversal)**: khi hỗ trợ bị phá vỡ dứt khoát, nó trở thành kháng cự (những người mua kẹt lệnh giờ muốn thoát tại điểm vào của họ), và khi kháng cự bị phá, nó trở thành hỗ trợ. Cú lật này là một trong những cấu trúc đáng tin cậy nhất trong giao dịch — retest mức đã phá từ phía bên kia là điểm vào chất lượng cao.\\n\\nHai tinh chỉnh thực tế. Thứ nhất, **số tròn** (1,1000; 130,00; 0,9000) hoạt động như nam châm vì lệnh stop và quyền chọn dồn cục ở đó — hãy kỳ vọng sự do dự tại con số lớn. Thứ hai, hãy vẽ **vùng, không phải đường**: một khu vực các đỉnh chồng lên nhau có ý nghĩa hơn một mức đơn lẻ bằng một pixel. Thị trường tôn trọng vùng; nó hiếm khi tôn trọng một đường kẻ theo trí nhớ.",
          },
        },
        {
          type: "definition",
          term: { en: "Role reversal (S/R flip)", vi: "Đảo vai trò (lật S/R)" },
          body: {
            en: "When a support level breaks, the buyers who entered there are now trapped and will sell into any bounce — turning the old support into new resistance. The same logic applies in reverse for broken resistance. The retest of the flipped level is a favorite entry for institutional traders.",
            vi: "Khi một mức hỗ trợ vỡ, những người mua vào tại đó giờ kẹt lệnh và sẽ bán vào mọi cú hồi — biến hỗ trợ cũ thành kháng cự mới. Logic tương tự áp dụng ngược lại với kháng cự đã vỡ. Retest mức đã lật vai trò là điểm vào ưa thích của trader tổ chức.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "False breakouts are the tax on impatience", vi: "Phá vỡ giả là khoản thuế của sự thiếu kiên nhẫn" },
          body: {
            en: "A level does not break until price *closes* beyond it — and even then, the first attempt fails surprisingly often. Wait for a decisive candle close (or a clear rejection wick) before committing. Better still, wait for the retest: the false breakout that reverses is the gift that keeps giving, and it costs you nothing but patience.",
            vi: "Một mức chưa vỡ cho đến khi giá *đóng cửa* vượt qua nó — và kể cả khi đó, cú thử đầu tiên thất bại thường xuyên đến bất ngờ. Hãy chờ một cây nến đóng cửa dứt khoát (hoặc một bấc từ chối rõ ràng) trước khi cam kết. Tốt hơn nữa, hãy chờ cú retest: phá vỡ giả rồi đảo ngược là món quà biết tặng tiếp, và nó chỉ tốn của bạn sự kiên nhẫn.",
          },
        },
      ],
    },
    {
      id: "mo-hinh-gia",
      title: { en: "Chart Patterns", vi: "Mô hình giá" },
      lead: {
        en: "Chart patterns are the market's fingerprints — recognizable price structures that, once completed, give the market's next move a statistical edge.",
        vi: "Mô hình giá là dấu vân tay của thị trường — những cấu trúc giá nhận dạng được mà khi hoàn tất, mang lại lợi thế thống kê cho bước đi tiếp theo của thị trường.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Patterns come in two families. **Reversal patterns** appear at the end of a trend and warn that it is exhausting — head and shoulders, double tops and bottoms, and their inverses. **Continuation patterns** appear mid-trend as a pause — flags, triangles and rectangles — and resolve in the direction of the prior move.\\n\\nThe reliability of a pattern depends on three things: its **location** (a reversal pattern at a major support level means more than one in the middle of nowhere), its **proportion** (patterns that took weeks to build project moves that take weeks to play out), and the **volume/conviction** behind the breakout. A pattern that forms over three weeks is a forecast; a pattern that forms over three candles is a rumor.\\n\\nTargets follow the **measured move**: for a head-and-shoulders, the distance from the head to the neckline is projected down from the neckline break; for a flag, the height of the pole is projected from the breakout. These projections are not promises — they are where the market tends to go if the pattern works, which is exactly where you place your take-profit and where the next resistance often waits.",
            vi: "Mô hình có hai họ. **Mô hình đảo chiều** xuất hiện ở cuối một xu hướng và cảnh báo nó đang cạn kiệt — vai-đầu-vai, hai đỉnh, hai đáy và các biến thể đảo ngược. **Mô hình tiếp diễn** xuất hiện giữa xu hướng như một nhịp nghỉ — cờ, tam giác và hình chữ nhật — và phân giải theo hướng của cú đi trước.\\n\\nĐộ tin cậy của một mô hình phụ thuộc ba điều: **vị trí** của nó (mô hình đảo chiều tại mức hỗ trợ lớn có ý nghĩa hơn mô hình ở giữa hư không), **tỷ lệ** của nó (mô hình mất nhiều tuần để tạo ra thì cú đi dự kiến cũng mất nhiều tuần để diễn ra), và **khối lượng/niềm tin** đằng sau cú phá vỡ. Mô hình hình thành trong ba tuần là một dự báo; mô hình hình thành trong ba cây nến chỉ là một tin đồn.\\n\\nMục tiêu tuân theo **cú đi đo lường (measured move)**: với vai-đầu-vai, khoảng cách từ đỉnh đầu đến đường viền cổ được chiếu xuống từ điểm phá vỡ đường viền cổ; với cờ, chiều cao cột cờ được chiếu từ điểm phá vỡ. Những phép chiếu này không phải lời hứa — chúng là nơi thị trường có khuynh hướng đi nếu mô hình hoạt động, và đó chính xác là chỗ bạn đặt take-profit và là nơi kháng cự tiếp theo thường chờ sẵn.",
          },
        },
        {
          type: "chart",
          pattern: "head-shoulders",
          title: { en: "Head and Shoulders", vi: "Vai-đầu-vai" },
          meaning: {
            en: "A bearish reversal pattern: three peaks with the middle (head) highest, on roughly equal shoulders. The neckline connects the two troughs. A close below the neckline confirms the reversal.",
            vi: "Mô hình đảo chiều giảm: ba đỉnh với đỉnh giữa (đầu) cao nhất, hai vai xấp xỉ bằng nhau. Đường viền cổ nối hai đáy. Đóng cửa dưới đường viền cổ xác nhận đảo chiều.",
          },
          note: {
            en: "The classic failure is the left shoulder retest: price dips below the neckline, then snaps back above it (a false breakout). Wait for a decisive close, then target the measured move: head-to-neckline distance projected down.",
            vi: "Lỗi kinh điển là cú retest vai trái: giá chọc xuống dưới đường viền cổ rồi bật lại phía trên (phá vỡ giả). Hãy chờ đóng cửa dứt khoát, rồi nhắm cú đi đo lường: khoảng cách đầu-viền cổ chiếu xuống.",
          },
        },
        {
          type: "chart",
          pattern: "inverse-head-shoulders",
          title: { en: "Inverse Head and Shoulders", vi: "Vai-đầu-vai ngược" },
          meaning: {
            en: "A bullish reversal pattern — the mirror of the head and shoulders at the bottom of a downtrend. Three troughs, the middle deepest, and a neckline across the two intervening peaks. A close above the neckline confirms.",
            vi: "Mô hình đảo chiều tăng — hình ảnh phản chiếu của vai-đầu-vai ở đáy xu hướng giảm. Ba đáy, đáy giữa sâu nhất, và đường viền cổ băng qua hai đỉnh xen giữa. Đóng cửa trên đường viền cổ xác nhận.",
          },
          note: {
            en: "Strongest when the right shoulder forms on shrinking volume and the neckline has already been tested. It is a favorite bottom pattern because it gives a clear invalidation: back below the right-shoulder low.",
            vi: "Mạnh nhất khi vai phải hình thành trên khối lượng thu hẹp và đường viền cổ đã được thử nghiệm. Đây là mô hình đáy được ưa chuộng vì cho điểm hủy rõ ràng: quay xuống dưới đáy vai phải.",
          },
        },
        {
          type: "chart",
          pattern: "double-top",
          title: { en: "Double Top", vi: "Hai đỉnh" },
          meaning: {
            en: "A bearish reversal: price rallies to a high, pulls back, then fails to exceed it and falls away. The two tops form an 'M' shape. A close below the intervening trough (the neckline) confirms a trend change.",
            vi: "Đảo chiều giảm: giá tăng lên một đỉnh, hồi lại, rồi không vượt được đỉnh đó và rơi xuống. Hai đỉnh tạo hình chữ M. Đóng cửa dưới đáy xen giữa (đường viền cổ) xác nhận đổi xu hướng.",
          },
          note: {
            en: "The second top on clearly lighter volume is the tell — momentum is fading. Measure the pattern height and project it below the neckline for the target. Beware the trap: a shallow second top that barely undercuts the first is often just a pause in the uptrend.",
            vi: "Đỉnh thứ hai trên khối lượng rõ ràng nhẹ hơn là manh mối — đà đang cạn. Đo chiều cao mô hình và chiếu xuống dưới đường viền cổ để lấy mục tiêu. Coi chừng cái bẫy: đỉnh thứ hai nông, chỉ thấp hơn đỉnh đầu một chút thường chỉ là nhịp nghỉ trong xu hướng tăng.",
          },
        },
        {
          type: "chart",
          pattern: "double-bottom",
          title: { en: "Double Bottom", vi: "Hai đáy" },
          meaning: {
            en: "A bullish reversal — the 'W' shaped mirror of the double top: price makes a low, bounces, retests the low and holds, then rises. A close above the intervening peak confirms.",
            vi: "Đảo chiều tăng — hình chữ W phản chiếu của hai đỉnh: giá tạo đáy, bật lên, retest đáy và giữ vững, rồi tăng. Đóng cửa trên đỉnh xen giữa xác nhận.",
          },
          note: {
            en: "The second low often prints on noticeably lower volume, showing sellers are exhausted. The strongest doubles hold within a few pips of the first low — a second low that breaks the first is a different, weaker story.",
            vi: "Đáy thứ hai thường in trên khối lượng thấp hơn hẳn, cho thấy người bán đã kiệt sức. Hai đáy mạnh nhất giữ trong vài pip so với đáy đầu — đáy thứ hai phá đáy đầu là một câu chuyện khác, yếu hơn.",
          },
        },
        {
          type: "chart",
          pattern: "ascending-triangle",
          title: { en: "Ascending Triangle", vi: "Tam giác tăng" },
          meaning: {
            en: "A bullish continuation pattern: a flat horizontal resistance line with rising lows beneath it. Buyers are getting more aggressive while sellers hold a fixed line — pressure builds until the resistance breaks.",
            vi: "Mô hình tiếp diễn tăng: một đường kháng cự ngang phẳng với các đáy nhô cao dần bên dưới. Người mua ngày càng quyết liệt trong khi người bán giữ một đường cố định — áp lực tích tụ đến khi kháng cự vỡ.",
          },
          note: {
            en: "The breakout usually comes at the apex when the distance between the lines gets too small to trade. Add conviction when volume swells into the breakout. The measured target: triangle height added to the breakout level.",
            vi: "Cú phá vỡ thường đến tại đỉnh tam giác khi khoảng cách giữa hai đường trở nên quá nhỏ để giao dịch. Tăng độ tin cậy khi khối lượng phình to vào lúc phá vỡ. Mục tiêu đo lường: chiều cao tam giác cộng vào mức phá vỡ.",
          },
        },
        {
          type: "chart",
          pattern: "descending-triangle",
          title: { en: "Descending Triangle", vi: "Tam giác giảm" },
          meaning: {
            en: "A bearish continuation pattern: a flat horizontal support with falling highs above it. Sellers press harder with each rally while buyers defend a fixed floor — the floor usually gives way.",
            vi: "Mô hình tiếp diễn giảm: một hỗ trợ ngang phẳng với các đỉnh hạ dần bên trên. Người bán ép mạnh hơn qua từng cú bật trong khi người mua bảo vệ một sàn cố định — sàn thường nhường bước.",
          },
          note: {
            en: "A descending triangle that breaks down on a news gap can gap through stops — respect slippage. If the flat support instead breaks upward on heavy volume, the pattern has failed; that failure itself is a tradable bullish signal.",
            vi: "Tam giác giảm phá xuống trong lúc tin tức có thể gap xuyên qua các lệnh stop — hãy tôn trọng slippage. Nếu ngược lại, sàn ngang phá lên trên khối lượng lớn, mô hình đã thất bại; chính sự thất bại đó là tín hiệu tăng có thể giao dịch.",
          },
        },
        {
          type: "chart",
          pattern: "bull-flag",
          title: { en: "Bull Flag", vi: "Cờ tăng" },
          meaning: {
            en: "A bullish continuation pattern: a sharp rally (the pole) followed by a small, tight consolidation drifting lower (the flag). When the flag breaks upward, the move tends to resume with the pole's energy.",
            vi: "Mô hình tiếp diễn tăng: một cú tăng mạnh (cột cờ) theo sau là một vùng tích lũy nhỏ, chặt chẽ trôi xuống nhẹ (lá cờ). Khi lá cờ phá lên, cú đi có khuynh hướng tiếp nối với năng lượng của cột cờ.",
          },
          note: {
            en: "Flags are the sprinters of patterns — they form in days, not weeks, and resolve fast. Project the pole height from the flag breakout for the target. A flag that drifts too far (more than ~50% of the pole) has lost its tension and is more likely a reversal.",
            vi: "Cờ là vận động viên nước rút của các mô hình — hình thành trong vài ngày, không phải vài tuần, và phân giải nhanh. Chiếu chiều cao cột cờ từ điểm phá vỡ lá cờ để lấy mục tiêu. Lá cờ trôi quá xa (hơn ~50% chiều cao cột) đã mất lực căng và nghiêng về đảo chiều hơn.",
          },
        },
        {
          type: "chart",
          pattern: "bear-flag",
          title: { en: "Bear Flag", vi: "Cờ giảm" },
          meaning: {
            en: "A bearish continuation pattern: a sharp decline (the pole), then a small upward-sloping or sideways consolidation (the flag). The breakdown from the flag resumes the downtrend.",
            vi: "Mô hình tiếp diễn giảm: một cú lao mạnh (cột cờ), rồi một vùng tích lũy nhỏ dốc lên hoặc đi ngang (lá cờ). Phá vỡ xuống từ lá cờ tiếp nối xu hướng giảm.",
          },
          note: {
            en: "Bear flags inside strong downtrends are among the most reliable short setups — they appear constantly and resolve in the direction of the trend. Enter on the flag breakdown, stop above the flag's last swing high, target the pole projection.",
            vi: "Cờ giảm trong xu hướng giảm mạnh là một trong những setup bán đáng tin nhất — chúng xuất hiện liên tục và phân giải theo hướng xu hướng. Vào lệnh khi lá cờ phá xuống, stop trên đỉnh swing cuối của lá cờ, mục tiêu là phép chiếu cột cờ.",
          },
        },
        {
          type: "chart",
          pattern: "symmetrical-triangle",
          title: { en: "Symmetrical Triangle", vi: "Tam giác cân" },
          meaning: {
            en: "A neutral pattern — converging highs and lows squeeze price into an apex, after which it breaks in the direction of the prior trend (or, at a major level, reverses). Neither side is favored until the breakout.",
            vi: "Mô hình trung lập — đỉnh và đáy hội tụ ép giá vào đỉnh tam giác, sau đó nó phá vỡ theo hướng xu hướng trước (hoặc, tại một mức lớn, đảo chiều). Chưa bên nào được ưu ái cho đến khi phá vỡ.",
          },
          note: {
            en: "The longer the triangle, the bigger the eventual move — stored energy releases at the apex. Trade the breakout with a stop inside the triangle. The most common failure: the false breakout in the wrong direction that snaps back and triggers in the other.",
            vi: "Tam giác càng lâu, cú đi cuối cùng càng lớn — năng lượng tích trữ phóng ra tại đỉnh tam giác. Giao dịch cú phá vỡ với stop bên trong tam giác. Lỗi phổ biến nhất: phá vỡ giả sai hướng rồi bật ngược lại và kích hoạt theo hướng kia.",
          },
        },
        {
          type: "chart",
          pattern: "rectangle",
          title: { en: "Rectangle (Range)", vi: "Hình chữ nhật (dải giá)" },
          meaning: {
            en: "A continuation pattern of parallel horizontal support and resistance. Price oscillates between the two lines — traders buy the bottom, sell the top — until one side finally gives.",
            vi: "Mô hình tiếp diễn với hỗ trợ và kháng cự ngang song song. Giá dao động giữa hai đường — trader mua đáy, bán đỉnh — cho đến khi một bên cuối cùng nhường bước.",
          },
          note: {
            en: "Inside the range, fade the edges; at the edges, respect the zone. On the breakout, the measured move equals the range height. Ranges that survive three or more tests often become the base for the next trend — or the ceiling of it.",
            vi: "Trong dải, giao dịch ngược tại mép; ở mép, tôn trọng vùng. Khi phá vỡ, cú đi đo lường bằng chiều cao dải. Dải trụ qua ba lần thử trở lên thường trở thành nền móng cho xu hướng tiếp theo — hoặc trần của nó.",
          },
        },
        {
          type: "table",
          caption: { en: "Pattern family, bias and target logic", vi: "Họ mô hình, hướng và logic mục tiêu" },
          headers: [
            { en: "Pattern", vi: "Mô hình" },
            { en: "Type", vi: "Loại" },
            { en: "Target logic", vi: "Logic mục tiêu" },
          ],
          rows: [
            [
              { en: "Head and shoulders / inverse H&S", vi: "Vai-đầu-vai / ngược" },
              { en: "Reversal", vi: "Đảo chiều" },
              { en: "Head-to-neckline height projected from the neckline", vi: "Chiều cao đầu-viền cổ chiếu từ đường viền cổ" },
            ],
            [
              { en: "Double / triple top & bottom", vi: "Hai/ba đỉnh & đáy" },
              { en: "Reversal", vi: "Đảo chiều" },
              { en: "Pattern height projected from the neckline", vi: "Chiều cao mô hình chiếu từ đường viền cổ" },
            ],
            [
              { en: "Ascending / descending triangle", vi: "Tam giác tăng / giảm" },
              { en: "Continuation", vi: "Tiếp diễn" },
              { en: "Triangle height added to the breakout level", vi: "Chiều cao tam giác cộng vào mức phá vỡ" },
            ],
            [
              { en: "Flag (bull/bear)", vi: "Cờ (tăng/giảm)" },
              { en: "Continuation", vi: "Tiếp diễn" },
              { en: "Pole height projected from the flag breakout", vi: "Chiều cao cột cờ chiếu từ điểm phá vỡ lá cờ" },
            ],
            [
              { en: "Rectangle", vi: "Hình chữ nhật" },
              { en: "Continuation", vi: "Tiếp diễn" },
              { en: "Range height added to the breakout", vi: "Chiều cao dải cộng vào điểm phá vỡ" },
            ],
            [
              { en: "Rising / falling wedge", vi: "Nêm tăng / giảm" },
              { en: "Reversal (at extremes)", vi: "Đảo chiều (tại vùng cực trị)" },
              { en: "Wedge height projected from the breakout point", vi: "Chiều cao nêm chiếu từ điểm phá vỡ" },
            ],
          ],
        },
        {
          type: "tip",
          tone: "success",
          title: { en: "Pattern + level + trend = the trio", vi: "Mô hình + mức giá + xu hướng = bộ ba" },
          body: {
            en: "A pattern alone is a coin flip. A pattern at a major support/resistance level, in the direction of the higher-timeframe trend, with volume confirming the breakout, is a high-probability setup. Filter patterns by context, never trade them in isolation.",
            vi: "Mô hình đơn lẻ chỉ là tung đồng xu. Mô hình tại mức hỗ trợ/kháng cự lớn, cùng chiều xu hướng khung lớn, với khối lượng xác nhận cú phá vỡ, mới là setup xác suất cao. Hãy lọc mô hình theo bối cảnh, đừng bao giờ giao dịch chúng một cách cô lập.",
          },
        },
      ],
    },
    {
      id: "fibonacci",
      title: { en: "Fibonacci in Trading", vi: "Fibonacci trong giao dịch" },
      lead: {
        en: "Fibonacci retracements map the natural rhythm of pullbacks — the levels where a counter-trend move tends to stall before the trend resumes.",
        vi: "Fibonacci retracement bản đồ hóa nhịp tự nhiên của các cú hồi — những mức mà cú đi ngược xu hướng thường dừng lại trước khi xu hướng tiếp nối.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The Fibonacci sequence (0, 1, 1, 2, 3, 5, 8, 13, 21…) generates ratios that appear throughout nature — and, traders found, throughout markets. The key ratios are **61.8%** (the golden ratio, dividing a number by its successor), **50%** (not a true Fibonacci number but so heavily watched it behaves like one), **38.2%** (a number divided by the one two places ahead) and **23.6%** (three places ahead). After a strong move, a pullback that stops at 38.2% is shallow — the trend is healthy. A pullback that reaches 61.8% is deep — the trend is under stress. A move that retraces beyond 61.8% is likely a reversal, not a pullback.\\n\\nTo draw retracements: identify a clear swing — a decisive high-to-low (or low-to-high) — and drag the tool from swing start to swing end. The levels plot the *pullback* zones. To draw **extensions** (used for targets), you drag in the opposite direction or use the extension tool, which projects the same ratios beyond the swing — the 127.2% and 161.8% extensions are the classic profit targets.\\n\\n**Confluence is everything.** A Fibonacci level that also sits at a previous support/resistance zone, a round number, or a trendline is a magnet; a Fibonacci level floating in open space is a decoration. Traders say \"Fibonacci works when it agrees with something else\" — the retracement is a filter and a measuring stick, never a standalone reason to trade.",
            vi: "Dãy Fibonacci (0, 1, 1, 2, 3, 5, 8, 13, 21…) tạo ra các tỷ lệ xuất hiện khắp tự nhiên — và, như trader phát hiện, khắp thị trường. Các tỷ lệ chính là **61,8%** (tỷ lệ vàng, chia một số cho số kế tiếp), **50%** (không phải số Fibonacci thật nhưng được theo dõi dày đặc đến mức hành xử như một), **38,2%** (một số chia cho số cách nó hai bậc) và **23,6%** (cách ba bậc). Sau một cú đi mạnh, cú hồi dừng tại 38,2% là nông — xu hướng đang khỏe. Cú hồi chạm 61,8% là sâu — xu hướng đang chịu áp lực. Một cú hồi vượt quá 61,8% gần như chắc chắn là đảo chiều, không phải cú hồi.\\n\\nĐể vẽ retracement: xác định một swing rõ ràng — một cú đi dứt khoát từ đỉnh xuống đáy (hoặc đáy lên đỉnh) — và kéo công cụ từ điểm đầu swing đến điểm cuối swing. Các mức vẽ ra *vùng cú hồi*. Để vẽ **extension** (dùng cho mục tiêu), bạn kéo theo hướng ngược lại hoặc dùng công cụ extension, vốn chiếu cùng các tỷ lệ vượt ra ngoài swing — extension 127,2% và 161,8% là các mục tiêu chốt lời kinh điển.\\n\\n**Sự hội tụ (confluence) là tất cả.** Một mức Fibonacci trùng với vùng hỗ trợ/kháng cự cũ, số tròn, hay đường xu hướng là một nam châm; mức Fibonacci trôi nổi giữa không trung chỉ là đồ trang trí. Trader hay nói \"Fibonacci hoạt động khi nó đồng ý với thứ khác\" — retracement là bộ lọc và cây thước đo, không bao giờ là lý do độc lập để giao dịch.",
          },
        },
        {
          type: "formula",
          label: { en: "Key retracement levels (from a 100-pip rally)", vi: "Các mức retracement chính (từ cú tăng 100 pip)" },
          body: "swing: 1.0000 → 1.0100 (100 pips)\n38.2% → 1.0062   50% → 1.0050   61.8% → 1.0038",
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Never trade Fibonacci alone", vi: "Đừng bao giờ giao dịch Fibonacci một mình" },
          body: {
            en: "Fib levels are fractal — zoom into any move and the tool prints the same ratios everywhere, which means there is always a level near your trade to blame when it fails. Only trust a level that coincides with structure: a previous high/low, a trendline, a round number, or a volume node. Fib + structure + trend = trade; fib alone = decoration.",
            vi: "Các mức Fib là fractal — phóng to bất kỳ cú đi nào, công cụ cũng in ra cùng các tỷ lệ ở khắp nơi, nghĩa là luôn có một mức nằm gần lệnh của bạn để đổ lỗi khi nó thất bại. Chỉ tin mức trùng với cấu trúc: đỉnh/đáy trước, đường xu hướng, số tròn, hay điểm nghẽn khối lượng. Fib + cấu trúc + xu hướng = lệnh; chỉ mình Fib = đồ trang trí.",
          },
        },
        {
          type: "definition",
          term: { en: "Confluence", vi: "Hội tụ (confluence)" },
          body: {
            en: "The stacking of multiple independent reasons at the same price — a Fibonacci retracement that meets a trendline, a round number and an old resistance zone all in the same area. The more independent factors agree, the stronger the level and the better the risk-reward of trading it.",
            vi: "Sự chồng lên của nhiều lý do độc lập tại cùng một mức giá — một retracement Fibonacci trùng với đường xu hướng, số tròn và vùng kháng cự cũ ngay tại cùng khu vực. Càng nhiều yếu tố độc lập đồng ý, mức càng mạnh và tỷ lệ risk-reward của việc giao dịch nó càng tốt.",
          },
        },
      ],
    },
    {
      id: "ly-thuyet-dow",
      title: { en: "Dow Theory", vi: "Lý thuyết Dow" },
      lead: {
        en: "Written by Charles Dow in the 1890s, Dow Theory is the oldest formal system of market analysis — and nearly every modern TA concept is a footnote to it.",
        vi: "Được Charles Dow viết ra những năm 1890, lý thuyết Dow là hệ thống phân tích thị trường chính quy lâu đời nhất — và gần như mọi khái niệm TA hiện đại chỉ là chú thích cho nó.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Dow's six tenets read like a constitution for technical analysis. **1. The market discounts everything** — price reflects all known information, the seed of today's core TA axiom. **2. There are three trends** — the primary trend (months to years, the tide), the secondary trend (weeks to months, the waves), and the minor trend (days, the ripples). **3. Primary trends have three phases** — accumulation (smart money builds positions quietly), public participation (the crowd piles in, prices accelerate), and distribution (smart money sells into strength). **4. Indices must confirm each other** — a new high in one index that is not confirmed by another is suspect. **5. Volume confirms the trend** — up moves on expanding volume are healthy; up moves on shrinking volume are suspect. **6. Trends persist until a clear reversal signal** — a trend stays until it gives definitive evidence of change, not merely a wiggle.\\n\\nThe three phases deserve a trader's full attention because they explain *why* you lose. In accumulation, price crawls sideways and the news is bad — you feel no urge to buy. In public participation, the trend is obvious and the news is great — you finally buy, near the top. In distribution, the smart money is selling what you just bought. The crowd always arrives last because it trades on emotion and headlines, while institutions trade on position and preparation.\\n\\n**Volume is Dow's verification tool.** A breakout on expanding volume is a real breakout; a breakout on contracting volume is a question mark. Dow applied it to equities, and forex inherits the habit: while FX volume is decentralized, you can approximate it with tick volume, futures volume on CME, or the speed and range of the move itself.",
            vi: "Sáu định đề của Dow đọc như một bản hiến pháp cho phân tích kỹ thuật. **1. Thị trường chiết khấu mọi thứ** — giá phản ánh mọi thông tin đã biết, hạt giống của tiên đề TA cốt lõi ngày nay. **2. Có ba loại xu hướng** — xu hướng chính (nhiều tháng đến nhiều năm, là thủy triều), xu hướng phụ (nhiều tuần đến nhiều tháng, là sóng), và xu hướng nhỏ (vài ngày, là gợn nước). **3. Xu hướng chính có ba giai đoạn** — tích lũy (tiền thông minh xây vị thế trong im lặng), tham gia của công chúng (đám đông đổ vào, giá tăng tốc), và phân phối (tiền thông minh bán vào lúc mạnh). **4. Các chỉ số phải xác nhận lẫn nhau** — một đỉnh mới ở chỉ số này không được chỉ số kia xác nhận là đáng ngờ. **5. Khối lượng xác nhận xu hướng** — cú tăng trên khối lượng mở rộng là khỏe mạnh; cú tăng trên khối lượng thu hẹp là đáng ngờ. **6. Xu hướng kéo dài cho đến khi có tín hiệu đảo chiều rõ ràng** — xu hướng đứng vững cho đến khi có bằng chứng thay đổi dứt khoát, không phải chỉ một cú ngoe nguẩy.\\n\\nBa giai đoạn xứng đáng được trader dành trọn sự chú ý vì chúng giải thích *vì sao* bạn thua. Trong tích lũy, giá bò ngang và tin tức xấu — bạn không thấy chút thôi thúc mua. Trong giai đoạn công chúng tham gia, xu hướng đã hiển nhiên và tin tức tuyệt vời — cuối cùng bạn mua, ở gần đỉnh. Trong phân phối, tiền thông minh đang bán thứ bạn vừa mua. Đám đông luôn đến sau cùng vì họ giao dịch bằng cảm xúc và tin tức, trong khi tổ chức giao dịch bằng vị thế và sự chuẩn bị.\\n\\n**Khối lượng là công cụ xác minh của Dow.** Phá vỡ trên khối lượng mở rộng là phá vỡ thật; phá vỡ trên khối lượng thu hẹp là dấu hỏi. Dow áp dụng cho cổ phiếu, và forex thừa hưởng thói quen này: dù khối lượng FX phi tập trung, bạn vẫn có thể xấp xỉ nó bằng tick volume, khối lượng hợp đồng tương lai trên CME, hoặc tốc độ và biên độ của chính cú đi.",
          },
        },
        {
          type: "list",
          ordered: true,
          items: [
            {
              en: "The market discounts everything",
              vi: "Thị trường chiết khấu mọi thứ",
            },
            {
              en: "There are three trends (primary, secondary, minor)",
              vi: "Có ba loại xu hướng (chính, phụ, nhỏ)",
            },
            {
              en: "Primary trends have three phases (accumulation, public participation, distribution)",
              vi: "Xu hướng chính có ba giai đoạn (tích lũy, công chúng tham gia, phân phối)",
            },
            {
              en: "Indices must confirm each other",
              vi: "Các chỉ số phải xác nhận lẫn nhau",
            },
            {
              en: "Volume confirms the trend",
              vi: "Khối lượng xác nhận xu hướng",
            },
            {
              en: "Trends persist until a clear reversal signal",
              vi: "Xu hướng kéo dài cho đến khi có tín hiệu đảo chiều rõ ràng",
            },
          ],
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "The tide, the waves and the ripples", vi: "Thủy triều, sóng và gợn nước" },
          body: {
            en: "Dow's great practical lesson: trade in the direction of the tide, time your entry with the waves, and ignore the ripples. A long trade against the primary downtrend is swimming against the tide — it can work for days but the odds are stacked against you. Identify the primary trend first; everything else is detail.",
            vi: "Bài học thực dụng vĩ đại của Dow: giao dịch theo hướng thủy triều, canh điểm vào theo con sóng, và bỏ qua những gợn nước. Một lệnh mua ngược xu hướng chính giảm là đang bơi ngược dòng — có thể đúng vài ngày nhưng tỷ lệ cược chống lại bạn. Xác định xu hướng chính trước tiên; mọi thứ khác chỉ là chi tiết.",
          },
        },
      ],
    },
    {
      id: "khung-thoi-gian",
      title: { en: "Multi-Timeframe Analysis", vi: "Phân tích đa khung thời gian" },
      lead: {
        en: "No single timeframe tells the truth. Multi-timeframe analysis (MTF) combines the bias of the higher timeframe with the precision of the lower one — the trend decides, the entry executes.",
        vi: "Không một khung thời gian nào kể trọn sự thật. Phân tích đa khung thời gian (MTF) kết hợp xu hướng của khung lớn với độ chính xác của khung nhỏ — xu hướng quyết định, điểm vào thực thi.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Every timeframe is a different lens on the same market. The D1 shows the tide, the H4 shows the waves, the H1 shows the ripples, and the M15 shows the spray. A trader staring at M15 alone sees chaos that is actually a beautiful uptrend on D1; a trader staring at D1 alone sees a trend but no entry. MTF solves both problems.\\n\\nThe standard workflow is **top-down**: start on the highest timeframe that matters for your holding period (D1 for swing trades), define the bias (trend, key levels), then drop to H4/H1 to find the pullback or breakout aligned with that bias, then drop to M15/M5 only if you need a precise trigger. Each step down adds precision; each step up adds context. The bias comes from above; the entry comes from below.\\n\\nThe alignment checklist: **(1)** Is the higher-timeframe trend up, down, or sideways? **(2)** Is price at a level where that trend tends to resume (pullback to support, breakout of resistance)? **(3)** Does the lower timeframe show a setup in the direction of the higher-timeframe bias? **(4)** Does the risk-reward justify the trade? If all four answer yes, you have an MTF-aligned trade; if the lower timeframe fights the higher one, the setup is suspect regardless of how pretty it looks.",
            vi: "Mỗi khung thời gian là một thấu kính khác nhau nhìn vào cùng một thị trường. D1 cho thấy thủy triều, H4 cho thấy sóng, H1 cho thấy gợn nước, và M15 cho thấy bọt nước. Trader chỉ nhìn M15 thấy hỗn loạn trong khi đó thực ra là một xu hướng tăng đẹp trên D1; trader chỉ nhìn D1 thấy xu hướng nhưng không có điểm vào. MTF giải quyết cả hai vấn đề.\\n\\nQuy trình chuẩn là **từ trên xuống**: bắt đầu từ khung thời gian lớn nhất có ý nghĩa với chu kỳ nắm giữ của bạn (D1 cho giao dịch swing), xác định xu hướng (trend, các mức quan trọng), rồi xuống H4/H1 tìm cú hồi hoặc phá vỡ cùng chiều xu hướng đó, rồi xuống M15/M5 chỉ khi bạn cần một cò súng chính xác. Mỗi bước xuống thêm độ chính xác; mỗi bước lên thêm bối cảnh. Xu hướng đến từ trên; điểm vào đến từ dưới.\\n\\nChecklist căn chỉnh: **(1)** Xu hướng khung lớn đang tăng, giảm hay đi ngang? **(2)** Giá có đang ở mức mà xu hướng đó thường tiếp nối không (hồi về hỗ trợ, phá vỡ kháng cự)? **(3)** Khung nhỏ có setup cùng chiều xu hướng khung lớn không? **(4)** Risk-reward có xứng đáng không? Nếu cả bốn đều trả lời có, bạn có một lệnh căn chỉnh MTF; nếu khung nhỏ chống lại khung lớn, setup đáng ngờ bất kể nó trông đẹp đến đâu.",
          },
        },
        {
          type: "table",
          caption: { en: "Typical MTF stack by trading style", vi: "Bộ khung MTF điển hình theo phong cách giao dịch" },
          headers: [
            { en: "Style", vi: "Phong cách" },
            { en: "Bias (HTF)", vi: "Xu hướng (khung lớn)" },
            { en: "Entry (LTF)", vi: "Điểm vào (khung nhỏ)" },
          ],
          rows: [
            [
              { en: "Swing (days)", vi: "Swing (nhiều ngày)" },
              { en: "D1 / W1", vi: "D1 / W1" },
              { en: "H4 / H1", vi: "H4 / H1" },
            ],
            [
              { en: "Intraday (hours)", vi: "Trong ngày (nhiều giờ)" },
              { en: "H4 / D1", vi: "H4 / D1" },
              { en: "H1 / M15", vi: "H1 / M15" },
            ],
            [
              { en: "Scalping (minutes)", vi: "Scalping (nhiều phút)" },
              { en: "H1 / M15", vi: "H1 / M15" },
              { en: "M5 / M1", vi: "M5 / M1" },
            ],
          ],
        },
        {
          type: "definition",
          term: { en: "HTF bias + LTF entry", vi: "Xu hướng khung lớn + điểm vào khung nhỏ" },
          body: {
            en: "The core MTF principle: the higher timeframe (HTF) decides the direction — you only take trades aligned with it — and the lower timeframe (LTF) decides the timing and precision of the entry. Bias from above, execution from below.",
            vi: "Nguyên tắc cốt lõi của MTF: khung lớn (HTF) quyết định hướng — bạn chỉ nhận lệnh cùng chiều với nó — và khung nhỏ (LTF) quyết định thời điểm và độ chính xác của điểm vào. Xu hướng từ trên, khớp lệnh từ dưới.",
          },
        },
        {
          type: "tip",
          tone: "success",
          title: { en: "Trade the trend, time the trigger", vi: "Giao dịch theo xu hướng, canh thời điểm theo cò súng" },
          body: {
            en: "The highest-conviction MTF setup: a clean D1 trend, price pulling back to a D1 level (support in an uptrend, resistance in a downtrend), and an H1 or M15 reversal signal at that exact level. The HTF gives you room and reason; the LTF gives you a tight stop. One trade like this beats ten trades from a single timeframe.",
            vi: "Setup MTF có niềm tin cao nhất: một xu hướng D1 sạch sẽ, giá hồi về mức D1 (hỗ trợ trong xu hướng tăng, kháng cự trong xu hướng giảm), và một tín hiệu đảo chiều H1 hoặc M15 ngay tại mức đó. Khung lớn cho bạn không gian và lý do; khung nhỏ cho bạn một stop chặt. Một lệnh như thế này đáng hơn mười lệnh từ một khung thời gian duy nhất.",
          },
        },
      ],
    },
  ],
};
