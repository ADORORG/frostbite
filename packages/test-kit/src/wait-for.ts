const delay = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

// Polls until `read` gives a value that is not undefined, or fails naming what never happened.
export async function waitFor<Value>(
  read: () => Promise<Value | undefined> | Value | undefined,
  timeoutMs: number,
  label: string,
): Promise<Value> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value !== undefined) return value;
    if (Date.now() > deadline)
      throw new Error(`Timed out waiting for ${label}`);
    await delay(250);
  }
}
