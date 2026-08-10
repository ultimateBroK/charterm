import type { Chapter } from "./types";

/**
 * Chương methods — Phương pháp & trường phái giao dịch.
 * Bài giảng dài: price action, SMC, ICT, order flow và so sánh các trường phái.
 */
export const methodsChapter: Chapter = {
  slug: "methods",
  icon: "compass",
  title: { en: "Trading Methods & Schools", vi: "Phương pháp & trường phái" },
  tagline: {
    en: "Why trading schools exist, what each one sees on the chart, and how to choose the lens that fits your personality.",
    vi: "Vì sao tồn tại nhiều trường phái giao dịch, mỗi trường phái nhìn thấy gì trên biểu đồ, và cách chọn lăng kính phù hợp với tính cách của bạn.",
  },
  sections: [
    {
      id: "tong-quan",
      title: { en: "Why Schools Exist", vi: "Vì sao có các trường phái" },
      lead: {
        en: "Every trading school is a lens, not the truth. Price action, SMC, ICT and order flow describe the same market — they just look at different parts of it.",
        vi: "Mỗi trường phái giao dịch là một lăng kính, không phải chân lý. Price action, SMC, ICT và order flow đều mô tả cùng một thị trường — chúng chỉ nhìn vào những phần khác nhau của nó.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Forums argue endlessly about which school is \"correct\" — the argument itself is the mistake. The market does not care about your favorite method; it only prints price, and price is the same for everyone.\n\nSchools exist because the human brain cannot hold all of price history at once. A school is a filter that decides which information matters and which can be ignored; without one, every chart is pure noise. The danger starts when you mistake the filter for reality and see your school's patterns everywhere, even where they do not exist.",
            vi: "Trên diễn đàn, người ta tranh cãi không ngừng trường phái nào \"đúng\" — bản thân cuộc tranh cãi đã là sai lầm. Thị trường không quan tâm đến phương pháp bạn yêu thích; nó chỉ in ra giá, và giá là như nhau với tất cả mọi người.\n\nCác trường phái tồn tại vì bộ não con người không thể ôm trọn lịch sử giá cùng lúc. Một trường phái là bộ lọc quyết định thông tin nào đáng chú ý và thông tin nào có thể bỏ qua; không có bộ lọc, mọi biểu đồ đều là nhiễu. Mối nguy bắt đầu khi bạn nhầm bộ lọc với thực tại và thấy mô hình của trường phái mình ở khắp nơi, kể cả nơi chúng không tồn tại.",
          },
        },
        {
          type: "definition",
          term: { en: "Discretionary trading", vi: "Giao dịch chủ động (discretionary)" },
          body: {
            en: "The trader decides by reading the chart and applying judgment, experience and intuition to each setup. Flexible and adaptive, but hard to audit and dependent on emotional state.",
            vi: "Nhà giao dịch tự quyết định bằng cách đọc biểu đồ và áp dụng phán đoán, kinh nghiệm và trực giác vào từng thiết lập. Linh hoạt, thích nghi tốt, nhưng khó kiểm toán và phụ thuộc vào trạng thái cảm xúc.",
          },
        },
        {
          type: "definition",
          term: { en: "Systematic trading", vi: "Giao dịch hệ thống (systematic)" },
          body: {
            en: "The trader follows fixed rules — entry, exit, position size — defined in advance and executed without discretion. Auditable and emotion-free, but rigid when the market changes character.",
            vi: "Nhà giao dịch tuân theo bộ quy tắc cố định — vào lệnh, thoát lệnh, khối lượng — định nghĩa từ trước và thực thi không cảm xúc. Dễ kiểm toán, nhưng cứng nhắc khi thị trường đổi tính chất.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "Structure — the market moves in swings between highs and lows; structure is the map of those swings",
              vi: "Cấu trúc — thị trường di chuyển theo các nhịp sóng giữa đỉnh và đáy; cấu trúc là bản đồ của các nhịp sóng đó",
            },
            {
              en: "Liquidity — price is drawn toward areas where many orders rest: above highs, below lows, around round numbers",
              vi: "Thanh khoản — giá bị hút về những vùng có nhiều lệnh chờ: trên đỉnh, dưới đáy, quanh số tròn",
            },
            {
              en: "Context — trend, range, session and news decide which setups are worth considering",
              vi: "Bối cảnh — xu hướng, vùng đi ngang, phiên giao dịch và tin tức quyết định thiết lập nào đáng xem xét",
            },
          ],
        },
        {
          type: "prose",
          body: {
            en: "Every school in this chapter is built on these three pillars. They differ only in how they measure them: price action uses candle shapes, SMC uses imbalances and liquidity pools, ICT adds time windows, order flow adds volume. The core is identical.",
            vi: "Mọi trường phái trong chương này đều được xây trên ba trụ cột đó. Chúng chỉ khác nhau ở cách đo: price action dùng hình dạng nến, SMC dùng sự mất cân bằng và cụm thanh khoản, ICT thêm khung giờ, order flow thêm khối lượng. Phần lõi là giống hệt nhau.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Don't marry a school", vi: "Đừng kết hôn với một trường phái" },
          body: {
            en: "The traders who survive are not the ones who found the \"true\" method — they are the ones who found a method they can apply consistently for years. Consistency beats brilliance, every time.",
            vi: "Những trader sống sót không phải là người tìm ra phương pháp \"chân lý\" — họ là người tìm ra một phương pháp có thể áp dụng nhất quán trong nhiều năm. Nhất quán đánh bại thiên tài, trong mọi trường hợp.",
          },
        },
      ],
    },
    {
      id: "price-action",
      title: { en: "Price Action", vi: "Price Action" },
      lead: {
        en: "The oldest school: read the market with nothing but the candles, the swings and the levels they create.",
        vi: "Trường phái lâu đời nhất: đọc thị trường chỉ bằng nến, các nhịp sóng và các mức giá mà chúng tạo ra.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Pure price action starts from one premise: price is the only honest information. Indicators are derived from price, so they can never tell you anything price does not already contain — they only lag it. The price-action trader removes every overlay and reads structure breaks, support/resistance flips and candlestick shapes at key levels.\n\nThe skill is not pattern recognition alone — it is context recognition. A bullish engulfing at a major support in an uptrend is meaningful; the same candle in the middle of a flat range means almost nothing. Price action only works when the level and the candle agree.",
            vi: "Price action thuần túy bắt đầu từ một tiền đề: giá là thông tin trung thực duy nhất. Chỉ báo được suy ra từ giá, nên chúng không bao giờ cho bạn điều gì mà giá chưa chứa sẵn — chúng chỉ đi sau giá. Trader price action gỡ bỏ mọi lớp phủ và đọc phá vỡ cấu trúc, đổi vai hỗ trợ/kháng cự và hình dạng nến tại các mức then chốt.\n\nKỹ năng không chỉ là nhận diện mô hình — mà là nhận diện bối cảnh. Một nến engulfing tăng tại hỗ trợ lớn trong xu hướng tăng có ý nghĩa; cùng cây nến đó giữa một vùng đi ngang gần như vô nghĩa. Price action chỉ hiệu quả khi mức giá và cây nến đồng thuận.",
          },
        },
        {
          type: "definition",
          term: { en: "Structure break (BOS)", vi: "Phá vỡ cấu trúc (BOS)" },
          body: {
            en: "Price closing beyond a previous swing high or low in the direction of the trend, confirming continuation. In a downtrend, a break of the previous swing low confirms sellers remain in control.",
            vi: "Giá đóng cửa vượt qua đỉnh hoặc đáy trước theo hướng của xu hướng, xác nhận xu hướng tiếp diễn. Trong xu hướng giảm, phá vỡ đáy trước xác nhận phe bán vẫn kiểm soát.",
          },
        },
        {
          type: "definition",
          term: { en: "Support/Resistance flip (S/R flip)", vi: "Đổi vai hỗ trợ/kháng cự (S/R flip)" },
          body: {
            en: "Support and resistance flip roles once broken: a broken resistance becomes support and vice versa. The flip happens because traders who missed the breakout buy at the level on the retest, while breakout traders take profit there.",
            vi: "Hỗ trợ và kháng cự đổi vai trò sau khi bị phá vỡ: kháng cự bị phá trở thành hỗ trợ và ngược lại. Sự đổi vai xảy ra vì những người lỡ đà phá vỡ mua tại mức đó khi giá quay lại kiểm tra, trong khi người bắt được phá vỡ chốt lời tại đó.",
          },
        },
        {
          type: "prose",
          body: {
            en: "Candlesticks are the execution tool, not the thesis. The thesis comes from structure — where is the trend, where are the levels — and the candle answers the timing question: is the market showing rejection here, right now?\n\nConfluence is the multiplier: a pin bar at a 61.8% retracement of a recent swing, at the edge of a demand zone, during the London open — each layer adds probability. The classic beginner mistake is trading the candle alone, with no level behind it.",
            vi: "Nến là công cụ thực thi, không phải luận điểm. Luận điểm đến từ cấu trúc — xu hướng ở đâu, các mức ở đâu — và cây nến trả lời câu hỏi thời điểm: thị trường có đang từ chối tại đây, ngay lúc này không?\n\nSự hội tụ là cấp số nhân: một nến pin tại mức hồi 61,8% của một nhịp swing gần đây, ở biên vùng cầu, trong lúc London mở cửa — mỗi lớp cộng thêm xác suất. Sai lầm kinh điển của người mới là giao dịch chỉ bằng cây nến, không có mức giá nào đằng sau.",
          },
        },
        {
          type: "list",
          ordered: true,
          items: [
            {
              en: "Identify the higher-timeframe trend (D1/H4) and trade with it",
              vi: "Xác định xu hướng khung lớn (D1/H4) và giao dịch cùng chiều",
            },
            {
              en: "Mark the swing highs/lows that matter — recent, clean, tested",
              vi: "Đánh dấu các đỉnh/đáy đáng chú ý — gần, sạch, đã được kiểm chứng",
            },
            {
              en: "Wait for price to reach a level — never chase it mid-range",
              vi: "Chờ giá chạm mức — không bao giờ đuổi giá giữa vùng",
            },
            {
              en: "Look for a rejection candle at the level (pin, engulfing, decisive close)",
              vi: "Tìm nến từ chối tại mức (pin, engulfing, đóng cửa quyết đoán)",
            },
            {
              en: "Place the stop beyond the level and target the next level",
              vi: "Đặt stop sau mức và mục tiêu là mức kế tiếp",
            },
          ],
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Where price action wins and loses", vi: "Điểm mạnh và điểm yếu của price action" },
          body: {
            en: "Pros: works on any market and timeframe, no repainting indicators, and it teaches you to actually see the chart. Cons: subjective — two traders can disagree about a level — and it carries no built-in statistical edge, so results depend entirely on your discipline and sample size.",
            vi: "Ưu: hoạt động trên mọi thị trường và khung thời gian, không có chỉ báo vẽ lại, và dạy bạn thực sự nhìn biểu đồ. Nhược: chủ quan — hai trader có thể bất đồng về một mức — và không có sẵn lợi thế thống kê, nên kết quả phụ thuộc hoàn toàn vào kỷ luật và cỡ mẫu của bạn.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "A broken level is not a signal", vi: "Mức bị phá vỡ không phải tín hiệu" },
          body: {
            en: "Breakouts fail more often than they succeed in ranging markets. Wait for the retest and the candle that confirms it — the market loves to hunt traders who buy the breakout with their stop exactly below it.",
            vi: "Phá vỡ thất bại nhiều hơn thành công trong thị trường đi ngang. Hãy chờ nhịp kiểm tra lại và cây nến xác nhận — thị trường rất thích săn những trader mua theo phá vỡ với stop đặt ngay dưới mức đó.",
          },
        },
      ],
    },
    {
      id: "smc",
      title: { en: "Smart Money Concepts (SMC)", vi: "Smart Money Concepts (SMC)" },
      lead: {
        en: "SMC reads the chart as a battleground between retail traders and institutions — and trades the liquidity retail leaves behind.",
        vi: "SMC đọc biểu đồ như một chiến trường giữa nhà giao dịch cá nhân và tổ chức — và giao dịch phần thanh khoản mà nhà lẻ để lại.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "SMC starts from one premise: large institutions cannot buy or sell a meaningful position without moving price, and the best fills happen where opposite liquidity is clustered. Where does retail liquidity cluster? Above obvious highs (buy stops) and below obvious lows (sell stops).\n\nSo price is not random — it is engineered. The market sweeps the highs to trigger buy stops and fill institutional sell orders at a better price, then reverses. The retail trader sees a breakout and buys; the institution sees the retail stop cluster and sells into it. This \"stop hunt\" logic is the heart of everything SMC: order blocks, fair value gaps and liquidity pools are all locations where this game plays out.",
            vi: "SMC bắt đầu từ một tiền đề: các tổ chức lớn không thể mua hoặc bán một vị thế có ý nghĩa mà không làm giá dịch chuyển, và khớp tốt nhất xảy ra nơi thanh khoản ngược chiều tụ lại. Thanh khoản nhà lẻ tụ lại ở đâu? Trên các đỉnh hiển nhiên (lệnh mua chờ kích hoạt) và dưới các đáy hiển nhiên (lệnh bán chờ kích hoạt).\n\nVậy nên giá không ngẫu nhiên — nó được dàn dựng. Thị trường quét qua đỉnh để kích hoạt lệnh mua chờ và khớp lệnh bán của tổ chức ở giá tốt hơn, rồi đảo chiều. Nhà lẻ thấy phá vỡ và mua; tổ chức thấy cụm stop của nhà lẻ và bán vào đó. Logic \"săn stop\" này là trái tim của toàn bộ SMC: order block, fair value gap và cụm thanh khoản đều là những vị trí diễn ra trò chơi này.",
          },
        },
        {
          type: "definition",
          term: { en: "Order block", vi: "Order block" },
          body: {
            en: "The last opposing candle before a strong impulse move — the zone where institutions likely left unfilled orders. In an uptrend, the last down-candle before the impulse up is the buy-side order block; price often returns to it before continuing.",
            vi: "Nến ngược chiều cuối cùng trước một nhịp mạnh — vùng mà tổ chức có thể để lại lệnh chưa khớp. Trong xu hướng tăng, nến giảm cuối cùng trước nhịp tăng mạnh là order block phe mua; giá thường quay lại vùng này trước khi tiếp tục.",
          },
        },
        {
          type: "definition",
          term: { en: "Fair Value Gap (FVG)", vi: "Fair Value Gap (FVG)" },
          body: {
            en: "A three-candle imbalance where the bodies of candle 1 and candle 3 do not overlap, leaving a \"gap\" of unfilled orders. Price tends to return to the gap (mitigation) before continuing; some traders use it as a continuation entry, others as a magnet for targets.",
            vi: "Sự mất cân bằng ba nến khi thân nến 1 và nến 3 không chồng lấn, để lại một \"khoảng trống\" lệnh chưa khớp. Giá có xu hướng quay lại lấp khoảng trống (mitigation) trước khi tiếp tục; một số trader dùng nó làm điểm vào tiếp diễn, số khác dùng làm vùng hút giá về mục tiêu.",
          },
        },
        {
          type: "definition",
          term: { en: "Liquidity pool", vi: "Cụm thanh khoản" },
          body: {
            en: "A cluster of resting orders — stops, breakout orders, pendings — usually above swing highs (buy-side) or below swing lows (sell-side). The market is drawn to pools; sweeping them often marks reversals.",
            vi: "Một cụm lệnh đang chờ — stop, lệnh phá vỡ, lệnh chờ — thường nằm trên đỉnh sóng (thanh khoản phe mua) hoặc dưới đáy sóng (thanh khoản phe bán). Thị trường bị hút về các cụm này; việc quét qua chúng thường đánh dấu các điểm đảo chiều.",
          },
        },
        {
          type: "definition",
          term: { en: "BOS (Break of Structure)", vi: "BOS (Break of Structure)" },
          body: {
            en: "Price closes beyond a swing point in the trend's direction; SMC treats it as continuation, not reversal. A BOS against the current bias is treated with suspicion until confirmed.",
            vi: "Giá đóng cửa vượt qua một điểm swing theo hướng xu hướng; SMC coi đây là tiếp diễn, không phải đảo chiều. Một BOS ngược định hướng hiện tại bị nghi ngờ cho đến khi được xác nhận.",
          },
        },
        {
          type: "definition",
          term: { en: "CHoCH (Change of Character)", vi: "CHoCH (Change of Character)" },
          body: {
            en: "The first break of structure against the prevailing trend — the earliest sign a reversal may be forming. One CHoCH is a warning; a second confirms the shift.",
            vi: "Cú phá vỡ cấu trúc đầu tiên ngược với xu hướng đang chiếm ưu thế — dấu hiệu sớm nhất cho thấy một sự đảo chiều có thể hình thành. Một CHoCH là cảnh báo; cú thứ hai xác nhận sự chuyển dịch.",
          },
        },
        {
          type: "definition",
          term: { en: "Premium / Discount", vi: "Premium / Discount" },
          body: {
            en: "The range between a major swing low and high is divided in half: below the midpoint is discount (cheap — institutional buyers prefer buying here), above is premium (expensive — sellers prefer selling here). Entries aligned with this logic carry better odds.",
            vi: "Khoảng cách giữa một đáy và đỉnh lớn được chia đôi: dưới điểm giữa là vùng chiết khấu (discount — rẻ — bên mua tổ chức thích mua ở đây), trên điểm giữa là vùng phí bảo hiểm (premium — đắt — bên bán thích bán ở đây). Vào lệnh đúng logic này có xác suất tốt hơn.",
          },
        },
        {
          type: "definition",
          term: { en: "Accumulation / Distribution", vi: "Tích lũy / Phân phối" },
          body: {
            en: "Accumulation is the sideways phase where institutions quietly build long positions (a range with strong reactions at its bottom); distribution is the opposite — selling into strength. Breakouts from these phases often start the largest moves.",
            vi: "Tích lũy là giai đoạn đi ngang khi tổ chức lặng lẽ gom vị thế mua (một vùng đi ngang có phản ứng mạnh ở đáy); phân phối ngược lại — bán vào lúc giá mạnh. Phá vỡ khỏi các giai đoạn này thường khởi đầu những nhịp lớn nhất.",
          },
        },
        {
          type: "table",
          caption: { en: "SMC concepts at a glance", vi: "Các khái niệm SMC tóm tắt" },
          headers: [
            { en: "Concept", vi: "Khái niệm" },
            { en: "What it is", vi: "Bản chất" },
            { en: "How to trade it", vi: "Cách giao dịch" },
          ],
          rows: [
            [
              { en: "Order block", vi: "Order block" },
              { en: "Last opposing candle before an impulse", vi: "Nến ngược chiều cuối cùng trước một nhịp mạnh" },
              { en: "Enter at the zone with the stop beyond it", vi: "Vào lệnh tại vùng, stop đặt sau vùng" },
            ],
            [
              { en: "Fair Value Gap", vi: "Fair Value Gap" },
              { en: "Three-candle imbalance, unfilled orders", vi: "Mất cân bằng ba nến, lệnh chưa khớp" },
              { en: "Continuation entry after mitigation, or target magnet", vi: "Điểm vào tiếp diễn sau khi giá lấp gap, hoặc vùng hút về mục tiêu" },
            ],
            [
              { en: "Liquidity pool", vi: "Cụm thanh khoản" },
              { en: "Stops & pending orders above highs / below lows", vi: "Stop và lệnh chờ trên đỉnh / dưới đáy" },
              { en: "Anticipate the sweep; enter on the reversal after it", vi: "Chờ cú quét; vào lệnh khi giá đảo chiều sau đó" },
            ],
            [
              { en: "BOS", vi: "BOS" },
              { en: "Continuation break of a swing point", vi: "Phá vỡ điểm swing theo hướng tiếp diễn" },
              { en: "Trade the pullback toward the broken level", vi: "Giao dịch nhịp hồi về mức vừa phá" },
            ],
            [
              { en: "CHoCH", vi: "CHoCH" },
              { en: "First break against the prevailing trend", vi: "Cú phá đầu tiên ngược xu hướng hiện tại" },
              { en: "Warning of reversal; wait for confirmation", vi: "Cảnh báo đảo chiều; chờ xác nhận" },
            ],
            [
              { en: "Premium / Discount", vi: "Premium / Discount" },
              { en: "Top / bottom half of the dealing range", vi: "Nửa trên / nửa dưới của vùng giao dịch" },
              { en: "Buy in discount, sell in premium", vi: "Mua vùng chiết khấu, bán vùng phí bảo hiểm" },
            ],
          ],
        },
        {
          type: "list",
          ordered: true,
          items: [
            {
              en: "Label the last swing high/low — that defines the current structure",
              vi: "Đánh dấu đỉnh/đáy gần nhất — nó định nghĩa cấu trúc hiện tại",
            },
            {
              en: "Find the order block that started the last impulse",
              vi: "Tìm order block khởi đầu nhịp mạnh gần nhất",
            },
            {
              en: "Split the dealing range into premium and discount",
              vi: "Chia vùng giao dịch thành premium và discount",
            },
            {
              en: "Mark the obvious highs/lows where stops cluster (pools)",
              vi: "Đánh dấu các đỉnh/đáy hiển nhiên nơi stop tụ lại (cụm thanh khoản)",
            },
            {
              en: "Wait for price to reach discount + a pool + an order block, then for the sweep",
              vi: "Chờ giá về vùng chiết khấu + cụm thanh khoản + order block, rồi chờ cú quét",
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "SMC vocabulary is not edge", vi: "Thuật ngữ SMC không phải lợi thế" },
          body: {
            en: "Knowing the words — order block, FVG, liquidity pool — is not the same as having a tested system. These concepts are lenses, not signals: an FVG forms dozens of times a day. What matters is confluence — which zone, which session, which higher-timeframe context. And the moment you label every move \"manipulation\", you are seeing patterns that are not there.",
            vi: "Biết các từ — order block, FVG, cụm thanh khoản — không giống với việc có một hệ thống đã kiểm chứng. Các khái niệm này là lăng kính, không phải tín hiệu: một FVG hình thành hàng chục lần mỗi ngày. Điều quan trọng là sự hội tụ — vùng nào, phiên nào, bối cảnh khung lớn ra sao. Và khoảnh khắc bạn gán mọi nhịp giá là \"thao túng\", bạn đang nhìn thấy những mô hình không tồn tại.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Read the sweep, not the breakout", vi: "Đọc cú quét, không phải cú phá vỡ" },
          body: {
            en: "The highest-probability SMC setup is the sweep: price takes out an obvious high or low (the stop cluster), then reverses sharply. The reversal after the sweep — not the sweep itself — is the trade. Stop beyond the sweep extreme, target the midpoint or the opposite pool.",
            vi: "Thiết lập SMC xác suất cao nhất là cú quét: giá phá qua một đỉnh hoặc đáy hiển nhiên (cụm stop), rồi đảo chiều mạnh. Nhịp đảo chiều sau cú quét — không phải bản thân cú quét — mới là lệnh. Stop đặt sau điểm cực của cú quét, mục tiêu là điểm giữa hoặc cụm thanh khoản đối diện.",
          },
        },
      ],
    },
    {
      id: "ict",
      title: { en: "ICT Concepts", vi: "Các khái niệm ICT" },
      lead: {
        en: "The Inner Circle Trader (ICT) takes SMC's institutional logic and adds two ingredients: time and price precision — specific windows and specific retracements.",
        vi: "Inner Circle Trader (ICT) tiếp nhận logic tổ chức của SMC và thêm hai thành phần: thời gian và độ chính xác về giá — các khung giờ cụ thể và các mức hồi cụ thể.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "ICT, popularized through the \"2022 Mentorship\" material, argues that institutions trade on a schedule: certain hours of the day — killzones — carry the majority of institutional flow, so entering inside them raises the odds that your trade is on the same side as the real money. The concepts below are models of that flow. They are taught as mentorship concepts, not tested scientific laws — and ICT himself insists on treating them as probabilities, never certainties.",
            vi: "ICT, phổ biến qua bộ tài liệu \"2022 Mentorship\", lập luận rằng tổ chức giao dịch theo một lịch trình: một số khung giờ trong ngày — killzone — mang phần lớn dòng tiền tổ chức, nên vào lệnh trong các khung giờ đó nâng cao xác suất lệnh của bạn cùng phe với dòng tiền thật. Các khái niệm dưới đây là mô hình của dòng tiền đó. Chúng được dạy như khái niệm mentorship, không phải quy luật khoa học đã kiểm chứng — và chính ICT cũng nhấn mạnh phải coi chúng là xác suất, không bao giờ là chắc chắn.",
          },
        },
        {
          type: "definition",
          term: { en: "Killzone", vi: "Killzone" },
          body: {
            en: "A time window of elevated institutional activity. The main ones: Asian range (00:00–04:00 NY), London open (02:00–05:00 NY), New York AM (07:00–10:00 NY), London close / New York PM (10:00–12:00 NY). Traders use the Asian range as the reference for the London and New York moves.",
            vi: "Khung giờ có hoạt động tổ chức dồn dập. Các khung chính: Asian range (00:00–04:00 giờ New York), London open (02:00–05:00 giờ New York), New York AM (07:00–10:00 giờ New York), London close / New York PM (10:00–12:00 giờ New York). Trader dùng biên độ châu Á làm vùng tham chiếu cho các nhịp London và New York.",
          },
        },
        {
          type: "definition",
          term: { en: "OTE (Optimal Trade Entry)", vi: "OTE (Optimal Trade Entry)" },
          body: {
            en: "The 62–79% retracement zone of a recent impulsive move. ICT considers entries here \"optimal\" because price has likely filled the imbalance that drove the move, and risk is small relative to the continuation target.",
            vi: "Vùng hồi 62–79% của một nhịp mạnh gần đây. ICT coi vào lệnh tại đây là \"tối ưu\" vì giá khả năng cao đã lấp xong sự mất cân bằng đã tạo ra nhịp đó, và rủi ro nhỏ so với mục tiêu tiếp diễn.",
          },
        },
        {
          type: "definition",
          term: { en: "Judas swing", vi: "Judas swing" },
          body: {
            en: "The initial move against the expected direction that shakes out traders before the real move. In the classic pattern, price sweeps one side of the Asian range early in London, then reverses into the true direction.",
            vi: "Nhịp đi ngược hướng kỳ vọng ban đầu nhằm rũ bỏ nhà giao dịch trước nhịp thật. Trong mô hình kinh điển, giá quét một bên biên độ châu Á đầu phiên London, rồi đảo chiều đi đúng hướng.",
          },
        },
        {
          type: "definition",
          term: { en: "Silver bullet", vi: "Silver bullet" },
          body: {
            en: "A specific New York AM window (typically 07:00–10:00 NY) where ICT traders look for a single high-quality setup after price sweeps the Asian range. The idea: one disciplined trade in the best window beats many trades in dead hours.",
            vi: "Một khung giờ New York AM cụ thể (thường 07:00–10:00 giờ New York) nơi trader ICT tìm một thiết lập chất lượng cao duy nhất sau khi giá quét biên độ châu Á. Ý tưởng: một lệnh kỷ luật trong khung giờ tốt nhất thắng nhiều lệnh trong giờ chết.",
          },
        },
        {
          type: "definition",
          term: { en: "Institutional order flow", vi: "Dòng lệnh tổ chức" },
          body: {
            en: "The aggregate footprint of large players, inferred from sweeps, imbalances and expansion around key levels and times. Retail cannot see the actual orders; ICT-style flow reading is an educated inference about where they are.",
            vi: "Dấu chân tổng hợp của các tay chơi lớn, suy ra từ các cú quét, mất cân bằng và bùng nổ quanh mức và khung giờ then chốt. Nhà giao dịch cá nhân không thấy được lệnh thật; đọc dòng lệnh kiểu ICT là một suy luận có cơ sở về nơi chúng nằm.",
          },
        },
        {
          type: "prose",
          body: {
            en: "The 2022 Mentorship series is the most-cited ICT material: daily market reviews where the concepts are applied live, plus a structured curriculum (order blocks → market structure → killzones → OTE → silver bullet). Its value is less the specific patterns and more the discipline it instills: one model, one window, one plan, executed with patience. Its weakness is the same as all mentorship content — survivorship bias: wins are highlighted, failed setups are rarely revisited with the same rigor.",
            vi: "Bộ 2022 Mentorship là tài liệu ICT được trích dẫn nhiều nhất: các bài review thị trường hằng ngày nơi khái niệm được áp dụng trực tiếp, cộng một chương trình có cấu trúc (order block → cấu trúc thị trường → killzone → OTE → silver bullet). Giá trị của nó ít nằm ở các mô hình cụ thể, nhiều hơn ở kỷ luật nó rèn: một mô hình, một khung giờ, một kế hoạch, thực thi với sự kiên nhẫn. Điểm yếu của nó cũng giống mọi nội dung mentorship — thiên kiến sống sót: lệnh thắng được tô đậm, các thiết lập thất bại hiếm khi được xem lại với cùng độ nghiêm túc.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "ICT is a model, not a promise", vi: "ICT là mô hình, không phải lời hứa" },
          body: {
            en: "Every ICT concept is a probability statement, and many were never formally backtested by their author. Use the ideas — time windows, retracement quality, sweep logic — as structure for your own testing. If a concept does not survive YOUR journal and YOUR backtests, discard it.",
            vi: "Mọi khái niệm ICT đều là một phát biểu xác suất, và nhiều khái niệm chưa từng được chính tác giả backtest một cách bài bản. Hãy dùng các ý tưởng — khung giờ, chất lượng nhịp hồi, logic cú quét — làm khung cho việc tự kiểm chứng của bạn. Nếu một khái niệm không sống sót qua nhật ký giao dịch và backtest CỦA BẠN, hãy loại bỏ nó.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Combine the window with the level", vi: "Kết hợp khung giờ với mức giá" },
          body: {
            en: "A killzone entry at a discount order block after a sweep of the Asian range is the full ICT stack. The same entry at 3 AM in a dead market is noise. Time filters improve odds only when the level logic is already sound.",
            vi: "Vào lệnh trong killzone tại order block vùng chiết khấu sau khi giá quét biên độ châu Á là bộ đầy đủ của ICT. Cùng lệnh đó lúc 3 giờ sáng trong thị trường chết chỉ là nhiễu. Bộ lọc thời gian chỉ cải thiện xác suất khi logic mức giá đã vững.",
          },
        },
      ],
    },
    {
      id: "order-flow",
      title: { en: "Order Flow & Volume Profile", vi: "Order Flow & Volume Profile" },
      lead: {
        en: "Order flow looks beneath the candle: not just what price did, but how much volume supported it and who was aggressive.",
        vi: "Order flow nhìn xuống dưới cây nến: không chỉ giá đã làm gì, mà khối lượng nào hậu thuẫn nó và ai là phe chủ động.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Auction market theory treats the market as an auction: price moves to find the level where buyers and sellers agree (fair value), and excursions away from it attract responsive traders who pull it back. Initiative traders push price into new territory with aggressive market orders; responsive traders fade the excursion back toward value.\n\nThe question order flow answers is simple: is this move backed by real volume, or is it a few orders moving a thin book? Volume profile shows WHERE volume traded; delta shows WHO was aggressive. Together they separate moves that continue from moves that die.",
            vi: "Lý thuyết đấu giá thị trường coi thị trường như một cuộc đấu giá: giá di chuyển để tìm mức mà bên mua và bên bán đồng thuận (giá trị hợp lý), và những cú lệch ra ngoài thu hút các trader phản ứng kéo giá về lại. Trader chủ động (initiative) đẩy giá vào vùng mới bằng lệnh thị trường quyết liệt; trader phản ứng (responsive) hãm nhịp lệch về phía giá trị.\n\nCâu hỏi mà order flow trả lời rất đơn giản: nhịp này có được khối lượng thật hậu thuẫn, hay chỉ vài lệnh đẩy một sổ lệnh mỏng? Volume profile cho thấy khối lượng giao dịch Ở ĐÂU; delta cho thấy AI là phe chủ động. Cùng nhau, chúng tách biệt những nhịp sẽ tiếp diễn khỏi những nhịp sẽ chết.",
          },
        },
        {
          type: "definition",
          term: { en: "Delta", vi: "Delta" },
          body: {
            en: "The difference between aggressive buy volume and aggressive sell volume in a period. Positive delta means buyers were hitting the ask; negative means sellers were hitting the bid. Delta alone does not predict direction — read it relative to price.",
            vi: "Chênh lệch giữa khối lượng mua chủ động và khối lượng bán chủ động trong một khoảng thời gian. Delta dương nghĩa là bên mua đang bấm giá ask; âm nghĩa là bên bán đang bấm giá bid. Delta đơn lẻ không dự đoán hướng — hãy đọc nó tương đối với giá.",
          },
        },
        {
          type: "definition",
          term: { en: "Cumulative delta", vi: "Cumulative delta" },
          body: {
            en: "The running sum of delta over time. A rising cumulative delta on a rising price confirms buyers are in control; price making new highs while cumulative delta diverges lower warns that the rally is built on weakening aggression.",
            vi: "Tổng lũy kế của delta theo thời gian. Cumulative delta tăng cùng giá tăng xác nhận bên mua kiểm soát; giá tạo đỉnh mới nhưng cumulative delta phân kỳ đi xuống cảnh báo đà tăng đang dựa trên sự chủ động suy yếu.",
          },
        },
        {
          type: "definition",
          term: { en: "POC / VAH / VAL", vi: "POC / VAH / VAL" },
          body: {
            en: "Volume profile nodes: POC (Point of Control) is the price with the most traded volume; VAH/VAL are the high and low of the value area (where ~70% of volume traded). Price tends to rotate around the POC and reject extremes beyond the value area.",
            vi: "Các nút của volume profile: POC (Point of Control) là mức giá có khối lượng giao dịch lớn nhất; VAH/VAL là đỉnh và đáy của vùng giá trị (nơi ~70% khối lượng giao dịch). Giá có xu hướng xoay quanh POC và đảo chiều tại các điểm vượt ra ngoài vùng giá trị.",
          },
        },
        {
          type: "definition",
          term: { en: "Footprint chart", vi: "Biểu đồ footprint" },
          body: {
            en: "A candlestick opened into a grid showing the volume traded at each price inside it, revealing whether the close was driven by aggressive buyers or sellers. Used to spot absorption (big volume, no progress) and exhaustion.",
            vi: "Một cây nến được mở ra thành lưới hiển thị khối lượng giao dịch tại từng mức giá bên trong, cho thấy giá đóng cửa do bên mua hay bên bán chủ động thúc đẩy. Dùng để phát hiện hấp thụ (khối lượng lớn nhưng giá không đi) và kiệt sức.",
          },
        },
        {
          type: "prose",
          body: {
            en: "A practical order-flow read: price pushes into a resistance with big volume but stalls — absorption. Cumulative delta stops rising while price sits at the high — sellers are absorbing buyers. That divergence is the setup. The converse — a quiet pullback on shrinking delta followed by rising delta on the resumption — is how healthy trends look underneath.",
            vi: "Một cách đọc order flow thực dụng: giá đẩy vào kháng cự với khối lượng lớn nhưng đứng lại — hấp thụ. Cumulative delta ngừng tăng trong khi giá nằm tại đỉnh — bên bán đang hấp thụ bên mua. Sự phân kỳ đó chính là thiết lập. Chiều ngược lại — một nhịp hồi yên ắng với delta co lại, rồi delta tăng trở lại khi giá tiếp tục — là hình dạng bên dưới của những xu hướng khỏe mạnh.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "Is the move backed by expanding volume, or is it thin?",
              vi: "Nhịp đi có được khối lượng mở rộng hậu thuẫn, hay mỏng manh?",
            },
            {
              en: "Where is the POC? Is price above or below the value area?",
              vi: "POC ở đâu? Giá đang trên hay dưới vùng giá trị?",
            },
            {
              en: "Is cumulative delta confirming price, or diverging from it?",
              vi: "Cumulative delta đang xác nhận giá, hay phân kỳ với giá?",
            },
            {
              en: "Is there absorption at the level you are trading?",
              vi: "Có dấu hiệu hấp thụ tại mức bạn đang giao dịch không?",
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "FX volume data is approximate", vi: "Dữ liệu khối lượng FX chỉ mang tính tương đối" },
          body: {
            en: "Forex has no central exchange, so \"volume\" is broker or aggregated data, not the true market. Treat it as a directional hint, not ground truth. Footprint and delta are most reliable on markets with a real consolidated tape — futures like ES and NQ.",
            vi: "Forex không có sàn tập trung, nên \"khối lượng\" chỉ là dữ liệu của sàn hoặc dữ liệu tổng hợp, không phải thị trường thật. Hãy coi nó là gợi ý về hướng, không phải chân lý. Footprint và delta đáng tin nhất trên các thị trường có băng khớp lệnh hợp nhất thực sự — futures như ES và NQ.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Let the profile pick the level", vi: "Để profile chọn mức giá" },
          body: {
            en: "When price approaches the POC or the value-area edge, you have a level defined by actual traded volume — not by your drawing hand. Combine it with a price-action rejection and you get a confluence that needs no indicator.",
            vi: "Khi giá tiến gần POC hoặc biên vùng giá trị, bạn có một mức được định nghĩa bằng khối lượng giao dịch thật — không phải bằng tay vẽ của bạn. Kết hợp nó với một nến từ chối theo price action, bạn có một sự hội tụ không cần đến chỉ báo.",
          },
        },
      ],
    },
    {
      id: "so-sanh",
      title: { en: "Comparing the Schools", vi: "So sánh các trường phái" },
      lead: {
        en: "Same market, four lenses. The question is not which school is \"true\" — it is which one fits your time, your temperament and your edge.",
        vi: "Cùng một thị trường, bốn lăng kính. Câu hỏi không phải trường phái nào \"đúng\" — mà là trường phái nào hợp với thời gian, tính khí và lợi thế của bạn.",
      },
      blocks: [
        {
          type: "table",
          caption: { en: "Comparing the schools", vi: "So sánh các trường phái" },
          headers: [
            { en: "School", vi: "Trường phái" },
            { en: "Timeframe focus", vi: "Khung thời gian trọng tâm" },
            { en: "Entry logic", vi: "Logic vào lệnh" },
            { en: "Learning curve", vi: "Độ khó học" },
            { en: "Best market", vi: "Thị trường phù hợp" },
          ],
          rows: [
            [
              { en: "Price action", vi: "Price action" },
              { en: "Any — swing traders favor H1–D1", vi: "Bất kỳ — swing trader ưa H1–D1" },
              { en: "Structure break + S/R flip + rejection candle", vi: "Phá cấu trúc + đổi vai hỗ trợ/kháng cự + nến từ chối" },
              { en: "Gentle; long refinement", vi: "Dễ vào; trau dồi lâu dài" },
              { en: "All markets, all conditions", vi: "Mọi thị trường, mọi điều kiện" },
            ],
            [
              { en: "SMC", vi: "SMC" },
              { en: "H1–H4 structure, M15 entries", vi: "Cấu trúc H1–H4, vào lệnh M15" },
              { en: "Liquidity sweep → order block/FVG in discount", vi: "Quét thanh khoản → order block/FVG vùng chiết khấu" },
              { en: "Moderate; vocabulary-heavy", vi: "Vừa phải; nhiều thuật ngữ" },
              { en: "Trending FX and indices; messy in chop", vi: "FX, chỉ số có xu hướng; kém trong lình xình" },
            ],
            [
              { en: "ICT", vi: "ICT" },
              { en: "Intraday: M5–M15 inside killzones", vi: "Trong ngày: M5–M15 trong killzone" },
              { en: "Killzone + OTE retracement + sweep", vi: "Killzone + hồi về OTE + cú quét" },
              { en: "Steep; jargon-heavy, many rules", vi: "Dốc; nhiều biệt ngữ, nhiều quy tắc" },
              { en: "Intraday FX/indices; needs live hours", vi: "FX/chỉ số trong ngày; cần theo dõi phiên" },
            ],
            [
              { en: "Order flow", vi: "Order flow" },
              { en: "Intraday: M1–M15, futures", vi: "Trong ngày: M1–M15, futures" },
              { en: "Absorption/divergence vs the value area", vi: "Hấp thụ/phân kỳ so với vùng giá trị" },
              { en: "Steep; needs good data", vi: "Dốc; cần dữ liệu tốt" },
              { en: "Futures (ES, NQ); weaker on spot FX", vi: "Futures (ES, NQ); yếu hơn trên FX spot" },
            ],
          ],
        },
        {
          type: "prose",
          body: {
            en: "Start with price action. It teaches the raw skill — reading structure and levels — that every other school reuses. SMC is then a natural second step: it gives names to what you already see and adds the liquidity logic. ICT adds time precision on top of SMC but demands screen time and patience with a steep vocabulary. Order flow is best as a filter or a separate account style, not a first school.\n\nWhichever you choose: run it in a journal for at least 50–100 trades before judging it. A school is not good or bad — it is tested or untested, by you.",
            vi: "Hãy bắt đầu với price action. Nó dạy kỹ năng thô — đọc cấu trúc và mức giá — mà mọi trường phái khác đều tái sử dụng. SMC sau đó là bước hai tự nhiên: nó đặt tên cho những gì bạn đã thấy và thêm logic thanh khoản. ICT thêm độ chính xác về thời gian lên trên SMC nhưng đòi hỏi thời gian theo dõi màn hình và sự kiên nhẫn với một vốn từ dốc đứng. Order flow tốt nhất nên dùng làm bộ lọc hoặc một phong cách tài khoản riêng, không phải trường phái đầu tiên.\n\nDù chọn trường phái nào: hãy chạy nó trong nhật ký giao dịch ít nhất 50–100 lệnh trước khi phán xét. Một trường phái không tốt hay xấu — nó được kiểm chứng hoặc chưa được kiểm chứng, bởi chính bạn.",
          },
        },
        {
          type: "accordion",
          items: [
            {
              title: { en: "Aren't BOS and CHoCH the same break?", vi: "Chẳng phải BOS và CHoCH cùng là một cú phá vỡ sao?" },
              body: {
                en: "Both are breaks of a swing point — the difference is direction relative to the prevailing trend. BOS continues the trend: in an uptrend, breaking the last higher low confirms buyers. CHoCH goes against it: breaking the same higher low for the first time signals a possible reversal. Same candle, opposite meaning — direction is everything.",
                vi: "Cả hai đều là phá vỡ một điểm swing — khác biệt nằm ở hướng so với xu hướng đang chiếm ưu thế. BOS tiếp diễn xu hướng: trong xu hướng tăng, phá vỡ đáy cao hơn gần nhất xác nhận bên mua. CHoCH đi ngược lại: phá vỡ chính đáy đó lần đầu tiên báo hiệu khả năng đảo chiều. Cùng một cây nến, ý nghĩa ngược nhau — hướng là tất cả.",
              },
            },
            {
              title: { en: "How do I tell them apart live?", vi: "Vậy làm sao phân biệt khi giao dịch thật?" },
              body: {
                en: "Anchor yourself to the last confirmed swing: the most recent higher high/higher low (uptrend) or lower high/lower low (downtrend). A break that keeps the sequence intact is a BOS; the first break that disrupts it is a CHoCH. On lower timeframes inside a higher-timeframe trend, what looks like a CHoCH is often just a deeper pullback — always zoom out to the controlling timeframe.",
                vi: "Hãy neo vào điểm swing được xác nhận gần nhất: đỉnh cao hơn/đáy cao hơn (xu hướng tăng) hay đỉnh thấp hơn/đáy thấp hơn (xu hướng giảm). Cú phá giữ nguyên chuỗi là BOS; cú phá đầu tiên làm đứt chuỗi là CHoCH. Trên khung nhỏ nằm trong xu hướng khung lớn, thứ trông như CHoCH thường chỉ là nhịp hồi sâu hơn — luôn phóng to ra khung kiểm soát.",
              },
            },
            {
              title: { en: "Does a CHoCH mean I can short immediately?", vi: "CHoCH có nghĩa là tôi bán ngay được không?" },
              body: {
                en: "No. A single CHoCH is a warning, not a signal — reversals need confirmation: a second structure break, a sweep of the opposite pool, or price reaching discount. Entering on the first break against the trend is how traders get run over by the final push of the old trend.",
                vi: "Không. Một CHoCH đơn lẻ là cảnh báo, không phải tín hiệu — đảo chiều cần xác nhận: cú phá cấu trúc thứ hai, cú quét cụm thanh khoản đối diện, hoặc giá về vùng chiết khấu. Vào lệnh ngay cú phá đầu tiên ngược xu hướng là cách trader bị cán bởi cú đẩy cuối cùng của xu hướng cũ.",
              },
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "All models are wrong, some are useful", vi: "Mọi mô hình đều sai, một số hữu ích" },
          body: {
            en: "No school predicts the market; every school is a map of a territory too complex to map. The map is useful when it helps you manage risk and stay consistent — and dangerous the moment you believe it. The edge in trading does not live in the school. It lives in risk control, sample size and discipline, applied through whatever lens you chose.",
            vi: "Không trường phái nào dự đoán được thị trường; mọi trường phái đều là một tấm bản đồ của một vùng lãnh thổ quá phức tạp để vẽ. Tấm bản đồ hữu ích khi nó giúp bạn quản lý rủi ro và giữ sự nhất quán — và trở nên nguy hiểm ngay khi bạn tin vào nó. Lợi thế trong giao dịch không nằm ở trường phái. Nó nằm ở kiểm soát rủi ro, cỡ mẫu và kỷ luật, được áp dụng qua bất kỳ lăng kính nào bạn chọn.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Blend, don't mix", vi: "Kết hợp, đừng trộn lẫn" },
          body: {
            en: "Experienced traders combine lenses: SMC for levels, price action for timing, order flow for confirmation, killzones for when to watch. But blend them one at a time — add a new layer only after the previous one is profitable in your journal. Mixing four unproven systems creates one confused trader.",
            vi: "Trader giàu kinh nghiệm kết hợp các lăng kính: SMC cho mức giá, price action cho thời điểm, order flow cho xác nhận, killzone cho lúc nào nên theo dõi. Nhưng hãy kết hợp từng lớp một — chỉ thêm lớp mới sau khi lớp trước đã có lời trong nhật ký của bạn. Trộn bốn hệ thống chưa kiểm chứng chỉ tạo ra một trader hoang mang.",
          },
        },
      ],
    },
  ],
};
