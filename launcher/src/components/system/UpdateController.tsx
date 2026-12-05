import { useUpdater } from "../../hooks/use-updater";
import { UpdateModal } from "./UpdateModal";

// Orchestrates the Tauri updater. No UI rendered here: useUpdater() wraps
// polling + downloadAndInstall + relaunch, UpdateModal derives the display.
export function UpdateController() {
  const { state, install, postpone, ignoreVersion } = useUpdater();
  return (
    <UpdateModal
      state={state}
      onInstall={() => {
        void install();
      }}
      onPostpone={postpone}
      onIgnoreVersion={ignoreVersion}
    />
  );
}
