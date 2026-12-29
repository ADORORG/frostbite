import { useState } from "react";

// The value as it was first given, for as long as what it says stays the same: a page rendered again by the server hands over equal data
// in new objects, which must not look like a change to an effect. Only for plain data (compared as JSON).
export function useUnchanged<Value>(value: Value): Value {
  const [kept, setKept] = useState(value);
  if (JSON.stringify(kept) === JSON.stringify(value)) return kept;
  setKept(value);
  return value;
}
