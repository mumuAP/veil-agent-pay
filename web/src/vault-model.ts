import scenario from './v3-scenario.json' with { type: 'json' };
export { scenario };
export function simulate(single: number, daily: number, steps: number) {
  const earned = [0, 0];
  let spent = 0;
  const rows = scenario.payments.slice(0, steps).map(([worker, request], index) => {
    const accepted =
      request <= single &&
      spent + request <= daily &&
      spent + request <= scenario.budget &&
      earned[worker] + request <= scenario.workerCap &&
      spent + request <= scenario.balance;
    const amount = accepted ? request : 0;
    earned[worker] += amount;
    spent += amount;
    return { id: index + 1, worker, request, amount, executed: amount > 0 };
  });
  return {
    rows,
    spent,
    earned,
    balance: scenario.balance - spent,
    canSeal: rows.length >= 3 && new Set(rows.map((r) => r.worker)).size >= 2,
  };
}
