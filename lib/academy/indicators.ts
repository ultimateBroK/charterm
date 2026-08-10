import type { Chapter, Indicator } from "./types";

/**
 * Chương 2 — Chỉ báo kỹ thuật.
 * Gồm: thư viện 16 chỉ báo (ACADEMY_INDICATORS) cho interactive grid
 * và bài giảng dài 6 mục (indicatorsChapter). Mọi chuỗi đều là Localized { en, vi }.
 */
export const indicatorsChapter: Chapter = {
  slug: "indicators",
  icon: "gauge",
  title: { en: "Technical Indicators", vi: "Chỉ báo kỹ thuật" },
  tagline: {
    en: "The four families of technical indicators — trend, momentum, volatility and volume — and the discipline of combining them without drowning in signals.",
    vi: "Bốn họ chỉ báo kỹ thuật — xu hướng, động lượng, biến động và khối lượng — cùng kỷ luật kết hợp chúng mà không chìm trong biển tín hiệu.",
  },
  sections: [
    {
      id: "gioi-thieu",
      title: { en: "What Are Indicators?", vi: "Chỉ báo là gì" },
      lead: {
        en: "Indicators are mathematical transformations of price and volume that let you read structure, momentum and volatility at a glance.",
        vi: "Chỉ báo là các phép biến đổi toán học trên giá và khối lượng giúp bạn đọc cấu trúc, động lượng và biến động trong nháy mắt.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Every indicator is computed from price history, which is why they are called derived data. They do not predict the future — they organize the past into a readable form. A good indicator answers one question: trend, momentum, volatility or volume. One that tries to answer everything usually answers nothing well.\n\nPrice is the only true data; indicators are tools to read it faster. The moment you treat an indicator as more real than price, you have it backwards.",
            vi: "Mọi chỉ báo đều được tính từ lịch sử giá, vì vậy chúng được gọi là dữ liệu phái sinh. Chúng không dự báo tương lai — chúng sắp xếp quá khứ thành dạng dễ đọc. Một chỉ báo tốt trả lời đúng một câu hỏi: xu hướng, động lượng, biến động hay khối lượng. Chỉ báo cố trả lời mọi thứ thường chẳng trả lời được gì cho tử tế.\n\nGiá là dữ liệu thật duy nhất; chỉ báo là công cụ giúp đọc giá nhanh hơn. Khoảnh khắc bạn coi chỉ báo thật hơn cả giá, bạn đã hiểu ngược vấn đề.",
          },
        },
        {
          type: "definition",
          term: { en: "Lagging indicator", vi: "Chỉ báo trễ" },
          body: {
            en: "Follows price and confirms after the move has started: moving averages, MACD, Ichimoku. Slow, but reliable in established trends.",
            vi: "Đi sau giá và xác nhận khi biến động đã bắt đầu: đường trung bình, MACD, Ichimoku. Chậm, nhưng đáng tin trong xu hướng đã hình thành.",
          },
        },
        {
          type: "definition",
          term: { en: "Leading indicator", vi: "Chỉ báo dẫn" },
          body: {
            en: "Tries to anticipate turns from extremes: RSI, Stochastic, Bollinger Bands. Faster, but far noisier — they fire early and fire often.",
            vi: "Cố dự báo điểm ngoặt từ các vùng cực trị: RSI, Stochastic, Bollinger. Nhanh hơn, nhưng nhiễu hơn nhiều — chúng kêu sớm và kêu liên tục.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Indicator overload", vi: "Quá tải chỉ báo" },
          body: {
            en: "Three oscillators agreeing is not three confirmations — it is the same math restated. Overloaded charts breed indecision and hindsight bias. Start with one indicator per category and learn it deeply before adding more.",
            vi: "Ba dao động kế cùng nói một điều không phải ba lần xác nhận — chỉ là cùng một phép toán được lặp lại. Biểu đồ chồng chất chỉ báo sinh ra do dự và ảo tưởng nhìn lại. Hãy bắt đầu mỗi nhóm một chỉ báo và học thật sâu trước khi thêm cái mới.",
          },
        },
      ],
    },
    {
      id: "xu-huong",
      title: { en: "Trend Indicators", vi: "Chỉ báo xu hướng" },
      lead: {
        en: "Trend is the market's dominant direction. Trend indicators filter noise and tell you which side of the market to stand on.",
        vi: "Xu hướng là hướng đi chủ đạo của thị trường. Chỉ báo xu hướng lọc nhiễu và cho biết bạn nên đứng về phía nào.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Moving averages are the foundation: price above the MA with a rising MA means buyers control the market. The 200 SMA on D1 is the institutional line of truth; the 20/50 pair tracks short-term momentum. Crossovers are late but reliable in real trends — their true value is filtering out counter-trend trades.\n\nMACD and Ichimoku answer 'how strong and how aligned'. MACD's histogram shows momentum building or fading; Ichimoku's cloud maps the battleground across timeframes; SAR is the exit tool that tells you when the ride is over.",
            vi: "Đường trung bình là nền tảng: giá trên MA kèm MA dốc lên nghĩa là bên mua kiểm soát. SMA 200 trên D1 là đường chân lý của tổ chức; cặp 20/50 theo dõi động lượng ngắn hạn. Cú cắt tuy trễ nhưng đáng tin trong xu hướng thật — giá trị thực của nó là lọc bỏ các lệnh ngược xu hướng.\n\nMACD và Ichimoku trả lời 'mạnh đến đâu và có khớp không'. Histogram MACD cho thấy động lượng đang xây hay đang cạn; mây Ichimoku vẽ bản đồ trận chiến qua nhiều khung; SAR là công cụ thoát lệnh báo cho bạn biết khi nào cuộc chơi kết thúc.",
          },
        },
        {
          type: "definition",
          term: { en: "Golden cross / Death cross", vi: "Golden cross / Death cross" },
          body: {
            en: "The 50 SMA crossing above (golden) or below (death) the 200 SMA on D1 — the most watched long-term bias switch. Meaningful only when the market is actually trending.",
            vi: "SMA 50 cắt lên (golden) hoặc cắt xuống (death) SMA 200 trên D1 — cú đổi xu hướng dài hạn được theo dõi nhiều nhất. Chỉ có ý nghĩa khi thị trường thực sự có xu hướng.",
          },
        },
        {
          type: "prose",
          body: {
            en: "Read trend indicators like a jury, not a trigger. Ask three questions: is price above or below the structure (MA or cloud)? Is the structure rising or falling (slope)? Is momentum confirming (MACD histogram or Chikou)? Two answers long and one short — the trade leans long and entries wait for pullbacks, not breakouts.",
            vi: "Hãy đọc chỉ báo xu hướng như một hội thẩm đoàn, không phải nút bấm. Hỏi ba câu: giá đang trên hay dưới cấu trúc (MA hay mây)? Cấu trúc đang dốc lên hay dốc xuống (độ dốc)? Động lượng có xác nhận không (histogram MACD hay Chikou)? Hai câu nghiêng mua, một câu nghiêng bán — lệnh nghiêng về mua và điểm vào chờ nhịp hồi, không phải nhịp phá.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "The slope is the signal", vi: "Độ dốc mới là tín hiệu" },
          body: {
            en: "A MA cross in a flat market is noise; the same cross when the MAs are fanning apart is a real shift. Filter every crossover by whether the MAs themselves are moving apart.",
            vi: "Cú cắt MA trong thị trường đi ngang chỉ là nhiễu; cú cắt tương tự khi hai đường MA đang xòe xa nhau mới là thay đổi thật. Hãy lọc mọi cú cắt bằng việc kiểm tra các đường MA có đang tách xa nhau không.",
          },
        },
        { type: "indicators", preset: "trend" },
      ],
    },
    {
      id: "dong-luong",
      title: { en: "Momentum Indicators", vi: "Chỉ báo động lượng" },
      lead: {
        en: "Momentum is the speed and pressure of price change. Oscillators measure it — and warn when it fades before price turns.",
        vi: "Động lượng là tốc độ và áp lực của sự thay đổi giá. Dao động kế đo nó — và cảnh báo khi nó suy yếu trước khi giá đảo chiều.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "RSI, Stochastic and CCI compare the close to recent ranges to find overbought and oversold extremes. In a range these extremes mark good reversal zones; in a trend they mark strength — a market that stays overbought is a market people are desperate to buy. The regime decides the meaning, which is why momentum indicators need a trend filter first.\n\nADX is the odd one out: it measures the strength of the trend itself, not its direction. It is the switch that decides whether to trade the oscillators at all.",
            vi: "RSI, Stochastic và CCI so sánh giá đóng cửa với biên độ gần nhất để tìm vùng quá mua, quá bán. Trong vùng đi ngang, các cực trị này là vùng đảo chiều tốt; trong xu hướng, chúng lại là sức mạnh — thị trường nằm mãi vùng quá mua là thị trường người ta đổ xô đi mua. Chế độ thị trường quyết định ý nghĩa, vì vậy chỉ báo động lượng cần một bộ lọc xu hướng phía trước.\n\nADX là ngoại lệ: nó đo sức mạnh của chính xu hướng, không phải hướng. Nó là công tắc quyết định có nên giao dịch dao động kế hay không.",
          },
        },
        {
          type: "definition",
          term: { en: "Divergence", vi: "Phân kỳ" },
          body: {
            en: "Price makes a new high while the oscillator makes a lower high (bearish divergence), or price a new low while the oscillator makes a higher low (bullish). The momentum behind the move is weakening — a warning, not a signal.",
            vi: "Giá tạo đỉnh mới trong khi dao động kế tạo đỉnh thấp hơn (phân kỳ giảm), hoặc giá tạo đáy mới trong khi dao động kế tạo đáy cao hơn (phân kỳ tăng). Động lượng đứng sau biến động đang yếu đi — là cảnh báo, không phải tín hiệu.",
          },
        },
        {
          type: "prose",
          body: {
            en: "The pro sequence: check ADX (is there a trend?), find support/resistance (where is price?), then read the oscillator for exhaustion near those levels. A bullish divergence at support with ADX rising is a high-quality long; an overbought RSI in a range is a high-quality short. The oscillator confirms the level — the level stays the primary reason.",
            vi: "Trình tự chuyên nghiệp: kiểm tra ADX (có xu hướng không?), tìm hỗ trợ/kháng cự (giá đang ở đâu?), rồi đọc dao động kế xem có cạn kiệt gần các mức đó không. Phân kỳ tăng tại hỗ trợ kèm ADX đang lên là lệnh mua chất lượng cao; RSI quá mua trong vùng đi ngang là lệnh bán chất lượng cao. Dao động kế xác nhận mức giá — mức giá vẫn là lý do chính.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Oversold is not a buy button", vi: "Quá bán không phải nút mua" },
          body: {
            en: "In a crash, oversold can stay oversold for a long time — a falling knife cuts both ways. Never catch falling momentum on oscillator extremes alone; wait for a reversal candle or a divergence to confirm.",
            vi: "Trong một cú sập, quá bán có thể kéo dài rất lâu — con dao đang rơi cắt cả hai chiều. Đừng bao giờ bắt dao rơi chỉ dựa vào cực trị dao động kế; hãy chờ nến đảo chiều hoặc phân kỳ xác nhận.",
          },
        },
        { type: "indicators", preset: "momentum" },
      ],
    },
    {
      id: "bien-dong",
      title: { en: "Volatility Indicators", vi: "Chỉ báo biến động" },
      lead: {
        en: "Volatility is the market's heartbeat — how far price can travel and how to protect yourself when it doesn't.",
        vi: "Biến động là nhịp đập của thị trường — giá có thể đi xa đến đâu và cách bảo vệ khi giá không đi theo dự kiến.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Bollinger Bands, Keltner Channels and Donchian Channels are envelopes built from volatility. Narrow envelopes mean low volatility — the market is coiling; wide envelopes mean high volatility — the market is trending or panicking. Volatility is cyclical: after compression comes expansion, and after expansion comes compression.\n\nThe squeeze is the gift: when the bands pinch to their narrowest in months, a large move is being prepared. The direction is not given — that is what momentum and structure are for.",
            vi: "Dải Bollinger, kênh Keltner và kênh Donchian là các đường bao xây dựng từ biến động. Đường bao hẹp nghĩa là biến động thấp — thị trường đang cuộn lại; đường bao rộng nghĩa là biến động cao — thị trường đang có xu hướng hoặc hoảng loạn. Biến động mang tính chu kỳ: sau nén là nở, sau nở là nén.\n\nBóp dải là món quà: khi dải co về hẹp nhất nhiều tháng, một cú biến động lớn đang được chuẩn bị. Hướng đi không được cho sẵn — đó là việc của động lượng và cấu trúc.",
          },
        },
        {
          type: "definition",
          term: { en: "Volatility squeeze", vi: "Bóp biên độ" },
          body: {
            en: "When band width collapses to a multi-period low, energy is accumulating. The breakout that follows tends to be sharp, and its direction usually matches the higher-timeframe trend.",
            vi: "Khi độ rộng dải co về mức thấp nhất nhiều kỳ, năng lượng đang tích lũy. Cú phá vỡ theo sau thường rất mạnh, và hướng đi thường khớp với xu hướng khung lớn.",
          },
        },
        {
          type: "prose",
          body: {
            en: "ATR is the practical one: it converts 'how volatile' into 'where to put my stop'. A stop at 1.5-2x ATR survives normal noise; a stop tighter than 1x ATR is a lottery ticket. When ATR spikes on news or breaks, reduce size — the same stop distance now costs more per pip of movement.",
            vi: "ATR là chỉ báo thực dụng: nó chuyển 'biến động bao nhiêu' thành 'đặt stop ở đâu'. Stop tại 1,5-2x ATR sống sót qua nhiễu thông thường; stop chặt hơn 1x ATR chỉ là vé số. Khi ATR bùng nổ vì tin tức hoặc phá vỡ, hãy giảm khối lượng — cùng khoảng cách stop giờ tốn nhiều hơn cho mỗi pip đi.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Match the envelope to the regime", vi: "Chọn đường bao theo chế độ thị trường" },
          body: {
            en: "In ranges, mean-revert off the Bollinger bands; in trends, ride the Keltner band or trade Donchian breakouts. The best systems switch behavior with the regime instead of forcing one envelope to work everywhere.",
            vi: "Trong vùng đi ngang, mua bán ngược tại dải Bollinger; trong xu hướng, bám kênh Keltner hoặc giao dịch phá vỡ Donchian. Hệ thống tốt nhất đổi hành vi theo chế độ thị trường thay vì ép một đường bao hoạt động khắp nơi.",
          },
        },
        { type: "indicators", preset: "volatility" },
      ],
    },
    {
      id: "khoi-luong",
      title: { en: "Volume Indicators", vi: "Chỉ báo khối lượng" },
      lead: {
        en: "Volume is the fuel. Price tells you what happened; volume tells you how many people believed it.",
        vi: "Khối lượng là nhiên liệu. Giá cho biết điều gì đã xảy ra; khối lượng cho biết bao nhiêu người tin vào điều đó.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "A price move without volume is a rumor; a price move with volume is a fact. Rising volume confirms breakouts, trends and reversals; shrinking volume exposes them as weak. Volume divergence — price making new highs on shrinking volume — is the market running out of buyers.\n\nOBV turns this into a line you can compare against price; MFI adds volume weighting to the RSI formula; VWAP anchors the session's fair value where institutional orders cluster.",
            vi: "Biến động giá không kèm khối lượng chỉ là tin đồn; biến động giá kèm khối lượng mới là sự thật. Khối lượng tăng xác nhận phá vỡ, xu hướng và đảo chiều; khối lượng teo lại vạch trần chúng yếu ớt. Phân kỳ khối lượng — giá tạo đỉnh mới trong khi khối lượng sụt giảm — là thị trường sắp cạn người mua.\n\nOBV biến điều này thành một đường để so sánh với giá; MFI thêm trọng số khối lượng vào công thức RSI; VWAP neo giá trị hợp lý của phiên nơi lệnh tổ chức tụ tập.",
          },
        },
        {
          type: "definition",
          term: { en: "Volume divergence", vi: "Phân kỳ khối lượng" },
          body: {
            en: "Price advances while volume declines — or price makes new highs but OBV does not. Demand is fading, the trend is running on fumes, and a reversal becomes more likely.",
            vi: "Giá tăng trong khi khối lượng giảm — hoặc giá tạo đỉnh mới nhưng OBV thì không. Cầu đang cạn, xu hướng chạy bằng hơi tàn, và khả năng đảo chiều tăng lên.",
          },
        },
        {
          type: "prose",
          body: {
            en: "The three-volume question: does this move carry volume (conviction)? Is volume confirming the trend's direction (OBV slope)? Is price near the session's fair value (VWAP)? Three yeses mean a high-quality trade; any no means smaller size or no trade.",
            vi: "Ba câu hỏi về khối lượng: biến động này có kèm khối lượng không (niềm tin)? Khối lượng có xác nhận hướng xu hướng không (độ dốc OBV)? Giá có gần giá trị hợp lý của phiên không (VWAP)? Ba câu trả lời có nghĩa là lệnh chất lượng cao; bất kỳ câu nào không nghĩa là giảm khối lượng hoặc bỏ qua.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Forex volume is tick volume", vi: "Khối lượng forex là khối lượng tick" },
          body: {
            en: "Brokers report tick counts, not true contracts traded. Use it as a relative gauge on one symbol and timeframe — never compare absolute numbers across brokers or markets.",
            vi: "Sàn môi giới báo cáo số tick, không phải hợp đồng thật được giao dịch. Hãy dùng nó như thước đo tương đối trên một cặp và một khung — đừng bao giờ so sánh con số tuyệt đối giữa các sàn hoặc các thị trường.",
          },
        },
        { type: "indicators", preset: "volume" },
      ],
    },
    {
      id: "cach-ket-hop",
      title: { en: "How to Combine Indicators", vi: "Cách kết hợp chỉ báo" },
      lead: {
        en: "One indicator per category: a trend filter, a momentum trigger, a volatility gauge and a volume confirmation. Everything else is decoration.",
        vi: "Mỗi nhóm một chỉ báo: một bộ lọc xu hướng, một tín hiệu động lượng, một thước đo biến động và một xác nhận khối lượng. Còn lại chỉ là trang trí.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The framework: (1) trend decides the direction — price above the 200 SMA, MACD positive; (2) momentum times the entry — an RSI pullback or divergence at structure; (3) volatility sizes the trade — ATR sets the stop and the risk; (4) volume confirms — a breakout or reversal on real volume. Four filters, one decision.\n\nEach indicator answers a different question. Stacking three MAs and two oscillators does not add certainty — it adds noise, because correlated indicators repeat the same information and their disagreements become excuses to hesitate.",
            vi: "Khung làm việc: (1) xu hướng quyết định chiều — giá trên SMA 200, MACD dương; (2) động lượng chọn thời điểm — nhịp hồi RSI hoặc phân kỳ tại cấu trúc; (3) biến động định cỡ lệnh — ATR đặt stop và rủi ro; (4) khối lượng xác nhận — phá vỡ hoặc đảo chiều kèm khối lượng thật. Bốn bộ lọc, một quyết định.\n\nMỗi chỉ báo trả lời một câu hỏi khác nhau. Chồng ba đường MA và hai dao động kế không thêm sự chắc chắn — nó thêm nhiễu, vì các chỉ báo tương quan lặp lại cùng một thông tin và sự bất đồng của chúng trở thành cái cớ để do dự.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "Trend: 200 SMA + MACD on D1/H4 — set the direction",
              vi: "Xu hướng: SMA 200 + MACD trên D1/H4 — xác định chiều",
            },
            {
              en: "Momentum: RSI(14) — entries at oversold pullbacks in an uptrend",
              vi: "Động lượng: RSI(14) — vào lệnh tại nhịp hồi quá bán trong xu hướng tăng",
            },
            {
              en: "Volatility: ATR(14) — stop at 1.5-2x ATR",
              vi: "Biến động: ATR(14) — stop tại 1,5-2x ATR",
            },
            {
              en: "Volume: OBV or raw volume — confirm breakouts and divergence",
              vi: "Khối lượng: OBV hoặc volume — xác nhận phá vỡ và phân kỳ",
            },
          ],
        },
        {
          type: "prose",
          body: {
            en: "Backtest before you trust. A signal that looks brilliant on last week's chart often fails the next fifty trades. Run the exact rules — entry, stop, target — over hundreds of bars and in both regimes (trend and range) before risking a cent. If it cannot survive a range, it will eat your trend profits.",
            vi: "Hãy backtest trước khi tin tưởng. Một tín hiệu trông tuyệt vời trên biểu đồ tuần trước thường thất bại trong năm mươi lệnh tiếp theo. Chạy đúng bộ luật — điểm vào, stop, mục tiêu — qua hàng trăm nến và ở cả hai chế độ (xu hướng và đi ngang) trước khi liều một đồng. Nếu nó không sống sót qua vùng đi ngang, nó sẽ ăn sạch lợi nhuận xu hướng của bạn.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Confluence, not consensus", vi: "Hội tụ, không phải đồng thuận" },
          body: {
            en: "Confluence means independent evidence pointing the same way — trend agrees with structure agrees with volume. It does not mean five versions of the same momentum reading. If two indicators say the same thing, you still have one signal.",
            vi: "Hội tụ nghĩa là các bằng chứng độc lập cùng chỉ một hướng — xu hướng đồng thuận với cấu trúc, đồng thuận với khối lượng. Không có nghĩa là năm phiên bản của cùng một phép đo động lượng. Nếu hai chỉ báo nói cùng một điều, bạn vẫn chỉ có một tín hiệu.",
          },
        },
        { type: "indicators", preset: "all" },
      ],
    },
  ],
};

