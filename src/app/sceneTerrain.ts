export const loadRelief = () => import('../engine/atlasRelief')
export type Relief = ReturnType<Awaited<ReturnType<typeof loadRelief>>['relief']>

export const loadAtlasActor = () => import('../engine/atlasActor')
export type AtlasActor = ReturnType<Awaited<ReturnType<typeof loadAtlasActor>>['atlasActor']>
