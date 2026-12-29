ALTER TABLE `trading_signals` ADD COLUMN `legacy_setup` text;--> statement-breakpoint
UPDATE `trading_signals`
SET
  `legacy_setup` = `setup`,
  `setup` = CASE
    WHEN (`stance` = 'buy' AND json_extract(`scorecard_json`, '$.htfBias') = 'bullish')
      OR (`stance` = 'sell' AND json_extract(`scorecard_json`, '$.htfBias') = 'bearish')
      THEN 'trend_pullback'
    ELSE 'false_breakout'
  END,
  `setup_name_vi` = CASE
    WHEN (`stance` = 'buy' AND json_extract(`scorecard_json`, '$.htfBias') = 'bullish')
      OR (`stance` = 'sell' AND json_extract(`scorecard_json`, '$.htfBias') = 'bearish')
      THEN 'Hồi quy thuận xu hướng'
    ELSE 'Phá vỡ giả'
  END,
  `setup_name_en` = CASE
    WHEN (`stance` = 'buy' AND json_extract(`scorecard_json`, '$.htfBias') = 'bullish')
      OR (`stance` = 'sell' AND json_extract(`scorecard_json`, '$.htfBias') = 'bearish')
      THEN 'Trend Pullback'
    ELSE 'False Breakout'
  END
WHERE `setup` = 'smc_a_sequence';
