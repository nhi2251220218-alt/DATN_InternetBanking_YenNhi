import { getTransactionSignedAmount } from './pages/History';

test('outgoing transfers are negative and incoming transfers are positive', () => {
  const senderAccount = '123';

  expect(
    getTransactionSignedAmount({ fromAccount: senderAccount, toAccount: '456', amount: 100000 }, senderAccount)
  ).toBe(-100000);

  expect(
    getTransactionSignedAmount({ fromAccount: '456', toAccount: senderAccount, amount: 250000 }, senderAccount)
  ).toBe(250000);
});

test('normalizes account numbers before comparing so numeric and string representations match', () => {
  const senderAccount = '123';

  expect(
    getTransactionSignedAmount({ fromAccount: 123, toAccount: '456', amount: 100000 }, senderAccount)
  ).toBe(-100000);

  expect(
    getTransactionSignedAmount({ fromAccount: '456', toAccount: 123, amount: 250000 }, senderAccount)
  ).toBe(250000);
});
