export type StrategyExportParams = {
  symbol: string;
  timeframe?: string;
  direction: "BUY" | "SELL" | "WAIT";
  entryPrice?: number;
  stopLoss?: number;
  takeProfit?: number;
  takeProfit2?: number;
  lotSize?: number;
  riskReward?: string;
  thesis?: string;
};

/**
 * Generates clean TradingView Pine Script v6 indicator code
 */
export function generatePineScriptV6(params: StrategyExportParams): string {
  const symbol = (params.symbol || "XAUUSD").toUpperCase();
  const dir = params.direction === "SELL" ? "SELL" : "BUY";
  const entry = params.entryPrice ?? 2642.5;
  const sl = params.stopLoss ?? (dir === "BUY" ? entry - 6.5 : entry + 6.5);
  const tp = params.takeProfit ?? (dir === "BUY" ? entry + 15.5 : entry - 15.5);
  const tp2 = params.takeProfit2 ?? (dir === "BUY" ? entry + 25.0 : entry - 25.0);
  const rr = params.riskReward || "1:2.4";
  const lot = params.lotSize ?? 0.5;

  return `//@version=6
indicator("SMC Desk Plan - ${symbol} (${dir})", overlay=true)

// ── Trade Plan Parameters ──
entryPrice = input.float(${entry.toFixed(2)}, "Entry Price", group="SMC Execution Levels")
slPrice    = input.float(${sl.toFixed(2)}, "Stop Loss", group="SMC Execution Levels")
tp1Price   = input.float(${tp.toFixed(2)}, "Take Profit 1", group="SMC Execution Levels")
tp2Price   = input.float(${tp2.toFixed(2)}, "Take Profit 2", group="SMC Execution Levels")
isLong     = input.bool(${dir === "BUY" ? "true" : "false"}, "Direction is Long", group="SMC Execution Levels")

// ── Colors ──
colorEntry = color.new(color.cyan, 0)
colorSl    = color.new(color.red, 0)
colorTp    = color.new(color.green, 0)
colorTp2   = color.new(color.emerald, 0)

// ── Horizontal Price Lines ──
var line lineEntry = na
var line lineSl    = na
var line lineTp1   = na
var line lineTp2   = na

if barstate.islast
    line.delete(lineEntry)
    line.delete(lineSl)
    line.delete(lineTp1)
    line.delete(lineTp2)

    lineEntry := line.new(bar_index - 30, entryPrice, bar_index + 20, entryPrice, color=colorEntry, width=2, style=line.style_dashed)
    lineSl    := line.new(bar_index - 30, slPrice,    bar_index + 20, slPrice,    color=colorSl,    width=2, style=line.style_solid)
    lineTp1   := line.new(bar_index - 30, tp1Price,   bar_index + 20, tp1Price,   color=colorTp,   width=2, style=line.style_solid)
    lineTp2   := line.new(bar_index - 30, tp2Price,   bar_index + 20, tp2Price,   color=colorTp2,  width=1, style=line.style_dotted)

    label.new(bar_index + 20, entryPrice, "ENTRY: " + str.tostring(entryPrice), color=colorEntry, textcolor=color.black, style=label.style_label_left, size=size.small)
    label.new(bar_index + 20, slPrice,    "SL: "    + str.tostring(slPrice),    color=colorSl,    textcolor=color.white, style=label.style_label_left, size=size.small)
    label.new(bar_index + 20, tp1Price,   "TP1: "   + str.tostring(tp1Price),   color=colorTp,   textcolor=color.black, style=label.style_label_left, size=size.small)
    label.new(bar_index + 20, tp2Price,   "TP2: "   + str.tostring(tp2Price),   color=colorTp2,  textcolor=color.black, style=label.style_label_left, size=size.small)

// ── Institutional Watermark Dashboard ──
var table deskTable = table.new(position.top_right, 2, 5, bgcolor=color.new(#09090b, 10), border_color=color.new(#27272a, 0), border_width=1)
if barstate.islast
    table.cell(deskTable, 0, 0, "Trading Desk Plan", text_color=color.white, text_size=size.small, bgcolor=color.new(#18181b, 0))
    table.cell(deskTable, 1, 0, "${symbol} (${dir})", text_color=${dir === "BUY" ? "color.green" : "color.red"}, text_size=size.small, bgcolor=color.new(#18181b, 0))
    
    table.cell(deskTable, 0, 1, "R:R Ratio", text_color=color.gray, text_size=size.small)
    table.cell(deskTable, 1, 1, "${rr}", text_color=color.white, text_size=size.small)

    table.cell(deskTable, 0, 2, "Rec Lot Size", text_color=color.gray, text_size=size.small)
    table.cell(deskTable, 1, 2, "${lot} Lot", text_color=color.yellow, text_size=size.small)

    table.cell(deskTable, 0, 3, "Target Confluence", text_color=color.gray, text_size=size.small)
    table.cell(deskTable, 1, 3, "SMC Order Block", text_color=color.cyan, text_size=size.small)

    table.cell(deskTable, 0, 4, "Engine", text_color=color.gray, text_size=size.tiny)
    table.cell(deskTable, 1, 4, "HKUDS Vibe Quant", text_color=color.emerald, text_size=size.tiny)
`;
}

