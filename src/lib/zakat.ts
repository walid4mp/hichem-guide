/** Contemporary fatwa bodies weigh the 20 mithqal of gold as 85 g and the 200 dirham of silver as 595 g. */
export const NISAB_GRAMS = { gold: 85, silver: 595 } as const;

export interface ZakatInput {
  cash: number; gold: number; silver: number; goods: number; owedToYou: number; debts: number;
  goldPrice: number; silverPrice: number; basis: keyof typeof NISAB_GRAMS;
}
/** Zakat on money, gold, silver and trade goods held for a lunar year. Null `nisab` means the metal price is still missing. */
export function zakat(z: ZakatInput): { net: number; nisab: number | null; due: number } {
  const net = Math.max(0, z.cash + z.gold * z.goldPrice + z.silver * z.silverPrice + z.goods + z.owedToYou - z.debts);
  const price = z.basis === "gold" ? z.goldPrice : z.silverPrice;
  const nisab = price > 0 ? NISAB_GRAMS[z.basis] * price : null;
  return { net, nisab, due: nisab !== null && net >= nisab ? net / 40 : 0 };
}
