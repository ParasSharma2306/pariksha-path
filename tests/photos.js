/** Makes photos like a phone's: a JPEG with hidden EXIF data that names the phone and the place. */
export const SECRET = 'PhoneOfAsha-28.6139N'
function exif(orientation) {
  const words = Buffer.from(`${SECRET}\0`),
    tiff = Buffer.alloc(8 + 2 + 24 + 4)
  tiff.write('II*\0', 0, 'latin1')
  tiff.writeUInt32LE(8, 4)
  tiff.writeUInt16LE(2, 8)
  // The maker's name, kept after the table.
  tiff.writeUInt16LE(0x010f, 10)
  tiff.writeUInt16LE(2, 12)
  tiff.writeUInt32LE(words.length, 14)
  tiff.writeUInt32LE(tiff.length, 18)
  // Which way the phone was held.
  tiff.writeUInt16LE(0x0112, 22)
  tiff.writeUInt16LE(3, 24)
  tiff.writeUInt32LE(1, 26)
  tiff.writeUInt16LE(orientation, 30)
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, words]),
    head = Buffer.from([0xff, 0xe1, 0, 0])
  head.writeUInt16BE(body.length + 2, 2)
  return Buffer.concat([head, body])
}
/** `lines` are written on the page. `held` 6 means the phone was held sideways. */
export async function takePhoto(page, { w = 900, h = 1200, lines = [], held = 1 } = {}) {
  const url = await page.evaluate(
    ({ w, h, lines }) => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const x = c.getContext('2d')
      x.fillStyle = '#f4f1e6'
      x.fillRect(0, 0, w, h)
      x.strokeStyle = '#b9c6dd'
      for (let y = 90; y < h; y += 56) x.strokeRect(-2, y, w + 4, 0.5)
      x.fillStyle = '#1b2a6b'
      x.font = '40px "Bradley Hand", "Segoe Print", cursive'
      lines.forEach((t, i) => x.fillText(t, 60, 130 + i * 56))
      return c.toDataURL('image/jpeg', 0.9)
    },
    { w, h, lines },
  )
  const jpeg = Buffer.from(url.split(',')[1], 'base64')
  return {
    name: 'IMG_0001.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.concat([jpeg.subarray(0, 2), exif(held), jpeg.subarray(2)]),
  }
}
/** Width and height, read from the JPEG itself. */
export function sizeOf(base64) {
  const b = Buffer.from(base64, 'base64')
  for (let i = 2; i < b.length;) {
    const kind = b[i + 1]
    if (kind >= 0xc0 && kind <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return null
}
