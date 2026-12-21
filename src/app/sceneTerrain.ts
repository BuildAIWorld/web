export const loadRelief = () => import('../engine/atlasRelief')
export type Relief = ReturnType<Awaited<ReturnType<typeof loadRelief>>['relief']>
