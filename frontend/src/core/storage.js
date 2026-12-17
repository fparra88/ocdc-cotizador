// Adaptador de almacenamiento asíncrono. Web: localStorage. React Native: llamar
// setStorageAdapter(AsyncStorage) al iniciar la app.
let adapter = {
  getItem: async (k) => globalThis.localStorage?.getItem(k) ?? null,
  setItem: async (k, v) => globalThis.localStorage?.setItem(k, v),
  removeItem: async (k) => globalThis.localStorage?.removeItem(k),
}

export function setStorageAdapter(a) {
  adapter = a
}

export const storage = {
  get: (k) => adapter.getItem(k),
  set: (k, v) => adapter.setItem(k, v),
  remove: (k) => adapter.removeItem(k),
}
