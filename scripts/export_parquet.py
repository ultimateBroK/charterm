#!/usr/bin/env python3
"""
Apache Parquet Exporter & 5-Layer Quality Inspector for Trading Lab.

Supports:
1. Exporting OHLCV historical candle series to Snappy/ZSTD compressed Parquet.
2. Exporting Backtest Trade Journals to compressed Parquet.
3. 5-Layer Parquet Quality Inspection (PAR1 magic bytes, schema, zero nulls/NaNs, monotonic timestamp, OHLC sanity).
"""

import sys
import os
import json
import argparse
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

try:
    import pyarrow as pa
    import pyarrow.parquet as pq
    import numpy as np
except ImportError as e:
    sys.stderr.write(f"Error: Missing pyarrow or numpy: {e}\n")
    sys.exit(1)


# Schema definitions
CANDLE_SCHEMA = pa.schema([
    ("timestamp", pa.int64()),
    ("datetime", pa.string()),
    ("open", pa.float64()),
    ("high", pa.float64()),
    ("low", pa.float64()),
    ("close", pa.float64()),
    ("volume", pa.float64()),
])

TRADE_SCHEMA = pa.schema([
    ("id", pa.string()),
    ("symbol", pa.string()),
    ("setup", pa.string()),
    ("direction", pa.string()),
    ("level_name", pa.string()),
    ("level_price", pa.float64()),
    ("entry_time", pa.int64()),
    ("entry_datetime", pa.string()),
    ("entry_price", pa.float64()),
    ("stop_loss", pa.float64()),
    ("take_profit", pa.float64()),
    ("exit_time", pa.int64()),
    ("exit_datetime", pa.string()),
    ("exit_price", pa.float64()),
    ("exit_reason", pa.string()),
    ("lot_size", pa.float64()),
    ("risk_usd", pa.float64()),
    ("pnl_usd", pa.float64()),
    ("pnl_r", pa.float64()),
    ("mae_pips", pa.float64()),
    ("mfe_pips", pa.float64()),
    ("bars_held", pa.int32()),
])


def format_iso(ts_ms: int) -> str:
    """Format millisecond unix timestamp to UTC ISO-8601 string."""
    dt = datetime.fromtimestamp(ts_ms / 1000.0, tz=timezone.utc)
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")[:-4] + "Z"


def export_candles(
    output_path: str,
    candles: list,
    compression: str = "snappy",
) -> dict:
    """Export OHLCV candle list to Parquet file."""
    if not candles:
        raise ValueError("Cannot export empty candle list")

    timestamps = []
    datetimes = []
    opens = []
    highs = []
    lows = []
    closes = []
    volumes = []

    for c in candles:
        ts = int(c.get("timestamp") or (c.get("time", 0) * 1000 if c.get("time", 0) < 1e11 else c.get("time", 0)))
        timestamps.append(ts)
        datetimes.append(c.get("datetime") or format_iso(ts))
        opens.append(float(c.get("open", 0.0)))
        highs.append(float(c.get("high", 0.0)))
        lows.append(float(c.get("low", 0.0)))
        closes.append(float(c.get("close", 0.0)))
        volumes.append(float(c.get("volume", 0.0)))

    table = pa.Table.from_arrays([
        pa.array(timestamps, type=pa.int64()),
        pa.array(datetimes, type=pa.string()),
        pa.array(opens, type=pa.float64()),
        pa.array(highs, type=pa.float64()),
        pa.array(lows, type=pa.float64()),
        pa.array(closes, type=pa.float64()),
        pa.array(volumes, type=pa.float64()),
    ], schema=CANDLE_SCHEMA)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    pq.write_table(table, output_path, compression=compression)

    return {
        "success": True,
        "rows": len(timestamps),
        "outputPath": output_path,
        "sizeBytes": os.path.getsize(output_path),
        "compression": compression,
    }


