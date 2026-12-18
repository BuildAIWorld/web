// A decorative ink mark. Evidence of authorization lives in the signed transaction.
export function Autograph({ owner, name }: { owner: string; name: string }) {
  let seed = 5381
  for (const char of owner + name) seed = Math.imul(seed, 33) ^ char.codePointAt(0)!
  function random(n: number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed % n
  }
  let path = 'M18 46 C5 20 96 3 72 29 S12 72 32 44 Q52 23 68 18 Q60 41 36 61 Q55 44 67 43'
  for (let i = 0; i < 7; i++) {
    const x = 67 + 21 * i,
      h = 6 + random(31),
      y = 38 + random(13)
    path += ` Q${x + 17} ${47 - h} ${x + 21} ${45 - h} C${x + 30} ${37 - h} ${x - 15} ${y + 16} ${x + 21} ${y}`
  }
  return (
    <svg
      viewBox="0 0 270 80"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <g transform={'rotate(-' + (2 + random(6)) + ' 130 38)'}>
        <path d={path + ' Q233 30 251 39'} strokeWidth="2.7" />
        <path
          d={'M18 62Q154 ' + (33 + random(15)) + ' 250 56Q123 59 68 70L201 62'}
          strokeWidth="1.4"
        />
      </g>
    </svg>
  )
}
