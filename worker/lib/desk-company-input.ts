export interface DeskCompanyInsiderArgs {
  explicitDir: string | null;
  pointer: string | null;
  disabled: boolean;
  writeMarket: boolean;
}

export function deskCompanyInsiderArgs(argv: string[]): DeskCompanyInsiderArgs {
  const arg = (name: string) => { const index = argv.indexOf(name); return index >= 0 ? argv[index + 1] ?? null : null; };
  const explicitDir = arg("--insiders"), pointer = arg("--insiders-pointer");
  const disabled = argv.includes("--no-insiders");
  if (explicitDir && pointer) throw new Error("--insiders and --insiders-pointer are alternatives");
  if (disabled && (explicitDir || pointer)) throw new Error("--no-insiders cannot be combined with an insider input");
  return { explicitDir, pointer, disabled, writeMarket: !disabled && !argv.includes("--no-insider-market") };
}

/**
 * The ticker a desk file carries: the standard's own, or, where the standard names a company by its CIK only (the
 * Russell standard r1 does: "CIK1441816"), the listed ticker of the Russell list. A company the list does not have
 * keeps the standard's label.
 */
export function listedTicker(doc: { cik: number; ticker: string }, listed: ReadonlyMap<number, string>): string {
  return /^CIK\d+$/.test(doc.ticker) ? listed.get(doc.cik) ?? doc.ticker : doc.ticker;
}
