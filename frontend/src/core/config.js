// Configuración compartida. En React Native se sustituye import.meta.env por la config de Expo.
export const config = {
  // VITE_API_URL vacío = mismo origen (monolito en Docker); sin definir = backend local de desarrollo.
  apiUrl: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ?? 'http://localhost:8000',
}
