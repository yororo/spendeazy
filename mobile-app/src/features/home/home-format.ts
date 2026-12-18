import { displayMoneyAmount } from '../../navigation/money-amount.ts';

const monthName = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  timeZone: "UTC",
});

export function formatPhp(amount: string): string {
  const match = /^(-?)(\d+)(?:\.(\d{2}))?$/u.exec(amount);
  if (!match) throw new Error("Home money values must be exact decimals");
  const fraction = match[3] ?? "00";
  // Native Intl implementations may reject BigInt; keep exact monetary digits as strings.
  const whole = match[2].replace(/^0+(?=\d)/u, '');
  return `${match[1] === "-" ? "-" : ""}₱${displayMoneyAmount(whole)}.${fraction}`;
}

export function labelMonth(month: string): string {
  const date = new Date(`${month}-01T00:00:00.000Z`);
  return monthName.format(date);
}

export function shiftMonth(month: string, offset: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const index = year * 12 + monthNumber - 1 + offset;
  const nextYear = Math.floor(index / 12);
  const nextMonth = (((index % 12) + 12) % 12) + 1;
  return `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`;
}
