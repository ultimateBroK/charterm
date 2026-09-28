#!/usr/bin/env python3
"""
Jev AI Meta-Filter Script (TypeSafe AI)
Consumes market state JSON from stdin and returns calibrated decisions via stdout.
Handles fallback gracefully if TYPESAFE_API_KEY is missing or API errors occur.
"""

import json
import os
import sys
from typing import Any, Dict


def make_fallback_response(reason: str) -> Dict[str, Any]:
    return {
        "available": False,
        "reason": reason,
        "decision": None,
        "win_probability": None,
        "regime": None,
        "quality_score": None,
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

    # 2. Check API Key
    api_key = os.environ.get("TYPESAFE_API_KEY", "").strip()
    if not api_key:
        print(json.dumps(make_fallback_response("TYPESAFE_API_KEY is not configured")))
        return

    # 3. Import SDK
    try:
        from typesafe_sdk import TypeSafeClient, Noul, Choice, Score
    except ImportError as exc:
        print(json.dumps(make_fallback_response(f"typesafe-sdk import failed: {exc}")))
        return

    symbol = payload.get("symbol", "FOREX")
    timeframe = payload.get("timeframe", "m15")
    stance = payload.get("stance", "buy").lower()

    # 4. Construct questions
    questions = {
        "should_dispatch": Noul(
            instructions=(
                f"Evaluate if this {stance.upper()} signal for {symbol} on {timeframe} "
                "has a high probability (>= 65%) to reach Take Profit 1 before Stop Loss."
            ),
            criteria={
                "true": "High probability trade with clean momentum, structural alignment, and clear liquidity path.",
                "false": "Low probability, choppy, counter-trend, or high risk of false breakout / immediate reversal.",
            },
        ),
        "regime": Choice(
            instructions=f"Classify the current market regime for {symbol}.",
            criteria={
                "TRENDING": "Directional expansion with strong momentum and structural trend.",
                "RANGING_CHOP": "Sideways, overlapping candles, low momentum or consolidation range.",
                "LIQUIDITY_HUNT": "Wick-heavy volatility sweeping session highs/lows or news spikes.",
            },
        ),
        "quality_score": Score(
            instructions=f"Rate the overall technical setup quality for this {stance.upper()} signal from 0 to 4.",
            criteria=[
                "Grade F (0): Contradictory signals, severe chop, poor risk-reward.",
                "Grade C (1): Weak confluence, mixed indicators, marginal edge.",
                "Grade B (2): Standard setup, reasonable confluence and structure.",
                "Grade A (3): High quality setup with aligned multi-timeframe confirmation.",
                "Grade A+ (4): Prime institutional-grade setup with high confluence.",
            ],
        ),
    }

    try:
        base_url = os.environ.get("TYPESAFE_BASE_URL", "").strip() or None
        client = TypeSafeClient(
            api_key=api_key,
            base_url=base_url,
            timeout=2.0,
        )

        response = client.system_one(
            state=payload,
            questions=questions,
        )

        noul_ans = response.nouls.get("should_dispatch")
        choice_ans = response.choices.get("regime")
        score_ans = response.scores.get("quality_score")

        win_prob = round(float(noul_ans.noul), 4) if noul_ans else 0.5
        regime = choice_ans.choice if choice_ans else "RANGING_CHOP"
        regime_conf = round(float(choice_ans.confidence), 4) if choice_ans else 0.0

        raw_score = float(score_ans.score) if score_ans else 2.0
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
            "model": response.model,
        }
        print(json.dumps(result))

    except Exception as exc:
        print(json.dumps(make_fallback_response(f"Jev API call error: {exc}")))


if __name__ == "__main__":
    main()
