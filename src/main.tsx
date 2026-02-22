
  import { createRoot } from "react-dom/client";
  import App from "./App.tsx";
  import { AuthProvider } from "./features/auth/AuthProvider";
  import { EntitlementsProvider } from "./features/entitlements/EntitlementsProvider";
  import { IapProvider } from "./features/iap/IapProvider";
  import { initSentry } from "./lib/observability/sentry";
  import { ReadingSettingsProvider } from "./state/ReadingSettingsContext";
  import "./index.css";
  import "./styles/reading-settings.css";

  initSentry();

  createRoot(document.getElementById("root")!).render(
    <AuthProvider>
      <IapProvider>
        <ReadingSettingsProvider>
          <EntitlementsProvider>
            <App />
          </EntitlementsProvider>
        </ReadingSettingsProvider>
      </IapProvider>
    </AuthProvider>,
  );
  
