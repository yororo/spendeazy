import { calculateMonthCoverage } from './month-coverage';

describe('calculateMonthCoverage', () => {
  const card = { id: '1', startMonth: '2024-01', endMonth: null };
  const february = {
    month: '2024-02',
    currentMonth: '2024-03',
    accounts: [card],
    imports: [],
    confirmations: [],
  };
  const period = (accountId: string, fromDate: string, toDate: string) => ({
    accountId,
    fromDate,
    toDate,
  });

  it('clips evidence to calendar boundaries and merges overlaps and adjacent periods', () => {
    const imports = [
      period(card.id, '2024-02-23', '2024-03-04'),
      period(card.id, '2024-01-15', '2024-02-14'),
      period(card.id, '2024-02-10', '2024-02-22'),
      period(card.id, '2024-02-13', '2024-02-13'),
    ];
    expect(calculateMonthCoverage({ ...february, imports })).toEqual({
      status: 'complete',
      accounts: [
        {
          accountId: card.id,
          statements: [
            { fromDate: '2024-02-23', toDate: '2024-02-29' },
            { fromDate: '2024-02-01', toDate: '2024-02-14' },
            { fromDate: '2024-02-10', toDate: '2024-02-22' },
            { fromDate: '2024-02-13', toDate: '2024-02-13' },
          ],
          confirmations: [],
          gaps: [],
          hasUndatedStatement: false,
        },
      ],
    });
    expect(
      calculateMonthCoverage({ ...february, month: '2024-01', imports })
        .accounts[0].gaps,
    ).toEqual([{ fromDate: '2024-01-01', toDate: '2024-01-14' }]);
  });

  it('distinguishes missing period metadata from a known gap on another card', () => {
    const input = {
      ...february,
      imports: [{ accountId: card.id, fromDate: null, toDate: '2024-02-29' }],
    };
    expect(calculateMonthCoverage(input).status).toBe('unconfirmed');
    expect(calculateMonthCoverage({ ...input, month: '2024-03' }).status).toBe(
      'in_progress',
    );
    const otherCard = { ...card, id: '2', endMonth: '2024-02' };
    expect(
      calculateMonthCoverage({ ...input, accounts: [card, otherCard] }).status,
    ).toBe('incomplete');
  });

  it('leaves a cash-only month unconfirmed and excludes inactive accounts', () => {
    expect(
      calculateMonthCoverage({
        ...february,
        accounts: [
          { ...card, startMonth: '2024-03' },
          { ...card, id: '2', endMonth: '2024-01' },
        ],
      }),
    ).toEqual({ status: 'unconfirmed', accounts: [] });
  });

  it('allows no-activity confirmation, then reopens that gap on revocation', () => {
    const confirmation = {
      ...period(card.id, '2024-02-16', '2024-02-29'),
      reason: 'no_activity',
      revokedAt: null,
    };
    const statement = period(card.id, '2024-02-01', '2024-02-15');
    const input = {
      ...february,
      accounts: [{ ...card, startMonth: '2024-02', endMonth: '2024-02' }],
      imports: [statement],
      confirmations: [confirmation],
    };
    const complete = calculateMonthCoverage(input);
    expect(complete.status).toBe('complete');
    expect(complete.accounts[0].confirmations).toEqual([
      { fromDate: '2024-02-16', toDate: '2024-02-29' },
    ]);

    const revokedInput = {
      ...input,
      confirmations: [
        {
          ...confirmation,
          revokedAt: new Date('2024-03-01T00:00:00Z'),
        },
      ],
    };
    const revoked = calculateMonthCoverage(revokedInput);
    expect(revoked.status).toBe('incomplete');
    expect(revoked.accounts[0].gaps).toEqual([
      { fromDate: '2024-02-16', toDate: '2024-02-29' },
    ]);
    expect(
      calculateMonthCoverage({
        ...revokedInput,
        imports: [statement, period(card.id, '2024-02-16', '2024-02-29')],
      }).status,
    ).toBe('complete');
  });
});
