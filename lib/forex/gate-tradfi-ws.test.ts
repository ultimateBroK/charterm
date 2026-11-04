import { describe, expect, it } from "bun:test";
import {
  toGateTradFiSymbol,
  fromGateTradFiSymbol,
  isTradFiSymbol,
  GateTradFiWsClient,
} from "./gate-tradfi-ws";
import type { M1Bar } from "./candle-aggregator";

describe("Gate TradFi WS Client", () => {
  describe("symbol mapping and detection", () => {
    it("normalizes various FX/Metals format to Gate TradFi format", () => {
      expect(toGateTradFiSymbol("XAUUSD")).toBe("XAUUSD");
      expect(toGateTradFiSymbol("XAU/USD")).toBe("XAUUSD");
      expect(toGateTradFiSymbol("EURUSD.pro")).toBe("EURUSD");
      expect(toGateTradFiSymbol("EURUSDm")).toBe("EURUSD");
      expect(toGateTradFiSymbol("GBPUSD.raw")).toBe("GBPUSD");
      expect(toGateTradFiSymbol("USD_JPY")).toBe("USDJPY");
    });

    it("extracts symbol from Gate TradFi name or pair", () => {
      expect(fromGateTradFiSymbol("1m_XAUUSD")).toBe("XAUUSD");
      expect(fromGateTradFiSymbol("5m_EURUSD")).toBe("EURUSD");
      expect(fromGateTradFiSymbol("XAUUSD")).toBe("XAUUSD");
    });

    it("correctly identifies TradFi symbols vs crypto", () => {
      expect(isTradFiSymbol("XAUUSD")).toBe(true);
      expect(isTradFiSymbol("EURUSD")).toBe(true);
      expect(isTradFiSymbol("GBPUSD")).toBe(true);
      expect(isTradFiSymbol("USDJPY")).toBe(true);
      expect(isTradFiSymbol("BTCUSD")).toBe(false);
      expect(isTradFiSymbol("ETHUSD")).toBe(false);
      expect(isTradFiSymbol("SOL_USDT")).toBe(false);
    });
  });

  describe("GateTradFiWsClient message handling", () => {
    it("parses in-flight candlestick update (w: false) with source gate-tradfi-ws", () => {
      const client = new GateTradFiWsClient("ws://mock", undefined, { autoConnect: false });
      const received: { bar: M1Bar; isClosed?: boolean }[] = [];

      client.subscribe("XAUUSD", (bar, isClosed) => {
        received.push({ bar, isClosed });
      });

      const updateMsg = {
        time: 1792660649533,
        channel: "tradfi.candlesticks",
        event: "update",
        result: [
          {
            t: 1792660620,
            n: "1m_XAUUSD",
            v: "15",
            c: "4085.80",
            h: "4086.37",
            l: "4085.50",
            o: "4086.05",
            a: "0",
            w: false,
          },
        ],
      };

      client.handleMessage(JSON.stringify(updateMsg));

      expect(received.length).toBe(1);
      const { bar, isClosed } = received[0]!;
      expect(bar.time).toBe(1792660620);
      expect(bar.open).toBe(4086.05);
      expect(bar.high).toBe(4086.37);
      expect(bar.low).toBe(4085.5);
      expect(bar.close).toBe(4085.8);
      expect(bar.volume).toBe(15);
      expect(bar.source).toBe("gate-tradfi-ws");
      expect(bar.isClosed).toBe(false);
      expect(isClosed).toBe(false);

      client.disconnect();
    });

    it("parses finalized candlestick (w: true) when window closes", () => {
      const client = new GateTradFiWsClient("ws://mock", undefined, { autoConnect: false });
      const received: { bar: M1Bar; isClosed?: boolean }[] = [];

      client.subscribe("EURUSD", (bar, isClosed) => {
        received.push({ bar, isClosed });
      });

      const closedMsg = {
        time: 1792660680000,
        channel: "tradfi.candlesticks",
        event: "update",
        result: {
          t: 1792660620,
          n: "1m_EURUSD",
          v: "42",
          c: "1.12350",
          h: "1.12360",
          l: "1.12310",
          o: "1.12320",
          w: true,
        },
      };

      client.handleMessage(JSON.stringify(closedMsg));

      expect(received.length).toBe(1);
      const { bar, isClosed } = received[0]!;
      expect(bar.time).toBe(1792660620);
      expect(bar.close).toBe(1.1235);
      expect(bar.isClosed).toBe(true);
      expect(isClosed).toBe(true);

      client.disconnect();
    });

    it("safely ignores tradfi.pong heartbeat response", () => {
      const client = new GateTradFiWsClient("ws://mock", undefined, { autoConnect: false });
      let called = false;
      client.subscribe("XAUUSD", () => {
        called = true;
      });

      client.handleMessage(
        JSON.stringify({
          time: 1792660656778,
          channel: "tradfi.pong",
          conn_id: "test-id",
        })
      );

      expect(called).toBe(false);
      client.disconnect();
    });

    it("supports multi-subscriber fan-out and unsubscription", () => {
      const client = new GateTradFiWsClient("ws://mock", undefined, { autoConnect: false });
      let countA = 0;
      let countB = 0;

      const unsubA = client.subscribe("XAUUSD", () => {
        countA++;
      });
      const unsubB = client.subscribe("XAUUSD", () => {
        countB++;
      });

      const msg = {
        channel: "tradfi.candlesticks",
        event: "update",
        result: [
          {
            t: 1792660620,
            n: "1m_XAUUSD",
            c: "4080.00",
            o: "4079.00",
            h: "4081.00",
            l: "4078.00",
            w: false,
          },
        ],
      };

      client.handleMessage(JSON.stringify(msg));
      expect(countA).toBe(1);
      expect(countB).toBe(1);

      // Unsubscribe A only
      unsubA();
      client.handleMessage(JSON.stringify(msg));
      expect(countA).toBe(1);
      expect(countB).toBe(2);

      // Unsubscribe B
      unsubB();
      expect(client.activeSubscriptions.length).toBe(0);

      client.disconnect();
    });
  });
});
