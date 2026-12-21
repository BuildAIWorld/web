import { Ink } from '../../../../assets/system/templates/passport/Ink'
// A decorative ink mark. Evidence of authorization lives in the signed transaction.
export function Autograph({ owner, name }: { owner: string; name: string }) {
  let seed = 5381
  for (const char of owner + name) seed = Math.imul(seed, 33) ^ char.codePointAt(0)!
  return <Ink seed={seed} />
}
