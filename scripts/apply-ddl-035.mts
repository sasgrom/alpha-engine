/**
 * Applies db/ddl/035_portfolio_holdings.sql to the local app database (owner's decision of 2026-12-09: "add the
 * holdings table"). Only the one CREATE TABLE IF NOT EXISTS statement is accepted; anything else in the file stops the
 * run before the first statement. Idempotent: a second run changes nothing. Prints the table's columns afterwards.
 *
 *   npx tsx scripts/apply-ddl-035.mts [--dry-run]
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { getDb } from "../api/queries/connection";

const statements = readFileSync("db/ddl/035_portfolio_holdings.sql", "utf8")
  .split("\n").filter((line) => !line.trim().startsWith("--")).join("\n").split(";").map((statement) => statement.trim()).filter(Boolean);
if (statements.length !== 1) throw new Error(`Expected one statement, found ${statements.length}; nothing was run`);
for (const statement of statements) if (!/^CREATE TABLE IF NOT EXISTS `portfolio_holdings` \(/.test(statement)) throw new Error(`Unexpected statement, nothing was run: ${statement.slice(0, 80)}`);
const client = getDb().$client.promise();
try {
  if (!process.argv.includes("--dry-run")) for (const statement of statements) await client.query(statement);
  const [rows] = await client.query("SELECT GROUP_CONCAT(column_name ORDER BY ordinal_position) AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'portfolio_holdings'") as [Array<{ c: string | null }>, unknown];
  console.log(`[ddl-035] ${process.argv.includes("--dry-run") ? "dry run · " : ""}${statements.length} statement · portfolio_holdings: ${rows[0]?.c ?? "absent"}`);
} finally { await client.end(); }
process.exit(0);
