import type { DatabaseTransaction } from "@frostbite/database/connection";
import type { Job, JobProducer, QueueDefinition } from "@frostbite/jobs/queue";

// Stands in for the queue at its port: keeps what was sent, and lets a test look through the sending transaction or refuse the send.
// That a sent job follows its transaction is the queue provider's contract, proven by that provider's tests.
export function jobRecorder() {
  const sent: { readonly job: Job; readonly queue: QueueDefinition }[] = [];
  let during: (transaction: DatabaseTransaction) => Promise<void> = async () =>
    undefined;
  const jobs: JobProducer = {
    async send(transaction, queue, job) {
      await during(transaction);
      sent.push({ job, queue });
    },
  };
  return {
    jobs,
    sent,
    clear() {
      sent.length = 0;
      during = async () => undefined;
    },
    onSend(next: typeof during) {
      during = next;
    },
  };
}
