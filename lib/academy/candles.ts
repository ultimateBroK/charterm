import type { Chapter } from "./types";

/**
 * Chương 3 — Đọc nến.
 * Bài giảng dài: cấu tạo nến, nến đơn/nến đôi/nến ba báo đảo chiều,
 * đọc nến theo bối cảnh, và giới hạn trung thực của nến.
 * Mọi chuỗi đều là Localized { en, vi }.
 */
export const candlesChapter: Chapter = {
  slug: "candles",
  icon: "candlestick",
  title: { en: "Candlestick Reading", vi: "Đọc nến" },
  tagline: {
    en: "How to read the open, high, low and close of every bar — and how single, double and triple candles reveal the battle between buyers and sellers.",
    vi: "Cách đọc mở, cao, thấp, đóng của từng cây nến — và cách nến đơn, nến đôi, nến ba hé lộ cuộc chiến giữa bên mua và bên bán.",
  },
  sections: [
    {
      id: "cau-tao-nen",
      title: { en: "Anatomy of a Candle", vi: "Cấu tạo nến" },
      lead: {
        en: "Every candlestick compresses four prices — open, high, low, close — into one shape that tells you who won the bar.",
        vi: "Mỗi cây nến nén bốn mức giá — mở, cao, thấp, đóng — vào một hình dạng duy nhất cho biết ai thắng trong nến đó.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The body spans open to close: a green (or white) body means close above open — buyers won the bar; a red (or black) body means close below open — sellers won. The wicks (shadows) record the high and low — the extremes where one side pushed and got rejected.\n\nA candle with a big body and tiny wicks shows conviction: one side dominated from start to finish. A candle with a tiny body and long wicks shows a fight: price traveled far in both directions and ended where it began. That difference — conviction versus indecision — is the foundation of every pattern in this chapter.",
            vi: "Thân nến nối từ giá mở đến giá đóng: thân xanh (hoặc trắng) nghĩa là đóng trên mở — bên mua thắng nến đó; thân đỏ (hoặc đen) nghĩa là đóng dưới mở — bên bán thắng. Râu nến (bóng nến) ghi lại giá cao và thấp — những điểm cực trị nơi một bên đẩy tới rồi bị từ chối.\n\nNến thân lớn, râu nhỏ thể hiện sự quả quyết: một bên thống trị từ đầu đến cuối. Nến thân nhỏ, râu dài thể hiện một trận chiến: giá đi xa cả hai hướng rồi kết thúc đúng nơi nó bắt đầu. Sự khác biệt đó — quả quyết đối lập do dự — là nền tảng của mọi mẫu hình trong chương này.",
          },
        },
        {
          type: "definition",
          term: { en: "Body", vi: "Thân nến" },
          body: {
            en: "The rectangle between open and close. Long body = strong conviction; short body = hesitation.",
            vi: "Hình chữ nhật giữa giá mở và giá đóng. Thân dài = niềm tin mạnh; thân ngắn = do dự.",
          },
        },
        {
          type: "definition",
          term: { en: "Wick (shadow)", vi: "Râu nến (bóng nến)" },
          body: {
            en: "The lines above and below the body marking the high and low. Long wicks show rejection — price was pushed there and thrown back.",
            vi: "Đường trên và dưới thân nến đánh dấu giá cao và thấp. Râu dài thể hiện sự từ chối — giá bị đẩy tới đó rồi bị ném trả lại.",
          },
        },
        {
          type: "candle",
          pattern: "marubozu",
          title: { en: "Marubozu", vi: "Marubozu (nến không râu)" },
          meaning: {
            en: "A candle with a full body and no (or tiny) wicks: one side controlled the whole bar from open to close.",
            vi: "Nến có thân đầy đặn, không hoặc gần như không có râu: một bên kiểm soát toàn bộ nến từ mở đến đóng.",
          },
          note: {
            en: "A bullish marubozu at support after a pullback shows aggressive buying; a bearish one at resistance warns of heavy selling. Size matters — a marubozu on a high timeframe carries more weight.",
            vi: "Marubozu tăng tại hỗ trợ sau nhịp điều chỉnh cho thấy lực mua mạnh; marubozu giảm tại kháng cự cảnh báo áp lực bán lớn. Kích thước quan trọng — marubozu trên khung lớn có trọng lượng hơn.",
          },
        },
        {
          type: "candle",
          pattern: "doji",
          title: { en: "Doji", vi: "Doji (nến chữ thập)" },
          meaning: {
            en: "Open and close nearly identical — the market ended exactly where it started after a full battle.",
            vi: "Giá mở và đóng gần như trùng nhau — thị trường kết thúc đúng nơi nó bắt đầu sau một trận chiến trọn vẹn.",
          },
          note: {
            en: "A doji after a long rally or sell-off signals exhaustion and possible reversal — but alone it is only hesitation. Wait for the next candle to pick a side.",
            vi: "Doji sau một nhịp tăng hoặc giảm dài báo hiệu sự cạn kiệt và khả năng đảo chiều — nhưng đứng một mình nó chỉ là do dự. Hãy đợi nến sau chọn phe.",
          },
        },
        {
          type: "candle",
          pattern: "spinning-top",
          title: { en: "Spinning Top", vi: "Spinning top (nến con quay)" },
          meaning: {
            en: "A small body with long wicks on both sides — heavy indecision, neither side could hold its ground.",
            vi: "Thân nhỏ với râu dài cả hai phía — do dự nặng nề, không bên nào giữ được thế trận.",
          },
          note: {
            en: "Common during consolidation; after a trend it hints the move is losing force. Combined with volume it can mark the moment control changes hands.",
            vi: "Xuất hiện nhiều trong giai đoạn tích lũy; sau một xu hướng nó gợi ý biến động đang mất sức. Kết hợp với khối lượng, nó có thể đánh dấu thời khắc đổi phe kiểm soát.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Colors vary by platform", vi: "Màu nến tùy nền tảng" },
          body: {
            en: "Green/white = bullish, red/black = bearish on most platforms — but some Asian platforms invert them. Set your chart so the colors match your instinct; what matters is close vs open, not the color itself.",
            vi: "Hầu hết nền tảng dùng xanh/trắng = tăng, đỏ/đen = giảm — nhưng một số nền tảng châu Á đảo ngược. Hãy cài biểu đồ cho màu khớp với phản xạ của bạn; điều quan trọng là đóng so với mở, không phải màu sắc.",
          },
        },
      ],
    },
    {
      id: "nen-1-nen-dao-chieu",
      title: { en: "Single-Candle Reversals", vi: "Nến đơn báo đảo chiều" },
      lead: {
        en: "One candle can warn of a turn — but only when it appears in the right place. Shape alone means nothing; shape plus position means everything.",
        vi: "Một cây nến có thể cảnh báo đảo chiều — nhưng chỉ khi nó xuất hiện đúng chỗ. Hình dạng đơn lẻ vô nghĩa; hình dạng cộng vị trí mới là tất cả.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Reversal candles share a signature: a long wick showing that one side pushed hard and got rejected. At the bottom of a downtrend that rejection belongs to sellers; at the top of an uptrend it belongs to buyers. The wick is the fossil of a failed attack.\n\nThe four patterns below are the same story twice: hammer and hanging man are literally the same shape — the trend before them decides which name (and which meaning) they get.",
            vi: "Nến đảo chiều có chung một dấu hiệu: râu dài cho thấy một bên đẩy mạnh rồi bị từ chối. Ở đáy của xu hướng giảm, sự từ chối đó thuộc về bên bán; ở đỉnh của xu hướng tăng, nó thuộc về bên mua. Râu nến là hóa thạch của một đợt tấn công thất bại.\n\nBốn mẫu hình dưới đây kể cùng một câu chuyện hai lần: hammer và hanging man thực chất là cùng một hình dạng — xu hướng phía trước quyết định chúng mang tên nào (và ý nghĩa nào).",
          },
        },
        {
          type: "candle",
          pattern: "hammer",
          title: { en: "Hammer", vi: "Hammer (nến búa)" },
          meaning: {
            en: "Small body at the top, long lower wick at least twice the body — sellers pushed down hard and buyers threw them back.",
            vi: "Thân nhỏ nằm trên, râu dưới dài ít nhất gấp đôi thân — bên bán đẩy xuống mạnh nhưng bên mua ném trả lại.",
          },
          note: {
            en: "Valid after a downtrend, ideally at support. The close should be in the upper half; a green hammer is stronger than a red one. Confirmation: the next candle closes above the hammer's body.",
            vi: "Chỉ có giá trị sau xu hướng giảm, lý tưởng tại hỗ trợ. Giá đóng nên nằm nửa trên; hammer xanh mạnh hơn hammer đỏ. Xác nhận: nến sau đóng trên thân hammer.",
          },
        },
        {
          type: "candle",
          pattern: "inverted-hammer",
          title: { en: "Inverted Hammer", vi: "Inverted hammer (nến búa ngược)" },
          meaning: {
            en: "Small body at the bottom, long upper wick — buyers tested higher ground and were pushed back, but the attempt itself is a first sign of life.",
            vi: "Thân nhỏ nằm dưới, râu trên dài — bên mua thử chinh phục vùng cao hơn và bị đẩy lui, nhưng chính nỗ lực đó là dấu hiệu sống đầu tiên.",
          },
          note: {
            en: "Appears after a downtrend; weaker than the hammer on its own because the close sits near the lows. Needs a strong bullish follow-through candle to mean anything.",
            vi: "Xuất hiện sau xu hướng giảm; yếu hơn hammer khi đứng một mình vì giá đóng gần đáy. Cần một nến tăng mạnh theo sau mới có ý nghĩa.",
          },
        },
        {
          type: "candle",
          pattern: "hanging-man",
          title: { en: "Hanging Man", vi: "Hanging man (nến người treo)" },
          meaning: {
            en: "Identical to the hammer — long lower wick, small body — but at the top of an uptrend it warns that sellers are starting to win the lows.",
            vi: "Giống hệt hammer — râu dưới dài, thân nhỏ — nhưng ở đỉnh của xu hướng tăng nó cảnh báo bên bán bắt đầu thắng ở vùng đáy.",
          },
          note: {
            en: "Context flips the meaning: the same shape is bullish at the bottom and bearish at the top. A hanging man after a long rally, confirmed by a bearish close next bar, is a classic top warning.",
            vi: "Bối cảnh đảo ngược ý nghĩa: cùng một hình dạng, dưới đáy là tăng, trên đỉnh là giảm. Hanging man sau nhịp tăng dài, xác nhận bằng nến giảm sau đó, là cảnh báo đỉnh kinh điển.",
          },
        },
        {
          type: "candle",
          pattern: "shooting-star",
          title: { en: "Shooting Star", vi: "Shooting star (nến sao băng)" },
          meaning: {
            en: "Small body at the bottom, long upper wick — buyers surged up and were rejected violently; the high becomes supply.",
            vi: "Thân nhỏ nằm dưới, râu trên dài — bên mua lao lên và bị từ chối mạnh; vùng đỉnh trở thành nguồn cung.",
          },
          note: {
            en: "Works after an uptrend, ideally at resistance or a prior high. The longer the upper wick and the closer the close to the low, the stronger the warning.",
            vi: "Hiệu quả sau xu hướng tăng, lý tưởng tại kháng cự hoặc đỉnh cũ. Râu trên càng dài và giá đóng càng sát đáy, cảnh báo càng mạnh.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "One candle is a whisper, not a shout", vi: "Một nến chỉ là lời thì thầm" },
          body: {
            en: "Single-candle patterns have modest reliability on their own. The failure rate drops when you add context (downtrend + support + green close), and rises when you trade the shape in the middle of nowhere. Never size a position off one candle alone.",
            vi: "Mẫu hình một nến có độ tin cậy khiêm tốn khi đứng một mình. Tỷ lệ thất bại giảm khi thêm bối cảnh (xu hướng giảm + hỗ trợ + nến đóng xanh), và tăng khi bạn giao dịch hình dạng ở giữa hư không. Đừng bao giờ định vị thế chỉ dựa trên một nến.",
          },
        },
      ],
    },
    {
      id: "nen-2-nen",
      title: { en: "Two-Candle Patterns", vi: "Nến đôi" },
      lead: {
        en: "Two candles tell a story: the first shows the prevailing force, the second shows it losing control. The direction of the story is what you trade.",
        vi: "Hai nến kể một câu chuyện: nến đầu thể hiện lực đang chiếm ưu thế, nến sau cho thấy lực đó mất kiểm soát. Hướng của câu chuyện là thứ bạn giao dịch.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The engulfing family is the cleanest version: a small candle followed by a large candle whose body swallows the first one completely. The message is a transfer of power — whatever the first candle's side did, the second candle's side undid it and more.\n\nPiercing line and dark cloud cover are softer versions of the same reversal — the second candle enters the first body but does not swallow it. Harami is the opposite mood: a large candle followed by a tiny one inside its body, meaning the move is running out of breath.",
            vi: "Họ nhà engulfing là phiên bản rõ ràng nhất: một nến nhỏ rồi đến nến lớn có thân nuốt trọn nến đầu. Thông điệp là sự chuyển giao quyền lực — bên của nến đầu làm gì, bên của nến sau đã gỡ lại và hơn thế.\n\nPiercing line và dark cloud cover là phiên bản mềm hơn của cùng cú đảo chiều — nến sau tiến vào thân nến đầu nhưng không nuốt trọn. Harami ngược lại hẳn: nến lớn rồi đến nến tí hon nằm trong thân nến lớn, nghĩa là cơn sóng đang hụt hơi.",
          },
        },
        {
          type: "candle",
          pattern: "bullish-engulfing",
          title: { en: "Bullish Engulfing", vi: "Bullish engulfing (nến nhấn chìm tăng)" },
          meaning: {
            en: "A red candle followed by a green candle whose body fully covers the red one — buyers overwhelmed sellers in one bar.",
            vi: "Nến đỏ rồi đến nến xanh có thân phủ kín nến đỏ — bên mua áp đảo bên bán trong một nến.",
          },
          note: {
            en: "Strongest at support or a prior low, after a downtrend. The bigger the engulfing body and the lower its wick, the more convincing. Confirmation on the next bar's close adds durability.",
            vi: "Mạnh nhất tại hỗ trợ hoặc đáy cũ, sau xu hướng giảm. Thân càng lớn và râu càng ngắn càng thuyết phục. Nến sau đóng xanh xác nhận giúp tín hiệu bền hơn.",
          },
        },
        {
          type: "candle",
          pattern: "bearish-engulfing",
          title: { en: "Bearish Engulfing", vi: "Bearish engulfing (nến nhấn chìm giảm)" },
          meaning: {
            en: "A green candle followed by a red candle that fully covers it — sellers took back everything buyers gained and more.",
            vi: "Nến xanh rồi đến nến đỏ phủ kín nó — bên bán lấy lại mọi thứ bên mua đã giành được và hơn thế.",
          },
          note: {
            en: "Strongest at resistance or a prior high, after an uptrend. Often marks the end of a rally into news or a round number — the classic place for a failed breakout.",
            vi: "Mạnh nhất tại kháng cự hoặc đỉnh cũ, sau xu hướng tăng. Thường đánh dấu điểm kết của nhịp tăng vào tin tức hoặc mốc số tròn — chỗ kinh điển của cú phá vỡ thất bại.",
          },
        },
        {
          type: "candle",
          pattern: "piercing-line",
          title: { en: "Piercing Line", vi: "Piercing line (nến đâm xuyên)" },
          meaning: {
            en: "A red candle followed by a green candle that closes above the midpoint of the red body but below its top — buyers reclaimed half the loss.",
            vi: "Nến đỏ rồi đến nến xanh đóng trên điểm giữa thân nến đỏ nhưng dưới đỉnh của nó — bên mua giành lại nửa khoản lỗ.",
          },
          note: {
            en: "A milder bullish reversal than the engulfing. The higher the green close inside the red body, the stronger the signal; a close below the midpoint invalidates it.",
            vi: "Đảo chiều tăng nhẹ hơn engulfing. Giá đóng xanh càng cao bên trong thân nến đỏ, tín hiệu càng mạnh; đóng dưới điểm giữa làm tín hiệu vô hiệu.",
          },
        },
        {
          type: "candle",
          pattern: "dark-cloud-cover",
          title: { en: "Dark Cloud Cover", vi: "Dark cloud cover (nến mây đen phủ)" },
          meaning: {
            en: "A green candle followed by a red candle that opens above the green high and closes below its midpoint — sellers trapped the late buyers.",
            vi: "Nến xanh rồi đến nến đỏ mở trên đỉnh nến xanh và đóng dưới điểm giữa của nó — bên bán bẫy những người mua trễ.",
          },
          note: {
            en: "The higher the open above the prior high and the deeper the close, the more bearish. The 'gap' open makes it particularly nasty at resistance after a rally.",
            vi: "Mở càng cao trên đỉnh trước và đóng càng sâu, càng giảm mạnh. Việc mở 'hở gap' khiến nó đặc biệt nguy hiểm tại kháng cự sau nhịp tăng.",
          },
        },
        {
          type: "candle",
          pattern: "harami",
          title: { en: "Harami", vi: "Harami (nến mẹ bồng con)" },
          meaning: {
            en: "A large candle followed by a small candle completely inside its body — the previous move is losing momentum and the market is catching its breath.",
            vi: "Nến lớn rồi đến nến nhỏ nằm trọn trong thân nến lớn — biến động trước đang mất đà và thị trường lấy lại hơi.",
          },
          note: {
            en: "Harami is indecision, not a reversal: it warns the move may pause or turn, especially after a long trend. Wait for the next candle to reveal the direction.",
            vi: "Harami là do dự, không phải đảo chiều: nó cảnh báo biến động có thể tạm dừng hoặc ngoặt, nhất là sau một xu hướng dài. Đợi nến sau hé lộ hướng đi.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Engulfing at key levels", vi: "Engulfing tại các mức then chốt" },
          body: {
            en: "An engulfing pattern is worth ten times more at a tested support/resistance, a round number or a previous high/low than in open space. Mark your levels first, then let the candles tell you when they are defended or broken.",
            vi: "Engulfing tại hỗ trợ/kháng cự đã được kiểm chứng, mốc số tròn hay đỉnh/đáy cũ có giá trị gấp mười lần ở giữa hư không. Kẻ mức trước, rồi để nến cho biết mức đó được bảo vệ hay bị phá.",
          },
        },
      ],
    },
    {
      id: "nen-3-nen",
      title: { en: "Three-Candle Patterns", vi: "Nến ba" },
      lead: {
        en: "Three candles turn a hint into a story: the old force, the transition, and the new force. The star family is the classic script.",
        vi: "Ba nến biến một gợi ý thành câu chuyện: lực cũ, giai đoạn chuyển tiếp, và lực mới. Họ nhà sao (star) là kịch bản kinh điển.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The star patterns follow a three-act structure. Act one: a strong candle in the old direction. Act two: a tiny candle that gaps away — the 'star' — showing the old force lost its grip. Act three: a strong candle in the new direction that reclaims the first candle's territory.\n\nThree white soldiers and three black crows are the momentum version: three consecutive bodies in one direction with each close near its high (or low), each body entering the previous body's range. Steady, relentless pressure — the signature of a real trend beginning.",
            vi: "Mẫu hình sao theo cấu trúc ba hồi. Hồi một: nến mạnh theo hướng cũ. Hồi hai: nến tí hon tách ra — 'ngôi sao' — cho thấy lực cũ đã mất kiểm soát. Hồi ba: nến mạnh theo hướng mới giành lại lãnh thổ của nến đầu.\n\nThree white soldiers và three black crows là phiên bản động lượng: ba thân nến liên tiếp cùng một hướng, mỗi nến đóng gần đỉnh (hoặc đáy), mỗi thân nến nằm trong phạm vi thân nến trước. Áp lực đều đặn, không ngừng nghỉ — dấu hiệu của một xu hướng thật sự bắt đầu.",
          },
        },
        {
          type: "candle",
          pattern: "morning-star",
          title: { en: "Morning Star", vi: "Morning star (sao mai)" },
          meaning: {
            en: "A long red candle, a small-bodied star, then a long green candle closing well into the red body — night turns to day at the bottom.",
            vi: "Nến đỏ dài, một nến sao thân nhỏ, rồi nến xanh dài đóng sâu vào thân nến đỏ — màn đêm chuyển thành bình minh ở đáy.",
          },
          note: {
            en: "A reliable bullish reversal after a downtrend, especially when the star gaps down and the third candle is a marubozu. The bigger the third candle, the stronger the statement.",
            vi: "Mẫu đảo chiều tăng đáng tin sau xu hướng giảm, nhất là khi sao mở hở gap và nến thứ ba là marubozu. Nến thứ ba càng lớn, tuyên bố càng mạnh.",
          },
        },
        {
          type: "candle",
          pattern: "evening-star",
          title: { en: "Evening Star", vi: "Evening star (sao hôm)" },
          meaning: {
            en: "A long green candle, a small star, then a long red candle closing deep into the green body — the rally is over and sellers take the stage.",
            vi: "Nến xanh dài, một nến sao nhỏ, rồi nến đỏ dài đóng sâu vào thân nến xanh — nhịp tăng chấm dứt và bên bán lên sân khấu.",
          },
          note: {
            en: "A classic top signal after an uptrend; the star often marks a blow-off high. Combined with resistance or overbought momentum it is one of the stronger warnings in this chapter.",
            vi: "Tín hiệu đỉnh kinh điển sau xu hướng tăng; nến sao thường đánh dấu đỉnh bùng nổ cuối cùng. Kết hợp với kháng cự hoặc động lượng quá mua, nó là một trong những cảnh báo mạnh nhất chương này.",
          },
        },
        {
          type: "candle",
          pattern: "three-white-soldiers",
          title: { en: "Three White Soldiers", vi: "Three white soldiers (ba chàng lính trắng)" },
          meaning: {
            en: "Three rising green candles, each closing near its high and within the previous body — buyers advancing in formation.",
            vi: "Ba nến xanh tăng dần, mỗi nến đóng gần đỉnh và nằm trong thân nến trước — bên mua tiến quân theo đội hình.",
          },
          note: {
            en: "Signals a strong trend start after a bottom. Watch the third candle: if it stalls with a long upper wick, the advance is losing steam and a pullback is due.",
            vi: "Báo hiệu khởi đầu xu hướng mạnh sau đáy. Chú ý nến thứ ba: nếu nó chững lại với râu trên dài, đà tăng đang yếu và nhịp điều chỉnh sắp tới.",
          },
        },
        {
          type: "candle",
          pattern: "three-black-crows",
          title: { en: "Three Black Crows", vi: "Three black crows (ba con quạ đen)" },
          meaning: {
            en: "Three falling red candles, each closing near its low and within the previous body — sellers marching steadily downward.",
            vi: "Ba nến đỏ giảm dần, mỗi nến đóng gần đáy và nằm trong thân nến trước — bên bán tiến đều xuống dưới.",
          },
          note: {
            en: "A serious bearish signal after a rally; the crows often arrive right after a failed breakout at resistance. But after a long decline they can mark capitulation — do not chase the third crow.",
            vi: "Tín hiệu giảm nghiêm trọng sau nhịp tăng; quạ đen thường xuất hiện ngay sau cú phá vỡ thất bại tại kháng cự. Nhưng sau một nhịp giảm dài chúng có thể đánh dấu sự đầu hàng — đừng đuổi theo con quạ thứ ba.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "The star is the pause that matters", vi: "Nến sao là khoảng lặng quyết định" },
          body: {
            en: "The middle star of a morning/evening star is often a doji or spinning top — the moment neither side can push. That tiny candle is the signal; the third candle is the confirmation. Never trade the star without waiting for the third candle to close.",
            vi: "Nến sao giữa của sao mai/sao hôm thường là doji hoặc spinning top — khoảnh khắc không bên nào đẩy nổi. Nến nhỏ đó chính là tín hiệu; nến thứ ba là xác nhận. Đừng bao giờ giao dịch nến sao khi chưa chờ nến thứ ba đóng cửa.",
          },
        },
      ],
    },
    {
      id: "doc-nen-theo-boi-canh",
      title: { en: "Reading Candles in Context", vi: "Đọc nến theo bối cảnh" },
      lead: {
        en: "The same candle is bullish at support and bearish at resistance. Context — where price is, which timeframe is in control, and what the wicks say — turns shapes into signals.",
        vi: "Cùng một cây nến, tại hỗ trợ là tăng, tại kháng cự là giảm. Bối cảnh — giá đang ở đâu, khung nào đang kiểm soát, và râu nến nói gì — biến hình dạng thành tín hiệu.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "A hammer at the bottom of a downtrend is a gift; the same shape at the top of an uptrend is a hanging man and a warning. The shape did not change — the market's position did. This is why every pattern in this chapter comes with a 'where' condition, not just a 'what'.\n\nSupport and resistance are where these conditions live. A reversal candle at a level that has held three times before carries real weight; the identical candle in the middle of a range is noise. Mark your levels, then read the candles that react to them.",
            vi: "Hammer ở đáy của xu hướng giảm là món quà; cùng hình dạng đó ở đỉnh của xu hướng tăng là hanging man và là cảnh báo. Hình dạng không đổi — vị trí của thị trường đã đổi. Vì vậy mọi mẫu hình trong chương này đều kèm điều kiện 'ở đâu', không chỉ 'là gì'.\n\nHỗ trợ và kháng cự là nơi các điều kiện đó sống. Nến đảo chiều tại một mức đã trụ ba lần trước đó mang trọng lượng thật; cùng nến đó giữa vùng đi ngang chỉ là nhiễu. Hãy kẻ mức trước, rồi đọc những cây nến phản ứng với chúng.",
          },
        },
        {
          type: "definition",
          term: { en: "Support / Resistance", vi: "Hỗ trợ / Kháng cự" },
          body: {
            en: "Zones where price has repeatedly stopped and reversed: prior highs/lows, round numbers, moving averages, trendlines. They are where supply and demand concentrate — and where reversal candles matter most.",
            vi: "Vùng giá nhiều lần dừng lại và đảo chiều: đỉnh/đáy trước, mốc số tròn, đường trung bình, đường xu hướng. Đó là nơi cung cầu tập trung — và nơi nến đảo chiều có ý nghĩa nhất.",
          },
        },
        {
          type: "table",
          caption: { en: "Pattern families and where they matter", vi: "Các họ mẫu hình và nơi chúng có ý nghĩa" },
          headers: [
            { en: "Family", vi: "Họ mẫu hình" },
            { en: "Type", vi: "Bản chất" },
            { en: "Where it matters", vi: "Nơi có ý nghĩa" },
          ],
          rows: [
            [
              { en: "Marubozu", vi: "Marubozu" },
              { en: "Conviction / continuation", vi: "Quả quyết / tiếp nối" },
              { en: "Start of trends, breakouts", vi: "Khởi đầu xu hướng, phá vỡ" },
            ],
            [
              { en: "Doji, Spinning top, Harami", vi: "Doji, Spinning top, Harami" },
              { en: "Indecision", vi: "Do dự" },
              { en: "End of strong moves, before news", vi: "Cuối nhịp mạnh, trước tin lớn" },
            ],
            [
              { en: "Hammer, Morning star, Bullish engulfing", vi: "Hammer, Morning star, Bullish engulfing" },
              { en: "Bullish reversal", vi: "Đảo chiều tăng" },
              { en: "Support, prior lows, oversold", vi: "Hỗ trợ, đáy cũ, quá bán" },
            ],
            [
              { en: "Hanging man, Evening star, Bearish engulfing", vi: "Hanging man, Evening star, Bearish engulfing" },
              { en: "Bearish reversal", vi: "Đảo chiều giảm" },
              { en: "Resistance, prior highs, overbought", vi: "Kháng cự, đỉnh cũ, quá mua" },
            ],
            [
              { en: "Three white soldiers / black crows", vi: "Three white soldiers / black crows" },
              { en: "Trend start", vi: "Khởi đầu xu hướng" },
              { en: "After bases and breakouts", vi: "Sau nền tích lũy và phá vỡ" },
            ],
          ],
        },
        {
          type: "list",
          items: [
            {
              en: "1) Establish the D1/H4 trend — a small-timeframe reversal fighting the big trend is weak",
              vi: "1) Xác định xu hướng D1/H4 — nến báo đảo chiều ở khung nhỏ ngược xu hướng khung lớn là yếu",
            },
            {
              en: "2) Find the major support/resistance levels near price",
              vi: "2) Tìm các mức hỗ trợ/kháng cự chính gần giá hiện tại",
            },
            {
              en: "3) Drop to H1/M15 and look for a candle pattern at that exact level",
              vi: "3) Xuống H1/M15 tìm mẫu hình nến tại đúng mức đó",
            },
            {
              en: "4) Enter on the confirming candle, not the signal candle",
              vi: "4) Vào lệnh theo nến xác nhận, không theo nến tín hiệu",
            },
          ],
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Read the wicks, not just the bodies", vi: "Đọc râu nến, không chỉ thân nến" },
          body: {
            en: "A long lower wick at support says buyers defended; a long upper wick at resistance says sellers defended. Wicks are the record of rejection — the most honest part of any candle, because they show where price was and refused to stay.",
            vi: "Râu dưới dài tại hỗ trợ cho thấy bên mua đã bảo vệ; râu trên dài tại kháng cự cho thấy bên bán đã bảo vệ. Râu nến là nhật ký của sự từ chối — phần trung thực nhất của mọi cây nến, vì nó cho thấy giá đã tới đó và không chịu ở lại.",
          },
        },
      ],
    },
    {
      id: "han-che",
      title: { en: "Limitations and Honest Use", vi: "Giới hạn và cách dùng trung thực" },
      lead: {
        en: "Candles describe the past beautifully and predict the future poorly. Every pattern fails — the discipline is knowing when it is likely to fail.",
        vi: "Nến mô tả quá khứ rất đẹp và dự báo tương lai rất kém. Mọi mẫu hình đều có lúc thất bại — kỷ luật là biết khi nào nó có khả năng thất bại.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "No candle pattern has a guaranteed win rate. Studies of reversal patterns on liquid markets typically show success rates around 50-65% — better than a coin flip, far from a money machine. The edge comes from context (levels, trend, timeframe), confirmation (the next candle), and risk control (a stop beyond the pattern).\n\nFakeouts are the norm at key levels: price spikes through support, grabs the stops resting below, and reverses — leaving a perfect bearish engulfing that failed. That is why position size and stop placement matter more than pattern recognition. A great pattern with a 2% risk is a good trade; a so-so pattern with a 10% risk is a ruin.",
            vi: "Không có mẫu hình nến nào có tỷ lệ thắng đảm bảo. Các nghiên cứu về mẫu đảo chiều trên thị trường thanh khoản thường cho tỷ lệ thành công khoảng 50-65% — tốt hơn tung đồng xu, nhưng xa tầm cỗ máy in tiền. Lợi thế đến từ bối cảnh (mức giá, xu hướng, khung thời gian), xác nhận (nến kế tiếp) và kiểm soát rủi ro (stop ngoài mẫu hình).\n\nPhá vỡ giả là chuyện thường tại mức then chốt: giá lao xuyên hỗ trợ, quét các lệnh cắt lỗ nằm dưới, rồi đảo chiều — để lại một bearish engulfing hoàn hảo đã thất bại. Vì vậy khối lượng lệnh và vị trí stop quan trọng hơn việc nhận diện mẫu hình. Mẫu hình tuyệt vời với rủi ro 2% là lệnh tốt; mẫu hình xoàng với rủi ro 10% là sự sụp đổ.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: { en: "The fakeout is the cost of doing business", vi: "Cú phá vỡ giả là chi phí kinh doanh" },
          body: {
            en: "Breakouts and reversal candles at levels fail often — the market hunts the stops sitting beyond them. Never assume a level is broken on a single close; wait for a decisive close beyond it or a rejection candle that proves the level held.",
            vi: "Đột phá và nến đảo chiều tại các mức thất bại thường xuyên — thị trường săn các lệnh cắt lỗ nằm phía sau chúng. Đừng cho rằng một mức đã bị phá chỉ sau một nến đóng cửa; hãy đợi nến đóng vượt dứt khoát hoặc nến từ chối chứng minh mức vẫn trụ.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: { en: "Confluence beats pattern count", vi: "Hội tụ đánh bại số lượng mẫu hình" },
          body: {
            en: "One reversal candle at support with a higher-timeframe trend in your favor is stronger than five overlapping patterns in the middle of nowhere. Combine candles with structure, trend, volume and momentum — each independent confirmation raises the odds.",
            vi: "Một nến đảo chiều tại hỗ trợ, cùng chiều xu hướng khung lớn, mạnh hơn năm mẫu hình chồng chéo giữa hư không. Kết hợp nến với cấu trúc, xu hướng, khối lượng và động lượng — mỗi xác nhận độc lập nâng tỷ lệ thắng.",
          },
        },
        {
          type: "tip",
          tone: "success",
          title: { en: "Backtest before you believe", vi: "Backtest trước khi tin tưởng" },
          body: {
            en: "Pick one pattern, define its exact conditions (where, which confirmation, which stop), and scan it over hundreds of bars on the pairs and timeframes you trade. Patterns that look perfect on a few recent charts usually fail the hundred-test. The ones that survive it are worth your capital.",
            vi: "Chọn một mẫu hình, định nghĩa chính xác điều kiện (ở đâu, xác nhận gì, stop nào), và quét nó qua hàng trăm nến trên các cặp và khung bạn giao dịch. Mẫu hình trông hoàn hảo trên vài biểu đồ gần đây thường trượt bài kiểm tra trăm lần. Những mẫu sống sót mới xứng đáng với vốn của bạn.",
          },
        },
        {
          type: "accordion",
          items: [
            {
              title: { en: "Trading every pattern", vi: "Giao dịch mọi mẫu hình" },
              body: {
                en: "Seeing a hammer in every pullback. Patterns without context (level + trend) are noise — trade only the high-quality setups and skip the rest.",
                vi: "Thấy hammer trong mọi nhịp điều chỉnh. Mẫu hình không có bối cảnh (mức + xu hướng) chỉ là nhiễu — chỉ giao dịch thiết lập chất lượng cao và bỏ qua phần còn lại.",
              },
            },
            {
              title: { en: "No confirmation", vi: "Không chờ xác nhận" },
              body: {
                en: "Entering on the signal candle instead of the confirming close. The signal warns, the confirmation commits — patience here is the whole edge.",
                vi: "Vào lệnh ngay nến tín hiệu thay vì chờ nến xác nhận đóng cửa. Tín hiệu cảnh báo, xác nhận mới cam kết — kiên nhẫn ở đây chính là toàn bộ lợi thế.",
              },
            },
            {
              title: { en: "Ignoring the higher timeframe", vi: "Bỏ qua khung thời gian lớn" },
              body: {
                en: "A bullish engulfing on M15 inside a D1 downtrend is a bounce, not a reversal. Always trade in the direction of the higher-timeframe trend or skip.",
                vi: "Bullish engulfing trên M15 trong xu hướng giảm D1 chỉ là nhịp hồi, không phải đảo chiều. Luôn giao dịch cùng chiều xu hướng khung lớn, hoặc bỏ qua.",
              },
            },
            {
              title: { en: "Rigid stop placement", vi: "Đặt stop cứng nhắc" },
              body: {
                en: "Stops tucked inside the pattern get knocked out by the wick that validates it. Place stops beyond the extreme of the pattern (and the level), sized with ATR, not inside the body.",
                vi: "Stop đặt sát trong mẫu hình sẽ bị quét bởi chính cây râu xác nhận mẫu. Đặt stop ngoài biên cực trị của mẫu hình (và của mức), định cỡ theo ATR, không phải bên trong thân nến.",
              },
            },
          ],
        },
      ],
    },
  ],
};
