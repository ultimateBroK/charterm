import type { AlgoHtfTimeframe, AlgoSessionBucket, AlgoStrategySpec, AlgoTimeframe } from "./types";

function toPineTf(tf: AlgoTimeframe | AlgoHtfTimeframe): string {
  switch (tf) {
    case "m5":
      return "5";
    case "m15":
      return "15";
    case "m30":
      return "30";
    case "h1":
      return "60";
    case "h4":
      return "240";
    case "d1":
      return "D";
    default:
      return "60";
  }
}

function buildPineSessionExpr(sessions: AlgoSessionBucket[]): string {
  if (sessions.length === 0) return "true";
  const parts: string[] = [];
  if (sessions.includes("asia")) parts.push("(utcHour >= 0 and utcHour < 7)");
  if (sessions.includes("london")) parts.push("(utcHour >= 7 and utcHour < 12)");
  if (sessions.includes("ny_am")) parts.push("(utcHour >= 12 and utcHour < 17)");
  if (sessions.includes("ny_pm")) parts.push("(utcHour >= 17 and utcHour < 24)");
  return parts.join(" or ");
}

function buildMql5SessionExpr(sessions: AlgoSessionBucket[]): string {
  if (sessions.length === 0) return "true";
  const parts: string[] = [];
  if (sessions.includes("asia")) parts.push("(utcHour >= 0 && utcHour < 7)");
  if (sessions.includes("london")) parts.push("(utcHour >= 7 && utcHour < 12)");
  if (sessions.includes("ny_am")) parts.push("(utcHour >= 12 && utcHour < 17)");
  if (sessions.includes("ny_pm")) parts.push("(utcHour >= 17 && utcHour < 24)");
  return parts.join(" || ");
}

/**
 * Compiles an AlgoStrategySpec into an executable TradingView Pine Script v6 strategy.
 */
