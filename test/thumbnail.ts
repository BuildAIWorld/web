import { crc32, deflateSync } from 'node:zlib'
import type { Geometry } from '../src/engine/geometry.js'

// A fixed orthographic view of the actual mesh. Depth testing keeps small overlays
// (snow, wave crests and foliage) visible without launching a browser or a GPU.
const size = 384
const stride = 1 + size * 4

function chunk(type: string, data: Buffer) {
  const result = Buffer.alloc(12 + data.length)
  result.writeUInt32BE(data.length)
  result.write(type, 4)
  data.copy(result, 8)
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4)
  return result
}

export function thumbnail({ positions, indices, colors }: Geometry) {
  const vertices = []
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!,
      y = positions[i + 1]!,
      z = positions[i + 2]!
    const u = 0.8 * x + 0.6 * z,
      v = 0.36 * x - 0.8 * y - 0.48 * z
    vertices.push({ u, v, depth: 0.48 * x + 0.6 * y - 0.64 * z })
    left = Math.min(left, u)
    right = Math.max(right, u)
    top = Math.min(top, v)
    bottom = Math.max(bottom, v)
  }
  const scale = (size * 0.88) / Math.max(right - left, bottom - top)
  if (!Number.isFinite(scale) || scale <= 0) throw Error('Empty preview')
  for (const point of vertices) {
    point.u = (point.u - (left + right) / 2) * scale + size / 2
    point.v = (point.v - (top + bottom) / 2) * scale + size / 2
  }
  const pixels = Buffer.alloc(stride * size)
  const depths = new Float32Array(size * size).fill(-Infinity)
  for (let i = 0; i < indices.length; i += 3) {
    const index = indices[i]!
    const a = vertices[index]!,
      b = vertices[indices[i + 1]!]!,
      c = vertices[indices[i + 2]!]!
    const area = (b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u)
    if (Math.abs(area) < 1e-8) continue
    const from = Math.ceil(Math.min(a.u, b.u, c.u)),
      to = Math.max(a.u, b.u, c.u)
    const end = Math.max(a.v, b.v, c.v)
    for (let y = Math.ceil(Math.min(a.v, b.v, c.v)); y <= end; y++) {
      for (let x = from; x <= to; x++) {
        const s = ((x - a.u) * (c.v - a.v) - (y - a.v) * (c.u - a.u)) / area
        const t = ((y - a.v) * (b.u - a.u) - (x - a.u) * (b.v - a.v)) / area
        if (s < 0 || t < 0 || s + t > 1) continue
        const depth = a.depth * (1 - s - t) + b.depth * s + c.depth * t
        const pixel = y * size + x
        if (depth < depths[pixel]!) continue
        depths[pixel] = depth
        const offset = y * stride + 1 + 4 * x
        for (let k = 0; k < 4; k++)
          pixels[offset + k] = Math.min(255, Math.round(255 * colors[index * 4 + k]!))
      }
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size)
  header.writeUInt32BE(size, 4)
  header.set([8, 6], 8)
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]).toString('base64')
}
