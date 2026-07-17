export function getSessionStorage(): chrome.storage.StorageArea {
  if (chrome.storage.session) {
    return chrome.storage.session;
  }
  return {
    get: (keys: string | string[] | Record<string, unknown> | null) =>
      chrome.storage.local.get(keys),
    set: (items: Record<string, unknown>) =>
      chrome.storage.local.set(items),
    remove: (keys: string | string[]) =>
      chrome.storage.local.remove(keys),
    clear: () => chrome.storage.local.clear(),
    getBytesInUse: null,
  } as unknown as chrome.storage.StorageArea;
}

export const isFirefox =
  typeof chrome !== "undefined" &&
  typeof chrome.runtime !== "undefined" &&
  !chrome.storage.session;
