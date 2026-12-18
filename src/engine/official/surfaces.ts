// Appearance changes never rewrite a blueprint.
const palette = new Map([
  ['core:plaster', '#fff0ca'],
  ['core:tile', '#f66939'],
  ['core:brick', '#854135'],
  ['core:oak', '#6c4436'],
  ['core:glass', '#397080'],
])

export function surfaceColor(surface: string) {
  const color = palette.get(surface)
  if (!color) throw Error('Unsupported surface: ' + surface)
  return color
}