/** Data cho interactive grid (block type "indicators") — 16 chỉ báo, 4 mỗi nhóm. */
export const ACADEMY_INDICATORS: Indicator[] = [
  /* ------------------------- TREND (4) ------------------------- */
  {
    id: "moving-averages",
    name: { en: "Moving Averages (SMA & EMA)", vi: "Đường trung bình (SMA & EMA)" },
    category: "trend",
    summary: {
      en: "SMA and EMA smooth price to reveal the underlying trend and act as dynamic support and resistance.",
      vi: "SMA và EMA làm mượt giá để lộ xu hướng nền và đóng vai trò hỗ trợ/kháng cự động.",
    },
    formula: {
      en: "SMA = (P1 + P2 + ... + Pn) / n\nEMA = P x k + EMA(prev) x (1 - k), k = 2 / (n + 1)",
      vi: "SMA = (P1 + P2 + ... + Pn) / n\nEMA = P x k + EMA(trước) x (1 - k), k = 2 / (n + 1)",
    },
    usage: {
      en: "In an uptrend price holds above the MA and pullbacks toward it offer long entries; the opposite applies in a downtrend. A fast MA crossing a slow one (e.g. 20 over 50) flags momentum shifts, but the slope of the MAs matters more than the cross itself. On D1/W1 the 200 SMA is a line institutions defend.",
      vi: "Trong xu hướng tăng giá giữ trên đường MA và mỗi nhịp hồi về nó là cơ hội mua; ngược lại với xu hướng giảm. MA nhanh cắt MA chậm (ví dụ 20 cắt 50) báo hiệu đổi nhịp, nhưng độ dốc của các đường MA quan trọng hơn chính cú cắt. Trên D1/W1, SMA 200 là đường mà tổ chức lớn bảo vệ.",
    },
    caution: {
      en: "MAs lag: by the time a cross confirms, part of the move is gone, and in ranges they whipsaw constantly. Never trade a single MA cross alone — read it together with price structure.",
      vi: "MA đi sau giá: khi cú cắt xác nhận thì một phần biến động đã qua, và trong vùng đi ngang chúng liên tục cắt nhau gây nhiễu. Đừng bao giờ giao dịch chỉ một cú cắt MA — hãy đọc cùng với cấu trúc giá.",
    },
  },
  {
    id: "macd",
    name: { en: "MACD", vi: "MACD" },
    category: "trend",
    summary: {
      en: "Measures the gap between two EMAs to reveal trend direction, momentum and fading strength.",
      vi: "Đo khoảng cách giữa hai EMA để phản ánh hướng xu hướng, động lượng và sức mạnh đang suy yếu.",
    },
    formula: {
      en: "MACD = EMA(12) - EMA(26)\nSignal = EMA(9) of MACD\nHistogram = MACD - Signal",
      vi: "MACD = EMA(12) - EMA(26)\nSignal = EMA(9) của MACD\nHistogram = MACD - Signal",
    },
    usage: {
      en: "MACD crossing above its signal line is bullish, below is bearish. A shrinking histogram warns momentum is fading before price turns. Divergence — price makes a new high while MACD makes a lower high — is the classic sign of a weakening trend.",
      vi: "MACD cắt lên đường signal là tín hiệu tăng, cắt xuống là giảm. Histogram thu nhỏ cảnh báo động lượng đang cạn trước khi giá đảo chiều. Phân kỳ — giá tạo đỉnh mới trong khi MACD tạo đỉnh thấp hơn — là dấu hiệu kinh điển của xu hướng suy yếu.",
    },
    caution: {
      en: "MACD lags badly in ranges and generates many false crosses. Divergence can persist for a long time in strong trends — treat it as a warning, not a reversal trigger.",
      vi: "MACD trễ nặng trong vùng đi ngang và tạo nhiều cú cắt giả. Phân kỳ có thể kéo dài lâu trong xu hướng mạnh — hãy coi nó là cảnh báo, không phải tín hiệu đảo chiều.",
    },
  },
  {
    id: "ichimoku",
    name: { en: "Ichimoku Kinko Hyo", vi: "Ichimoku Kinko Hyo" },
    category: "trend",
    summary: {
      en: "A five-line cloud system showing trend, support/resistance and momentum in one view.",
      vi: "Hệ thống năm đường mây thể hiện xu hướng, hỗ trợ/kháng cự và động lượng trong một khung nhìn.",
    },
    formula: {
      en: "Tenkan = (9H + 9L) / 2\nKijun = (26H + 26L) / 2\nSenkou A = (Tenkan + Kijun) / 2, shifted 26\nSenkou B = (52H + 52L) / 2, shifted 26\nChikou = close, shifted back 26",
      vi: "Tenkan = (9H + 9L) / 2\nKijun = (26H + 26L) / 2\nSenkou A = (Tenkan + Kijun) / 2, dịch lên 26\nSenkou B = (52H + 52L) / 2, dịch lên 26\nChikou = close, dịch lùi 26",
    },
    usage: {
      en: "Price above the cloud is bullish, below is bearish; the cloud itself is the key support/resistance zone. A Tenkan/Kijun cross inside or above the cloud is the standard long signal, and the Chikou line confirms when it stands on the same side of price as the cloud.",
      vi: "Giá trên mây là tăng, dưới mây là giảm; bản thân đám mây là vùng hỗ trợ/kháng cự chính. Cú cắt Tenkan/Kijun trong hoặc trên mây là tín hiệu mua chuẩn, và đường Chikou xác nhận khi nó nằm cùng phía giá với mây.",
    },
    caution: {
      en: "With five lines, beginners over-interpret every cross. The cloud is built from shifted past data — use it as context, not a precise entry trigger.",
      vi: "Với năm đường, người mới dễ diễn giải thái quá từng cú cắt. Đám mây được tính từ dữ liệu quá khứ dịch chuyển — hãy dùng nó làm bối cảnh, không phải tín hiệu vào lệnh chính xác.",
    },
  },
  {
    id: "parabolic-sar",
    name: { en: "Parabolic SAR", vi: "Parabolic SAR" },
    category: "trend",
    summary: {
      en: "Dots that trail price, marking where the trend's stop should sit; they flip sides to signal reversal.",
      vi: "Các chấm bám theo giá, đánh dấu vị trí cắt lỗ của xu hướng; chấm đổi bên báo hiệu đảo chiều.",
    },
    formula: {
      en: "SAR(new) = SAR(old) + AF x (EP - SAR(old))\nAF starts at 0.02, +0.02 per new extreme, max 0.20",
      vi: "SAR(mới) = SAR(cũ) + AF x (EP - SAR(cũ))\nAF khởi đầu 0,02, tăng 0,02 mỗi đỉnh/đáy mới, tối đa 0,20",
    },
    usage: {
      en: "Dots below price support longs; dots above support shorts. Many traders use SAR as a trailing stop rather than an entry signal — it rides the trend and locks in profit as it rises. In a clean trend the dot hugs price and gives a tight exit.",
      vi: "Chấm dưới giá ủng hộ lệnh mua; chấm trên giá ủng hộ lệnh bán. Nhiều trader dùng SAR làm stop di động thay vì tín hiệu vào lệnh — nó bám xu hướng và chốt lời khi chấm dâng lên. Trong xu hướng sạch, chấm bám sát giá và cho điểm thoát gọn.",
    },
    caution: {
      en: "In sideways markets SAR flips constantly and bleeds money. It is a trend-following tool — use it only when a trend is already established (price above the cloud or a rising 200 SMA).",
      vi: "Trong thị trường đi ngang SAR đảo liên tục và ăn mòn tài khoản. Đây là công cụ theo xu hướng — chỉ dùng khi xu hướng đã rõ (giá trên mây hoặc SMA 200 dốc lên).",
    },
  },

  /* ------------------------ MOMENTUM (4) ------------------------ */
  {
    id: "rsi",
    name: { en: "Relative Strength Index (RSI)", vi: "Chỉ số sức mạnh tương đối (RSI)" },
    category: "momentum",
    summary: {
      en: "An oscillator from 0-100 measuring the speed of gains vs losses; 70/30 mark overbought/oversold.",
      vi: "Dao động 0-100 đo tốc độ tăng so với giảm; 70/30 đánh dấu vùng quá mua/quá bán.",
    },
    formula: {
      en: "RSI = 100 - 100 / (1 + RS)\nRS = average gain / average loss (14 periods)",
      vi: "RSI = 100 - 100 / (1 + RS)\nRS = trung bình tăng / trung bình giảm (14 kỳ)",
    },
    usage: {
      en: "RSI above 70 is overbought, below 30 oversold — but strong trends pin RSI in those zones, so do not sell merely because it is overbought. The reliable setup is divergence: price makes a lower low while RSI makes a higher low (bullish), or the reverse. RSI holding above 50 favors longs.",
      vi: "RSI trên 70 là quá mua, dưới 30 là quá bán — nhưng xu hướng mạnh giữ RSI trong các vùng đó, nên đừng bán chỉ vì nó quá mua. Thiết lập đáng tin là phân kỳ: giá tạo đáy thấp hơn trong khi RSI tạo đáy cao hơn (tăng), hoặc ngược lại. RSI giữ trên 50 nghiêng về phe mua.",
    },
    caution: {
      en: "Overbought/oversold alone are terrible triggers in trends. Divergence without structure confirmation fails often — wait for price to react at support/resistance before acting.",
      vi: "Riêng quá mua/quá bán là tín hiệu tồi trong xu hướng. Phân kỳ không có xác nhận cấu trúc thường thất bại — hãy đợi giá phản ứng tại hỗ trợ/kháng cự trước khi hành động.",
    },
  },
  {
    id: "stochastic",
    name: { en: "Stochastic Oscillator", vi: "Dao động Stochastic" },
    category: "momentum",
    summary: {
      en: "Compares the close to the recent range to spot overbought/oversold and momentum exhaustion.",
      vi: "So sánh giá đóng cửa với biên độ gần nhất để nhận diện quá mua/quá bán và cạn kiệt động lượng.",
    },
    formula: {
      en: "%K = 100 x (C - L14) / (H14 - L14)\n%D = SMA(3) of %K",
      vi: "%K = 100 x (C - L14) / (H14 - L14)\n%D = SMA(3) của %K",
    },
    usage: {
      en: "Watch %K crossing %D: a cross below 20 then back above is bullish; a cross above 80 then back below is bearish. The failure swing — %K makes a lower low in oversold while price makes a higher low — often precedes a bounce. Trade these only with a trend filter.",
      vi: "Theo dõi %K cắt %D: cắt xuống dưới 20 rồi vượt lên là tăng; cắt lên trên 80 rồi tụt xuống là giảm. Failure swing — %K tạo đáy thấp hơn trong vùng quá bán trong khi giá tạo đáy cao hơn — thường báo trước nhịp bật. Chỉ giao dịch các tín hiệu này khi có bộ lọc xu hướng.",
    },
    caution: {
      en: "In strong trends Stochastic stays overbought for days — selling there is donating money. It is among the noisiest oscillators; never trade its crosses without structure and a higher-timeframe bias.",
      vi: "Trong xu hướng mạnh Stochastic nằm vùng quá mua nhiều ngày — bán ở đó là cho không tiền. Đây là một trong những dao động kế nhiễu nhất; đừng giao dịch cú cắt của nó khi thiếu cấu trúc và xu hướng khung lớn.",
    },
  },
  {
    id: "cci",
    name: { en: "Commodity Channel Index (CCI)", vi: "Chỉ số kênh hàng hóa (CCI)" },
    category: "momentum",
    summary: {
      en: "Measures how far price sits from its statistical average to spot extremes and cyclical turns.",
      vi: "Đo khoảng cách giá so với trung bình thống kê để nhận diện cực trị và điểm ngoặt chu kỳ.",
    },
    formula: {
      en: "CCI = (TP - SMA(TP)) / (0.015 x mean deviation)\nTP = (H + L + C) / 3",
      vi: "CCI = (TP - SMA(TP)) / (0,015 x độ lệch trung bình)\nTP = (H + L + C) / 3",
    },
    usage: {
      en: "CCI above +100 shows unusual strength, below -100 unusual weakness. Range traders fade moves back inside the band; trend traders use a push back above -100 as a long trigger. CCI also draws sharp divergences that often appear near turning points.",
      vi: "CCI trên +100 cho thấy sức mạnh bất thường, dưới -100 là suy yếu bất thường. Trader vùng đi ngang bán/mua ngược khi giá quay vào trong dải; trader xu hướng dùng cú vượt lại trên -100 làm tín hiệu mua. CCI cũng tạo phân kỳ sắc nét thường xuất hiện gần điểm ngoặt.",
    },
    caution: {
      en: "Extreme readings can stay extreme in trends. CCI's scale depends on its smoothing — different settings give very different signals, so test one setting across many charts before trusting it.",
      vi: "Mức cực trị có thể kéo dài trong xu hướng. Thang đo CCI phụ thuộc vào độ làm mượt — mỗi thông số cho tín hiệu rất khác nhau, nên hãy kiểm tra một thông số trên nhiều biểu đồ trước khi tin tưởng.",
    },
  },
  {
    id: "adx",
    name: { en: "Average Directional Index (ADX)", vi: "Chỉ số định hướng trung bình (ADX)" },
    category: "momentum",
    summary: {
      en: "Quantifies trend strength, not direction — the filter that tells you to trend-trade or range-trade.",
      vi: "Định lượng sức mạnh xu hướng, không phải hướng — bộ lọc cho biết nên giao dịch theo xu hướng hay trong vùng đi ngang.",
    },
    formula: {
      en: "ADX = smoothed 100 x |+DI - -DI| / (+DI + -DI)",
      vi: "ADX = làm mượt 100 x |+DI - -DI| / (+DI + -DI)",
    },
    usage: {
      en: "ADX above 25 signals a tradable trend; below 20 the market is ranging and trend systems bleed. Combine with +DI/-DI: +DI above -DI favors longs, the reverse favors shorts. Use it as a regime filter — take breakout and trend setups only when ADX is rising above 25.",
      vi: "ADX trên 25 báo xu hướng có thể giao dịch; dưới 20 thị trường đi ngang và hệ thống theo xu hướng chảy máu. Kết hợp với +DI/-DI: +DI trên -DI nghiêng về mua, ngược lại nghiêng về bán. Dùng nó làm bộ lọc chế độ — chỉ vào lệnh phá vỡ và theo xu hướng khi ADX đang tăng trên 25.",
    },
    caution: {
      en: "ADX lags — when it confirms strength the best entry is often gone. It says nothing about direction, so pair it with price structure or a trend indicator; in chop it oscillates around 15-20 giving no edge.",
      vi: "ADX đi sau — khi nó xác nhận sức mạnh thì điểm vào tốt nhất thường đã qua. Nó không nói gì về hướng, nên phải kết hợp với cấu trúc giá hoặc chỉ báo xu hướng; trong vùng lình xình nó dao động quanh 15-20, không mang lại lợi thế.",
    },
  },

  /* ----------------------- VOLATILITY (4) ----------------------- */
  {
    id: "bollinger-bands",
    name: { en: "Bollinger Bands", vi: "Dải Bollinger" },
    category: "volatility",
    summary: {
      en: "A 20-SMA with bands two standard deviations away — volatility envelopes that expand and contract.",
      vi: "SMA 20 với dải trên/dưới cách hai độ lệch chuẩn — đường bao biến động nở ra và co lại.",
    },
    formula: {
      en: "Middle = SMA(20)\nUpper = Middle + 2σ\nLower = Middle - 2σ",
      vi: "Giữa = SMA(20)\nTrên = Giữa + 2σ\nDưới = Giữa - 2σ",
    },
    usage: {
      en: "A band squeeze (bands narrowing) precedes expansion — prepare for a breakout without predicting its direction. In ranges, price mean-reverts between bands: buy the lower band with a stop outside it. In trends, price walks the upper band — the 'band ride' holds longs while price hugs it.",
      vi: "Bóp dải (dải thu hẹp) báo trước sự nở ra — chuẩn bị cho phá vỡ mà không đoán trước hướng. Trong vùng đi ngang, giá hồi quy giữa hai dải: mua tại dải dưới với stop ngoài dải. Trong xu hướng, giá đi dọc dải trên — 'band ride' giữ lệnh mua khi giá bám dải.",
    },
    caution: {
      en: "The bands are not support/resistance — price can ride the upper band for long stretches. A squeeze says volatility will expand, not which way; let momentum and structure decide direction.",
      vi: "Dải Bollinger không phải hỗ trợ/kháng cự — giá có thể bám dải trên rất lâu. Bóp dải chỉ nói biến động sẽ nở ra, không nói hướng nào; hãy để động lượng và cấu trúc quyết định hướng.",
    },
  },
  {
    id: "atr",
    name: { en: "Average True Range (ATR)", vi: "Phạm vi thực trung bình (ATR)" },
    category: "volatility",
    summary: {
      en: "Measures average candle range including gaps — the market's volatility meter for placing stops.",
      vi: "Đo phạm vi trung bình của nến gồm cả gap — đồng hồ đo biến động để đặt stop.",
    },
    formula: {
      en: "TR = max(H-L, |H-C(prev)|, |L-C(prev)|)\nATR = Wilder smoothing of TR (14)",
      vi: "TR = max(H-L, |H-C(trước)|, |L-C(trước)|)\nATR = làm mượt Wilder của TR (14 kỳ)",
    },
    usage: {
      en: "ATR tells you how far price typically moves per bar. Place stops at 1.5-2x ATR beyond entries so normal noise does not knock you out, and size positions so that distance equals your fixed risk. When ATR spikes, expect wider swings — reduce size or wait for the move to settle.",
      vi: "ATR cho biết giá thường đi xa bao nhiêu mỗi nến. Đặt stop cách điểm vào 1,5-2x ATR để nhiễu thông thường không quét lệnh, và tính khối lượng sao cho khoảng cách đó đúng bằng rủi ro cố định. Khi ATR bùng nổ, hãy chờ biến động rộng hơn — giảm khối lượng hoặc chờ cơn sóng lắng xuống.",
    },
    caution: {
      en: "ATR gives no direction — a spike can precede a crash or a surge. Values differ wildly across timeframes; always match the ATR period to the timeframe you trade.",
      vi: "ATR không cho biết hướng — cú bùng nổ có thể báo trước sụp đổ hoặc bứt phá. Giá trị ATR khác nhau rất nhiều giữa các khung; luôn khớp chu kỳ ATR với khung bạn giao dịch.",
    },
  },
  {
    id: "keltner-channels",
    name: { en: "Keltner Channels", vi: "Kênh Keltner" },
    category: "volatility",
    summary: {
      en: "An EMA middle with bands offset by ATR — smoother envelopes that highlight trends and squeezes.",
      vi: "Đường EMA ở giữa với dải lệch theo ATR — đường bao mượt hơn để nhận diện xu hướng và vùng ép.",
    },
    formula: {
      en: "Middle = EMA(20)\nUpper / Lower = Middle ± 2 x ATR(10)",
      vi: "Giữa = EMA(20)\nTrên / Dưới = Giữa ± 2 x ATR(10)",
    },
    usage: {
      en: "Because Keltner uses ATR, its width tracks true volatility better than standard deviation. A squeeze where price coils inside the bands signals building energy. In trends price rides the upper or lower band; bounces off the middle EMA often offer continuation entries.",
      vi: "Vì Keltner dùng ATR, độ rộng của nó bám sát biến động thực tốt hơn độ lệch chuẩn. Bóp dải khi giá cuộn trong kênh báo hiệu năng lượng đang tích lũy. Trong xu hướng giá đi dọc dải trên hoặc dưới; nhịp bật từ EMA giữa thường cho điểm vào tiếp nối.",
    },
    caution: {
      en: "Keltner and Bollinger look alike but react differently — do not stack both, they tell the same story. A squeeze reveals energy, not direction; wait for a decisive close outside the bands.",
      vi: "Keltner và Bollinger trông giống nhau nhưng phản ứng khác — đừng dùng chồng cả hai, chúng kể cùng một câu chuyện. Bóp dải hé lộ năng lượng, không phải hướng; hãy chờ nến đóng dứt khoát ngoài dải.",
    },
  },
  {
    id: "donchian",
    name: { en: "Donchian Channels", vi: "Kênh Donchian" },
    category: "volatility",
    summary: {
      en: "The highest high and lowest low of N bars — breakout reference lines from the classic turtle system.",
      vi: "Đỉnh cao nhất và đáy thấp nhất của N nến — đường tham chiếu phá vỡ từ hệ thống rùa kinh điển.",
    },
    formula: {
      en: "Upper = highest high of last N bars\nLower = lowest low of last N bars\nMiddle = (Upper + Lower) / 2",
      vi: "Trên = đỉnh cao nhất N nến gần nhất\nDưới = đáy thấp nhất N nến gần nhất\nGiữa = (Trên + Dưới) / 2",
    },
    usage: {
      en: "The classic use is the 20-bar breakout: buy when price closes above the upper channel, sell below the lower. In trending markets this catches big moves early; in ranges it chops. Channel width also maps volatility — widening means the market is waking up.",
      vi: "Cách dùng kinh điển là phá vỡ 20 nến: mua khi giá đóng trên kênh trên, bán khi đóng dưới kênh dưới. Trong thị trường có xu hướng nó bắt được sóng lớn sớm; trong vùng đi ngang nó bị cắt lát. Độ rộng kênh cũng phản ánh biến động — kênh nở rộng nghĩa là thị trường đang thức giấc.",
    },
    caution: {
      en: "Donchian is purely reactive: in sideways markets nearly every breakout fails. Add a regime filter (ADX above 25) and do not size aggressively on the first breakout signal.",
      vi: "Donchian thuần phản ứng: trong vùng đi ngang gần như mọi cú phá vỡ đều thất bại. Thêm bộ lọc chế độ (ADX trên 25) và đừng đặt khối lượng lớn ngay tín hiệu phá vỡ đầu tiên.",
    },
  },

  /* ------------------------- VOLUME (4) ------------------------- */
  {
    id: "volume",
    name: { en: "Volume", vi: "Khối lượng" },
    category: "volume",
    summary: {
      en: "The number of contracts traded per bar — the fuel behind price moves, confirming or contradicting them.",
      vi: "Số hợp đồng giao dịch mỗi nến — nhiên liệu đằng sau biến động giá, xác nhận hoặc phủ nhận nó.",
    },
    formula: {
      en: "Volume = contracts/lots traded within one bar",
      vi: "Volume = số hợp đồng/lot khớp trong một nến",
    },
    usage: {
      en: "Price rising on rising volume is healthy and likely to continue; price rising on shrinking volume warns the move is running out of buyers. Volume spikes at key levels reveal where big players stepped in, and breakouts on high volume are far more trustworthy than quiet ones.",
      vi: "Giá tăng cùng khối lượng tăng là lành mạnh và có khả năng tiếp diễn; giá tăng mà khối lượng teo lại cảnh báo cơn sóng sắp cạn người mua. Khối lượng bùng nổ tại mức then chốt hé lộ nơi tay to nhảy vào, và phá vỡ kèm khối lượng lớn đáng tin hơn hẳn phá vỡ lặng lẽ.",
    },
    caution: {
      en: "Retail forex charts show tick volume from your broker, not true market volume — use it as a relative gauge, never an absolute number. Comparing volume across symbols or brokers is meaningless.",
      vi: "Biểu đồ forex bán lẻ hiển thị khối lượng tick từ sàn môi giới, không phải khối lượng thật của thị trường — hãy dùng nó như thước đo tương đối, không bao giờ là con số tuyệt đối. So sánh khối lượng giữa các cặp hoặc các sàn là vô nghĩa.",
    },
  },
  {
    id: "obv",
    name: { en: "On-Balance Volume (OBV)", vi: "Khối lượng cân bằng (OBV)" },
    category: "volume",
    summary: {
      en: "Cumulative volume turned into a line — volume's version of a trend indicator.",
      vi: "Khối lượng tích lũy biến thành một đường — phiên bản chỉ báo xu hướng của khối lượng.",
    },
    formula: {
      en: "OBV = OBV(prev) + Volume (up bar)\nOBV = OBV(prev) - Volume (down bar)",
      vi: "OBV = OBV(trước) + Volume (nến tăng)\nOBV = OBV(trước) - Volume (nến giảm)",
    },
    usage: {
      en: "Compare OBV's slope with price's: both making higher highs means buyers are committed. The powerful signal is divergence — price at a new high while OBV makes a lower high warns accumulation is fading. OBV trendlines often break before price trendlines.",
      vi: "So sánh độ dốc OBV với giá: cả hai cùng tạo đỉnh cao hơn nghĩa là bên mua quyết tâm. Tín hiệu mạnh là phân kỳ — giá ở đỉnh mới trong khi OBV tạo đỉnh thấp hơn cảnh báo lực tích lũy đang cạn. Đường xu hướng của OBV thường phá trước đường xu hướng của giá.",
    },
    caution: {
      en: "OBV's raw value depends on where the count started — read its shape and slope, never the number. In noisy markets the line whipsaws; smooth it with a moving average before judging.",
      vi: "Giá trị thô của OBV phụ thuộc điểm bắt đầu đếm — hãy đọc hình dạng và độ dốc, không bao giờ đọc con số. Trong thị trường nhiễu đường OBV rung lắc; hãy làm mượt bằng đường trung bình trước khi đánh giá.",
    },
  },
  {
    id: "mfi",
    name: { en: "Money Flow Index (MFI)", vi: "Chỉ số dòng tiền (MFI)" },
    category: "volume",
    summary: {
      en: "A volume-weighted RSI: overbought/oversold plus volume confirmation of buying and selling pressure.",
      vi: "RSI có trọng số khối lượng: quá mua/quá bán kèm xác nhận khối lượng của áp lực mua và bán.",
    },
    formula: {
      en: "MFI = 100 - 100 / (1 + positive flow / negative flow)\nMoney flow = typical price x volume",
      vi: "MFI = 100 - 100 / (1 + dòng tiền dương / dòng tiền âm)\nDòng tiền = giá điển hình x khối lượng",
    },
    usage: {
      en: "Above 80 overbought, below 20 oversold — but like RSI, do not trade the extremes mechanically. The classic signal is divergence: price at a lower low while MFI makes a higher low shows accumulation despite falling price. Volume weighting makes MFI react more to moves on heavy volume.",
      vi: "Trên 80 quá mua, dưới 20 quá bán — nhưng như RSI, đừng giao dịch cực trị theo kiểu máy móc. Tín hiệu kinh điển là phân kỳ: giá tạo đáy thấp hơn trong khi MFI tạo đáy cao hơn cho thấy lực tích lũy dù giá giảm. Trọng số khối lượng khiến MFI phản ứng mạnh hơn với biến động kèm khối lượng lớn.",
    },
    caution: {
      en: "In strong trends MFI stays pinned above 80 and any 'overbought' short gets run over. On forex tick volume its weight is approximate — treat it as confirmation, never a standalone trigger.",
      vi: "Trong xu hướng mạnh MFI nằm mãi trên 80 và mọi lệnh bán 'quá mua' đều bị cán. Với khối lượng tick của forex, trọng số chỉ là gần đúng — hãy coi nó là xác nhận, không bao giờ là tín hiệu độc lập.",
    },
  },
  {
    id: "vwap",
    name: { en: "Volume-Weighted Average Price (VWAP)", vi: "Giá trung bình gia quyền khối lượng (VWAP)" },
    category: "volume",
    summary: {
      en: "The session's fair-value anchor, weighted by volume — where institutions judge cheap vs expensive.",
      vi: "Mốc giá trị hợp lý của phiên, gia quyền theo khối lượng — nơi tổ chức đánh giá rẻ/đắt.",
    },
    formula: {
      en: "VWAP = Σ(typical price x volume) / Σ(volume)\ncumulative from session open",
      vi: "VWAP = Σ(giá điển hình x khối lượng) / Σ(khối lượng)\ntích lũy từ đầu phiên",
    },
    usage: {
      en: "Price above VWAP favors buyers, below favors sellers. Range traders buy pullbacks to VWAP in an uptrend; breakout traders watch the first touch of VWAP for a reaction. A clean VWAP hold with volume confirms institutional support.",
      vi: "Giá trên VWAP nghiêng về bên mua, dưới VWAP nghiêng về bên bán. Trader vùng mua nhịp hồi về VWAP trong xu hướng tăng; trader phá vỡ theo dõi cú chạm VWAP đầu tiên xem có phản ứng. VWAP trụ vững kèm khối lượng xác nhận sự chống đỡ của tổ chức.",
    },
    caution: {
      en: "VWAP resets each session — last week's VWAP is meaningless. It is a reference line, not a guarantee: price pierces it constantly, so wait for a close or a rejection wick to confirm.",
      vi: "VWAP đặt lại mỗi phiên — VWAP tuần trước vô nghĩa. Nó là đường tham chiếu, không phải lời đảm bảo: giá xuyên qua nó liên tục, nên hãy chờ nến đóng cửa hoặc râu từ chối để xác nhận.",
    },
  },
];
