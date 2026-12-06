import { BundlePage } from "../features/bundle/BundlePage";
import { useEffect, useState } from "react";
import { getBundleConfig } from "../features/bundle/bundle-config.api";
import type { BundleConfig } from "../features/bundle/bundle-config.types";

import { restoreBundle } from "../features/bundle/bundle-storage";

type ConfigState =
  | { status: "loading" }
  | {
      status: "ready";
      config: BundleConfig;
      start: ReturnType<typeof restoreBundle>;
    }
  | { status: "error" };

export function App() {
  const [state, setState] = useState<ConfigState>({ status: "loading" });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    void getBundleConfig(controller.signal)
      .then((config) => {
        if (controller.signal.aborted) return;
        const start = restoreBundle(config, () => window.localStorage);
        setState({ status: "ready", config, start });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });

    return () => controller.abort();
  }, [attempt]);

  if (state.status === "ready")
    return <BundlePage config={state.config} start={state.start} />;
  return (
    <main>
      <h1>Bundle builder</h1>
      {state.status === "loading" ? (
        <p role="status">Loading bundle configuration…</p>
      ) : (
        <div>
          <p role="alert">The bundle configuration could not be loaded.</p>
          <button
            type="button"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((current) => current + 1);
            }}
          >
            Try again
          </button>
        </div>
      )}
    </main>
  );
}
