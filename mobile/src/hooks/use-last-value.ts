import { useState } from 'react';

/**
 * Returns `value`, or the last non-null value once it becomes null. Lets a
 * sheet keep rendering its content while it animates out.
 */
export function useLastValue<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}