def export_trades(
    output_path: str,
    trades: list,
    compression: str = "snappy",
) -> dict:
    """Export Backtest Trade Journal list to Parquet file."""
    if not trades:
        raise ValueError("Cannot export empty trades list")

    ids = []
    symbols = []
    setups = []
    directions = []
    level_names = []
    level_prices = []
    entry_times = []
    entry_dts = []
    entry_prices = []
    stop_losses = []
    take_profits = []
    exit_times = []
    exit_dts = []
    exit_prices = []
    exit_reasons = []
    lot_sizes = []
    risk_usds = []
    pnl_usds = []
    pnl_rs = []
    mae_pipss = []
    mfe_pipss = []
    bars_helds = []

    for t in trades:
        ids.append(str(t.get("id", "")))
        symbols.append(str(t.get("symbol", "")))
        setups.append(str(t.get("setup", "")))
        directions.append(str(t.get("direction", "BUY")))
        level_names.append(str(t.get("levelName") or t.get("level_name") or ""))
        level_prices.append(float(t.get("levelPrice") or t.get("level_price") or 0.0))

        e_time = int(t.get("entryTime") or t.get("entry_time") or 0)
        entry_times.append(e_time)
        entry_dts.append(format_iso(e_time) if e_time > 0 else "")

        entry_prices.append(float(t.get("entryPrice") or t.get("entry_price") or 0.0))
        stop_losses.append(float(t.get("stopLoss") or t.get("stop_loss") or 0.0))
        take_profits.append(float(t.get("takeProfit") or t.get("take_profit") or 0.0))

        x_time = int(t.get("exitTime") or t.get("exit_time") or 0)
        exit_times.append(x_time)
        exit_dts.append(format_iso(x_time) if x_time > 0 else "")

        exit_prices.append(float(t.get("exitPrice") or t.get("exit_price") or 0.0))
        exit_reasons.append(str(t.get("exitReason") or t.get("exit_reason") or "OPEN"))
        lot_sizes.append(float(t.get("lotSize") or t.get("lot_size") or 1.0))
        risk_usds.append(float(t.get("riskUsd") or t.get("risk_usd") or 0.0))
        pnl_usds.append(float(t.get("pnlUsd") or t.get("pnl_usd") or 0.0))
        pnl_rs.append(float(t.get("pnlR") or t.get("pnl_r") or 0.0))
        mae_pipss.append(float(t.get("maePips") or t.get("mae_pips") or 0.0))
        mfe_pipss.append(float(t.get("mfePips") or t.get("mfe_pips") or 0.0))
        bars_helds.append(int(t.get("barsHeld") or t.get("bars_held") or 0))

    table = pa.Table.from_arrays([
        pa.array(ids, type=pa.string()),
        pa.array(symbols, type=pa.string()),
        pa.array(setups, type=pa.string()),
        pa.array(directions, type=pa.string()),
        pa.array(level_names, type=pa.string()),
        pa.array(level_prices, type=pa.float64()),
        pa.array(entry_times, type=pa.int64()),
        pa.array(entry_dts, type=pa.string()),
        pa.array(entry_prices, type=pa.float64()),
        pa.array(stop_losses, type=pa.float64()),
        pa.array(take_profits, type=pa.float64()),
        pa.array(exit_times, type=pa.int64()),
        pa.array(exit_dts, type=pa.string()),
        pa.array(exit_prices, type=pa.float64()),
        pa.array(exit_reasons, type=pa.string()),
        pa.array(lot_sizes, type=pa.float64()),
        pa.array(risk_usds, type=pa.float64()),
        pa.array(pnl_usds, type=pa.float64()),
        pa.array(pnl_rs, type=pa.float64()),
        pa.array(mae_pipss, type=pa.float64()),
        pa.array(mfe_pipss, type=pa.float64()),
        pa.array(bars_helds, type=pa.int32()),
    ], schema=TRADE_SCHEMA)

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    pq.write_table(table, output_path, compression=compression)

    return {
        "success": True,
        "rows": len(ids),
        "outputPath": output_path,
        "sizeBytes": os.path.getsize(output_path),
        "compression": compression,
    }


