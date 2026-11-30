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
