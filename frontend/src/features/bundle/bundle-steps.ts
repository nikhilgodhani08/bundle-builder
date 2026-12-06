import type { Product } from "./bundle-config.types";

export const steps = [
  ["cameras", "Choose your cameras"],
  ["plan", "Choose your plan"],
  ["sensors", "Choose your sensors"],
  ["protection", "Add extra protection"],
] as const satisfies readonly [Product["step"], string][];

export type StepId = (typeof steps)[number][0];
export const initialStep = steps[0][0];

export function toggleStep(
  current: StepId | null,
  target: string,
): StepId | null {
  const step = steps.find(([id]) => id === target);
  if (!step) return current;
  return current === step[0] ? null : step[0];
}

export function nextStep(current: StepId | null) {
  const index = steps.findIndex(([id]) => id === current);
  return index < 0 ? undefined : steps[index + 1];
}