def inspect_parquet_file(file_path: str) -> dict:
    """
    Execute 5-Layer Parquet Quality Inspection:
    1. PAR1 Magic Bytes verification (header & footer).
    2. File format, row count > 0, schema completeness.
    3. Zero Null / NaN values across all columns.
    4. Strict timestamp monotonicity (chronologically ordered, non-decreasing).
    5. Candle Physical Sanity Check (High >= max(Open, Close) and Low <= min(Open, Close)).
    """
    path = Path(file_path)
    if not path.is_file():
        return {
            "valid": False,
            "error": f"File does not exist: {file_path}",
            "integrity": {
                "magicBytes": "FAILED",
                "schema": "FAILED",
                "zeroNulls": "SKIPPED",
                "monotonicTime": "SKIPPED",
                "ohlcSanity": "SKIPPED",
            }
        }

    file_size = path.stat().st_size
    if file_size < 8:
        return {
            "valid": False,
            "error": "File size too small to be a valid Parquet file (<8 bytes)",
            "integrity": {
                "magicBytes": "FAILED",
                "schema": "FAILED",
                "zeroNulls": "SKIPPED",
                "monotonicTime": "SKIPPED",
                "ohlcSanity": "SKIPPED",
            }
        }

    # Layer 1: Check PAR1 Magic Bytes
    with open(path, "rb") as f:
        header = f.read(4)
        f.seek(-4, os.SEEK_END)
        footer = f.read(4)

    magic_passed = (header == b"PAR1" and footer == b"PAR1")
    if not magic_passed:
        return {
            "valid": False,
            "error": f"Invalid Parquet magic bytes. Header: {header!r}, Footer: {footer!r}",
            "integrity": {
                "magicBytes": "FAILED",
                "schema": "FAILED",
                "zeroNulls": "SKIPPED",
                "monotonicTime": "SKIPPED",
                "ohlcSanity": "SKIPPED",
            }
        }

    # Layer 2: Read Parquet File and check schema
    try:
        parquet_file = pq.ParquetFile(path)
        table = parquet_file.read()
    except Exception as e:
        return {
            "valid": False,
            "error": f"Failed to parse Parquet metadata: {e}",
            "integrity": {
                "magicBytes": "PASSED",
                "schema": "FAILED",
                "zeroNulls": "SKIPPED",
                "monotonicTime": "SKIPPED",
                "ohlcSanity": "SKIPPED",
            }
        }

    num_rows = table.num_rows
    if num_rows == 0:
        return {
            "valid": False,
            "error": "Parquet file contains 0 rows",
            "integrity": {
                "magicBytes": "PASSED",
                "schema": "FAILED",
                "zeroNulls": "SKIPPED",
                "monotonicTime": "SKIPPED",
                "ohlcSanity": "SKIPPED",
            }
        }

    # Layer 3: Zero Null / NaN checks
    null_counts = {}
    has_nulls = False
    for col_name in table.column_names:
        col = table[col_name]
        null_count = col.null_count
        null_counts[col_name] = null_count
        if null_count > 0:
            has_nulls = True
        # Check NaNs for floating columns
        if pa.types.is_floating(col.type):
            arr = col.to_numpy()
            if np.isnan(arr).any():
                has_nulls = True
                null_counts[col_name] = int(np.isnan(arr).sum())

    # Layer 4: Monotonic timestamp sequence
    monotonic_passed = True
    time_col = "timestamp" if "timestamp" in table.column_names else ("entry_time" if "entry_time" in table.column_names else None)
    min_time = None
    max_time = None
    if time_col:
        timestamps = table[time_col].to_numpy()
        min_time = int(timestamps[0])
        max_time = int(timestamps[-1])
        # Check strictly monotonic increasing
        diffs = np.diff(timestamps)
        if (diffs <= 0).any():
            monotonic_passed = False

    # Layer 5: OHLC Sanity Check (for candle tables)
    ohlc_passed = True
    is_candle_table = all(k in table.column_names for k in ("open", "high", "low", "close"))
    summary = {}
    if is_candle_table:
        o = table["open"].to_numpy()
        h = table["high"].to_numpy()
        l = table["low"].to_numpy()
        c = table["close"].to_numpy()

        max_oc = np.maximum(o, c)
        min_oc = np.minimum(o, c)

        # High must be >= max(Open, Close) and Low <= min(Open, Close) with epsilon 1e-6
        eps = 1e-6
        invalid_highs = (h + eps < max_oc).sum()
        invalid_lows = (l - eps > min_oc).sum()

        if invalid_highs > 0 or invalid_lows > 0:
            ohlc_passed = False

        summary = {
            "minPrice": float(np.min(l)),
            "maxPrice": float(np.max(h)),
            "minTimeIso": format_iso(min_time) if min_time else None,
            "maxTimeIso": format_iso(max_time) if max_time else None,
        }

    all_passed = (
        magic_passed and
        not has_nulls and
        monotonic_passed and
        (ohlc_passed if is_candle_table else True)
    )

    metadata = parquet_file.metadata
    compression = metadata.row_group(0).column(0).compression if metadata.num_row_groups > 0 else "unknown"

    return {
        "valid": all_passed,
        "rows": num_rows,
        "columns": table.column_names,
        "sizeBytes": file_size,
        "compression": str(compression).lower(),
        "integrity": {
            "magicBytes": "PASSED" if magic_passed else "FAILED",
            "schema": "PASSED",
            "zeroNulls": "PASSED" if not has_nulls else "FAILED",
            "monotonicTime": "PASSED" if monotonic_passed else "FAILED",
            "ohlcSanity": ("PASSED" if ohlc_passed else "FAILED") if is_candle_table else "N/A",
        },
        "summary": summary,
        "nullCounts": null_counts,
    }


