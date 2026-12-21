const RECOVERY_KEY_PREFIX = "blog:preload-error-reload:";

type RecoveryDependencies = {
  storage: Pick<Storage, "getItem" | "setItem">;
  reload: () => void;
};

function recoveryKey(error: Error): string {
  const failureId = error.message.trim() || error.name;
  return `${RECOVERY_KEY_PREFIX}${failureId}`;
}

export function recoverFromPreloadError(
  event: VitePreloadErrorEvent,
  dependencies: RecoveryDependencies = {
    // Resolved on use: reading `window.sessionStorage` itself throws when the
    // browser blocks storage, and that has to land in the try block below.
    storage: {
      getItem: (key) => window.sessionStorage.getItem(key),
      setItem: (key, value) => window.sessionStorage.setItem(key, value),
    },
    reload: () => window.location.reload(),
  },
): boolean {
  const key = recoveryKey(event.payload);

  try {
    if (dependencies.storage.getItem(key)) {
      return false;
    }

    // Persist the attempt before reloading so a genuinely incomplete deploy
    // cannot trap the browser in a reload loop.
    dependencies.storage.setItem(key, "attempted");
  } catch {
    // Without durable per-tab state, a bounded automatic recovery is not
    // possible. Let Vite surface the original import error instead.
    return false;
  }

  event.preventDefault();
  dependencies.reload();
  return true;
}

export function installPreloadErrorRecovery(): () => void {
  const handlePreloadError = (event: VitePreloadErrorEvent) => {
    recoverFromPreloadError(event);
  };

  window.addEventListener("vite:preloadError", handlePreloadError);
  return () => window.removeEventListener("vite:preloadError", handlePreloadError);
}
