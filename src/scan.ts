// Camera helpers: barcode scanning and reading text from a photo.
// Both libraries are large, so they are loaded only when first used. Photos are processed on the
// device; nothing is uploaded.

declare const BarcodeDetector: undefined | (new (o: { formats: string[] }) => { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> })
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']
const native = () => (typeof BarcodeDetector !== 'undefined' ? new BarcodeDetector({ formats: FORMATS }) : null)

/** Shrink a photo so recognition is fast; phones produce far more pixels than needed. */
async function toCanvas(file: Blob, max: number, min = 0): Promise<HTMLCanvasElement> {
  const img = await createImageBitmap(file)
  // Small images are enlarged as well: text needs enough pixels to be read.
  const f = Math.min(max / Math.max(img.width, img.height), Math.max(1, min / Math.max(img.width, img.height)))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * f)
  c.height = Math.round(img.height * f)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return c
}

/** Read a barcode from a photo. Returns null when none is found. */
export async function decodeImage(file: Blob): Promise<string | null> {
  const canvas = await toCanvas(file, 1600)
  const det = native()
  if (det) {
    const found = await det.detect(canvas).catch(() => [])
    if (found[0]) return found[0].rawValue
  }
  const { BrowserMultiFormatReader } = await import('@zxing/browser')
  try {
    return new BrowserMultiFormatReader().decodeFromCanvas(canvas).getText()
  } catch {
    return null
  }
}

/** Show the back camera in the video element and call back with the first barcode seen. Returns a stop function. */
export async function scanLive(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  const det = native()
  if (!det) {
    const { BrowserMultiFormatReader } = await import('@zxing/browser')
    const controls = await new BrowserMultiFormatReader().decodeFromConstraints({ video: { facingMode: 'environment' } }, video, (result) => {
      if (result) onCode(result.getText())
    })
    return () => controls.stop()
  }
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  video.srcObject = stream
  await video.play()
  let on = true
  const tick = async () => {
    if (!on) return
    const found = video.readyState >= 2 ? await det.detect(video).catch(() => []) : []
    if (found[0]) onCode(found[0].rawValue)
    if (on) setTimeout(tick, 250)
  }
  void tick()
  return () => {
    on = false
    stream.getTracks().forEach((t) => t.stop())
  }
}

/** Recognise the text in a photo. The recogniser and its English and Swedish language data are downloaded the first time. */
export async function readText(file: Blob, onProgress: (fraction: number, status: string) => void): Promise<string> {
  const canvas = await toCanvas(file, 2200, 1800)
  const { createWorker } = await import('tesseract.js')
  // English and Swedish together: Swedish adds å, ä and ö and the Swedish label vocabulary.
  const worker = await createWorker(['eng', 'swe'], 1, { logger: (m: { progress: number; status: string }) => onProgress(m.progress, m.status) })
  try {
    // Mode 4 reads the page as columns of text, which suits a table.
    await worker.setParameters({ tessedit_pageseg_mode: '4' as never, preserve_interword_spaces: '1' })
    const r = await worker.recognize(canvas)
    return r.data.text
  } finally {
    await worker.terminate()
  }
}
