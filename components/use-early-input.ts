import { useEffect, type RefObject } from "react";

/**
 * Keeps what a visitor typed, picked or ticked before the island hydrated.
 *
 * React hydrates a controlled field without touching its DOM: a field the visitor changed before hydration shows their
 * input while the component's state still holds the server value, so the results ignore it, and the next re-render
 * writes the state back into the field and erases it. At hydration this reads the field's current value (or checked
 * state) and, when it differs from the state, hands it to `adopt`, so the input is kept and applied.
 */
export function useEarlyInput<T extends HTMLInputElement | HTMLSelectElement>(
  ref: RefObject<T | null>,
  current: string | boolean,
  adopt: (value: string | boolean) => void,
) {
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    const value = field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio") ? field.checked : field.value;
    if (value !== current) adopt(value);
    // Once, at hydration: later changes arrive through the field's own handler.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
