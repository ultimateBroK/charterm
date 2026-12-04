import type { DatabaseSync } from "node:sqlite";
import { getCachedStatement, getDb } from "@/lib/db/sqlite";
import {
  algoStrategySpecSchema,
  type AlgoHtfTimeframe,
  type AlgoStrategySpec,
  type AlgoTimeframe,
  type SavedAlgoStrategy,
} from "./types";

interface AlgoStrategyRow {
  id: string;
  name: string;
  description: string;
  symbol: string;
  timeframe: string;
  htf_timeframe: string;
  spec_json: string;
  metrics_json: string | null;
  pinned_to_terminal: number;
  created_at: string;
  updated_at: string;
}

function rowToSavedStrategy(row: AlgoStrategyRow): SavedAlgoStrategy | null {
  try {
    const parsedSpec = algoStrategySpecSchema.safeParse(JSON.parse(row.spec_json));
    if (!parsedSpec.success) return null;
    let metrics: SavedAlgoStrategy["metrics"] = null;
    if (row.metrics_json) {
      try {
        metrics = JSON.parse(row.metrics_json) as SavedAlgoStrategy["metrics"];
      } catch {
        metrics = null;
      }
    }
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      symbol: row.symbol.toUpperCase(),
      timeframe: row.timeframe as AlgoTimeframe,
      htfTimeframe: row.htf_timeframe as AlgoHtfTimeframe,
      spec: parsedSpec.data,
      metrics,
      pinnedToTerminal: Boolean(row.pinned_to_terminal),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  } catch {
    return null;
  }
}

export function listAlgoStrategies(
  options: { symbol?: string; pinnedOnly?: boolean } = {},
  dbInstance?: DatabaseSync,
): SavedAlgoStrategy[] {
  const db = dbInstance ?? getDb();
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (options.symbol) {
    clauses.push("symbol = ?");
    params.push(options.symbol.toUpperCase().trim());
  }
  if (options.pinnedOnly) {
    clauses.push("pinned_to_terminal = 1");
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const sql = `SELECT * FROM algo_strategies ${whereSql} ORDER BY pinned_to_terminal DESC, updated_at DESC`;
  const rows = getCachedStatement(db, sql).all(...params) as unknown as AlgoStrategyRow[];

  const out: SavedAlgoStrategy[] = [];
  for (const row of rows) {
    const mapped = rowToSavedStrategy(row);
    if (mapped) out.push(mapped);
  }
  return out;
}

export function getAlgoStrategyById(
  id: string,
  dbInstance?: DatabaseSync,
): SavedAlgoStrategy | null {
  const db = dbInstance ?? getDb();
  const row = getCachedStatement(db, "SELECT * FROM algo_strategies WHERE id = ?").get(
    id,
  ) as unknown as AlgoStrategyRow | undefined;
  return row ? rowToSavedStrategy(row) : null;
}

export function saveAlgoStrategy(
  input: {
    id?: string;
    spec: AlgoStrategySpec;
    metrics?: SavedAlgoStrategy["metrics"];
    pinnedToTerminal?: boolean;
  },
  dbInstance?: DatabaseSync,
): SavedAlgoStrategy {
  const db = dbInstance ?? getDb();
  const validated = algoStrategySpecSchema.parse(input.spec);
  const id = input.id?.trim() || `algo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const pinned = input.pinnedToTerminal ? 1 : 0;
  const metricsJson = input.metrics ? JSON.stringify(input.metrics) : null;
  const specWithId: AlgoStrategySpec = { ...validated, id };

  getCachedStatement(
    db,
    `INSERT INTO algo_strategies (
      id, name, description, symbol, timeframe, htf_timeframe,
      spec_json, metrics_json, pinned_to_terminal, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      symbol = excluded.symbol,
      timeframe = excluded.timeframe,
      htf_timeframe = excluded.htf_timeframe,
      spec_json = excluded.spec_json,
      metrics_json = COALESCE(excluded.metrics_json, algo_strategies.metrics_json),
      pinned_to_terminal = excluded.pinned_to_terminal,
      updated_at = excluded.updated_at`,
  ).run(
    id,
    validated.name,
    validated.description ?? "",
    validated.symbol.toUpperCase(),
    validated.timeframe,
    validated.htfTimeframe,
    JSON.stringify(specWithId),
    metricsJson,
    pinned,
    now,
    now,
  );

  return getAlgoStrategyById(id, db)!;
}

export function updateAlgoStrategy(
  id: string,
  patch: {
    spec?: AlgoStrategySpec;
    metrics?: SavedAlgoStrategy["metrics"];
    pinnedToTerminal?: boolean;
  },
  dbInstance?: DatabaseSync,
): SavedAlgoStrategy | null {
  const db = dbInstance ?? getDb();
  const existing = getAlgoStrategyById(id, db);
  if (!existing) return null;

  const nextSpec = patch.spec ? algoStrategySpecSchema.parse(patch.spec) : existing.spec;
  const nextMetrics = patch.metrics !== undefined ? patch.metrics : existing.metrics;
  const nextPinned =
    patch.pinnedToTerminal !== undefined ? patch.pinnedToTerminal : existing.pinnedToTerminal;
  const now = new Date().toISOString();

  getCachedStatement(
    db,
    `UPDATE algo_strategies
     SET name = ?, description = ?, symbol = ?, timeframe = ?, htf_timeframe = ?,
         spec_json = ?, metrics_json = ?, pinned_to_terminal = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    nextSpec.name,
    nextSpec.description ?? "",
    nextSpec.symbol.toUpperCase(),
    nextSpec.timeframe,
    nextSpec.htfTimeframe,
    JSON.stringify({ ...nextSpec, id }),
    nextMetrics ? JSON.stringify(nextMetrics) : null,
    nextPinned ? 1 : 0,
    now,
    id,
  );

  return getAlgoStrategyById(id, db);
}

export function setAlgoStrategyPinned(
  id: string,
  pinned: boolean,
  dbInstance?: DatabaseSync,
): SavedAlgoStrategy | null {
  return updateAlgoStrategy(id, { pinnedToTerminal: pinned }, dbInstance);
}

export function deleteAlgoStrategy(id: string, dbInstance?: DatabaseSync): boolean {
  const db = dbInstance ?? getDb();
  const res = getCachedStatement(db, "DELETE FROM algo_strategies WHERE id = ?").run(id);
  return Number(res.changes ?? 0) > 0;
}
