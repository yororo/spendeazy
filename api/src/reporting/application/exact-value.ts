export type Rational = { numerator: bigint; denominator: bigint };
export type ValueWithExact = { exact: ExactValue; amount: string };
type ExactValue = { numerator: string; denominator: string };
const CENTS_PER_PESO = 100n;
export function fromCents(cents: bigint): Rational {
  return rational(cents, CENTS_PER_PESO);
}

export function rational(numerator: bigint, denominator: bigint): Rational {
  if (denominator === 0n)
    throw new Error('A rational denominator cannot be zero');
  const sign = denominator < 0n ? -1n : 1n;
  const adjustedNumerator = numerator * sign;
  const adjustedDenominator = denominator * sign;
  const divisor = gcd(absBigInt(adjustedNumerator), adjustedDenominator);
  return {
    numerator: adjustedNumerator / divisor,
    denominator: adjustedDenominator / divisor,
  };
}

export function add(left: Rational, right: Rational): Rational {
  return rational(
    left.numerator * right.denominator + right.numerator * left.denominator,
    left.denominator * right.denominator,
  );
}

export function subtract(left: Rational, right: Rational): Rational {
  return add(left, {
    numerator: -right.numerator,
    denominator: right.denominator,
  });
}

export function multiply(value: Rational, factor: bigint | number): Rational {
  return rational(value.numerator * BigInt(factor), value.denominator);
}

export function divide(value: Rational, divisor: bigint | number): Rational {
  return rational(value.numerator, value.denominator * BigInt(divisor));
}

export function divideRational(left: Rational, right: Rational): Rational {
  if (right.numerator === 0n) throw new Error('Cannot divide by zero');
  return rational(
    left.numerator * right.denominator,
    left.denominator * right.numerator,
  );
}

export function absRational(value: Rational): Rational {
  return value.numerator < 0n
    ? { numerator: -value.numerator, denominator: value.denominator }
    : value;
}

function absBigInt(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function gcd(left: bigint, right: bigint): bigint {
  let a = left;
  let b = right;
  while (b !== 0n) [a, b] = [b, a % b];
  return a === 0n ? 1n : a;
}

export function toExact(value: Rational): ExactValue {
  return {
    numerator: value.numerator.toString(),
    denominator: value.denominator.toString(),
  };
}

export function valueWithExact(value: Rational, decimals = 2): ValueWithExact {
  return { exact: toExact(value), amount: formatRational(value, decimals) };
}

export function formatRationalMoney(value: Rational): string {
  return formatRational(value, 2);
}

function formatRational(value: Rational, decimals: number): string {
  const scale = 10n ** BigInt(decimals);
  const scaledNumerator = value.numerator * scale;
  const negative = scaledNumerator < 0n;
  const absolute = absBigInt(scaledNumerator);
  const quotient = absolute / value.denominator;
  const remainder = absolute % value.denominator;
  const rounded = quotient + (remainder * 2n >= value.denominator ? 1n : 0n);
  if (decimals === 0) return `${negative ? '-' : ''}${rounded}`;
  const fractional = String(rounded % scale).padStart(decimals, '0');
  return `${negative ? '-' : ''}${rounded / scale}.${fractional}`;
}
