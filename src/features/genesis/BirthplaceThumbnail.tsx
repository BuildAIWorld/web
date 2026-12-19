import { plainDetails, terrain, type TerrainPlot } from '../../app/sceneTerrain'

// Project this one plot into the confirmation row without opening another WebGL context.
export function BirthplaceThumbnail({ plot }: { plot: TerrainPlot }) {
  const { trees, rocks } = plainDetails(plot)
  const project = (x: number, z: number) => `translate(${32 + 30 * (x + z)} ${32 + 14 * (x - z)})`
  return (
    <svg viewBox="0 0 64 60" aria-hidden="true">
      <path fill="#714431" d="M2 32 32 46 62 32V39L32 56 2 39Z" />
      <path fill="#a96a42" d="M2 32 32 46V56L2 41Z" />
      <path fill={terrain(plot)} d="M2 32 32 18 62 32V36L32 50 2 36Z" />
      <path fill="#102a3080" d="M2 32 32 46 62 32V36L32 50 2 36Z" />
      <path fill="#fff4b748" d="M2 32 32 18 62 32 32 21Z" />
      {plot.prepared ? (
        <path
          stroke="#925b42"
          strokeWidth="2.5"
          d="M10 31l24 11M16 28l24 11M22 25l24 11M28 22l24 11"
        />
      ) : (
        <>
          {rocks.map(({ x, z }, i) => (
            <g key={i} transform={project(x, z)}>
              <path fill="#74849b" d="M-4 0 -2-5 2-5 4 0 1 2Z" />
              <path fill="#e5eff2" d="M-4 0 -2-5 2-5 0-1Z" />
            </g>
          ))}
          {trees.map(({ x, z, height }, i) => (
            <g key={i} transform={`${project(x, z)} scale(1 ${height})`}>
              <ellipse cx="2" rx="8" ry="3" fill="#123e4466" />
              <path stroke="#794829" strokeWidth="3" d="M0 0V-10" />
              <path fill="#125f50" d="M-9-6 0-28 9-6 0-3Z" />
              <path fill="#4ab46e" d="M-7-15 0-34 7-15 0-12Z" />
              <path fill="#b4f785" d="M-7-15 0-34 0-12Z" />
            </g>
          ))}
        </>
      )}
    </svg>
  )
}
