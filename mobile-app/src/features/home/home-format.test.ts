import assert from 'node:assert/strict';
import test from 'node:test';

test('PHP formatting works when native Intl rejects BigInt and preserves exact digits', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(Intl.NumberFormat.prototype, 'format')!;
  Object.defineProperty(Intl.NumberFormat.prototype, 'format', {
    ...descriptor,
    get() {
      const format = descriptor.get!.call(this);
      return (value: number | bigint) => {
        if (typeof value === 'bigint') throw new TypeError('Cannot convert BigInt to number');
        return format(value);
      };
    },
  });
  try {
    // Load a fresh formatter under the native-runtime restriction, not Node's cached instance.
    const moduleUrl = new URL('./home-format.ts?native-intl-regression', import.meta.url).href;
    const { formatPhp } = await import(moduleUrl);
    assert.equal(formatPhp('30000.01'), '₱30,000.01');
    assert.equal(formatPhp('9007199254740993.01'), '₱9,007,199,254,740,993.01');
    assert.equal(formatPhp('-1234.50'), '-₱1,234.50');
    assert.equal(formatPhp('0.00'), '₱0.00');
    assert.equal(formatPhp('0001234'), '₱1,234.00');
    assert.throws(() => formatPhp('12.345'), /exact decimals/);
  } finally {
    Object.defineProperty(Intl.NumberFormat.prototype, 'format', descriptor);
  }
});
