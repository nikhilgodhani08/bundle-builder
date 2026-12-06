import {
  useLayoutEffect,
  useRef,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { nextStep, steps, toggleStep, type StepId } from "./bundle-steps";

interface Props {
  openStep: StepId | null;
  setOpenStep: Dispatch<SetStateAction<StepId | null>>;
  selectedCount: (step: StepId) => number;
  renderProducts: (step: StepId) => ReactNode;
}

export function StepAccordion({
  openStep,
  setOpenStep,
  selectedCount,
  renderProducts,
}: Props) {
  const headers = useRef<Partial<Record<StepId, HTMLButtonElement | null>>>({});

  const nextFocus = useRef<StepId | null>(null);

  useLayoutEffect(() => {
    if (!openStep || nextFocus.current !== openStep) return;
    nextFocus.current = null;
    headers.current[openStep]?.focus();
  }, [openStep]);

  return (
    <div className="builder">
      {steps.map(([step, title], index) => {
        const open = openStep === step;
        const headerId = `step-${step}-header`;
        const panelId = `step-${step}-panel`;
        const next = open ? nextStep(step) : undefined;
        return (
          <section key={step} className={open ? "step open" : "step"}>
            <header>
              <div className="eyebrow">
                Step {index + 1} of {steps.length}
              </div>
              <h2>
                <button
                  type="button"
                  className="step-header"
                  id={headerId}
                  ref={(node) => {
                    headers.current[step] = node;
                  }}
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() =>
                    setOpenStep((current) => toggleStep(current, step))
                  }
                >
                  <img src={`/stage-6/${step}.svg`} alt="" />
                  <span className="step-title">{title}</span>
                  <span className="indicator">
                    <span className="step-count">
                      {selectedCount(step)} selected
                    </span>{" "}
                    <span className="step-chevron" aria-hidden="true" />
                  </span>
                </button>
              </h2>
            </header>
            <div
              id={panelId}
              role="region"
              aria-labelledby={headerId}
              hidden={!open}
              className="step-body"
            >
              {open && renderProducts(step)}
              {next && (
                <button
                  className="next"
                  type="button"
                  onClick={() => {
                    nextFocus.current = next[0];
                    setOpenStep(next[0]);
                  }}
                >
                  Next: {next[1]}
                </button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