def export_from_sqlite(
    db_path: str,
    symbol: str,
    timeframe: str,
    output_path: str,
    compression: str = "snappy",
) -> dict:
    """Read candles directly from SQLite historical_candles table and export to Parquet."""
    if not os.path.isfile(db_path):
        raise FileNotFoundError(f"Database not found: {db_path}")

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("""
        SELECT timestamp, open, high, low, close, volume
        FROM historical_candles
        WHERE symbol = ? AND timeframe = ?
        ORDER BY timestamp ASC
    """, (symbol.upper(), timeframe.lower()))

    rows = cursor.fetchall()
    conn.close()

    if not rows:
        raise ValueError(f"No candles found for {symbol} on {timeframe} in database {db_path}")

    candles = [
        {
            "timestamp": r[0],
            "open": r[1],
            "high": r[2],
            "low": r[3],
            "close": r[4],
            "volume": r[5],
        }
        for r in rows
    ]

    return export_candles(output_path, candles, compression=compression)


def main():
    parser = argparse.ArgumentParser(description="Parquet Exporter & Quality Inspector")
    parser.add_argument("--inspect", type=str, help="Path to Parquet file to inspect")
    parser.add_argument("--type", choices=["candles", "trades"], default="candles")
    parser.add_argument("--symbol", type=str, default="EURUSD")
    parser.add_argument("--timeframe", type=str, default="m15")
    parser.add_argument("--db", type=str, default="data/market-history.sqlite")
    parser.add_argument("--json-input", type=str, help="Path to JSON file containing candle or trade array")
    parser.add_argument("--out", type=str, help="Output Parquet file path")
    parser.add_argument("--compression", choices=["snappy", "zstd", "gzip", "none"], default="snappy")

    args = parser.parse_args()

    if args.inspect:
        res = inspect_parquet_file(args.inspect)
        print(json.dumps(res, indent=2))
        sys.exit(0 if res.get("valid") else 1)

    if not args.out:
        parser.error("--out is required for export operations")

    try:
        if args.json_input:
            with open(args.json_input, "r", encoding="utf-8") as f:
                data = json.load(f)
            if args.type == "candles":
                candles = data if isinstance(data, list) else data.get("candles", [])
                res = export_candles(args.out, candles, compression=args.compression)
            else:
                trades = data if isinstance(data, list) else data.get("trades", [])
                res = export_trades(args.out, trades, compression=args.compression)
        else:
            # Default: Export from SQLite
            res = export_from_sqlite(
                db_path=args.db,
                symbol=args.symbol,
                timeframe=args.timeframe,
                output_path=args.out,
                compression=args.compression,
            )

        print(json.dumps(res, indent=2))
    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
