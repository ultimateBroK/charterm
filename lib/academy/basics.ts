import type { Chapter } from "./types";

/**
 * Chương 1 — Khái niệm cơ bản về thị trường ngoại hối.
 * Bài giảng dài: mỗi khái niệm đi kèm định nghĩa, ví dụ, công thức (nếu có)
 * và lưu ý thực chiến.
 */
export const basicsChapter: Chapter = {
  slug: "basics",
  icon: "layers",
  title: { en: "Trading Fundamentals", vi: "Khái niệm cơ bản" },
  tagline: {
    en: "What the forex market is, how prices are quoted, and the vocabulary every trader must master before placing a single order.",
    vi: "Thị trường ngoại hối là gì, giá được niêm yết ra sao, và vốn từ vựng bắt buộc phải nắm trước khi đặt lệnh đầu tiên.",
  },
  sections: [
    {
      id: "fx-la-gi",
      title: { en: "What is Forex?", vi: "Thị trường ngoại hối là gì" },
      lead: {
        en: "The foreign exchange market (forex, FX) is the largest financial market in the world, where currencies are traded in pairs.",
        vi: "Thị trường ngoại hối (forex, FX) là thị trường tài chính lớn nhất thế giới, nơi các đồng tiền được giao dịch theo cặp.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Forex is where one currency is exchanged for another. Unlike a stock exchange, there is no central building: trading happens over-the-counter (OTC) through a global network of banks, brokers, funds and individuals, 24 hours a day on weekdays.\n\nEvery trade is a simultaneous purchase of one currency and sale of another. When you buy EURUSD, you buy euros and sell US dollars at the same time. This pair structure is why prices always come in pairs — there is no single \"price of a currency\", only a rate between two of them.\n\nThe market turnover exceeds $7.5 trillion per day (BIS 2022), far larger than equities or bonds combined. Because volume is enormous, major currency pairs have very tight spreads and are hard to manipulate over the long run.",
            vi: "Forex là nơi một đồng tiền được đổi lấy một đồng tiền khác. Khác với sàn chứng khoán, không có một tòa nhà trung tâm: giao dịch diễn ra theo hình thức phi tập trung (OTC) qua mạng lưới toàn cầu gồm ngân hàng, sàn môi giới, quỹ và cá nhân, 24 giờ mỗi ngày trong tuần.\n\nMỗi giao dịch đồng thời là mua một đồng tiền và bán một đồng tiền khác. Khi bạn mua EURUSD, bạn đang mua euro và bán đô la Mỹ cùng lúc. Cấu trúc cặp tiền này giải thích vì sao giá luôn đi theo cặp — không có khái niệm \"giá của một đồng tiền\", chỉ có tỷ giá giữa hai đồng tiền.\n\nKhối lượng giao dịch vượt 7,5 nghìn tỷ USD mỗi ngày (BIS 2022), lớn hơn nhiều so với cổ phiếu và trái phiếu cộng lại. Vì thanh khoản khổng lồ, các cặp tiền chính có spread rất mỏng và khó bị thao túng trong dài hạn.",
          },
        },
        {
          type: "definition",
          term: { en: "OTC (Over The Counter)", vi: "OTC (phi tập trung)" },
          body: {
            en: "Trades are negotiated directly between parties through a network of dealers, not on a centralized exchange with a single order book.",
            vi: "Các giao dịch được thỏa thuận trực tiếp giữa các bên qua mạng lưới nhà tạo lập thị trường, không qua một sàn tập trung với sổ lệnh duy nhất.",
          },
        },
        {
          type: "list",
          ordered: true,
          items: [
            {
              en: "Banks and central banks — the interbank market where rates are set",
              vi: "Ngân hàng và ngân hàng trung ương — thị trường liên ngân hàng nơi tỷ giá được định hình",
            },
            {
              en: "Institutional funds — hedge funds, pension funds, asset managers",
              vi: "Quỹ tổ chức — quỹ đầu cơ, quỹ hưu trí, công ty quản lý tài sản",
            },
            {
              en: "Corporations — importers/exporters hedging currency risk",
              vi: "Doanh nghiệp — nhà nhập khẩu/xuất khẩu phòng hộ rủi ro tỷ giá",
            },
            {
              en: "Retail traders — individuals trading through brokers",
              vi: "Nhà giao dịch cá nhân — giao dịch qua sàn môi giới",
            },
          ],
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Why learn the market structure?", vi: "Vì sao cần hiểu cấu trúc thị trường?" },
          body: {
            en: "Retail traders are the smallest participant by volume but the most visible in news. Understanding who moves the price — especially banks and algorithms during key sessions — helps you read liquidity and avoid fighting the big flows.",
            vi: "Nhà giao dịch cá nhân là nhóm nhỏ nhất về khối lượng nhưng lại nổi bật nhất trên tin tức. Hiểu ai đang dịch chuyển giá — đặc biệt là ngân hàng và thuật toán trong các phiên quan trọng — giúp bạn đọc thanh khoản và tránh đi ngược dòng tiền lớn.",
          },
        },
      ],
    },
    {
      id: "cap-tien",
      title: { en: "Currency Pairs", vi: "Cặp tiền tệ" },
      lead: {
        en: "Currencies trade in pairs; the first is the base, the second is the quote. The rate tells you how much of the quote currency one unit of the base costs.",
        vi: "Tiền tệ giao dịch theo cặp; đồng đứng trước là đồng yết giá (base), đồng đứng sau là đồng định giá (quote). Tỷ giá cho biết một đơn vị đồng base trị giá bao nhiêu đồng quote.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "In EURUSD = 1.0850, EUR is the base and USD is the quote. The rate means 1 euro buys 1.0850 US dollars. If the rate rises, the base currency is strengthening relative to the quote; if it falls, the base is weakening.\n\nPairs are grouped by liquidity: majors (EURUSD, USDJPY, GBPUSD, USDCHF — always involving the US dollar), crosses (no USD, e.g. EURGBP, AUDJPY), and exotics (a major paired with a smaller economy's currency, e.g. USDTRY, USDZAR). Exotics have wider spreads and thinner liquidity — attractive leverage-wise but expensive to trade frequently.",
            vi: "Trong EURUSD = 1,0850, EUR là đồng base và USD là đồng quote. Tỷ giá nghĩa là 1 euro mua được 1,0850 đô la Mỹ. Nếu tỷ giá tăng, đồng base đang mạnh lên so với đồng quote; nếu giảm, đồng base đang yếu đi.\n\nCác cặp tiền được phân nhóm theo thanh khoản: cặp chính (majors: EURUSD, USDJPY, GBPUSD, USDCHF — luôn có đô la Mỹ), cặp chéo (crosses: không có USD, ví dụ EURGBP, AUDJPY), và cặp ngoại lai (exotics: một cặp chính ghép với đồng tiền nền kinh tế nhỏ, ví dụ USDTRY, USDZAR). Cặp ngoại lai có spread rộng và thanh khoản mỏng hơn — hấp dẫn về đòn bẩy nhưng tốn kém khi giao dịch thường xuyên.",
          },
        },
        {
          type: "table",
          caption: { en: "Major pairs and their nicknames", vi: "Các cặp chính và biệt danh" },
          headers: [
            { en: "Pair", vi: "Cặp" },
            { en: "Nickname", vi: "Biệt danh" },
            { en: "Note", vi: "Ghi chú" },
          ],
          rows: [
            [
              { en: "EURUSD", vi: "EURUSD" },
              { en: "Fiber", vi: "Fiber" },
              { en: "Most liquid pair, tightest spread", vi: "Cặp thanh khoản cao nhất, spread mỏng nhất" },
            ],
            [
              { en: "USDJPY", vi: "USDJPY" },
              { en: "Ninja", vi: "Ninja" },
              { en: "Sensitive to US/Japan rate differentials", vi: "Nhạy với chênh lệch lãi suất Mỹ/Nhật" },
            ],
            [
              { en: "GBPUSD", vi: "GBPUSD" },
              { en: "Cable", vi: "Cable" },
              { en: "Named after the transatlantic cable", vi: "Đặt tên theo dây cáp xuyên Đại Tây Dương" },
            ],
            [
              { en: "USDCHF", vi: "USDCHF" },
              { en: "Swissy", vi: "Swissy" },
              { en: "Safe-haven flows", vi: "Dòng tiền trú ẩn an toàn" },
            ],
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Spread widens on exotics", vi: "Spread của cặp ngoại lai rất rộng" },
          body: {
            en: "A wide spread is a hidden cost: on USDTRY the bid-ask gap can be 10–50 pips, meaning the market must move that far just for you to break even. Beginners should start on EURUSD/USDJPY.",
            vi: "Spread rộng là chi phí ngầm: trên USDTRY, khoảng cách bid-ask có thể 10–50 pip, nghĩa là giá phải đi xa như vậy bạn mới hòa vốn. Người mới nên bắt đầu với EURUSD/USDJPY.",
          },
        },
      ],
    },
    {
      id: "pip-lot",
      title: { en: "Pip, Lot and Spread", vi: "Pip, Lot và Spread" },
      lead: {
        en: "Pip is the unit of price movement, lot is the unit of trade size, and spread is the broker's fee built into the price.",
        vi: "Pip là đơn vị đo biến động giá, lot là đơn vị khối lượng lệnh, và spread là phí môi giới nằm ngay trong giá.",
      },
      blocks: [
        {
          type: "definition",
          term: { en: "Pip", vi: "Pip" },
          body: {
            en: "Price Interest Point — usually the 4th decimal (0.0001) for most pairs and the 2nd decimal (0.01) for JPY pairs. Some brokers quote a 5th digit (pipette) for finer pricing.",
            vi: "Price Interest Point — thường là số thập phân thứ 4 (0,0001) với đa số cặp và số thập phân thứ 2 (0,01) với cặp JPY. Một số sàn niêm yết chữ số thứ 5 (pipette) để định giá mịn hơn.",
          },
        },
        {
          type: "definition",
          term: { en: "Lot", vi: "Lot" },
          body: {
            en: "Standard unit of trade size. 1 standard lot = 100,000 units of the base currency; 1 mini lot = 10,000; 1 micro lot = 1,000. Pip value scales with lot size.",
            vi: "Đơn vị khối lượng giao dịch chuẩn. 1 lot chuẩn = 100.000 đơn vị đồng base; 1 mini lot = 10.000; 1 micro lot = 1.000. Giá trị mỗi pip tỷ lệ với khối lượng lệnh.",
          },
        },
        {
          type: "formula",
          label: { en: "Pip value (USD-quoted pair, 1 standard lot)", vi: "Giá trị pip (cặp yết bằng USD, 1 lot chuẩn)" },
          body: "pip value = lot size × pip = 100,000 × 0.0001 = $10 per pip",
        },
        {
          type: "prose",
          body: {
            en: "Spread is the difference between the ask (buy) and bid (sell) price. If EURUSD bids 1.0850 and asks 1.0852, the spread is 2 pips — the market must move 2 pips in your favor before a round trip breaks even. Brokers offer fixed or floating spreads; floating spreads widen during news and thin liquidity.",
            vi: "Spread là chênh lệch giữa giá ask (mua) và bid (bán). Nếu EURUSD có bid 1,0850 và ask 1,0852, spread là 2 pip — giá phải đi có lợi 2 pip thì một vòng mua-bán mới hòa vốn. Sàn có spread cố định hoặc thả nổi; spread thả nổi nới rộng khi có tin và thanh khoản mỏng.",
          },
        },
        {
          type: "table",
          caption: { en: "Position size → pip value (EURUSD)", vi: "Khối lượng lệnh → giá trị pip (EURUSD)" },
          headers: [
            { en: "Size", vi: "Khối lượng" },
            { en: "Units", vi: "Đơn vị" },
            { en: "Value per pip", vi: "Giá trị mỗi pip" },
          ],
          rows: [
            [
              { en: "1.0 lot", vi: "1.0 lot" },
              { en: "100,000", vi: "100.000" },
              { en: "$10", vi: "$10" },
            ],
            [
              { en: "0.1 lot", vi: "0.1 lot" },
              { en: "10,000", vi: "10.000" },
              { en: "$1", vi: "$1" },
            ],
            [
              { en: "0.01 lot", vi: "0.01 lot" },
              { en: "1,000", vi: "1.000" },
              { en: "$0.10", vi: "$0,10" },
            ],
          ],
        },
        {
          type: "tip",
          tone: "success",
          title: { en: "Position sizing in pips first", vi: "Tính khối lượng theo pip trước" },
          body: {
            en: "Decide your risk per trade (e.g. 1% of account), divide by the stop-loss distance in pips, then size the lot so one pip equals the right dollar amount. Never pick a lot size first and let it dictate your stop.",
            vi: "Quyết định rủi ro mỗi lệnh (ví dụ 1% tài khoản), chia cho khoảng cách stop-loss tính bằng pip, rồi chọn khối lượng sao cho mỗi pip đúng bằng số tiền đó. Đừng bao giờ chọn khối lượng trước rồi để nó quyết định vị trí cắt lỗ.",
          },
        },
      ],
    },
    {
      id: "leverage-margin",
      title: { en: "Leverage and Margin", vi: "Đòn bẩy và ký quỹ" },
      lead: {
        en: "Leverage lets you control a large position with a small deposit; margin is the collateral that position consumes.",
        vi: "Đòn bẩy cho phép kiểm soát vị thế lớn bằng số vốn nhỏ; ký quỹ là tài sản thế chấp mà vị thế đó tiêu tốn.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "A 1:100 leverage means a $1,000 margin controls a $100,000 position. Leverage multiplies both profit and loss: a 1% adverse move wipes 100% of the margin. Brokers advertise leverage up to 1:2000, but using maximum leverage on every trade is the fastest way to lose an account.\n\nMargin is not a fee — it is collateral locked while the position is open. Free margin is the difference between equity and used margin; if the market moves against you and equity falls below the margin level, the broker issues a margin call and eventually liquidates positions automatically.",
            vi: "Đòn bẩy 1:100 nghĩa là ký quỹ $1.000 kiểm soát vị thế $100.000. Đòn bẩy nhân đôi cả lời lẫn lỗ: giá đi ngược 1% là mất 100% số ký quỹ. Sàn quảng cáo đòn bẩy lên tới 1:2000, nhưng dùng đòn bẩy tối đa cho mọi lệnh là cách nhanh nhất để cháy tài khoản.\n\nKý quỹ không phải phí — nó là tài sản thế chấp bị khóa khi lệnh còn mở. Free margin là chênh lệch giữa equity và ký quỹ đã dùng; nếu giá đi ngược và equity tụt dưới mức ký quỹ yêu cầu, sàn sẽ gọi ký quỹ (margin call) và cuối cùng tự động thanh lý vị thế.",
          },
        },
        {
          type: "formula",
          label: { en: "Margin required", vi: "Ký quỹ yêu cầu" },
          body: "margin = position size ÷ leverage\n= (lot × contract size) ÷ leverage",
        },
        {
          type: "definition",
          term: { en: "Margin call / Stop out", vi: "Gọi ký quỹ / Stop out" },
          body: {
            en: "Margin call warns that equity is near the required level; stop out is the broker force-closing your positions when the margin level (equity ÷ used margin) drops below the threshold (often 50–100%).",
            vi: "Margin call cảnh báo equity đang tiến gần mức yêu cầu; stop out là khi sàn cưỡng chế đóng lệnh vì mức ký quỹ (equity ÷ ký quỹ đã dùng) tụt dưới ngưỡng (thường 50–100%).",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "Leverage is a risk multiplier, not free capital", vi: "Đòn bẩy là cấp số nhân rủi ro, không phải vốn miễn phí" },
          body: {
            en: "The same leverage that turns 1% into a big win turns 1% into a blown account. Most professionals risk 0.5–2% per trade; with 1:100 leverage, a 2% risk means using only a tiny fraction of available buying power.",
            vi: "Đòn bẩy biến 1% thành thắng lớn bao nhiêu thì cũng biến 1% thành mất sạch bấy nhiêu. Hầu hết chuyên gia chỉ rủi ro 0,5–2% mỗi lệnh; với đòn bẩy 1:100, rủi ro 2% nghĩa là chỉ dùng một phần rất nhỏ sức mua sẵn có.",
          },
        },
      ],
    },
    {
      id: "loai-lenh",
      title: { en: "Order Types", vi: "Các loại lệnh" },
      lead: {
        en: "Market, limit, stop and stop-limit orders are the four building blocks of any trade plan.",
        vi: "Lệnh thị trường, lệnh giới hạn, lệnh dừng và lệnh dừng-giới hạn là bốn khối cơ bản của mọi kế hoạch giao dịch.",
      },
      blocks: [
        {
          type: "table",
          caption: { en: "Order types at a glance", vi: "Các loại lệnh tóm tắt" },
          headers: [
            { en: "Type", vi: "Loại" },
            { en: "Execution", vi: "Khớp lệnh" },
            { en: "Use case", vi: "Trường hợp dùng" },
          ],
          rows: [
            [
              { en: "Market", vi: "Thị trường (Market)" },
              { en: "Immediate at current price", vi: "Tức thì theo giá hiện tại" },
              { en: "Entering/exiting now, high confidence", vi: "Vào/thoát ngay khi tín hiệu rõ" },
            ],
            [
              { en: "Buy Limit", vi: "Mua giới hạn (Buy Limit)" },
              { en: "Below current price", vi: "Dưới giá hiện tại" },
              { en: "Buy the dip at a predefined level", vi: "Mua tại vùng giá đã định" },
            ],
            [
              { en: "Sell Limit", vi: "Bán giới hạn (Sell Limit)" },
              { en: "Above current price", vi: "Trên giá hiện tại" },
              { en: "Sell into strength at a level", vi: "Bán tại vùng giá mục tiêu" },
            ],
            [
              { en: "Buy Stop", vi: "Mua dừng (Buy Stop)" },
              { en: "Above current price", vi: "Trên giá hiện tại" },
              { en: "Breakout entry", vi: "Vào lệnh khi phá vỡ" },
            ],
            [
              { en: "Sell Stop", vi: "Bán dừng (Sell Stop)" },
              { en: "Below current price", vi: "Dưới giá hiện tại" },
              { en: "Breakdown entry", vi: "Vào lệnh khi thủng ngưỡng" },
            ],
          ],
        },
        {
          type: "prose",
          body: {
            en: "A stop-loss and take-profit are not entry orders — they are protective orders attached to an open position. The stop-loss limits loss at a price you define; the take-profit locks in profit. A trailing stop follows the price in your favor and protects gains when it reverses.\n\nExecution quality matters: during fast news moves, a market order can slip far from the quoted price, and a stop-loss can fill worse than the level set (slippage). Always account for slippage in your risk math.",
            vi: "Stop-loss và take-profit không phải lệnh vào — chúng là lệnh bảo vệ gắn với vị thế đang mở. Stop-loss giới hạn thua lỗ tại mức giá bạn đặt; take-profit chốt lời. Trailing stop di chuyển theo giá có lợi và bảo vệ lợi nhuận khi giá đảo chiều.\n\nChất lượng khớp lệnh quan trọng: khi tin nóng, lệnh market có thể trượt giá xa so với giá niêm yết, và stop-loss có thể khớp tệ hơn mức đặt (slippage). Luôn tính slippage vào bài toán rủi ro.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Pending orders need a plan, not hope", vi: "Lệnh chờ cần kế hoạch, không phải hy vọng" },
          body: {
            en: "A stop order is only as good as the level it sits at. Place stops at structural levels (previous highs/lows, support/resistance), not at round numbers picked at random — otherwise you are donating premium to the market.",
            vi: "Lệnh dừng chỉ tốt khi mức giá đặt có ý nghĩa. Đặt stop ở các mức cấu trúc (đỉnh/đáy trước, kháng cự/hỗ trợ), không phải số tròn chọn ngẫu nhiên — nếu không bạn đang tặng tiền cho thị trường.",
          },
        },
      ],
    },
    {
      id: "phien-giao-dich",
      title: { en: "Trading Sessions", vi: "Phiên giao dịch" },
      lead: {
        en: "Forex runs 24/5 across four overlapping sessions; volatility and liquidity shift with each one.",
        vi: "Forex hoạt động 24/5 qua bốn phiên gối nhau; biến động và thanh khoản thay đổi theo từng phiên.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The trading week opens Monday morning in Sydney and closes Friday evening in New York. The four sessions — Sydney, Tokyo, London, New York — overlap at certain hours, and the London–New York overlap is the most liquid window of the day.\n\nVolatility is not uniform: Tokyo is quiet for most pairs except JPY crosses; London brings the morning surge; New York adds USD-driven moves and reacts to US data. Knowing the session helps you pick the right pairs and avoid chop during low-liquidity hours.",
            vi: "Tuần giao dịch mở cửa sáng thứ Hai ở Sydney và đóng cửa tối thứ Sáu ở New York. Bốn phiên — Sydney, Tokyo, London, New York — gối nhau ở một số giờ, và vùng giao nhau London–New York là khung giờ thanh khoản nhất trong ngày.\n\nBiến động không đồng đều: Tokyo yên ắng với đa số cặp trừ các cặp chéo JPY; London mang đợt sóng buổi sáng; New York thêm các biến động do USD và phản ứng với dữ liệu Mỹ. Hiểu phiên giúp bạn chọn đúng cặp tiền và tránh lình xình khi thanh khoản thấp.",
          },
        },
        {
          type: "table",
          caption: { en: "Session times (UTC, winter)", vi: "Giờ các phiên (UTC, mùa đông)" },
          headers: [
            { en: "Session", vi: "Phiên" },
            { en: "Hours (UTC)", vi: "Giờ (UTC)" },
            { en: "Best pairs", vi: "Cặp tiêu biểu" },
          ],
          rows: [
            [
              { en: "Sydney", vi: "Sydney" },
              { en: "21:00 – 06:00", vi: "21:00 – 06:00" },
              { en: "AUD, NZD", vi: "AUD, NZD" },
            ],
            [
              { en: "Tokyo", vi: "Tokyo" },
              { en: "00:00 – 09:00", vi: "00:00 – 09:00" },
              { en: "JPY crosses", vi: "Cặp chéo JPY" },
            ],
            [
              { en: "London", vi: "London" },
              { en: "08:00 – 17:00", vi: "08:00 – 17:00" },
              { en: "EUR, GBP", vi: "EUR, GBP" },
            ],
            [
              { en: "New York", vi: "New York" },
              { en: "13:00 – 22:00", vi: "13:00 – 22:00" },
              { en: "USD pairs", vi: "Cặp USD" },
            ],
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "The weekend gap", vi: "Khoảng trống cuối tuần" },
          body: {
            en: "Markets close Friday ~22:00 UTC and reopen Sunday ~21:00 UTC. Positions held across the weekend carry gap risk — news can open Monday's price far from Friday's close. Position sizing and stop placement must account for it.",
            vi: "Thị trường đóng cửa thứ Sáu ~22:00 UTC và mở lại Chủ nhật ~21:00 UTC. Vị thế giữ qua cuối tuần mang rủi ro gap — tin tức có thể mở giá thứ Hai cách xa giá đóng cửa thứ Sáu. Khối lượng lệnh và vị trí stop phải tính đến điều này.",
          },
        },
      ],
    },
    {
      id: "bieu-do-timeframe",
      title: { en: "Charts and Timeframes", vi: "Biểu đồ và khung thời gian" },
      lead: {
        en: "Price is the only true data; charts are how we organize it. Every timeframe tells a different story.",
        vi: "Giá là dữ liệu thật duy nhất; biểu đồ là cách chúng ta sắp xếp nó. Mỗi khung thời gian kể một câu chuyện khác nhau.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The three chart styles are line, bar and candlestick. Line charts connect closes — best for a quick trend read. Bar charts add high/low. Candlesticks, covered in depth later, encode open, high, low and close in a single shape and are the standard for analysis.\n\nTimeframes range from M1 (1 minute) to MN (monthly). Higher timeframes (H4, D1, W1) show the dominant trend and structural levels; lower timeframes (M5, M15, H1) show entries within that trend. The pro habit is to analyze top-down: define the bias on D1/H4, then drop to H1/M15 for execution.",
            vi: "Ba kiểu biểu đồ là đường (line), thanh (bar) và nến (candlestick). Biểu đồ đường nối các giá đóng cửa — tốt để đọc xu hướng nhanh. Biểu đồ thanh thêm giá cao/thấp. Nến Nhật, sẽ được trình bày sâu ở chương sau, mã hóa mở, cao, thấp, đóng trong một hình dạng duy nhất và là chuẩn cho phân tích.\n\nKhung thời gian từ M1 (1 phút) đến MN (tháng). Khung lớn (H4, D1, W1) thể hiện xu hướng chủ đạo và các mức cấu trúc; khung nhỏ (M5, M15, H1) cho điểm vào trong xu hướng đó. Thói quen chuyên nghiệp là phân tích từ trên xuống: xác định xu hướng trên D1/H4, rồi xuống H1/M15 để khớp lệnh.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "M1–M15: scalping and precise entries; high noise, tight spreads needed",
              vi: "M1–M15: scalping và điểm vào chính xác; nhiễu cao, cần spread mỏng",
            },
            {
              en: "H1–H4: swing trading; the sweet spot for most discretionary traders",
              vi: "H1–H4: giao dịch swing; điểm cân bằng cho hầu hết trader chủ động",
            },
            {
              en: "D1–W1: position trading; clean structure, slow but durable moves",
              vi: "D1–W1: giao dịch vị thế; cấu trúc sạch, biến động chậm nhưng bền",
            },
          ],
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "One timeframe is never enough", vi: "Một khung thời gian không bao giờ đủ" },
          body: {
            en: "A long entry on M15 that fights the D1 downtrend is statistically weaker than one aligned with it. Always know which timeframe is in control before you trade the one in front of you.",
            vi: "Lệnh mua trên M15 ngược xu hướng giảm D1 thống kê yếu hơn hẳn lệnh cùng chiều. Luôn xác định khung nào đang kiểm soát trước khi giao dịch trên khung trước mắt.",
          },
        },
      ],
    },
  ],
};
