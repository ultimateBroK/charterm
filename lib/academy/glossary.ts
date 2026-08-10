import type { Chapter } from "./types";

/**
 * Chương — Từ điển thuật ngữ giao dịch.
 * 60+ thuật ngữ được nhóm theo bảng chữ cái, mỗi thuật ngữ kèm định nghĩa ngắn.
 */
export const glossaryChapter: Chapter = {
  slug: "glossary",
  icon: "book",
  title: { en: "Glossary", vi: "Thuật ngữ" },
  tagline: {
    en: "The complete trading dictionary: 60+ terms every trader should know, from ask to zone, explained in plain language.",
    vi: "Từ điển giao dịch đầy đủ: hơn 60 thuật ngữ mọi trader nên biết, từ ask đến zone, giải thích bằng ngôn ngữ đời thường.",
  },
  sections: [
    {
      id: "a-e",
      title: { en: "A–E", vi: "A–E" },
      lead: {
        en: "The building blocks: quotes, structure and the state of your account. Master these before anything else.",
        vi: "Những viên gạch nền: yết giá, cấu trúc và trạng thái tài khoản. Nắm chắc những thuật ngữ này trước bất cứ thứ gì khác.",
      },
      blocks: [
        {
          type: "definition",
          term: { en: "Ask", vi: "Ask" },
          body: {
            en: "The price at which you can buy a currency pair — the broker's sell price. You enter a long trade at the ask and exit at the bid.",
            vi: "Mức giá bạn có thể mua một cặp tiền — giá bán của sàn. Bạn vào lệnh mua tại ask và thoát lệnh tại bid.",
          },
        },
        {
          type: "definition",
          term: { en: "Balance", vi: "Balance" },
          body: {
            en: "The cash in your account excluding open positions. It only changes when a position is closed. Do not confuse it with equity.",
            vi: "Số tiền trong tài khoản chưa tính các vị thế đang mở. Nó chỉ thay đổi khi một vị thế được đóng. Đừng nhầm nó với equity.",
          },
        },
        {
          type: "definition",
          term: { en: "Bid", vi: "Bid" },
          body: {
            en: "The price at which you can sell a currency pair — the broker's buy price. The bid is always lower than the ask; the gap between them is the spread.",
            vi: "Mức giá bạn có thể bán một cặp tiền — giá mua của sàn. Bid luôn thấp hơn ask; khoảng cách giữa chúng là spread.",
          },
        },
        {
          type: "definition",
          term: { en: "Break of Structure (BOS)", vi: "Phá vỡ cấu trúc (BOS)" },
          body: {
            en: "A price move that breaks a recent swing high or low, confirming that the trend continues. In market-structure analysis a BOS signals continuation, unlike a change of character, which warns of reversal.",
            vi: "Biến động giá phá vỡ đỉnh hoặc đáy gần nhất, xác nhận xu hướng đang tiếp diễn. Trong phân tích cấu trúc thị trường, BOS báo hiệu tiếp diễn, khác với change of character báo hiệu đảo chiều.",
          },
        },
        {
          type: "definition",
          term: { en: "Breakout", vi: "Phá vỡ (Breakout)" },
          body: {
            en: "When price exits a consolidation, range or pattern with momentum. Breakouts can be traded on the initial move or on the retest, but false breakouts are common around news and in low liquidity.",
            vi: "Khi giá thoát khỏi vùng tích lũy, biên độ hoặc mô hình với đà mạnh. Có thể giao dịch phá vỡ ở cú bứt phá đầu tiên hoặc ở lần kiểm tra lại, nhưng phá vỡ giả thường xuất hiện quanh tin tức và khi thanh khoản thấp.",
          },
        },
        {
          type: "definition",
          term: { en: "Candle", vi: "Nến (Candle)" },
          body: {
            en: "A candlestick: a single bar encoding the open, high, low and close of one period. The body shows open-to-close, the wicks show the extremes. Candles are the standard unit of price visualization.",
            vi: "Nến Nhật: một thanh duy nhất mã hóa giá mở, cao, thấp và đóng của một chu kỳ. Thân nến thể hiện mở-đóng, bóng nến thể hiện hai cực trị. Nến là đơn vị chuẩn để trực quan hóa giá.",
          },
        },
        {
          type: "definition",
          term: { en: "Carry Trade", vi: "Giao dịch carry" },
          body: {
            en: "Holding a position to collect the interest-rate differential between two currencies. You earn the difference when long the higher-yielding currency. Carry profits can be wiped out instantly by an adverse exchange-rate move.",
            vi: "Giữ vị thế để thu chênh lệch lãi suất giữa hai đồng tiền. Bạn được hưởng phần chênh lệch khi giữ đồng tiền lãi suất cao hơn. Lợi nhuận carry có thể bị xóa sạch ngay lập tức bởi một biến động tỷ giá bất lợi.",
          },
        },
        {
          type: "definition",
          term: { en: "Change of Character (CHoCH)", vi: "Đổi tính cách giá (CHoCH)" },
          body: {
            en: "The first structural break against the prevailing trend — for example a bearish leg breaking the last swing low after a series of higher lows. It is an early warning of a possible reversal, often used together with order blocks.",
            vi: "Cú phá vỡ cấu trúc đầu tiên ngược xu hướng hiện tại — ví dụ một nhịp giảm phá vỡ đáy gần nhất sau chuỗi đáy cao dần. Đây là cảnh báo sớm về khả năng đảo chiều, thường được dùng kết hợp với order block.",
          },
        },
        {
          type: "definition",
          term: { en: "Consolidation", vi: "Tích lũy (Consolidation)" },
          body: {
            en: "A period when price moves sideways within a relatively narrow range, digesting the previous move. Low volatility, unclear direction — often a precursor to the next breakout.",
            vi: "Giai đoạn giá đi ngang trong biên độ tương đối hẹp, hấp thụ biến động trước đó. Biến động thấp, hướng không rõ — thường là tiền đề cho cú phá vỡ tiếp theo.",
          },
        },
        {
          type: "definition",
          term: { en: "Correlation", vi: "Tương quan (Correlation)" },
          body: {
            en: "The statistical relationship between two markets. Pairs can move together (positive), opposite (negative) or independently. Correlated positions multiply risk — check correlation before opening multiple trades on the same theme.",
            vi: "Mối quan hệ thống kê giữa hai thị trường. Các cặp tiền có thể đi cùng chiều (tương quan dương), ngược chiều (âm) hoặc độc lập. Vị thế tương quan nhân rủi ro lên — hãy kiểm tra tương quan trước khi mở nhiều lệnh cùng một chủ đề.",
          },
        },
        {
          type: "definition",
          term: { en: "Discount", vi: "Discount" },
          body: {
            en: "In supply-and-demand and ICT terminology, a price zone below fair value where price is cheap. Buying in discount aims to enter before the move back toward equilibrium.",
            vi: "Trong thuật ngữ cung-cầu và ICT, vùng giá dưới giá trị hợp lý nơi giá đang rẻ. Mua tại discount nhằm vào lệnh trước khi giá quay về trạng thái cân bằng.",
          },
        },
        {
          type: "definition",
          term: { en: "Divergence", vi: "Phân kỳ (Divergence)" },
          body: {
            en: "When price makes a new high or low but an indicator such as RSI or MACD does not. Divergence warns that momentum is fading and the move may be nearing its end — a warning, not a standalone signal.",
            vi: "Khi giá tạo đỉnh hoặc đáy mới nhưng chỉ báo như RSI hay MACD không xác nhận. Phân kỳ cảnh báo đà đang suy yếu và biến động có thể gần kết thúc — là cảnh báo, không phải tín hiệu độc lập.",
          },
        },
        {
          type: "definition",
          term: { en: "Drawdown", vi: "Drawdown" },
          body: {
            en: "The decline of account equity from its peak. A 20% drawdown requires a 25% gain to recover. Managing drawdown is the core of risk management.",
            vi: "Mức suy giảm của equity tài khoản tính từ đỉnh. Drawdown 20% cần lời 25% mới gỡ lại được. Quản lý drawdown là cốt lõi của quản trị rủi ro.",
          },
        },
        {
          type: "definition",
          term: { en: "Equity", vi: "Equity" },
          body: {
            en: "Balance plus or minus the floating profit and loss of open positions. Equity is your true account value at this moment; margin calls are based on equity, not balance.",
            vi: "Balance cộng hoặc trừ lời lỗ thả nổi của các vị thế đang mở. Equity là giá trị thực của tài khoản tại thời điểm này; margin call dựa trên equity, không phải balance.",
          },
        },
      ],
    },
    {
      id: "f-j",
      title: { en: "F–J", vi: "F–J" },
      lead: {
        en: "Analysis tools and the bridge between backtest and reality.",
        vi: "Công cụ phân tích và cầu nối giữa backtest và thực tế.",
      },
      blocks: [
        {
          type: "definition",
          term: { en: "Fair Value Gap (FVG)", vi: "Khoảng trống giá trị hợp lý (FVG)" },
          body: {
            en: "A three-candle imbalance where the middle candle leaves a price gap between the wick of the first and the wick of the third. Price often returns to fill these gaps before continuing the move.",
            vi: "Vùng mất cân bằng ba nến khi nến giữa để lại khoảng trống giá giữa bóng nến thứ nhất và bóng nến thứ ba. Giá thường quay lại lấp đầy các khoảng trống này trước khi tiếp tục biến động.",
          },
        },
        {
          type: "definition",
          term: { en: "Fibonacci Retracement", vi: "Thoái lui Fibonacci" },
          body: {
            en: "A tool plotting the 23.6%, 38.2%, 50%, 61.8% and 78.6% levels of a swing. Traders watch 61.8%, the golden ratio, as a likely pullback zone. Retracements are confluence tools, not signals.",
            vi: "Công cụ vẽ các mức 23,6%, 38,2%, 50%, 61,8% và 78,6% của một nhịp giá. Trader theo dõi mức 61,8%, tỷ lệ vàng, như vùng thoái lui tiềm năng. Fibonacci là công cụ hội tụ, không phải tín hiệu.",
          },
        },
        {
          type: "definition",
          term: { en: "FOMO", vi: "FOMO" },
          body: {
            en: "Fear Of Missing Out: entering late because price has already moved and you cannot stand being left out. FOMO entries have the worst location and the lowest edge.",
            vi: "Sợ bỏ lỡ: vào lệnh trễ vì giá đã đi xa và bạn không chịu nổi cảnh bị bỏ lại. Lệnh FOMO có vị trí vào tệ nhất và lợi thế thấp nhất.",
          },
        },
        {
          type: "definition",
          term: { en: "Forward Testing", vi: "Kiểm chứng tương lai (Forward testing)" },
          body: {
            en: "Running a strategy live or in a simulated live environment after backtesting, to confirm the edge holds with real market conditions, fills and psychology. It is the bridge between backtest and full capital.",
            vi: "Chạy chiến lược trên tài khoản thật hoặc môi trường mô phỏng thời gian thực sau khi backtest, để xác nhận lợi thế vẫn đứng vững với điều kiện thị trường, chất lượng khớp lệnh và tâm lý thực. Đây là cầu nối giữa backtest và vốn thật.",
          },
        },
        {
          type: "definition",
          term: { en: "Free Margin", vi: "Ký quỹ khả dụng (Free margin)" },
          body: {
            en: "Equity minus the margin used by open positions — the amount available to open new positions. A falling free margin means the account is getting closer to a margin call.",
            vi: "Equity trừ đi ký quỹ đang dùng cho vị thế mở — số tiền có thể dùng để mở lệnh mới. Free margin giảm nghĩa là tài khoản đang tiến gần margin call.",
          },
        },
        {
          type: "definition",
          term: { en: "Fundamental Analysis", vi: "Phân tích cơ bản" },
          body: {
            en: "Evaluating currencies through economic data, interest rates, central bank policy and geopolitics. Fundamentals set the long-term direction; technicals time the entry.",
            vi: "Đánh giá đồng tiền qua dữ liệu kinh tế, lãi suất, chính sách ngân hàng trung ương và địa chính trị. Phân tích cơ bản định hướng dài hạn; phân tích kỹ thuật chọn điểm vào.",
          },
        },
        {
          type: "definition",
          term: { en: "Gap", vi: "Gap" },
          body: {
            en: "A price jump between two consecutive periods, common at weekly opens or after major news. Gaps can take out stops en masse and open far from the previous close; weekend positions carry gap risk.",
            vi: "Cú nhảy giá giữa hai chu kỳ liên tiếp, thường gặp khi mở cửa tuần hoặc sau tin lớn. Gap có thể quét stop hàng loạt và mở cửa cách xa giá đóng cửa trước đó; vị thế giữ qua cuối tuần mang rủi ro gap.",
          },
        },
        {
          type: "definition",
          term: { en: "Hedging", vi: "Phòng hộ (Hedging)" },
          body: {
            en: "Opening an offsetting position to reduce exposure — for example buying USD while holding a short EURUSD. Hedging protects capital in uncertainty but doubles costs if held too long.",
            vi: "Mở vị thế đối ứng để giảm rủi ro — ví dụ mua USD trong khi đang giữ lệnh bán EURUSD. Hedging bảo vệ vốn trong lúc bất định nhưng nhân đôi chi phí nếu giữ quá lâu.",
          },
        },
        {
          type: "definition",
          term: { en: "High Timeframe (HTF)", vi: "Khung thời gian lớn (HTF)" },
          body: {
            en: "The larger timeframes — H4, D1, W1 — used to define the dominant trend and key levels. Professional analysis is top-down: bias from the HTF, entry from the lower timeframe.",
            vi: "Các khung thời gian lớn — H4, D1, W1 — dùng để xác định xu hướng chủ đạo và các mức quan trọng. Phân tích chuyên nghiệp đi từ trên xuống: xu hướng từ khung lớn, điểm vào từ khung nhỏ.",
          },
        },
        {
          type: "definition",
          term: { en: "Indicator", vi: "Chỉ báo (Indicator)" },
          body: {
            en: "A mathematical transformation of price and volume — moving averages, RSI, MACD, Bollinger Bands. Indicators describe the past; they work best as filters or confluences, not as crystal balls.",
            vi: "Phép biến đổi toán học từ giá và khối lượng — đường trung bình, RSI, MACD, Bollinger Bands. Chỉ báo mô tả quá khứ; chúng hiệu quả nhất khi làm bộ lọc hoặc yếu tố hội tụ, không phải quả cầu tiên tri.",
          },
        },
      ],
    },
    {
      id: "k-o",
      title: { en: "K–O", vi: "K–O" },
      lead: {
        en: "Execution and liquidity: how orders, size and institutional zones actually work.",
        vi: "Khớp lệnh và thanh khoản: lệnh, khối lượng và vùng tổ chức vận hành thực sự ra sao.",
      },
      blocks: [
        {
          type: "definition",
          term: { en: "Killzone", vi: "Killzone" },
          body: {
            en: "An ICT concept naming the high-liquidity trading windows of the day — London, New York, Asia. Institutional moves are most likely inside killzones; trading outside them means less volume and more chop.",
            vi: "Khái niệm của trường phái ICT chỉ các khung giờ thanh khoản cao trong ngày — London, New York, Asia. Biến động tổ chức thường xảy ra trong killzone; giao dịch ngoài chúng nghĩa là ít khối lượng và nhiều lình xình.",
          },
        },
        {
          type: "definition",
          term: { en: "Leverage", vi: "Đòn bẩy (Leverage)" },
          body: {
            en: "Borrowed buying power: 1:100 lets a $1,000 margin control a $100,000 position. Leverage magnifies profit and loss equally; using maximum leverage is the fastest route to a blown account.",
            vi: "Sức mua vay mượn: 1:100 cho phép ký quỹ $1.000 kiểm soát vị thế $100.000. Đòn bẩy phóng đại lời và lỗ như nhau; dùng đòn bẩy tối đa là con đường nhanh nhất đến tài khoản cháy sạch.",
          },
        },
        {
          type: "definition",
          term: { en: "Limit Order", vi: "Lệnh giới hạn (Limit order)" },
          body: {
            en: "A pending order to buy below or sell above the current price. It enters you at a better price than the market offers now, but the market may never reach it.",
            vi: "Lệnh chờ mua dưới hoặc bán trên giá hiện tại. Nó đưa bạn vào lệnh với giá tốt hơn giá thị trường đang chào, nhưng giá có thể không bao giờ chạm tới.",
          },
        },
        {
          type: "definition",
          term: { en: "Liquidity", vi: "Thanh khoản (Liquidity)" },
          body: {
            en: "The ease of entering and exiting at a fair price. High liquidity means tight spreads and minimal slippage; low liquidity means wide spreads and erratic moves. Liquidity is what institutions hunt — your stops are part of it.",
            vi: "Mức độ dễ dàng vào và thoát lệnh với giá hợp lý. Thanh khoản cao nghĩa là spread mỏng và slippage tối thiểu; thanh khoản thấp nghĩa là spread rộng và biến động thất thường. Thanh khoản là thứ các tổ chức săn tìm — stop của bạn là một phần của nó.",
          },
        },
        {
          type: "definition",
          term: { en: "Liquidity Pool", vi: "Vũng thanh khoản (Liquidity pool)" },
          body: {
            en: "A cluster of stop orders and resting limit orders at obvious levels — equal highs and lows, round numbers. Price is often run into these pools to fill large institutional orders before reversing.",
            vi: "Cụm lệnh stop và lệnh giới hạn nằm chờ tại các mức dễ thấy — đỉnh/đáy bằng nhau, số tròn. Giá thường bị dụ vào các vũng thanh khoản này để lấp đầy lệnh lớn của tổ chức trước khi đảo chiều.",
          },
        },
        {
          type: "definition",
          term: { en: "Lot", vi: "Lot" },
          body: {
            en: "The unit of position size. 1 standard lot = 100,000 units of base currency; 0.1 lot = mini (10,000); 0.01 lot = micro (1,000). Pip value scales with lot size.",
            vi: "Đơn vị khối lượng lệnh. 1 lot chuẩn = 100.000 đơn vị đồng base; 0,1 lot = mini (10.000); 0,01 lot = micro (1.000). Giá trị pip tỷ lệ với khối lượng.",
          },
        },
        {
          type: "definition",
          term: { en: "Margin", vi: "Ký quỹ (Margin)" },
          body: {
            en: "The collateral locked to hold a position, computed from position size and leverage. Margin is not a fee — it is returned when the position closes.",
            vi: "Tài sản thế chấp bị khóa để giữ vị thế, tính từ khối lượng lệnh và đòn bẩy. Ký quỹ không phải phí — nó được trả lại khi vị thế đóng.",
          },
        },
        {
          type: "definition",
          term: { en: "Margin Call", vi: "Gọi ký quỹ (Margin call)" },
          body: {
            en: "The broker's demand to deposit more funds when equity falls below the required margin level. If you cannot, positions are force-closed — stop out.",
            vi: "Yêu cầu của sàn nạp thêm tiền khi equity tụt dưới mức ký quỹ yêu cầu. Nếu không thể, vị thế sẽ bị cưỡng chế đóng — stop out.",
          },
        },
        {
          type: "definition",
          term: { en: "Market Order", vi: "Lệnh thị trường (Market order)" },
          body: {
            en: "An order executed immediately at the current market price. It guarantees execution but not price — during fast moves it can slip.",
            vi: "Lệnh khớp ngay lập tức tại giá thị trường hiện tại. Nó đảm bảo khớp lệnh nhưng không đảm bảo giá — khi giá chạy nhanh có thể bị trượt.",
          },
        },
        {
          type: "definition",
          term: { en: "Momentum", vi: "Đà (Momentum)" },
          body: {
            en: "The strength and speed of a price move. Momentum confirms trends and fuels breakouts; fading momentum, seen in divergence, warns of exhaustion.",
            vi: "Sức mạnh và tốc độ của một biến động giá. Đà xác nhận xu hướng và thúc đẩy phá vỡ; đà suy yếu, thể hiện qua phân kỳ, cảnh báo kiệt sức.",
          },
        },
        {
          type: "definition",
          term: { en: "News Trading", vi: "Giao dịch tin tức (News trading)" },
          body: {
            en: "Trading around scheduled economic releases — NFP, CPI, rate decisions. Spreads widen, slippage spikes and reactions are violent; it is a professional game with an information-speed advantage most retail traders do not have.",
            vi: "Giao dịch quanh các công bố kinh tế theo lịch — NFP, CPI, quyết định lãi suất. Spread nới rộng, slippage tăng vọt và phản ứng rất dữ dội; đây là cuộc chơi của chuyên gia với lợi thế tốc độ thông tin mà phần lớn trader cá nhân không có.",
          },
        },
        {
          type: "definition",
          term: { en: "Order Block", vi: "Order block" },
          body: {
            en: "The last opposite-color candle before a strong move — an area of institutional orders. Price often returns to this zone before continuing; a key concept in ICT-style trading.",
            vi: "Nến màu ngược cuối cùng trước một biến động mạnh — vùng chứa lệnh tổ chức. Giá thường quay lại vùng này trước khi tiếp tục; khái niệm then chốt trong giao dịch phong cách ICT.",
          },
        },
        {
          type: "definition",
          term: { en: "OTE (Optimal Trade Entry)", vi: "OTE (Điểm vào tối ưu)" },
          body: {
            en: "The 61.8–79% retracement zone of the latest impulse leg, considered the optimal discount for entering a continuation trade. It is an entry-timing tool, not a signal by itself.",
            vi: "Vùng thoái lui 61,8–79% của nhịp đẩy gần nhất, được xem là vùng chiết khấu tối ưu để vào lệnh tiếp diễn. Là công cụ chọn thời điểm vào, không phải tín hiệu độc lập.",
          },
        },
        {
          type: "definition",
          term: { en: "Open Position", vi: "Vị thế đang mở" },
          body: {
            en: "A live trade not yet closed, whose profit and loss fluctuates with price and is reflected in equity. Every open position should carry a known stop and target.",
            vi: "Lệnh đang sống chưa đóng, lời lỗ biến động theo giá và phản ánh vào equity. Mỗi vị thế đang mở phải có stop và mục tiêu đã biết trước.",
          },
        },
      ],
    },
    {
      id: "p-t",
      title: { en: "P–T", vi: "P–T" },
      lead: {
        en: "Prices, levels and the vocabulary of entries and exits.",
        vi: "Giá cả, các mức và từ vựng của điểm vào và điểm ra.",
      },
      blocks: [
        {
          type: "definition",
          term: { en: "Paper Trading", vi: "Giao dịch giấy (Paper trading)" },
          body: {
            en: "Trading with virtual money on a demo account. Essential for learning the platform and testing a strategy, but it lacks the emotional pressure of real capital — discipline learned on demo transfers slowly.",
            vi: "Giao dịch bằng tiền ảo trên tài khoản demo. Cần thiết để học nền tảng và kiểm chứng chiến lược, nhưng thiếu áp lực tâm lý của vốn thật — kỷ luật học trên demo chuyển hóa rất chậm.",
          },
        },
        {
          type: "definition",
          term: { en: "Pip", vi: "Pip" },
          body: {
            en: "The standard unit of price movement: 0.0001 for most pairs, 0.01 for JPY pairs. Profits and losses are measured in pips and converted to money via position size.",
            vi: "Đơn vị chuẩn của biến động giá: 0,0001 với đa số cặp, 0,01 với cặp JPY. Lời lỗ được đo bằng pip rồi quy ra tiền qua khối lượng lệnh.",
          },
        },
        {
          type: "definition",
          term: { en: "Pipette", vi: "Pipette" },
          body: {
            en: "The fifth decimal — 0.00001 — on most pairs, a tenth of a pip. Finer pricing, not extra accuracy for your strategy.",
            vi: "Chữ số thập phân thứ năm — 0,00001 — với đa số cặp, một phần mười pip. Định giá mịn hơn, không phải độ chính xác cao hơn cho chiến lược của bạn.",
          },
        },
        {
          type: "definition",
          term: { en: "Premium", vi: "Premium" },
          body: {
            en: "In supply-and-demand terminology, a price zone above fair value where price is expensive. Selling in premium aims to fade overextension toward equilibrium.",
            vi: "Trong thuật ngữ cung-cầu, vùng giá trên giá trị hợp lý nơi giá đang đắt. Bán tại premium nhằm bắt nhịp điều chỉnh về trạng thái cân bằng.",
          },
        },
        {
          type: "definition",
          term: { en: "Pullback", vi: "Nhịp thoái lui (Pullback)" },
          body: {
            en: "A temporary counter-trend move within a larger trend — the dip in an uptrend. Pullbacks to support, order blocks or retracement levels are where continuation trades are entered.",
            vi: "Biến động ngược xu hướng tạm thời trong một xu hướng lớn hơn — nhịp điều chỉnh trong xu hướng tăng. Nhịp thoái lui về hỗ trợ, order block hoặc mức Fibonacci là nơi vào lệnh tiếp diễn.",
          },
        },
        {
          type: "definition",
          term: { en: "Range", vi: "Biên độ (Range)" },
          body: {
            en: "A sideways market bounded by clear support and resistance, where price oscillates between the two. Range strategies buy the bottom and sell the top — but a breakout ends the game.",
            vi: "Thị trường đi ngang được giới hạn bởi hỗ trợ và kháng cự rõ ràng, giá dao động giữa hai mức. Chiến lược biên độ mua đáy bán đỉnh — nhưng một cú phá vỡ sẽ kết thúc cuộc chơi.",
          },
        },
        {
          type: "definition",
          term: { en: "Resistance", vi: "Kháng cự (Resistance)" },
          body: {
            en: "A price level where selling pressure has repeatedly overcome buying, stopping rallies. A break above resistance turns it into support — the role reversal is the signal.",
            vi: "Mức giá nơi áp lực bán nhiều lần thắng áp lực mua, chặn các nhịp tăng. Phá vỡ lên trên kháng cự biến nó thành hỗ trợ — sự đảo vai trò chính là tín hiệu.",
          },
        },
        {
          type: "definition",
          term: { en: "Risk-Reward (RR)", vi: "Lời/rủi ro (RR)" },
          body: {
            en: "The ratio between planned profit and planned loss on a trade. RR 1:2 with a 40% win rate yields positive expectancy; know your RR before entry, not after.",
            vi: "Tỷ lệ giữa lợi nhuận dự kiến và khoản lỗ dự kiến của một lệnh. RR 1:2 với tỷ lệ thắng 40% cho kỳ vọng dương; hãy biết RR trước khi vào lệnh, không phải sau đó.",
          },
        },
        {
          type: "definition",
          term: { en: "Safe Haven", vi: "Tài sản trú ẩn (Safe haven)" },
          body: {
            en: "Currencies and assets that attract capital in times of crisis — typically USD, JPY, CHF and gold. Safe-haven flows strengthen these currencies when risk appetite collapses.",
            vi: "Đồng tiền và tài sản hút vốn trong thời kỳ khủng hoảng — điển hình là USD, JPY, CHF và vàng. Dòng tiền trú ẩn làm mạnh các đồng tiền này khi khẩu vị rủi ro sụp đổ.",
          },
        },
        {
          type: "definition",
          term: { en: "Slippage", vi: "Trượt giá (Slippage)" },
          body: {
            en: "The difference between the requested price and the actual fill price. Common during news and low liquidity; a stop-loss can fill several pips worse than the level set. Account for it in risk math.",
            vi: "Chênh lệch giữa giá yêu cầu và giá khớp thực tế. Thường gặp khi có tin và thanh khoản thấp; stop-loss có thể khớp tệ hơn mức đặt vài pip. Hãy tính nó vào bài toán rủi ro.",
          },
        },
        {
          type: "definition",
          term: { en: "Spread", vi: "Spread" },
          body: {
            en: "The gap between bid and ask — the broker's built-in fee. Tight on majors, 0–2 pips, wide on exotics, tens of pips. The market must move the spread in your favor before you break even.",
            vi: "Khoảng cách giữa bid và ask — phí ngầm của sàn. Mỏng trên cặp chính, 0–2 pip, rộng trên cặp ngoại lai, hàng chục pip. Giá phải đi có lợi bằng đúng spread bạn mới hòa vốn.",
          },
        },
        {
          type: "definition",
          term: { en: "Stop Loss", vi: "Cắt lỗ (Stop loss)" },
          body: {
            en: "A protective order closing a position at a predefined loss level. It is the price where your analysis is wrong; removing or moving it converts a planned small loss into an unplanned large one.",
            vi: "Lệnh bảo vệ đóng vị thế tại mức lỗ đã định. Đó là mức giá mà phân tích của bạn đã sai; gỡ hoặc dời nó biến khoản lỗ nhỏ có kế hoạch thành khoản lỗ lớn không kế hoạch.",
          },
        },
        {
          type: "definition",
          term: { en: "Support", vi: "Hỗ trợ (Support)" },
          body: {
            en: "A price level where buying pressure has repeatedly overcome selling, stopping declines. A break below support turns it into resistance.",
            vi: "Mức giá nơi áp lực mua nhiều lần thắng áp lực bán, chặn các nhịp giảm. Phá vỡ xuống dưới hỗ trợ biến nó thành kháng cự.",
          },
        },
        {
          type: "definition",
          term: { en: "Take Profit", vi: "Chốt lời (Take profit)" },
          body: {
            en: "A pending order closing a position at a predefined profit level. Setting a take-profit forces you to define the target before entry and protects gains from greed.",
            vi: "Lệnh chờ đóng vị thế tại mức lời đã định. Đặt take-profit buộc bạn xác định mục tiêu trước khi vào lệnh và bảo vệ lợi nhuận khỏi lòng tham.",
          },
        },
        {
          type: "definition",
          term: { en: "Trailing Stop", vi: "Stop bám đuổi (Trailing stop)" },
          body: {
            en: "A stop-loss that follows price in your favor, locking in profit as the move extends. It lets winners run while guaranteeing a minimum outcome; widen it with structure, not with fear.",
            vi: "Stop-loss di chuyển theo giá có lợi, khóa lợi nhuận khi biến động kéo dài. Nó để lệnh thắng chạy trong khi đảm bảo một kết cục tối thiểu; hãy nới theo cấu trúc, không phải theo sợ hãi.",
          },
        },
        {
          type: "definition",
          term: { en: "Trendline", vi: "Đường xu hướng (Trendline)" },
          body: {
            en: "A straight line connecting successive swing highs or lows, visualizing the trend's slope. A break of the trendline is an early warning of trend change — the more touches, the more valid the line.",
            vi: "Đường thẳng nối các đỉnh hoặc đáy liên tiếp, trực quan hóa độ dốc của xu hướng. Phá vỡ đường xu hướng là cảnh báo sớm đảo chiều — càng nhiều lần chạm, đường càng có giá trị.",
          },
        },
      ],
    },
    {
      id: "u-z",
      title: { en: "U–Z", vi: "U–Z" },
      lead: {
        en: "Volatility, volume and the metrics that separate luck from skill.",
        vi: "Biến động, khối lượng và những thước đo phân biệt may mắn với kỹ năng.",
      },
      blocks: [
        {
          type: "definition",
          term: { en: "Unrealized P/L", vi: "Lời lỗ thả nổi (Unrealized P/L)" },
          body: {
            en: "The floating profit or loss of open positions, reflected in equity. It becomes realized only when the position closes — a losing trade on paper is not a loss yet, but it is not a win either.",
            vi: "Lời lỗ thả nổi của các vị thế đang mở, phản ánh vào equity. Nó chỉ thành hiện thực khi vị thế đóng — lệnh đang lỗ trên giấy chưa phải khoản lỗ, nhưng cũng chưa phải khoản lời.",
          },
        },
        {
          type: "definition",
          term: { en: "Volatility", vi: "Biến động (Volatility)" },
          body: {
            en: "The magnitude and speed of price fluctuations. High volatility offers opportunity and risk: wider moves, wider spreads, bigger stop-outs. Strategies must match the volatility regime they trade.",
            vi: "Độ lớn và tốc độ dao động giá. Biến động cao mang cơ hội lẫn rủi ro: biên độ rộng, spread rộng, stop bị quét sâu hơn. Chiến lược phải khớp với chế độ biến động mà nó giao dịch.",
          },
        },
        {
          type: "definition",
          term: { en: "Volume", vi: "Khối lượng (Volume)" },
          body: {
            en: "The number of contracts traded. In forex, true volume is hidden because the market is OTC, so traders use tick volume as a proxy. Volume confirms breakouts: a breakout on rising volume is more credible.",
            vi: "Số hợp đồng được giao dịch. Trong forex, khối lượng thật bị ẩn vì thị trường là OTC, nên trader dùng tick volume làm đại diện. Khối lượng xác nhận phá vỡ: cú phá vỡ kèm khối lượng tăng đáng tin hơn.",
          },
        },
        {
          type: "definition",
          term: { en: "VWAP", vi: "VWAP" },
          body: {
            en: "Volume-Weighted Average Price: the average price weighted by volume over a period. Institutions use it as a fair-value anchor; price extremes from VWAP often revert.",
            vi: "Giá trung bình có trọng số khối lượng trong một chu kỳ. Tổ chức dùng nó làm mốc giá trị hợp lý; giá lệch xa VWAP thường có xu hướng quay về.",
          },
        },
        {
          type: "definition",
          term: { en: "Whipsaw", vi: "Whipsaw" },
          body: {
            en: "A false breakout or rapid reversal that triggers a trade and immediately stops it out. Common in low-liquidity or news-adjacent periods; the cost of entering without waiting for confirmation.",
            vi: "Cú phá vỡ giả hoặc đảo chiều nhanh khiến lệnh vừa kích hoạt đã bị stop ngay. Thường gặp ở giai đoạn thanh khoản thấp hoặc cận tin tức; là cái giá của việc vào lệnh không chờ xác nhận.",
          },
        },
        {
          type: "definition",
          term: { en: "Wick", vi: "Bóng nến (Wick)" },
          body: {
            en: "The thin line above or below a candle's body, showing the high and low of the period. Long wicks show rejected prices — the zone where buyers or sellers pushed and lost.",
            vi: "Đường mảnh trên hoặc dưới thân nến, thể hiện giá cao và thấp của chu kỳ. Bóng dài cho thấy giá bị từ chối — vùng nơi bên mua hoặc bên bán đẩy giá rồi thất bại.",
          },
        },
        {
          type: "definition",
          term: { en: "Win Rate", vi: "Tỷ lệ thắng (Win rate)" },
          body: {
            en: "The percentage of trades that end in profit. Win rate alone is meaningless: a 90% win rate with RR 1:5 loses money. Always read win rate together with average win, average loss and expectancy.",
            vi: "Phần trăm số lệnh kết thúc có lời. Tỷ lệ thắng đơn lẻ vô nghĩa: thắng 90% với RR 1:5 vẫn thua tiền. Luôn đọc tỷ lệ thắng cùng lời trung bình, lỗ trung bình và kỳ vọng.",
          },
        },
        {
          type: "definition",
          term: { en: "Yield", vi: "Lợi suất (Yield)" },
          body: {
            en: "The income return of an instrument — for currencies, the interest differential between the two sides of a pair. High-yield currencies attract carry flows; yield shifts, meaning rate changes, move exchange rates.",
            vi: "Thu nhập sinh lời của một công cụ — với tiền tệ, là chênh lệch lãi suất giữa hai vế của cặp tiền. Đồng tiền lợi suất cao hút dòng carry; thay đổi lãi suất làm dịch chuyển tỷ giá.",
          },
        },
        {
          type: "definition",
          term: { en: "Zone", vi: "Vùng (Zone)" },
          body: {
            en: "A price area rather than a single line — support, resistance, order blocks and fair value gaps are zones. Zones are more robust than exact levels because the market respects areas, not decimal points.",
            vi: "Một vùng giá thay vì một đường đơn lẻ — hỗ trợ, kháng cự, order block và fair value gap đều là vùng. Vùng bền vững hơn mức chính xác vì thị trường tôn trọng khu vực, không phải chữ số thập phân.",
          },
        },
      ],
    },
  ],
};
