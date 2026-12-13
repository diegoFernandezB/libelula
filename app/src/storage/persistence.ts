// Pide al navegador que no borre los datos locales por falta de espacio.
// En iPhone, Safari puede limpiar el almacenamiento de sitios que no se usan: por eso
// la app debe llamar a esto (cuando exista la interfaz) y ofrecer respaldos.
export async function requestPersistence(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported'
  try {
    if (await navigator.storage.persisted()) return 'granted'
    return (await navigator.storage.persist()) ? 'granted' : 'denied'
  } catch {
    return 'denied'
  }
}
