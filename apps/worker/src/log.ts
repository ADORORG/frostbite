// The worker's one log line: structured and secret-free. An error carries a message only, never a stack or request content.
export function log(
  level: "error" | "info",
  message: string,
  fields: object = {},
): void {
  console.error(JSON.stringify({ level, message, ...fields }));
}
