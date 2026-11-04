import { describe, expect, it, mock } from "bun:test";
import {
  toGateSpotPair,
  fromGateSpotPair,
  isCryptoSymbol,
  GateSpotWsClient,
} from "./gate-ws";

describe("gate-ws client", () => {
  describe("symbol mapping and detection", () => {
    it("maps standard crypto symbols to Gate spot format", () => {
      expect(toGateSpotPair("BTCUSD")).toBe("BTC_USDT");
      expect(toGateSpotPair("ETHUSD")).toBe("ETH_USDT");
      expect(toGateSpotPair("SOLUSD")).toBe("SOL_USDT");
      expect(toGateSpotPair("BTC_USDT")).toBe("BTC_USDT");
    });

    it("maps Gate spot format back to standard crypto symbols", () => {
      expect(fromGateSpotPair("BTC_USDT")).toBe("BTCUSD");
      expect(fromGateSpotPair("ETH_USDT")).toBe("ETHUSD");
    });

    it("correctly identifies crypto symbols vs FX/commodities", () => {
      expect(isCryptoSymbol("BTCUSD")).toBe(true);
      expect(isCryptoSymbol("ETHUSD")).toBe(true);
      expect(isCryptoSymbol("SOLUSD")).toBe(true);
      expect(isCryptoSymbol("EURUSD")).toBe(false);
      expect(isCryptoSymbol("GBPUSD")).toBe(false);
      expect(isCryptoSymbol("XAUUSD")).toBe(false);
      expect(isCryptoSymbol("USDCAD")).toBe(false);
    });
  });

  describe("GateSpotWsClient message handling", () => {
    it("parses candlestick update message and triggers subscriber callback", () => {
      const client = new GateSpotWsClient("ws://mock", { autoConnect: false });
      const receivedBars: any[] = [];

      // Register subscriber without opening real network socket
      client.subscribe("BTCUSD", (bar) => {
        receivedBars.push(bar);
      });

      const sampleMessage = {
        time: 1606292218,
        channel: "spot.candlesticks",
        event: "update",
        result: {
          t: "1606292218",
          v: "1.34",
          c: "19123.4",
          h: "19150.0",
          l: "19100.0",
          o: "19110.0",
          n: "1m_BTC_USDT",
        },
      };

      client.handleMessage(JSON.stringify(sampleMessage));

      expect(receivedBars.length).toBe(1);
      const bar = receivedBars[0];
      expect(bar.time).toBe(1606292218);
      expect(bar.open).toBe(19110.0);
      expect(bar.high).toBe(19150.0);
      expect(bar.low).toBe(19100.0);
      expect(bar.close).toBe(19123.4);
      expect(bar.volume).toBe(1.34);
      expect(bar.source).toBe("gate-ws");

      client.disconnect();
    });
  });
});
