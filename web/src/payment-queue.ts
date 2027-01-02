export type QueueStatus = 'queued' | 'sending' | 'paid' | 'skipped' | 'failed';
export type QueueItem = {
  taskId: string;
  amount: string;
  status: QueueStatus;
  hash?: string;
  error?: string;
};

export type QueueIo = {
  readState: (taskId: string) => Promise<number>;
  pay: (item: QueueItem) => Promise<string>;
  save?: (items: QueueItem[]) => void;
};

const paid = 2;
const completed = 1;

export async function processPaymentQueue(items: QueueItem[], io: QueueIo) {
  for (const item of items) {
    if (item.status === 'paid' || item.status === 'skipped') continue;
    const before = await io.readState(item.taskId);
    if (before === paid) {
      item.status = 'skipped';
      item.error = 'Already paid. No second payment was sent.';
      io.save?.(items);
      continue;
    }
    if (before !== completed) {
      item.status = 'failed';
      item.error = 'Task is not completed.';
      io.save?.(items);
      continue;
    }
    item.status = 'sending';
    io.save?.(items);
    try {
      item.hash = await io.pay(item);
    } catch (e) {
      item.error = e instanceof Error ? e.message : 'Payment failed';
    }
    const after = await io.readState(item.taskId);
    if (after === paid) {
      item.status = item.hash ? 'paid' : 'skipped';
      if (!item.hash) item.error = 'Already paid. No second payment was sent.';
    } else {
      item.status = 'failed';
      item.error ??= 'Payment did not reach the paid state.';
    }
    io.save?.(items);
  }
  return items;
}
