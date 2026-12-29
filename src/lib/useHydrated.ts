import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/** False in the server HTML, true once React handles clicks. Stops early clicks from being lost. */
export const useHydrated = () => useSyncExternalStore(noSubscription, () => true, () => false);