export function generateAlgoPineScriptV6(spec: AlgoStrategySpec): string {
  const sym = spec.symbol.toUpperCase();
  const safeName = spec.name.replace(/"/g, "'");
  const htfRes = toPineTf(spec.htfTimeframe);
  const sessionExpr = buildPineSessionExpr(spec.filters.sessions);

  return `//@version=6
strategy("${safeName} [${sym}]", overlay=true, initial_capital=10000, default_qty_type=strategy.cash, commission_type=strategy.commission.percent, commission_value=0.02, process_orders_on_close=true)

// ── Pure Price Action & SMC Parameters (Gate 6 Compliant) ──
triggerType      = "${spec.entry.trigger}"
directionMode    = "${spec.directionMode}"
swingLookback    = input.int(${spec.entry.swingLookback}, "Swing Lookback", minval=3)
sweepLookback    = input.int(${spec.entry.sweepLookback}, "Sweep Lookback", minval=5)
rangeLookback    = input.int(${spec.entry.rangeLookback}, "Range Lookback", minval=8)
fvgMinAtr        = input.float(${spec.entry.fvgMinAtr.toFixed(2)}, "FVG Min ATR", step=0.05)
pinbarWickRatio  = input.float(${spec.entry.pinbarWickRatio.toFixed(2)}, "Pinbar Wick Ratio", step=0.1)

// ── Filters & MTF ──
useHtfBias       = input.bool(${spec.filters.htfBiasAlignment && spec.htfTimeframe !== "none" ? "true" : "false"}, "HTF Bias Alignment (${spec.htfTimeframe.toUpperCase()})")
useDisplFilter   = input.bool(${spec.filters.requireDisplacement ? "true" : "false"}, "Require Displacement")
displacementAtr  = input.float(${spec.filters.displacementAtr.toFixed(2)}, "Displacement ATR Mult", step=0.1)
useDpZone        = input.bool(${spec.filters.discountPremiumZone ? "true" : "false"}, "Discount / Premium Filter")

// ── Risk & Exit ──
slMode           = input.string("${spec.exit.slMode}", "Stop Loss Mode", options=["swing", "atr", "zone_edge"])
slAtrMult        = input.float(${spec.exit.slAtrMult.toFixed(2)}, "SL ATR Mult", step=0.1)
slBufferAtr      = input.float(${spec.exit.slBufferAtr.toFixed(2)}, "SL Buffer ATR", step=0.05)
tpRr             = input.float(${spec.exit.tpRr.toFixed(2)}, "Take Profit R:R", step=0.1)
tp1Rr            = input.float(${(spec.exit.tp1Rr ?? 1.0).toFixed(2)}, "TP1 Partial R:R", step=0.1)
tp1ClosePct      = input.float(${spec.exit.tp1ClosePct.toFixed(0)}, "TP1 Close %", minval=0, maxval=90)
moveToBeAtTp1    = input.bool(${spec.exit.moveToBeAtTp1 ? "true" : "false"}, "Move SL to BE at TP1")
riskPct          = input.float(${spec.exit.riskPercent.toFixed(2)}, "Risk % Equity", step=0.1)
cooldownBars     = input.int(${spec.exit.cooldownBars}, "Cooldown Bars", minval=0)

// ── Pure Price Action Volatility (True Range ATR) ──
trVal = ta.tr(true)
atr14 = ta.sma(trVal, 14)

// ── Causal Confirmed Swings (3 left, 2 right) ──
ph = ta.pivothigh(high, 3, 2)
pl = ta.pivotlow(low, 3, 2)
var float lastSwingHigh = high
var float lastSwingLow  = low
if not na(ph)
    lastSwingHigh := ph
if not na(pl)
    lastSwingLow := pl

// ── Market Structure (BOS / CHoCH) ──
var int ltfBias = 0
var int barsSinceBos = 999
var int lastBosDir = 0
var int barsSinceChoch = 999
var int lastChochDir = 0

barsSinceBos += 1
barsSinceChoch += 1

if close > lastSwingHigh
    if ltfBias == -1
        barsSinceChoch := 0
        lastChochDir := 1
    else
        barsSinceBos := 0
        lastBosDir := 1
    ltfBias := 1
else if close < lastSwingLow
    if ltfBias == 1
        barsSinceChoch := 0
        lastChochDir := -1
    else
        barsSinceBos := 0
        lastBosDir := -1
    ltfBias := -1

// ── Causal HTF Bias Alignment (No Repaint) ──
f_htfBias() =>
    hPh = ta.pivothigh(high, 3, 2)
    hPl = ta.pivotlow(low, 3, 2)
    var float hSwH = high
    var float hSwL = low
    var int hBias = 0
    if not na(hPh)
        hSwH := hPh
    if not na(hPl)
        hSwL := hPl
    if close > hSwH
        hBias := 1
    else if close < hSwL
        hBias := -1
    hBias

htfBiasVal = ${spec.htfTimeframe === "none" ? "0" : `request.security(syminfo.tickerid, "${htfRes}", f_htfBias()[1], lookahead=barmerge.lookahead_off)`}

// ── Active FVG & Order Block Tracking ──
var float bullFvgTop = na
var float bullFvgBot = na
var float bearFvgTop = na
var float bearFvgBot = na

if low > high[2] and (low - high[2]) >= atr14 * fvgMinAtr
    bullFvgTop := low
    bullFvgBot := high[2]
if high < low[2] and (low[2] - high) >= atr14 * fvgMinAtr
    bearFvgTop := low[2]
    bearFvgBot := high

// ── Session Filter (UTC) ──
utcHour = hour(time, "UTC")
inSession = ${sessionExpr}

// ── Candle Geometry & Liquidity Sweeps ──
bodySize   = math.abs(close - open)
upperWick  = high - math.max(open, close)
lowerWick  = math.min(open, close) - low
safeBody   = math.max(bodySize, atr14 * 0.05)

priorSwHigh = ta.highest(high[1], sweepLookback)
priorSwLow  = ta.lowest(low[1], sweepLookback)
rngHigh     = ta.highest(high[1], rangeLookback)
rngLow      = ta.lowest(low[1], rangeLookback)

bullSweep = low < priorSwLow and close > priorSwLow and close > open
bearSweep = high > priorSwHigh and close < priorSwHigh and close < open
bullFvgHit = not na(bullFvgTop) and low <= ${spec.entry.fvgEntryMode === "ce50" ? "(bullFvgTop + bullFvgBot) * 0.5" : "bullFvgTop"} and close >= bullFvgBot and close > open
bearFvgHit = not na(bearFvgTop) and high >= ${spec.entry.fvgEntryMode === "ce50" ? "(bearFvgTop + bearFvgBot) * 0.5" : "bearFvgBot"} and close <= bearFvgTop and close < open
bullEngulf = close[1] < open[1] and close > open and close >= open[1] and open <= close[1] and bodySize >= atr14 * 0.35
bearEngulf = close[1] > open[1] and close < open and close <= open[1] and open >= close[1] and bodySize >= atr14 * 0.35
bullPinbar = (lowerWick / safeBody) >= pinbarWickRatio
bearPinbar = (upperWick / safeBody) >= pinbarWickRatio
bullBreak  = close[1] > rngHigh[1] and low <= rngHigh[1] + atr14 * 0.2 and close > rngHigh[1] and close > open
bearBreak  = close[1] < rngLow[1] and high >= rngLow[1] - atr14 * 0.2 and close < rngLow[1] and close < open

rawLongTrigger = switch triggerType
    "liquidity_sweep_reversal" => bullSweep
    "fvg_retest"               => bullFvgHit
    "choch_reversal"           => lastChochDir == 1 and barsSinceChoch == 0
    "bos_pullback"             => lastBosDir == 1 and barsSinceBos >= 1 and barsSinceBos <= swingLookback and close > open
    "engulfing_at_structure"   => bullEngulf and ltfBias >= 0
    "pinbar_rejection"         => bullPinbar
    "range_breakout_retest"    => bullBreak
    => lastBosDir == 1 and barsSinceBos <= swingLookback and close > open

rawShortTrigger = switch triggerType
    "liquidity_sweep_reversal" => bearSweep
    "fvg_retest"               => bearFvgHit
    "choch_reversal"           => lastChochDir == -1 and barsSinceChoch == 0
    "bos_pullback"             => lastBosDir == -1 and barsSinceBos >= 1 and barsSinceBos <= swingLookback and close < open
    "engulfing_at_structure"   => bearEngulf and ltfBias <= 0
    "pinbar_rejection"         => bearPinbar
    "range_breakout_retest"    => bearBreak
    => lastBosDir == -1 and barsSinceBos <= swingLookback and close < open

rangeSpan = math.max(lastSwingHigh - lastSwingLow, atr14 * 0.5)
rangePos  = (close - lastSwingLow) / rangeSpan
displOk   = not useDisplFilter or bodySize >= atr14 * displacementAtr

longAllowed  = directionMode != "short_only" and inSession and displOk and (not useHtfBias or htfBiasVal == 1) and (not useDpZone or rangePos <= 0.5)
shortAllowed = directionMode != "long_only"  and inSession and displOk and (not useHtfBias or htfBiasVal == -1) and (not useDpZone or rangePos >= 0.5)

var int lastExitBar = -999
if strategy.position_size == 0 and strategy.position_size[1] != 0
    lastExitBar := bar_index

canEnter = strategy.position_size == 0 and (bar_index - lastExitBar) >= cooldownBars

var float activeSl = na
var float activeTp1 = na
var float activeTp2 = na
var bool  tp1Done = false

if canEnter and rawLongTrigger and longAllowed
    slDist = slMode == "atr" ? atr14 * slAtrMult : math.max(atr14 * 0.4, close - (lastSwingLow - atr14 * slBufferAtr))
    activeSl  := close - slDist
    activeTp1 := close + slDist * tp1Rr
    activeTp2 := close + slDist * tpRr
    tp1Done   := false
    qtyUnits  = (strategy.equity * (riskPct / 100.0)) / slDist
    strategy.entry("LONG", strategy.long, qty=qtyUnits)

if canEnter and rawShortTrigger and shortAllowed
    slDist = slMode == "atr" ? atr14 * slAtrMult : math.max(atr14 * 0.4, (lastSwingHigh + atr14 * slBufferAtr) - close)
    activeSl  := close + slDist
    activeTp1 := close - slDist * tp1Rr
    activeTp2 := close - slDist * tpRr
    tp1Done   := false
    qtyUnits  = (strategy.equity * (riskPct / 100.0)) / slDist
    strategy.entry("SHORT", strategy.short, qty=qtyUnits)

if strategy.position_size > 0
    if not tp1Done and tp1ClosePct > 0 and high >= activeTp1
        tp1Done := true
        strategy.close("LONG", qty_percent=tp1ClosePct, comment="TP1")
        if moveToBeAtTp1
            activeSl := strategy.position_avg_price
    strategy.exit("LONG_EXIT", "LONG", stop=activeSl, limit=activeTp2)

if strategy.position_size < 0
    if not tp1Done and tp1ClosePct > 0 and low <= activeTp1
        tp1Done := true
        strategy.close("SHORT", qty_percent=tp1ClosePct, comment="TP1")
        if moveToBeAtTp1
            activeSl := strategy.position_avg_price
    strategy.exit("SHORT_EXIT", "SHORT", stop=activeSl, limit=activeTp2)

plot(lastSwingHigh, "Swing High", color=color.new(color.gray, 60), style=plot.style_stepline)
plot(lastSwingLow,  "Swing Low",  color=color.new(color.gray, 60), style=plot.style_stepline)
`;
}

function toMql5Tf(tf: AlgoTimeframe | AlgoHtfTimeframe): string {
  switch (tf) {
    case "m5":
      return "PERIOD_M5";
    case "m15":
      return "PERIOD_M15";
    case "m30":
      return "PERIOD_M30";
    case "h1":
      return "PERIOD_H1";
    case "h4":
      return "PERIOD_H4";
    case "d1":
      return "PERIOD_D1";
    default:
      return "PERIOD_CURRENT";
  }
}

/**
 * Compiles an AlgoStrategySpec into a complete MetaTrader 5 MQL5 Expert Advisor.
 */
export function generateAlgoMql5Ea(spec: AlgoStrategySpec): string {
  const sym = spec.symbol.toUpperCase();
  const safeName = spec.name.replace(/"/g, "'");
  const ltfEnum = toMql5Tf(spec.timeframe);
  const htfEnum = spec.htfTimeframe === "none" ? "PERIOD_H1" : toMql5Tf(spec.htfTimeframe);
  const sessionCond = buildMql5SessionExpr(spec.filters.sessions);

  return `//+------------------------------------------------------------------+
//|                                   AlgoLab_${sym}_${spec.entry.trigger}.mq5
//|                         Generated by Charterm Algo Lab (Gate 6)
//+------------------------------------------------------------------+
#property copyright "Charterm Algo Lab"
#property version   "1.00"
#property strict

#include <Trade\\Trade.mqh>

// ── Strategy Parameters ──
input string   InpStrategyName   = "${safeName}";
input ulong    InpMagicNumber    = 940210;
input double   InpRiskPercent    = ${spec.exit.riskPercent.toFixed(2)};     // Risk % per trade
input double   InpTpRr           = ${spec.exit.tpRr.toFixed(2)};          // Final Take Profit R:R
input double   InpTp1Rr          = ${(spec.exit.tp1Rr ?? 1.0).toFixed(2)};// Partial TP1 R:R
input double   InpTp1ClosePct    = ${spec.exit.tp1ClosePct.toFixed(0)};   // % Closed at TP1
input bool     InpMoveBeAtTp1    = ${spec.exit.moveToBeAtTp1 ? "true" : "false"}; // Move SL to BE at TP1
input int      InpSweepLookback  = ${spec.entry.sweepLookback};           // Sweep Lookback Bars
input int      InpSwingLookback  = ${spec.entry.swingLookback};           // Structure Lookback Bars
input int      InpRangeLookback  = ${spec.entry.rangeLookback};           // Range Lookback Bars
input double   InpSlAtrMult      = ${spec.exit.slAtrMult.toFixed(2)};     // ATR Stop Multiplier
input double   InpSlBufferAtr    = ${spec.exit.slBufferAtr.toFixed(2)};   // Structural SL Buffer (ATR)
input bool     InpUseHtfBias     = ${spec.filters.htfBiasAlignment && spec.htfTimeframe !== "none" ? "true" : "false"};
input int      InpCooldownBars   = ${spec.exit.cooldownBars};

CTrade trade;
datetime g_lastBarTime = 0;
int      g_cooldownLeft = 0;
bool     g_tp1Done = false;

//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber(InpMagicNumber);
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
double CalcAtr14(ENUM_TIMEFRAMES tf, int shift = 1)
{
   double sum = 0.0;
   for(int i = shift; i < shift + 14; i++)
   {
      double hi = iHigh(_Symbol, tf, i);
      double lo = iLow(_Symbol, tf, i);
      double pc = iClose(_Symbol, tf, i + 1);
      double tr = MathMax(hi - lo, MathMax(MathAbs(hi - pc), MathAbs(lo - pc)));
      sum += tr;
   }
   return MathMax(sum / 14.0, _Point * 10.0);
}

//+------------------------------------------------------------------+
int GetStructureBias(ENUM_TIMEFRAMES tf, int lookback)
{
   int hiIdx = iHighest(_Symbol, tf, MODE_HIGH, lookback, 2);
   int loIdx = iLowest(_Symbol, tf, MODE_LOW, lookback, 2);
   double swH = iHigh(_Symbol, tf, hiIdx);
   double swL = iLow(_Symbol, tf, loIdx);
   double cl  = iClose(_Symbol, tf, 1);
   if(cl > swH) return 1;
   if(cl < swL) return -1;
   double mid = (swH + swL) * 0.5;
   return (cl >= mid) ? 1 : -1;
}

//+------------------------------------------------------------------+
bool IsInAllowedSession()
{
   MqlDateTime dt;
   TimeGMT(dt);
   int utcHour = dt.hour;
   return (${sessionCond});
}

//+------------------------------------------------------------------+
double CalcLotSize(double slDistance)
{
   if(slDistance <= 0.0) return SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   double riskMoney = balance * (InpRiskPercent / 100.0);
   double tickVal  = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSize = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   if(tickVal <= 0.0 || tickSize <= 0.0) return SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double rawLots = riskMoney / ((slDistance / tickSize) * tickVal);
   double step    = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
   double minLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot  = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double lots    = MathFloor(rawLots / step) * step;
   return MathMax(minLot, MathMin(maxLot, lots));
}

//+------------------------------------------------------------------+
void ManageOpenPosition()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(!PositionSelectByTicket(ticket)) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != InpMagicNumber) continue;

      long   type  = PositionGetInteger(POSITION_TYPE);
      double openP = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl    = PositionGetDouble(POSITION_SL);
      double tp    = PositionGetDouble(POSITION_TP);
      double vol   = PositionGetDouble(POSITION_VOLUME);
      double risk  = MathAbs(openP - sl);
      if(risk <= 0.0) continue;

      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);

      if(!g_tp1Done && InpTp1Rr > 0.0)
      {
         bool hitTp1 = (type == POSITION_TYPE_BUY)
            ? (bid >= openP + risk * InpTp1Rr)
            : (ask <= openP - risk * InpTp1Rr);
         if(hitTp1)
         {
            g_tp1Done = true;
            if(InpTp1ClosePct > 0.0 && InpTp1ClosePct < 95.0)
            {
               double step = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);
               double minLot = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
               double closeVol = MathFloor((vol * (InpTp1ClosePct / 100.0)) / step) * step;
               if(closeVol >= minLot && (vol - closeVol) >= minLot)
                  trade.PositionClosePartial(ticket, closeVol);
            }
            if(InpMoveBeAtTp1)
               trade.PositionModify(ticket, openP, tp);
         }
      }
   }
}

//+------------------------------------------------------------------+
void OnTick()
{
   ManageOpenPosition();

   datetime barTime = iTime(_Symbol, ${ltfEnum}, 0);
   if(barTime == g_lastBarTime) return;
   g_lastBarTime = barTime;

   if(g_cooldownLeft > 0) g_cooldownLeft--;

   // Skip if already holding a position for this strategy
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(PositionSelectByTicket(ticket) &&
         PositionGetString(POSITION_SYMBOL) == _Symbol &&
         PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
         return;
   }
   g_tp1Done = false;
   if(g_cooldownLeft > 0 || !IsInAllowedSession()) return;

   double atr = CalcAtr14(${ltfEnum}, 1);
   double o1 = iOpen(_Symbol, ${ltfEnum}, 1);
   double h1 = iHigh(_Symbol, ${ltfEnum}, 1);
   double l1 = iLow(_Symbol, ${ltfEnum}, 1);
   double c1 = iClose(_Symbol, ${ltfEnum}, 1);
   double c2 = iClose(_Symbol, ${ltfEnum}, 2);

   int swHIdx = iHighest(_Symbol, ${ltfEnum}, MODE_HIGH, InpSweepLookback, 2);
   int swLIdx = iLowest(_Symbol, ${ltfEnum}, MODE_LOW, InpSweepLookback, 2);
   double priorHigh = iHigh(_Symbol, ${ltfEnum}, swHIdx);
   double priorLow  = iLow(_Symbol, ${ltfEnum}, swLIdx);

   int htfBias = InpUseHtfBias ? GetStructureBias(${htfEnum}, InpSwingLookback) : 0;

   bool buySignal = false;
   bool sellSignal = false;
   string trigger = "${spec.entry.trigger}";

   if(trigger == "liquidity_sweep_reversal")
   {
      buySignal  = (l1 < priorLow && c1 > priorLow && c1 > o1);
      sellSignal = (h1 > priorHigh && c1 < priorHigh && c1 < o1);
   }
   else if(trigger == "fvg_retest")
   {
      double fvgTop = l1;
      double fvgBot = iHigh(_Symbol, ${ltfEnum}, 3);
      buySignal  = (iLow(_Symbol, ${ltfEnum}, 2) > iHigh(_Symbol, ${ltfEnum}, 4) && l1 <= iLow(_Symbol, ${ltfEnum}, 2) && c1 > o1);
      sellSignal = (iHigh(_Symbol, ${ltfEnum}, 2) < iLow(_Symbol, ${ltfEnum}, 4) && h1 >= iHigh(_Symbol, ${ltfEnum}, 2) && c1 < o1);
   }
   else if(trigger == "pinbar_rejection")
   {
      double body = MathMax(MathAbs(c1 - o1), atr * 0.05);
      double lw = MathMin(o1, c1) - l1;
      double uw = h1 - MathMax(o1, c1);
      buySignal  = (lw / body >= ${spec.entry.pinbarWickRatio.toFixed(2)});
      sellSignal = (uw / body >= ${spec.entry.pinbarWickRatio.toFixed(2)});
   }
   else if(trigger == "range_breakout_retest")
   {
      int rH = iHighest(_Symbol, ${ltfEnum}, MODE_HIGH, InpRangeLookback, 3);
      int rL = iLowest(_Symbol, ${ltfEnum}, MODE_LOW, InpRangeLookback, 3);
      double boxH = iHigh(_Symbol, ${ltfEnum}, rH);
      double boxL = iLow(_Symbol, ${ltfEnum}, rL);
      buySignal  = (c2 > boxH && l1 <= boxH + atr * 0.2 && c1 > boxH && c1 > o1);
      sellSignal = (c2 < boxL && h1 >= boxL - atr * 0.2 && c1 < boxL && c1 < o1);
   }
   else
   {
      // Structural BOS / CHoCH / Engulfing / OB confirmation
      buySignal  = (c1 > priorHigh && c1 > o1);
      sellSignal = (c1 < priorLow && c1 < o1);
   }

   if(InpUseHtfBias)
   {
      if(htfBias != 1)  buySignal = false;
      if(htfBias != -1) sellSignal = false;
   }

   ${spec.directionMode === "long_only" ? "sellSignal = false;" : spec.directionMode === "short_only" ? "buySignal = false;" : ""}

   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);

   if(buySignal)
   {
      double sl = ("${spec.exit.slMode}" == "atr")
         ? ask - atr * InpSlAtrMult
         : MathMin(ask - atr * 0.4, priorLow - atr * InpSlBufferAtr);
      double riskDist = ask - sl;
      double tp = ask + riskDist * InpTpRr;
      double lots = CalcLotSize(riskDist);
      if(trade.Buy(lots, _Symbol, ask, sl, tp, InpStrategyName))
         g_cooldownLeft = InpCooldownBars;
   }
   else if(sellSignal)
   {
      double sl = ("${spec.exit.slMode}" == "atr")
         ? bid + atr * InpSlAtrMult
         : MathMax(bid + atr * 0.4, priorHigh + atr * InpSlBufferAtr);
      double riskDist = sl - bid;
      double tp = bid - riskDist * InpTpRr;
      double lots = CalcLotSize(riskDist);
      if(trade.Sell(lots, _Symbol, bid, sl, tp, InpStrategyName))
         g_cooldownLeft = InpCooldownBars;
   }
}
//+------------------------------------------------------------------+
`;
}
