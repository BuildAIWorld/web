# Official scene adapters

[weather.ts](weather.ts) returns the interpolated lighting used by [the parcel scene](../parcelScene.ts) to update the SDK water shader. It shares the daylight and haze of the rest of the scene without rebuilding the terrain.

Bind Babylon.js instances, animations, textures and shaders. See [scene composition](https://github.com/BuildAIWorld/assets/blob/main/system/scenes/README.md) and [shader sources](https://github.com/BuildAIWorld/assets/blob/main/system/effects/README.md). Keep private homes and personal furniture designs out of this directory.

[Parent guide](../README.md) · [Contributor instructions](../../../AGENTS.md)

[weather.ts](weather.ts) interpolates consecutive solar and weather samples. It disables precipitation and lightning under reduced motion and batches nearby drops in one non-pickable mesh. [globe.ts](globe.ts) supplies the navigation texture, day direction and viewport to the spherical shader. Babylon owns both effects for the scene lifetime.

The globe adapter places the shared coast rings in a 2048 × 1024 mipmapped texture using [scene anchors](../../app/sceneGlobe.ts). The lens receives the CSS diameter of the [loading horizon](../../features/world/atlas.css) on resize. It reports the first completed globe draw once through the mesh after-render observer. Material compilation errors reach the same home view through the failure callback. The texture is illustrative and contains no hidden plot data.
