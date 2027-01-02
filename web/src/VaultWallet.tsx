import { useState } from 'react';
import { getAddress, type Address } from 'viem';
import {
  completeTask,
  connectWallet,
  decryptHandle,
  discloseTask,
  payTask,
  postTask,
  readTask,
  readWorkspace,
  receiptHandles,
  taskCount,
  type WalletSession,
} from './vault-wallet';
import { processPaymentQueue, type QueueItem } from './payment-queue';
import { short } from './chain';

export function VaultWallet() {
  const [session, setSession] = useState<WalletSession>();
  const [status, setStatus] = useState('Connect a wallet. This page stores no funding keys.');
  const [busy, setBusy] = useState(false);
  const [worker, setWorker] = useState('');
  const [brief, setBrief] = useState('Local wallet payment');
  const [delivery, setDelivery] = useState('Synthetic local delivery');
  const [taskId, setTaskId] = useState('1');
  const [amount, setAmount] = useState('80');
  const [auditor, setAuditor] = useState('');
  const [plain, setPlain] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    setStatus(label);
    try {
      await fn();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <h2>Optional wallet payment</h2>
      <p>
        Connect a wallet, encrypt the fee, submit delivery and payment, then authorize an auditor to decrypt. Funding
        keys stay in the wallet. Local encryption uses the public Hardhat FHE test stack. The recorded BSC testnet vault
        is paused after withdrawal, so a live payment needs a local Hardhat workspace or a later unpaused deployment.
        This page does not send transactions unless you sign them.
      </p>
      <div className="row wrap">
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            void run('Connecting wallet…', async () => {
              const next = await connectWallet();
              setSession(next);
              const ws = await readWorkspace(next);
              setAuditor(ws[3]);
              setStatus(
                `Connected ${short(next.address)} on chain ${next.chainId}. Vault ${short(next.vault)}. ${
                  ws[2] ? 'Workspace is paused.' : 'Workspace is active.'
                }`,
              );
            })
          }
        >
          Connect wallet
        </button>
        {session && <code>{session.address}</code>}
      </div>
      <p role="status">{status}</p>
      <label>
        Worker address
        <input aria-label="Worker address" value={worker} onChange={(e) => setWorker(e.target.value)} />
      </label>
      <label>
        Public brief
        <input aria-label="Public brief" value={brief} onChange={(e) => setBrief(e.target.value)} />
      </label>
      <button
        disabled={busy || !session}
        onClick={() =>
          void run('Posting task…', async () => {
            if (!session) return;
            await postTask(session, getAddress(worker), brief);
            const id = await taskCount(session);
            setTaskId(String(id));
            setStatus(`Posted task ${id}. Switch to the worker wallet to submit delivery.`);
          })
        }
      >
        Post task
      </button>
      <label>
        Task ID
        <input aria-label="Wallet task ID" value={taskId} onChange={(e) => setTaskId(e.target.value)} />
      </label>
      <label>
        Delivery text
        <input aria-label="Wallet delivery text" value={delivery} onChange={(e) => setDelivery(e.target.value)} />
      </label>
      <button
        disabled={busy || !session}
        onClick={() =>
          void run('Submitting delivery…', async () => {
            if (!session) return;
            await completeTask(session, BigInt(taskId), delivery);
            setStatus(`Delivery committed for task ${taskId}.`);
          })
        }
      >
        Submit delivery
      </button>
      <label>
        Encrypted fee
        <input aria-label="Encrypted fee" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <button
        className="primary"
        disabled={busy || !session}
        onClick={() =>
          void run('Encrypting and paying…', async () => {
            if (!session) return;
            const hash = await payTask(session, BigInt(taskId), BigInt(amount));
            setStatus(`Payment processed · ${hash}. Paid means processed and can include zero.`);
          })
        }
      >
        Encrypt and pay
      </button>
      <label>
        Auditor address
        <input aria-label="Auditor address" value={auditor} onChange={(e) => setAuditor(e.target.value)} />
      </label>
      <button
        disabled={busy || !session}
        onClick={() =>
          void run('Authorizing auditor…', async () => {
            if (!session) return;
            const hash = await discloseTask(session, BigInt(taskId), getAddress(auditor) as Address);
            setStatus(`Auditor authorized for task ${taskId} · ${hash}`);
          })
        }
      >
        Authorize auditor decrypt
      </button>
      <button
        disabled={busy || !session}
        onClick={() =>
          void run('Decrypting receipt…', async () => {
            if (!session) return;
            const [handle] = await receiptHandles(session, BigInt(taskId));
            const value = await decryptHandle(session, handle);
            setPlain(String(value));
            setStatus(`Decrypted receipt amount ${value}.`);
          })
        }
      >
        Decrypt receipt
      </button>
      <button
        disabled={busy || !session}
        onClick={() =>
          void run('Queueing sequential payments…', async () => {
            if (!session) return;
            const items: QueueItem[] = [
              { taskId, amount, status: 'queued' },
              { taskId: String(BigInt(taskId) + 1n), amount, status: 'queued' },
            ];
            await processPaymentQueue(items, {
              readState: async (id) => (await readTask(session, BigInt(id))).state,
              pay: async (item) => payTask(session, BigInt(item.taskId), BigInt(item.amount)),
              save: (next) => setQueue([...next]),
            });
            setQueue([...items]);
            const missing = items.some((item) => item.error === 'Task does not exist.');
            setStatus(
              missing
                ? 'Queue finished. A missing task was marked failed. Paid tasks are skipped on retry.'
                : 'Queue finished. Paid tasks are skipped on retry.',
            );
          })
        }
      >
        Retry queue one payment at a time
      </button>
      {plain && <p>Decrypted amount · {plain}</p>}
      {queue.length > 0 && (
        <ul>
          {queue.map((item) => (
            <li key={item.taskId}>
              Task {item.taskId} · {item.status}
              {item.hash ? ` · ${item.hash}` : ''}
              {item.error ? ` · ${item.error}` : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
