#!/usr/bin/env python3
"""
SMC Scanner using the official `smartmoneyconcepts` Python library.
Reads OHLCV bars from stdin (or arguments) and outputs structured JSON
containing Swing Points, FVGs, Order Blocks, Liquidity, and BOS/CHOCH events.
"""

import sys
import json
import numpy as np
import pandas as pd
from smartmoneyconcepts import smc


def sanitize_nan(val, fallback=None):
    if val is None:
        return fallback
    if isinstance(val, (float, np.floating)) and (np.isnan(val) or np.isinf(val)):
        return fallback
    return val


def analyze_ohlcv(bars_data, swing_length=5):
    if not bars_data or len(bars_data) < swing_length * 2:
        return {
            "error": "Insufficient bars data for SMC analysis",
            "fvg": [],
            "orderBlocks": [],
            "bosChoch": [],
            "liquidity": [],
            "swings": []
        }

    # Construct DataFrame
    df = pd.DataFrame(bars_data)
    for col in ["open", "high", "low", "close"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    if "volume" not in df.columns:
        df["volume"] = 100
    else:
        df["volume"] = pd.to_numeric(df["volume"].fillna(100), errors="coerce")

    # Run smartmoneyconcepts calculations
    swings = smc.swing_highs_lows(df, swing_length=swing_length)
    fvg_df = smc.fvg(df)
    bos_df = smc.bos_choch(df, swings)
    ob_df = smc.ob(df, swings)
    liq_df = smc.liquidity(df, swings)

    # Format FVGs
    fvgs = []
    if "FVG" in fvg_df.columns:
        for i, row in fvg_df.iterrows():
            fvg_val = row.get("FVG")
            if pd.notna(fvg_val) and fvg_val != 0:
                top = float(row.get("Top", 0))
                bottom = float(row.get("Bottom", 0))
                mitigated_idx = sanitize_nan(row.get("MitigatedIndex"), None)
                time_val = bars_data[i].get("time", bars_data[i].get("timestamp", i)) if i < len(bars_data) else i

                fvgs.append({
                    "id": f"fvg-{i}",
                    "index": int(i),
                    "time": time_val,
                    "direction": "bull" if fvg_val == 1 else "bear",
                    "top": top,
                    "bottom": bottom,
                    "mitigated": mitigated_idx is not None,
                    "mitigatedIndex": int(mitigated_idx) if mitigated_idx is not None else None
                })

    # Format Order Blocks
    order_blocks = []
    if "OB" in ob_df.columns:
        for i, row in ob_df.iterrows():
            ob_val = row.get("OB")
            if pd.notna(ob_val) and ob_val != 0:
                top = float(row.get("Top", 0))
                bottom = float(row.get("Bottom", 0))
                mitigated_idx = sanitize_nan(row.get("MitigatedIndex"), None)
                pct = float(sanitize_nan(row.get("Percentage"), 0))
                time_val = bars_data[i].get("time", bars_data[i].get("timestamp", i)) if i < len(bars_data) else i

                order_blocks.append({
                    "id": f"ob-{i}",
                    "index": int(i),
                    "time": time_val,
                    "direction": "bull" if ob_val == 1 else "bear",
                    "top": top,
                    "bottom": bottom,
                    "status": "invalidated" if mitigated_idx is not None else "active",
                    "percentage": pct,
                    "mitigatedIndex": int(mitigated_idx) if mitigated_idx is not None else None
                })

    # Format BOS / CHOCH
    bos_choch = []
    if "BOS" in bos_df.columns:
        for i, row in bos_df.iterrows():
            bos_val = row.get("BOS")
            choch_val = row.get("CHOCH")
            level = float(sanitize_nan(row.get("Level"), 0))
            broken_idx = sanitize_nan(row.get("BrokenIndex"), None)
            time_val = bars_data[i].get("time", bars_data[i].get("timestamp", i)) if i < len(bars_data) else i

            if pd.notna(bos_val) and bos_val != 0:
                bos_choch.append({
                    "type": "bos",
                    "direction": "bull" if bos_val == 1 else "bear",
                    "index": int(i),
                    "time": time_val,
                    "level": level,
                    "brokenIndex": int(broken_idx) if broken_idx is not None else None
                })
            elif pd.notna(choch_val) and choch_val != 0:
                bos_choch.append({
                    "type": "choch",
                    "direction": "bull" if choch_val == 1 else "bear",
                    "index": int(i),
                    "time": time_val,
                    "level": level,
                    "brokenIndex": int(broken_idx) if broken_idx is not None else None
                })

    # Format Liquidity Pools
    liquidity = []
    if "Liquidity" in liq_df.columns:
        for i, row in liq_df.iterrows():
            liq_val = row.get("Liquidity")
            if pd.notna(liq_val) and liq_val != 0:
                level = float(sanitize_nan(row.get("Level"), 0))
                swept = bool(sanitize_nan(row.get("Swept"), False))
                end_idx = sanitize_nan(row.get("End"), None)
                time_val = bars_data[i].get("time", bars_data[i].get("timestamp", i)) if i < len(bars_data) else i

                liquidity.append({
                    "side": "buy_side" if liq_val == 1 else "sell_side",
                    "index": int(i),
                    "time": time_val,
                    "level": level,
                    "swept": swept,
                    "endIndex": int(end_idx) if end_idx is not None else None
                })

    return {
        "success": True,
        "totalBars": len(bars_data),
        "fvg": fvgs,
        "orderBlocks": order_blocks,
        "bosChoch": bos_choch,
        "liquidity": liquidity
    }


def main():
    try:
        raw_input = sys.stdin.read().strip()
        if not raw_input:
            # Fallback test generation
            print(json.dumps({"error": "No input data provided via stdin"}))
            return

        payload = json.loads(raw_input)
        bars = payload.get("bars", payload) if isinstance(payload, dict) else payload
        swing_len = payload.get("swing_length", 5) if isinstance(payload, dict) else 5

        result = analyze_ohlcv(bars, swing_length=swing_len)
        print(json.dumps(result))
    except Exception as e:
        print(json.dumps({"error": str(e)}))


if __name__ == "__main__":
    main()
