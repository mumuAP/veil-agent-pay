import { isAddress, isHash } from 'viem';
type Statement = {
  id: number;
  contract: string;
  txHash: string;
  briefHash: string;
  deliveryHash: string;
  worker: string;
  workspace: string;
  amount: string;
  executed: string;
};
export function statement(s: Statement, confirmed: boolean) {
  if (
    !confirmed ||
    !Number.isSafeInteger(s.id) ||
    s.id < 1 ||
    ![s.txHash, s.briefHash, s.deliveryHash].every((h) => isHash(h)) ||
    ![s.contract, s.worker, s.workspace].every((a) => isAddress(a)) ||
    !/^\d+(\.\d{1,6})?$/.test(s.amount) ||
    s.executed !== String(Number(s.amount) > 0)
  )
    throw Error('Unsafe statement');
  return (
    JSON.stringify(
      {
        classification: 'PRIVATE PLAINTEXT',
        chainId: 97,
        contract: s.contract,
        workspace: s.workspace,
        task: s.id,
        worker: s.worker,
        transactionHash: s.txHash,
        briefHash: s.briefHash,
        deliverableHash: s.deliveryHash,
        amount: s.amount,
        asset: 'cUSDCMock',
        executed: s.executed === 'true',
      },
      null,
      2,
    ) + '\n'
  );
}
