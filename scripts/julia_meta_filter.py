#!/usr/bin/env python3
"""
Julia 1 Decision Meta-Filter Script (Supersonic Labs)
Consumes market state JSON from stdin and returns calibrated decisions via stdout.
Runs 100% locally on CPU/GPU without external API keys.
"""

import json
import os
import sys
from pathlib import Path
from typing import Any, Dict


def make_fallback_response(reason: str) -> Dict[str, Any]:
    return {
        "available": False,
        "reason": reason,
        "decision": None,
        "win_probability": None,
        "regime": None,
        "regime_confidence": None,
        "quality_score": None,
        "model": "Julia-1-Local",
    }


def main() -> None:
    # 1. Read input JSON from stdin
    try:
        raw_input = sys.stdin.read()
        if not raw_input.strip():
            print(json.dumps(make_fallback_response("Empty stdin input")))
            return
        payload = json.loads(raw_input)
    except Exception as exc:
        print(json.dumps(make_fallback_response(f"Invalid JSON input: {exc}")))
        return

    # 2. Locate Julia-1 model directory
    project_root = Path(__file__).resolve().parent.parent
    model_dir = project_root / "models" / "julia-1"

    if not model_dir.exists() or not (model_dir / "model.safetensors").exists():
        print(json.dumps(make_fallback_response(f"Julia-1 weights not found at {model_dir}")))
        return

    # 3. Import Julia Engine
    try:
        sys.path.insert(0, str(model_dir))
        from julia.inference import TransformerEngine
    except ImportError as exc:
        print(json.dumps(make_fallback_response(f"Failed to import Julia engine: {exc}")))
        return

    symbol = payload.get("symbol", "FOREX")
    timeframe = payload.get("timeframe", "m15")
    stance = payload.get("stance", "buy").lower()

    # 4. Construct typed questions matching Jev interface
    questions = {
        "should_dispatch": {
            "type": "noul",
            "instructions": (
                f"Evaluate if this {stance.upper()} signal for {symbol} on {timeframe} "
                "has a high probability (>= 65%) to reach Take Profit 1 before Stop Loss."
            ),
            "criteria": {
                "true": "High probability trade with clean momentum, structural alignment, and clear liquidity path.",
                "false": "Low probability, choppy, counter-trend, or high risk of false breakout / immediate reversal.",
            },
        },
        "regime": {
            "type": "choice",
            "instructions": f"Classify the current market regime for {symbol}.",
            "criteria": {
                "TRENDING": "Directional expansion with strong momentum and structural trend.",
                "RANGING_CHOP": "Sideways, overlapping candles, low momentum or consolidation range.",
                "LIQUIDITY_HUNT": "Wick-heavy volatility sweeping session highs/lows or news spikes.",
            },
        },
        "quality_score": {
            "type": "score",
            "instructions": f"Rate the overall technical setup quality for this {stance.upper()} signal from 0 to 4.",
            "criteria": [
                "Grade F (0): Contradictory signals, severe chop, poor risk-reward.",
                "Grade C (1): Weak confluence, mixed indicators, marginal edge.",
                "Grade B (2): Standard setup, reasonable confluence and structure.",
                "Grade A (3): High quality setup with aligned multi-timeframe confirmation.",
                "Grade A+ (4): Prime institutional-grade setup with high confluence.",
            ],
        },
    }

    try:
        engine = TransformerEngine(str(model_dir), device="cpu")
        res = engine.predict(state=json.dumps(payload), questions=questions)
        answers = res.get("answers", {})

        noul_ans = answers.get("should_dispatch", {})
        choice_ans = answers.get("regime", {})
        score_ans = answers.get("quality_score", {})

        win_prob = round(float(noul_ans.get("noul", 0.5)), 4)
        regime = choice_ans.get("choice", "RANGING_CHOP")
        regime_conf = round(float(choice_ans.get("max_probability", 0.0)), 4)

        raw_score = float(score_ans.get("score", 2.0))
        normalized_score = int(round(min(max(raw_score * 25.0, 0.0), 100.0)))

        # Approved if win probability >= 65% and regime is not pure chop with low score
        decision = win_prob >= 0.65 and regime != "RANGING_CHOP" and normalized_score >= 60

        result = {
            "available": True,
            "decision": decision,
            "win_probability": win_prob,
            "regime": regime,
            "regime_confidence": regime_conf,
            "quality_score": normalized_score,
            "model": "Julia-1-144M-Local",
        }
        print(json.dumps(result))

    except Exception as exc:
        print(json.dumps(make_fallback_response(f"Julia inference error: {exc}")))


if __name__ == "__main__":
    main()
