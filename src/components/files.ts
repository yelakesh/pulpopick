// Handing a file over to the phone: download it, or open the system's share sheet.

export const canShareFile = (file: File) => navigator.canShare?.({ files: [file] }) ?? false

/** An installed app on iPhone cannot download files; its share sheet has "Guardar en Archivos". */
export function mustShare(file: File): boolean {
  const isIos = /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  return isIos && canShareFile(file)
}

/** False if the user closed the share sheet without choosing anything. */
export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] })
    return true
  } catch (err) {
    if ((err as DOMException).name === 'AbortError') return false
    throw err
  }
}

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  // The download reads it after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
