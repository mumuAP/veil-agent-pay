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

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error ?? '');
}

export function plainReadError(error: unknown) {
  const text = errorText(error);
  if (/Invalid\(\)|does not exist|unknown task/i.test(text)) return 'Task does not exist.';
  return 'Task could not be read.';
}

export function plainPaymentError(error: unknown) {
  const text = errorText(error);
  if (/Paused/i.test(text)) return 'The workspace is paused.';
  if (/Unauthorized/i.test(text)) return 'The connected wallet is not allowed to pay.';
  if (/WrongState/i.test(text)) return 'The task is not ready to pay.';
  if (/already paid/i.test(text)) return 'Already paid. No second payment was sent.';
  if (/not completed/i.test(text)) return 'The task is not ready to pay.';
  return 'The payment failed.';
}

async function readQueueState(io: QueueIo, taskId: string) {
  try {
    return { state: await io.readState(taskId) };
  } catch (error) {
    return { error: plainReadError(error) };
  }
}

export async function processPaymentQueue(items: QueueItem[], io: QueueIo) {
  for (const item of items) {
    if (item.status === 'paid' || item.status === 'skipped') continue;
    const before = await readQueueState(io, item.taskId);
    if (before.error) {
      item.status = 'failed';
      item.error = before.error;
      io.save?.(items);
      continue;
    }
    if (before.state === paid) {
      item.status = 'skipped';
      item.error = 'Already paid. No second payment was sent.';
      io.save?.(items);
      continue;
    }
    if (before.state !== completed) {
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
      item.error = plainPaymentError(e);
    }
    const after = await readQueueState(io, item.taskId);
    if (after.error) {
      item.status = item.hash ? 'paid' : 'failed';
      item.error = item.hash ? undefined : (item.error ?? after.error);
    } else if (after.state === paid) {
      item.status = item.hash ? 'paid' : 'skipped';
      if (!item.hash) item.error = 'Already paid. No second payment was sent.';
    } else {
      item.status = 'failed';
      item.error ??= 'The payment failed.';
    }
    io.save?.(items);
  }
  return items;
}
