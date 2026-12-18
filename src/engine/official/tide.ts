import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Scene } from '@babylonjs/core/scene'
import { Geometry } from '../geometry'
import { coast } from './world'

// Encode distance to the beach once. The shader uses it for both the colour
// of the seabed and the advancing wave front, in map coordinates.
export function tide(scene: Scene) {
  const depth = new DynamicTexture('bathymetry', 1536, scene, false)
  const ctx = depth.getContext()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 1536, 1536)
  ctx.translate(768, 768)
  ctx.scale(24, 24)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (const ring of Object.values(coast)) {
    ctx.moveTo(...ring[0]!)
    for (const [x, z] of ring) ctx.lineTo(x, z)
    ctx.closePath()
  }
  for (let i = 96; i >= 0; i--) {
    ctx.lineWidth = 0.72 + i * 0.075
    ctx.strokeStyle = 'rgb(' + Math.round(255 * (1 - i / 96)) + ',0,0)'
    ctx.stroke()
  }
  ctx.fillStyle = '#f00'
  ctx.fill()
  depth.update(false)
  depth.wrapU = depth.wrapV = 0
  const plane = new Geometry()
  plane.face(
    [
      [-65, 0, -65],
      [65, 0, -65],
      [65, 0, 65],
      [-65, 0, 65],
    ],
    '#ffffff',
  )
  const mesh = plane.build(scene, 'ocean')
  mesh.material?.dispose()
  const water = new ShaderMaterial(
    'current',
    scene,
    {
      vertexSource: `
    precision highp float;
    attribute vec3 position;
    uniform mat4 worldViewProjection;
    varying vec2 p;
    void main(){p=position.xz; gl_Position=worldViewProjection*vec4(position,1.);}
    `,
      fragmentSource: `
    precision highp float;
    varying vec2 p;
    uniform float time;
    uniform float portrait;
    uniform sampler2D depthMap;
    float hash(vec2 v){
      vec3 a=fract(v.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 v){
      vec2 i=floor(v), f=fract(v);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float t=time*.55;
      vec2 uv=p/64.+.5;
      float shelf=texture2D(depthMap,uv).r;
      float swell=noise(p*1.25+vec2(t*.34,t*.53));
      vec2 screen=mix(p,vec2(-p.y,p.x),portrait);
      vec2 flow=screen*vec2(2.0,9.)+vec2(t,swell*2.4-t);
      float ripple=noise(flow)*.63+noise(flow*1.9+vec2(0.,t*2.))*.37;
      float haze=noise(p*.25+vec2(.06*t,0.));
      float shoal=clamp(shelf+.085*(swell-.5),0.,1.);
      vec3 c=mix(vec3(.025,.31,.56),vec3(.035,.69,.77),.24+.62*shoal+.23*haze);
      c=mix(c,vec3(.31,.94,.85),smoothstep(.48,1.,shoal)*.92);
      c+=.082*(ripple-.48)+.042*(swell-.5);
      float front=fract(shelf*5.-t*.51+.23*swell);
      float foam=smoothstep(.79,.99,front)*smoothstep(.76,1.,shoal);
      foam+=smoothstep(.94,1.,shelf)*smoothstep(.32,.77,ripple);
      float sun=smoothstep(.73,.92,ripple)*(.35+.55*haze);
      c=mix(c,vec3(.92,1.,1.),clamp(foam+sun,0.,1.));
      c=mix(c,vec3(.68,.87,.97),smoothstep(1.,23.,screen.y)*.48);
      gl_FragColor=vec4(c,1.);
    }`,
    },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'time', 'portrait'],
      samplers: ['depthMap'],
    },
  )
  water.backFaceCulling = false
  water.setTexture('depthMap', depth)
  mesh.material = water
  return { mesh, water }
}
