import type { Chapter } from "./types";

/**
 * Chương — Quản trị vốn & tâm lý giao dịch.
 * Bài giảng dài: quy tắc vàng, khối lượng lệnh, drawdown, tâm lý,
 * nhật ký giao dịch và các quy tắc bảo vệ tài khoản.
 */
export const riskChapter: Chapter = {
  slug: "risk",
  icon: "shield",
  title: { en: "Risk Management & Psychology", vi: "Quản trị vốn & tâm lý" },
  tagline: {
    en: "Position sizing, drawdown math, trading psychology and the protective rules that keep a bad day from becoming a dead account.",
    vi: "Khối lượng lệnh, toán học drawdown, tâm lý giao dịch và những quy tắc bảo vệ giữ cho một ngày tồi tệ không biến thành tài khoản chết.",
  },
  sections: [
    {
      id: "quy-tac-vang",
      title: { en: "The Golden Rules", vi: "Quy tắc vàng" },
      lead: {
        en: "A small number of rules, applied without exception, separate surviving traders from blown accounts.",
        vi: "Một số ít quy tắc, áp dụng không ngoại lệ, là thứ tách nhà giao dịch sống sót khỏi tài khoản cháy sạch.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Most beginners lose money not because their analysis is bad, but because they have no risk framework. They size positions emotionally, remove stops when price approaches, and hope for a miracle. The golden rules below are the opposite: mechanical, boring and non-negotiable.\n\nThe single most important number in trading is not your win rate — it is how much you lose when you are wrong. If you lose 2% on every bad trade and win 4% on every good one, you can be wrong more than half the time and still grow the account. Reverse the math and no win rate saves you.",
            vi: "Hầu hết người mới thua tiền không phải vì phân tích kém, mà vì không có khung quản trị rủi ro. Họ đặt khối lượng theo cảm xúc, gỡ lệnh cắt lỗ khi giá chạm, và cầu mong phép màu. Các quy tắc vàng dưới đây ngược lại: máy móc, nhàm chán và không thể thương lượng.\n\nCon số quan trọng nhất trong giao dịch không phải tỷ lệ thắng — mà là bạn mất bao nhiêu khi sai. Nếu mỗi lệnh sai bạn mất 2% và mỗi lệnh đúng bạn lời 4%, bạn có thể sai hơn nửa số lệnh mà tài khoản vẫn tăng. Đảo ngược phép tính, không tỷ lệ thắng nào cứu được bạn.",
          },
        },
        {
          type: "list",
          ordered: true,
          items: [
            {
              en: "Risk 0.5–2% of the account per trade — never more, never rounded up",
              vi: "Rủi ro 0,5–2% tài khoản mỗi lệnh — không bao giờ hơn, không bao giờ làm tròn lên",
            },
            {
              en: "Always set a stop-loss before entering; a trade without a stop is a gamble",
              vi: "Luôn đặt stop-loss trước khi vào lệnh; lệnh không có stop là đánh bạc",
            },
            {
              en: "Require a minimum reward-to-risk ratio of 1:2 on every setup",
              vi: "Yêu cầu tỷ lệ lời/rủi ro tối thiểu 1:2 cho mọi tín hiệu",
            },
            {
              en: "Never risk money you need for living expenses, rent or family",
              vi: "Không bao giờ đem tiền sinh hoạt, tiền thuê nhà hay tiền gia đình vào rủi ro",
            },
            {
              en: "If the setup is not on your written plan, it is not a trade — it is an impulse",
              vi: "Nếu tín hiệu không nằm trong kế hoạch đã viết, đó không phải lệnh — đó là bốc đồng",
            },
          ],
        },
        {
          type: "formula",
          label: {
            en: "Position size from risk",
            vi: "Tính khối lượng lệnh từ rủi ro",
          },
          body: "position size (lots) = risk per trade ($) ÷ (stop distance (pips) × pip value per lot ($))\n= $100 ÷ (50 pips × $10) = 0.20 lots",
        },
        {
          type: "definition",
          term: { en: "Reward-to-Risk (RR)", vi: "Tỷ lệ lời/rủi ro (RR)" },
          body: {
            en: "The ratio between the distance to your take-profit and the distance to your stop-loss. A trade risking 20 pips to make 40 pips has RR 1:2. With RR 1:2 you only need a 33% win rate to break even before costs — which is why disciplined traders can be wrong more often than they are right and still grow.",
            vi: "Tỷ lệ giữa khoảng cách đến take-profit và khoảng cách đến stop-loss. Lệnh chấp nhận rủi ro 20 pip để kiếm 40 pip có RR 1:2. Với RR 1:2 bạn chỉ cần thắng 33% là hòa vốn trước chi phí — đó là lý do trader kỷ luật có thể sai nhiều hơn đúng mà vẫn tăng trưởng.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: {
            en: "Trading money you need is not trading — it is gambling",
            vi: "Dùng tiền bạn cần để giao dịch không phải là giao dịch — mà là đánh bạc",
          },
          body: {
            en: "The moment a loss threatens your rent, your family or your lifestyle, your brain stops making rational decisions. Accounts funded with essential money are statistically the first to blow. Only trade capital you can afford to lose entirely.",
            vi: "Khoảnh khắc một lệnh thua đe dọa tiền thuê nhà, gia đình hay cuộc sống của bạn, bộ não ngừng ra quyết định hợp lý. Tài khoản được nạp bằng tiền thiết yếu về thống kê là những tài khoản cháy đầu tiên. Chỉ giao dịch bằng số vốn bạn có thể mất sạch.",
          },
        },
      ],
    },
    {
      id: "position-sizing",
      title: { en: "Position Sizing", vi: "Khối lượng lệnh" },
      lead: {
        en: "Position size is the only variable you fully control. Get it right and bad trades become small losses; get it wrong and good trades cannot save you.",
        vi: "Khối lượng lệnh là biến duy nhất bạn kiểm soát hoàn toàn. Làm đúng, lệnh xấu chỉ thành khoản lỗ nhỏ; làm sai, lệnh tốt cũng không cứu được bạn.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Fixed fractional sizing risks a constant percentage of the current equity on every trade. A 1% rule on a $10,000 account risks $100 whether it is your first trade or your fiftieth. As equity grows, positions grow; as equity shrinks, positions shrink — the account self-corrects.\n\nFixed ratio sizing, by contrast, increases the risk fraction after the account grows by a defined step, then locks it in. It accelerates winners but is harder to execute consistently and can push risk too high too fast.\n\nThe critical detail beginners miss: position size must be derived from the stop distance, never the other way around. A wide stop means a smaller lot; a tight stop allows a bigger lot. The dollar risk stays identical.",
            vi: "Phương pháp phân số cố định (fixed fractional) rủi ro một tỷ lệ phần trăm không đổi của equity hiện tại cho mỗi lệnh. Quy tắc 1% trên tài khoản $10.000 rủi ro $100 dù đó là lệnh đầu tiên hay lệnh thứ năm mươi. Equity tăng thì khối lượng tăng; equity giảm thì khối lượng giảm — tài khoản tự điều chỉnh.\n\nNgược lại, phương pháp tỷ lệ cố định (fixed ratio) tăng phần trăm rủi ro sau khi tài khoản tăng trưởng một bậc đã định, rồi giữ nguyên. Nó thúc đẩy lợi nhuận khi thắng nhưng khó duy trì đều đặn và có thể đẩy rủi ro quá cao quá nhanh.\n\nChi tiết người mới hay bỏ sót: khối lượng lệnh phải suy ra từ khoảng cách stop, không bao giờ ngược lại. Stop rộng nghĩa là lot nhỏ; stop sát nghĩa là lot lớn hơn. Số tiền rủi ro vẫn không đổi.",
          },
        },
        {
          type: "table",
          caption: {
            en: "1% rule on a $10,000 account (pip value $10 per lot)",
            vi: "Quy tắc 1% trên tài khoản $10.000 (pip value $10 mỗi lot)",
          },
          headers: [
            { en: "Risk per trade", vi: "Rủi ro mỗi lệnh" },
            { en: "Stop distance", vi: "Khoảng cách stop" },
            { en: "Position size", vi: "Khối lượng lệnh" },
          ],
          rows: [
            [
              { en: "$100", vi: "$100" },
              { en: "50 pips", vi: "50 pip" },
              { en: "0.20 lots", vi: "0,20 lot" },
            ],
            [
              { en: "$100", vi: "$100" },
              { en: "25 pips", vi: "25 pip" },
              { en: "0.40 lots", vi: "0,40 lot" },
            ],
            [
              { en: "$100", vi: "$100" },
              { en: "100 pips", vi: "100 pip" },
              { en: "0.10 lots", vi: "0,10 lot" },
            ],
          ],
        },
        {
          type: "formula",
          label: {
            en: "Same risk, different stops",
            vi: "Cùng rủi ro, khác khoảng cách stop",
          },
          body: "lots = risk ($) ÷ (stop (pips) × pip value ($))\n= $100 ÷ (50 × $10) = 0.20 lots\n= $100 ÷ (25 × $10) = 0.40 lots",
        },
        {
          type: "prose",
          body: {
            en: "Correlated trades are the silent account killer. Opening the same bias on EURUSD, GBPUSD and AUDUSD is not three trades — it is one trade three times over. If the dollar strengthens, all three lose together, and the combined loss is three times what the position-size plan assumed.\n\nTreat correlated exposure as a single risk unit. If your rules allow 2% per trade, three correlated positions should share that 2%, not each take 2%.",
            vi: "Lệnh tương quan là kẻ giết tài khoản thầm lặng. Mở cùng chiều trên EURUSD, GBPUSD và AUDUSD không phải ba lệnh — mà là một lệnh lặp ba lần. Nếu đồng đô la mạnh lên, cả ba cùng thua, và khoản lỗ gộp gấp ba những gì kế hoạch khối lượng giả định.\n\nHãy coi các vị thế tương quan là một đơn vị rủi ro duy nhất. Nếu quy tắc cho phép 2% mỗi lệnh, ba vị thế tương quan phải chia sẻ 2% đó, không phải mỗi vị thế 2%.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: {
            en: "Oversizing to 'make it back'",
            vi: "Phóng to khối lượng để 'gỡ lại'",
          },
          body: {
            en: "After a loss, the urge to double the lot because 'the next one is sure' is how accounts die in a single week. The position size formula does not know about your losing streak and does not care. Keep the percentage fixed and let the math work.",
            vi: "Sau một lệnh thua, cơn thôi thúc tăng gấp đôi khối lượng vì 'lệnh sau chắc chắn thắng' chính là cách tài khoản chết trong một tuần. Công thức khối lượng không biết bạn đang thua liên tiếp và cũng không quan tâm. Giữ nguyên tỷ lệ phần trăm và để phép toán tự vận hành.",
          },
        },
      ],
    },
    {
      id: "drawdown",
      title: { en: "Drawdown", vi: "Drawdown" },
      lead: {
        en: "Drawdown is the distance from your peak equity to your current equity. It is not a question of if it happens — only of how deep.",
        vi: "Drawdown là khoảng cách từ đỉnh equity về equity hiện tại. Không phải câu hỏi có xảy ra hay không — mà chỉ là sâu đến mức nào.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "A drawdown is measured from peak to trough. If your account peaks at $12,000 and drops to $9,600, you are in a 20% drawdown. The painful asymmetry of trading is that recovering from a loss requires a larger gain than the loss itself, because the base is smaller.\n\nThis asymmetry is why protecting capital beats chasing returns. A trader who avoids a 50% drawdown by cutting risk early is effectively earning a 100% gain that they never had to take.",
            vi: "Drawdown được đo từ đỉnh xuống đáy. Nếu tài khoản đạt đỉnh $12.000 rồi tụt còn $9.600, bạn đang trong drawdown 20%. Điều đau đớn bất đối xứng của giao dịch: gỡ lại một khoản lỗ cần mức lời lớn hơn chính khoản lỗ, vì cơ sở tính đã nhỏ hơn.\n\nChính sự bất đối xứng này là lý do bảo vệ vốn quan trọng hơn săn lợi nhuận. Một trader tránh được drawdown 50% bằng cách cắt rủi ro sớm thực chất đã kiếm được 100% mà không bao giờ phải chịu rủi ro.",
          },
        },
        {
          type: "table",
          caption: {
            en: "Loss vs. gain needed to recover",
            vi: "Mức lỗ so với mức lời cần để gỡ lại",
          },
          headers: [
            { en: "Loss", vi: "Mức lỗ" },
            { en: "Gain required to recover", vi: "Mức lời cần để gỡ lại" },
          ],
          rows: [
            [
              { en: "5%", vi: "5%" },
              { en: "5.3%", vi: "5,3%" },
            ],
            [
              { en: "10%", vi: "10%" },
              { en: "11%", vi: "11%" },
            ],
            [
              { en: "20%", vi: "20%" },
              { en: "25%", vi: "25%" },
            ],
            [
              { en: "30%", vi: "30%" },
              { en: "43%", vi: "43%" },
            ],
            [
              { en: "50%", vi: "50%" },
              { en: "100%", vi: "100%" },
            ],
            [
              { en: "70%", vi: "70%" },
              { en: "233%", vi: "233%" },
            ],
          ],
        },
        {
          type: "formula",
          label: {
            en: "Gain required to recover",
            vi: "Mức lời cần thiết để gỡ lại",
          },
          body: "gain needed = loss ÷ (1 − loss)\n= 30% ÷ (1 − 0.30) = 42.9% ≈ 43%",
        },
        {
          type: "prose",
          body: {
            en: "Plan for the worst drawdown before it happens. A robust plan answers three questions in advance: What is the maximum drawdown I can tolerate emotionally? At what equity level do I cut risk in half? At what level do I stop trading entirely and review the system?\n\nA common benchmark: expect a drawdown of 2–3 times your per-trade risk multiplied by your average losing streak. If you risk 1% and can lose 8 trades in a row, plan for a 15–25% drawdown and size accordingly.",
            vi: "Hãy lên kế hoạch cho drawdown tồi tệ nhất trước khi nó xảy ra. Một kế hoạch vững chắc trả lời ba câu hỏi từ trước: Drawdown tối đa tôi chịu đựng được về tâm lý là bao nhiêu? Ở mức equity nào tôi cắt rủi ro một nửa? Ở mức nào tôi dừng giao dịch hoàn toàn và rà soát lại hệ thống?\n\nMột mốc tham khảo phổ biến: kỳ vọng drawdown gấp 2–3 lần rủi ro mỗi lệnh nhân với chuỗi thua trung bình. Nếu bạn rủi ro 1% và có thể thua 8 lệnh liên tiếp, hãy lên kế hoạch cho drawdown 15–25% và tính khối lượng theo đó.",
          },
        },
        {
          type: "tip",
          tone: "info",
          title: {
            en: "Drawdown is a feature, not a bug",
            vi: "Drawdown là đặc tính, không phải lỗi",
          },
          body: {
            en: "Every strategy — even profitable ones — has losing streaks. A 40% win rate with RR 1:3 will still print a 6-loss streak several times a year. If you panic and abandon the system during the streak, you convert a temporary drawdown into a permanent loss. The plan, not the panic, decides your survival.",
            vi: "Mọi chiến lược — kể cả chiến lược có lời — đều có chuỗi thua. Tỷ lệ thắng 40% với RR 1:3 vẫn sẽ tạo chuỗi thua 6 lệnh vài lần một năm. Nếu bạn hoảng loạn bỏ hệ thống giữa chuỗi thua, bạn biến drawdown tạm thời thành khoản lỗ vĩnh viễn. Kế hoạch, không phải cơn hoảng loạn, quyết định sự sống còn của bạn.",
          },
        },
      ],
    },
    {
      id: "tam-ly",
      title: { en: "Trading Psychology", vi: "Tâm lý giao dịch" },
      lead: {
        en: "Your edge is a mathematical object; your execution is a psychological one. Most accounts are not blown by bad analysis — they are blown by emotions.",
        vi: "Lợi thế của bạn là một đối tượng toán học; khả năng thực thi là một đối tượng tâm lý. Hầu hết tài khoản không chết vì phân tích kém — chúng chết vì cảm xúc.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The market does not know you exist. It does not know you are losing, does not care about your rent, and never owes you a win. Every emotional reaction — revenge, greed, boredom, fear — is a conversation between you and yourself that the market is not part of.\n\nRecognize the cycle: after a win, confidence inflates and risk rises; after a loss, frustration grows and the next trade is bigger. This is the emotional cycle that turns a normal losing streak into a blown account. The antidote is mechanical: rules written before the trade, executed without negotiation during it.",
            vi: "Thị trường không biết bạn tồn tại. Nó không biết bạn đang thua, không quan tâm tiền thuê nhà của bạn, và không bao giờ nợ bạn một lệnh thắng. Mọi phản ứng cảm xúc — trả thù, tham lam, buồn chán, sợ hãi — là cuộc đối thoại giữa bạn và chính bạn, thị trường không tham gia.\n\nHãy nhận diện vòng xoáy: sau lệnh thắng, sự tự tin phồng lên và rủi ro tăng; sau lệnh thua, sự bực bội dâng cao và lệnh sau to hơn. Đây là vòng xoáy cảm xúc biến chuỗi thua bình thường thành tài khoản cháy sạch. Thuốc giải là sự máy móc: quy tắc được viết trước lệnh, thực thi không thương lượng trong lệnh.",
          },
        },
        {
          type: "definition",
          term: { en: "FOMO (Fear Of Missing Out)", vi: "FOMO (sợ bỏ lỡ)" },
          body: {
            en: "Entering a trade late because price already moved and you cannot stand watching it rise without you. FOMO entries have the worst average location: no edge, stop too far, and the market usually gives back the move right after you join.",
            vi: "Vào lệnh trễ vì giá đã đi xa và bạn không chịu nổi cảnh nhìn nó tăng mà mình không có phần. Lệnh FOMO có vị trí vào xấu nhất: không lợi thế, stop quá xa, và thị trường thường trả lại biến động ngay sau khi bạn nhảy vào.",
          },
        },
        {
          type: "definition",
          term: { en: "Revenge trading", vi: "Giao dịch trả thù" },
          body: {
            en: "Immediately reopening a position to win back the money just lost. It doubles exposure at the worst moment and is the single most common cause of a fatal drawdown after a normal loss.",
            vi: "Mở lại lệnh ngay lập tức để gỡ lại số tiền vừa mất. Nó nhân đôi rủi ro vào thời điểm tồi tệ nhất và là nguyên nhân phổ biến nhất dẫn đến drawdown chết người sau một lệnh thua bình thường.",
          },
        },
        {
          type: "definition",
          term: { en: "Overtrading", vi: "Giao dịch quá mức" },
          body: {
            en: "Taking trades that are not on your plan, often to fill boredom or to feel active. Every extra trade is a tax on the account: spread, commission and a higher probability of a low-quality entry.",
            vi: "Vào lệnh không nằm trong kế hoạch, thường để lấp đầy sự buồn chán hoặc cảm giác hoạt động. Mỗi lệnh thừa là một khoản thuế trên tài khoản: spread, hoa hồng và xác suất cao hơn của một điểm vào kém chất lượng.",
          },
        },
        {
          type: "definition",
          term: { en: "Moving the stop-loss", vi: "Dời stop-loss" },
          body: {
            en: "Widening a stop because price is so close to hitting it is converting a planned small loss into an unplanned large one. The stop is the price where your analysis was wrong — moving it does not change the analysis, it only changes the bill.",
            vi: "Nới stop vì giá sắp chạm là biến khoản lỗ nhỏ đã lên kế hoạch thành khoản lỗ lớn ngoài kế hoạch. Stop là mức giá mà phân tích của bạn đã sai — dời nó không thay đổi phân tích, chỉ thay đổi hóa đơn phải trả.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "Plan: 'If price reaches X, I exit with Y. If it reaches Z, I take profit.' Written before entry.",
              vi: "Kế hoạch: 'Nếu giá chạm X, tôi thoát với Y. Nếu chạm Z, tôi chốt lời.' Viết trước khi vào lệnh.",
            },
            {
              en: "Hope: 'It will come back... it has to come back...' — an exit criterion that appears only after the loss is real.",
              vi: "Hy vọng: 'Nó sẽ quay lại... chắc chắn sẽ quay lại...' — một tiêu chí thoát lệnh chỉ xuất hiện sau khi khoản lỗ đã thành hiện thực.",
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: {
            en: "The market does not owe you",
            vi: "Thị trường không nợ bạn",
          },
          body: {
            en: "After a loss, the brain looks for a fair outcome and invents setups to justify it. There is no fairness in the market, only probabilities. If you cannot re-enter with a fresh, written plan, the correct action is to close the platform, not to find another reason to trade.",
            vi: "Sau một lệnh thua, bộ não tìm kiếm một kết cục công bằng và bịa ra tín hiệu để biện minh. Thị trường không có sự công bằng, chỉ có xác suất. Nếu bạn không thể vào lại với một kế hoạch mới được viết ra, hành động đúng là tắt nền tảng, không phải tìm thêm lý do để giao dịch.",
          },
        },
      ],
    },
    {
      id: "nhat-ky",
      title: { en: "The Trading Journal", vi: "Nhật ký giao dịch" },
      lead: {
        en: "A trading journal turns experience into data. Without it, you are gambling with a good memory and a biased one.",
        vi: "Sổ nhật ký giao dịch biến trải nghiệm thành dữ liệu. Không có nó, bạn đang đánh bạc với một trí nhớ tốt và thiên lệch.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "The human memory rewrites history: wins become skill, losses become bad luck, and the strategy looks better than it is. A journal is the only honest record of what actually happened — entry, exit, size, result, and the state of your mind.\n\nThe journal's real value is not the ledger; it is the review. Logged trades that are never reviewed are just a diary. The trader who reviews weekly finds the leaks — the time-of-day slot where win rate collapses, the news trades that always lose, the emotions that precede oversized positions.",
            vi: "Trí nhớ con người viết lại lịch sử: lệnh thắng thành kỹ năng, lệnh thua thành vận xui, và chiến lược trông đẹp hơn thực tế. Nhật ký là bản ghi trung thực duy nhất về những gì thực sự xảy ra — điểm vào, điểm ra, khối lượng, kết quả và trạng thái tâm lý.\n\nGiá trị thật của nhật ký không phải cuốn sổ; mà là sự rà soát. Lệnh đã ghi mà không bao giờ xem lại chỉ là cuốn nhật ký cá nhân. Trader rà soát hàng tuần sẽ tìm ra các chỗ rò rỉ — khung giờ tỷ lệ thắng sụp đổ, những lệnh tin tức luôn thua, những cảm xúc đi trước vị thế quá khổ.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "Setup: which strategy or pattern triggered the entry",
              vi: "Tín hiệu: chiến lược hoặc mô hình nào kích hoạt lệnh vào",
            },
            {
              en: "Timeframe and session: H1, London, and so on",
              vi: "Khung thời gian và phiên: H1, phiên London, v.v.",
            },
            {
              en: "Key levels: the support/resistance or structure that framed the trade",
              vi: "Mức quan trọng: hỗ trợ/kháng cự hay cấu trúc làm khung cho lệnh",
            },
            {
              en: "R multiple: result measured in units of risk (win +2R, loss −1R)",
              vi: "Bội số R: kết quả tính theo đơn vị rủi ro (thắng +2R, thua −1R)",
            },
            {
              en: "Emotions and discipline: FOMO? revenge? did I follow the plan?",
              vi: "Cảm xúc và kỷ luật: FOMO? trả thù? tôi có tuân thủ kế hoạch?",
            },
          ],
        },
        {
          type: "formula",
          label: {
            en: "Expectancy per trade",
            vi: "Kỳ vọng lợi nhuận mỗi lệnh",
          },
          body: "expectancy = (win rate × average win) − (loss rate × average loss)\n= (0.40 × $80) − (0.60 × $40)\n= $32 − $24 = +$8 per trade",
        },
        {
          type: "prose",
          body: {
            en: "Review cadence matters more than review length. Five minutes every evening to log the day, one hour every week to compute the stats, one deep review every month to question the strategy itself. The weekly review should always answer three questions: Which setups made money? Which lost? What did I do differently from the plan?\n\nPositive expectancy is not the same as profitability. You still need enough trades for the law of large numbers to work, and the sample must come from a single strategy — mixing strategies in one stats pool hides which part is actually paying.",
            vi: "Nhịp rà soát quan trọng hơn độ dài của buổi rà soát. Năm phút mỗi tối để ghi lại trong ngày, một giờ mỗi tuần để tính thống kê, một buổi rà soát sâu mỗi tháng để chất vấn chính chiến lược. Buổi rà soát tuần luôn phải trả lời ba câu hỏi: Tín hiệu nào có lời? Tín hiệu nào thua? Tôi đã làm gì khác kế hoạch?\n\nKỳ vọng dương chưa đồng nghĩa với có lời. Bạn vẫn cần đủ số lệnh để luật số lớn phát huy, và mẫu phải đến từ một chiến lược duy nhất — trộn nhiều chiến lược vào một đống thống kê sẽ che mất phần nào thực sự đang trả tiền.",
          },
        },
        {
          type: "tip",
          tone: "success",
          title: {
            en: "Review the losers first",
            vi: "Xem lệnh thua trước",
          },
          body: {
            en: "Winning trades flatter the ego and teach little; losing trades contain the information. Sort the journal by worst R multiples and study the top five. Most traders discover that their losses cluster around a single mistake — trading without a valid setup — and fixing that one leak changes the account more than any indicator ever will.",
            vi: "Lệnh thắng nuông chiều cái tôi và dạy được rất ít; lệnh thua chứa thông tin. Sắp xếp nhật ký theo bội số R tệ nhất và nghiên cứu năm lệnh đầu bảng. Hầu hết trader phát hiện khoản lỗ tập trung quanh một sai lầm duy nhất — vào lệnh không có tín hiệu hợp lệ — và vá đúng chỗ rò đó còn thay đổi tài khoản hơn bất kỳ chỉ báo nào.",
          },
        },
      ],
    },
    {
      id: "quy-tac-bao-ve",
      title: { en: "Protective Rules", vi: "Quy tắc bảo vệ" },
      lead: {
        en: "Protective rules are the airbag of trading: invisible when things go well, decisive when they do not. They are written for the moment you will not want to follow them.",
        vi: "Quy tắc bảo vệ là túi khí của giao dịch: vô hình khi mọi thứ suôn sẻ, quyết định khi không. Chúng được viết cho khoảnh khắc bạn không muốn tuân theo.",
      },
      blocks: [
        {
          type: "prose",
          body: {
            en: "Every protective rule exists to interrupt a predictable failure before it completes. The market will give you many reasons to break them — a news spike, a losing streak, a sure thing — and none of those reasons will be on the plan. The rules below are the minimum set that keeps a bad day from becoming a dead account.",
            vi: "Mỗi quy tắc bảo vệ tồn tại để chặn một thất bại có thể dự đoán trước khi nó hoàn tất. Thị trường sẽ cho bạn nhiều lý do để phá vỡ chúng — cú sốc tin tức, chuỗi thua, một cơ hội chắc thắng — và không lý do nào nằm trong kế hoạch. Các quy tắc dưới đây là bộ tối thiểu giữ cho một ngày tồi tệ không biến thành tài khoản chết.",
          },
        },
        {
          type: "list",
          items: [
            {
              en: "Do not open new positions during major news releases (NFP, CPI, central bank decisions); close or hedge existing ones only per plan",
              vi: "Không mở lệnh mới trong các sự kiện tin lớn (NFP, CPI, quyết định ngân hàng trung ương); chỉ đóng hoặc phòng hộ lệnh đang mở theo kế hoạch",
            },
            {
              en: "Set a daily loss limit (e.g. 3%): when hit, the platform closes for the day",
              vi: "Đặt giới hạn lỗ ngày (ví dụ 3%): chạm là tắt nền tảng hết ngày",
            },
            {
              en: "After two consecutive losses, stop and review; never let a third loss decide your evening",
              vi: "Sau hai lệnh thua liên tiếp, dừng và rà soát; không bao giờ để lệnh thua thứ ba quyết định buổi tối của bạn",
            },
            {
              en: "Never add to a losing position (averaging down) unless it is a pre-planned scaling strategy",
              vi: "Không bao giờ đổ thêm vốn vào lệnh đang thua (average down) trừ khi đó là chiến lược chia lệnh đã lên kế hoạch từ trước",
            },
            {
              en: "Count correlated positions as one risk unit — see position sizing",
              vi: "Tính các vị thế tương quan là một đơn vị rủi ro — xem phần khối lượng lệnh",
            },
          ],
        },
        {
          type: "definition",
          term: { en: "Martingale", vi: "Martingale" },
          body: {
            en: "Doubling the position after every loss so that a single win recovers all previous losses. It works brilliantly until the losing streak exceeds your account size, which it eventually always does — the sequence 1, 2, 4, 8, 16 needs only five losses to reach 31 units of risk. A martingale account is a slow-motion explosion.",
            vi: "Gấp đôi khối lượng sau mỗi lệnh thua để một lệnh thắng gỡ lại toàn bộ khoản lỗ trước đó. Nó vận hành tuyệt đẹp cho đến khi chuỗi thua vượt quá quy mô tài khoản — điều cuối cùng luôn xảy ra — vì dãy 1, 2, 4, 8, 16 chỉ cần năm lệnh thua là chạm 31 đơn vị rủi ro. Tài khoản martingale là một vụ nổ chuyển động chậm.",
          },
        },
        {
          type: "tip",
          tone: "warning",
          title: {
            en: "Brokers love martingale traders",
            vi: "Sàn môi giới yêu quý trader martingale",
          },
          body: {
            en: "A martingale system has a near-100% win rate on small samples and a 100% loss rate on the account. If doubling after losses sounds profitable, reread the drawdown table above: recovering from five doubled losses is not a math problem, it is a miracle.",
            vi: "Hệ thống martingale có tỷ lệ thắng gần 100% trên mẫu nhỏ và tỷ lệ mất sạch 100% trên tài khoản. Nếu gấp đôi sau thua nghe có vẻ sinh lời, hãy đọc lại bảng drawdown phía trên: gỡ lại năm lệnh thua nhân đôi không phải bài toán, mà là phép màu.",
          },
        },
        {
          type: "accordion",
          items: [
            {
              title: {
                en: "When to stop trading today",
                vi: "Khi nào nên dừng giao dịch hôm nay",
              },
              body: {
                en: "Stop immediately if any of these is true: you hit the daily loss limit; you lost two trades in a row; you moved a stop-loss away from your plan; you entered without a written setup; you feel angry, euphoric or desperate; you cannot explain your last trade in one sentence; or you are trading to get back to even. Closing the platform is always a valid position.",
                vi: "Dừng ngay nếu bất kỳ điều nào dưới đây đúng: bạn chạm giới hạn lỗ ngày; bạn thua hai lệnh liên tiếp; bạn đã dời stop-loss khỏi kế hoạch; bạn vào lệnh không có tín hiệu được viết ra; bạn đang tức giận, hưng phấn hoặc tuyệt vọng; bạn không thể giải thích lệnh vừa rồi trong một câu; hoặc bạn đang giao dịch để gỡ hòa. Tắt nền tảng luôn luôn là một vị thế hợp lệ.",
              },
            },
            {
              title: {
                en: "When to stop trading for the week or month",
                vi: "Khi nào nên dừng giao dịch cả tuần hoặc cả tháng",
              },
              body: {
                en: "Stop for the week if the weekly loss limit is breached or if three consecutive sessions ended with plan violations. Stop for the month if expectancy turned negative on a statistically meaningful sample, if drawdown exceeded the planned maximum, or if you find yourself dreading the charts. Stopping is not failure — it is risk management applied to yourself.",
                vi: "Dừng cả tuần nếu vượt giới hạn lỗ tuần hoặc ba phiên liên tiếp kết thúc bằng vi phạm kế hoạch. Dừng cả tháng nếu kỳ vọng chuyển âm trên mẫu thống kê đủ lớn, nếu drawdown vượt mức tối đa đã lên kế hoạch, hoặc nếu bạn thấy mình sợ nhìn biểu đồ. Dừng không phải thất bại — đó là quản trị rủi ro áp dụng cho chính bạn.",
              },
            },
          ],
        },
        {
          type: "tip",
          tone: "warning",
          title: {
            en: "Protective rules are not optional",
            vi: "Quy tắc bảo vệ không phải tùy chọn",
          },
          body: {
            en: "Every protective rule in this chapter is written because someone, somewhere, ignored it and lost an account. You will be tempted to skip them on your best days. The day you skip them is precisely the day they would have saved you.",
            vi: "Mọi quy tắc bảo vệ trong chương này được viết ra vì đã có người, ở đâu đó, phớt lờ nó và mất tài khoản. Bạn sẽ bị cám dỗ bỏ qua chúng vào những ngày đẹp trời nhất. Đúng ngày bạn bỏ qua chúng là ngày chúng đáng lẽ cứu bạn.",
          },
        },
      ],
    },
  ],
};
