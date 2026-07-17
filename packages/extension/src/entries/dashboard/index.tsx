import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import { useAppStore } from "../../state";
import { DashboardLayout } from "../../features/dashboard/components/DashboardLayout";
import { StorageService } from "@atlas/storage";
import { generateThemeCSS, applyThemeClass } from "@atlas/theme";
import { ChromeStorageBackend } from "../../backends/chromeStorage";
import { applyStyles } from "../../lib/applyStyles";
import { createStateRelay } from "../../lib/stateRelay";

const storage = new StorageService(new ChromeStorageBackend());
const relay = createStateRelay();
const themeStylesId = "atlas-theme-vars";

function DashboardRoot() {
  const initialize = useAppStore((s) => s.initialize);
  const isInitialized = useAppStore((s) => s.isInitialized);
  const updateFromRelay = useAppStore((s) => s.updateFromRelay);

  useEffect(() => {
    applyStyles(themeStylesId, generateThemeCSS("dark"));
    applyThemeClass("dark");
    initialize(storage);

    const unsub = relay.subscribe({
      onUpdate: (state) => {
        updateFromRelay(state);
      },
    });

    return () => {
      unsub();
    };
  }, [initialize, updateFromRelay]);

  if (!isInitialized) {
    return (
      <div className="h-full flex items-center justify-center bg-surface">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
            <svg
              viewBox="0 0 24 24"
              className="w-5 h-5 text-white"
              fill="currentColor"
            >
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return <DashboardLayout />;
}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(
    <StrictMode>
      <DashboardRoot />
    </StrictMode>,
  );
}
