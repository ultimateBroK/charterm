//+------------------------------------------------------------------+
//|                                  MT5_Prop_Monitor_ReadOnly.mq5   |
//|               Copyright 2026, Chat Lab MT5 Monitor               |
//|    https://github.com/ultimatebrok/chat-test                    |
//+------------------------------------------------------------------+
#property copyright "Chat Lab MT5 Monitor"
#property link      "https://github.com/ultimatebrok/chat-test"
#property version   "1.00"
#property description "100% READ-ONLY / PASSIVE MONITOR EA FOR PROP FIRMS (DEPOSIT / TRADE SAFE)."
#property description "GUARANTEED NO TRADE EXECUTION, NO OrderSend, NO OrderClose, NO OrderModify."

//--- Input parameters
input string   InpWebhookUrl = "http://localhost:3000/api/mt5/webhook"; // Webhook URL of Chat Lab
input int      InpSyncIntervalSeconds = 5;                                // Sync interval (seconds)
input string   InpSecretKey  = "";                                       // Optional Secret Key

//--- Global variables
datetime g_lastSyncTime = 0;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   Print("MT5 Prop Monitor Read-Only EA initialized successfully.");
   Print("READ-ONLY MODE: No trading actions will ever be performed.");
   EventSetTimer(InpSyncIntervalSeconds);
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
   Print("MT5 Prop Monitor Read-Only EA deinitialized.");
}

//+------------------------------------------------------------------+
//| Expert timer function                                            |
//+------------------------------------------------------------------+
void OnTimer()
{
   SyncAccountData();
}

//+------------------------------------------------------------------+
//| Read Account & Positions and send Webhook POST                   |
//+------------------------------------------------------------------+
void SyncAccountData()
{
   // 1. Read Account Summary
   long login = AccountInfoInteger(ACCOUNT_LOGIN);
   string broker = AccountInfoString(ACCOUNT_COMPANY);
   string server = AccountInfoString(ACCOUNT_SERVER);
   string currency = AccountInfoString(ACCOUNT_CURRENCY);
   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   double margin = AccountInfoDouble(ACCOUNT_MARGIN);
   double freeMargin = AccountInfoDouble(ACCOUNT_MARGIN_FREE);
   double marginLevel = AccountInfoDouble(ACCOUNT_MARGIN_LEVEL);
   double profit = AccountInfoDouble(ACCOUNT_PROFIT);
   long leverage = AccountInfoInteger(ACCOUNT_LEVERAGE);

   // Construct JSON payload
   string json = "{";
   json += "\"secretKey\":\"" + InpSecretKey + "\",";
   json += "\"account\":{";
   json += "\"login\":" + IntegerToString(login) + ",";
   json += "\"broker\":\"" + EscapeJson(broker) + "\",";
   json += "\"server\":\"" + EscapeJson(server) + "\",";
   json += "\"currency\":\"" + EscapeJson(currency) + "\",";
   json += "\"balance\":" + DoubleToString(balance, 2) + ",";
   json += "\"equity\":" + DoubleToString(equity, 2) + ",";
   json += "\"margin\":" + DoubleToString(margin, 2) + ",";
   json += "\"freeMargin\":" + DoubleToString(freeMargin, 2) + ",";
   json += "\"marginLevel\":" + DoubleToString(marginLevel, 2) + ",";
   json += "\"floatingProfit\":" + DoubleToString(profit, 2) + ",";
   json += "\"leverage\":" + IntegerToString(leverage) + ",";
   json += "\"isLive\":true";
   json += "},";

   // 2. Read Open Positions
   json += "\"positions\":[";
   int totalPositions = PositionsTotal();
   for(int i = 0; i < totalPositions; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket > 0)
      {
         string symbol = PositionGetString(POSITION_SYMBOL);
         ENUM_POSITION_TYPE type = (ENUM_POSITION_TYPE)PositionGetInteger(POSITION_TYPE);
         double volume = PositionGetDouble(POSITION_VOLUME);
         double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
         double currentPrice = PositionGetDouble(POSITION_PRICE_CURRENT);
         double sl = PositionGetDouble(POSITION_SL);
         double tp = PositionGetDouble(POSITION_TP);
         double posProfit = PositionGetDouble(POSITION_PROFIT);
         double swap = PositionGetDouble(POSITION_SWAP);
         string comment = PositionGetString(POSITION_COMMENT);
         datetime openTime = (datetime)PositionGetInteger(POSITION_TIME);

         string typeStr = (type == POSITION_TYPE_BUY) ? "BUY" : "SELL";

         if(i > 0) json += ",";
         json += "{";
         json += "\"ticket\":" + IntegerToString(ticket) + ",";
         json += "\"symbol\":\"" + EscapeJson(symbol) + "\",";
         json += "\"type\":\"" + typeStr + "\",";
         json += "\"volume\":" + DoubleToString(volume, 2) + ",";
         json += "\"openPrice\":" + DoubleToString(openPrice, 5) + ",";
         json += "\"currentPrice\":" + DoubleToString(currentPrice, 5) + ",";
         json += "\"sl\":" + DoubleToString(sl, 5) + ",";
         json += "\"tp\":" + DoubleToString(tp, 5) + ",";
         json += "\"profit\":" + DoubleToString(posProfit, 2) + ",";
         json += "\"swap\":" + DoubleToString(swap, 2) + ",";
         json += "\"commission\":0.0,";
         json += "\"openTime\":\"" + TimeToString(openTime, TIME_DATE|TIME_SECONDS) + "\",";
         json += "\"comment\":\"" + EscapeJson(comment) + "\"";
         json += "}";
      }
   }
   json += "]}";

   // Send HTTP POST Request
   char postData[];
   StringToCharArray(json, postData, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(postData, ArraySize(postData) - 1); // remove trailing null char

   char resultData[];
   string resultHeaders;
   string headers = "Content-Type: application/json\r\n";

   int res = WebRequest("POST", InpWebhookUrl, headers, 3000, postData, resultData, resultHeaders);
   if(res == 200) {
      // Print("MT5 Prop Monitor sync OK");
   } else {
      Print("MT5 Prop Monitor WebRequest warning code: ", res, ". Ensure WebRequest URL is added in MT5 Options -> Expert Advisors.");
   }
}

// Helper to escape JSON strings
string EscapeJson(string text)
{
   StringReplace(text, "\\", "\\\\");
   StringReplace(text, "\"", "\\\"");
   StringReplace(text, "\r", "");
   StringReplace(text, "\n", " ");
   return text;
}