/**
 * Generates complete MetaTrader 5 MQL5 Expert Advisor source code
 */
export function generateMql5Ea(params: StrategyExportParams): string {
  const symbol = (params.symbol || "XAUUSD").toUpperCase();
  const dir = params.direction === "SELL" ? "SELL" : "BUY";
  const entry = params.entryPrice ?? 2642.5;
  const sl = params.stopLoss ?? (dir === "BUY" ? entry - 6.5 : entry + 6.5);
  const tp = params.takeProfit ?? (dir === "BUY" ? entry + 15.5 : entry - 15.5);
  const lot = params.lotSize ?? 0.5;

  return `//+------------------------------------------------------------------+
//|                                     SMC_Desk_EA_${symbol}.mq5     |
//|                    Generated by Institutional Trading Desk Engine |
//+------------------------------------------------------------------+
#property copyright "Institutional Trading Desk"
#property link      "https://chat-test.local"
#property version   "1.00"
#property strict

#include <Trade\\Trade.mqh>

// ── Inputs ──
input group "── Risk & Volume ──"
input double   InpLotSize       = ${lot.toFixed(2)};      // Order Volume (Lots)
input ulong    InpMagicNumber   = 884920;               // Unique Magic Number
input ulong    InpSlippage      = 10;                   // Maximum Slippage (Points)

input group "── Execution Setup (${dir}) ──"
input double   InpEntryPrice    = ${entry.toFixed(2)};     // Planned Entry Level
input double   InpStopLoss      = ${sl.toFixed(2)};        // Hard Stop Loss Price
input double   InpTakeProfit    = ${tp.toFixed(2)};        // Primary Take Profit Price
input bool     InpAutoBreakEven = true;                 // Move SL to Breakeven at 1R
input double   InpBeTriggerPips = 40.0;                 // Pips profit to trigger Breakeven

// ── Global Objects ──
CTrade trade;
bool   gOrderSent = false;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber(InpMagicNumber);
   trade.SetDeviationInPoints(InpSlippage);
   trade.SetTypeFilling(ORDER_FILLING_FOK);

   PrintFormat("[SMC Desk EA] Initialized for %s (%s). Planned Entry: %.2f | SL: %.2f | TP: %.2f",
               _Symbol, "${dir}", InpEntryPrice, InpStopLoss, InpTakeProfit);
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   PrintFormat("[SMC Desk EA] Deinitialized. Reason: %d", reason);
}

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
{
   // Manage existing position if already open
   for (int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if (ticket > 0 && PositionGetString(POSITION_SYMBOL) == _Symbol && PositionGetInteger(POSITION_MAGIC) == InpMagicNumber)
      {
         ManageBreakeven(ticket);
         return; // Position already running
      }
   }

   // Single-shot limit order placement
   if (!gOrderSent)
   {
      double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);

      if ("${dir}" == "BUY")
      {
         if (ask <= InpEntryPrice + (10 * _Point))
         {
            if (trade.Buy(InpLotSize, _Symbol, ask, InpStopLoss, InpTakeProfit, "SMC Desk Plan Long"))
            {
               Print("[SMC Desk EA] BUY position opened successfully at ", ask);
               gOrderSent = true;
            }
         }
      }
      else if ("${dir}" == "SELL")
      {
         if (bid >= InpEntryPrice - (10 * _Point))
         {
            if (trade.Sell(InpLotSize, _Symbol, bid, InpStopLoss, InpTakeProfit, "SMC Desk Plan Short"))
            {
               Print("[SMC Desk EA] SELL position opened successfully at ", bid);
               gOrderSent = true;
            }
         }
      }
   }
}

//+------------------------------------------------------------------+
//| Move Stop Loss to Entry when in profit                           |
//+------------------------------------------------------------------+
void ManageBreakeven(ulong ticket)
{
   if (!InpAutoBreakEven) return;

   double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
   double currentSl = PositionGetDouble(POSITION_SL);
   double currentTp = PositionGetDouble(POSITION_TP);
   ENUM_POSITION_TYPE type = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);

   double point = SymbolInfoDouble(_Symbol, SYMBOL_POINT);
   double triggerDist = InpBeTriggerPips * point * 10.0;

   if (type == POSITION_TYPE_BUY)
   {
      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      if (bid >= openPrice + triggerDist && (currentSl < openPrice || currentSl == 0))
      {
         trade.PositionModify(ticket, openPrice + (5 * point), currentTp);
         PrintFormat("[SMC Desk EA] Breakeven triggered for Buy ticket #%I64u", ticket);
      }
   }
   else if (type == POSITION_TYPE_SELL)
   {
      double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      if (ask <= openPrice - triggerDist && (currentSl > openPrice || currentSl == 0))
      {
         trade.PositionModify(ticket, openPrice - (5 * point), currentTp);
         PrintFormat("[SMC Desk EA] Breakeven triggered for Sell ticket #%I64u", ticket);
      }
   }
}
`;
}
