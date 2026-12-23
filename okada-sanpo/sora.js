// 空：雲を立体として計算し、1枚の絵に焼いてから丸天井にはる
import * as THREE from 'three';
import { rng } from './jimen.js';
const SKY = `
precision highp float; varying vec2 vUv; uniform sampler2D uN; uniform vec3 uZen,uHor,uHaze,uSun,uSunC,uLit,uDark; uniform float uCov,uThick,uCir,uScale,uSeed,uHalo;
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 u=(i.xy+vec2(37.,17.)*i.z)+f.xy; vec2 r=textureLod(uN,(u+.5)/256.,0.).rg; return mix(r.x,r.y,f.z); }
float fb(vec3 p,int o){ float a=.5,s=0.; for(int k=0;k<7;k++){ if(k>=o)break; s+=a*n3(p); p=p*2.03+vec3(11.7,5.1,7.3); a*=.5; } return s; }
float den(vec3 p,int o){ float h=(p.y-1200.)/uThick; vec3 q=p*uScale+uSeed; float b=fb(q*.35,3); float c=fb(q*vec3(1.,1.5,1.),o); float s=smoothstep(0.,.12,h)*(1.-smoothstep(.45,1.,h)); return clamp((c*.72+b*.5-(1.-uCov))*s*9.,0.,1.); }
void main(){ float el=vUv.y*vUv.y*1.5707963,a=(vUv.x-.5)*6.2831853; vec3 d=vec3(cos(el)*cos(a),sin(el),cos(el)*sin(a));
 float mu=dot(d,uSun); vec3 sky=mix(uHor,uZen,pow(clamp(d.y,0.,1.),.52)); sky=mix(uHaze,sky,smoothstep(0.,.16,d.y+.01));
 sky+=uSunC*(.18*pow(max(mu,0.),6.)+.5*pow(max(mu,0.),60.)+1.6*pow(max(mu,0.),900.))*uHalo;
 vec3 col=sky; float dy=max(d.y,.012);
 if(uCir>0.){ vec2 p=d.xz/(d.y+.10)*1.3+uSeed; vec2 w=vec2(fb(vec3(p*1.1,2.),4),fb(vec3(p*1.1,9.),4)); vec2 r=vec2(p.x*.86+p.y*.5,-p.x*.5+p.y*.86); float c=fb(vec3(r*vec2(.75,3.2)+w*2.2,4.),7); float m=fb(vec3(r*.55,1.),3); c=smoothstep(.40,.86,c*.72+m*.55)*uCir; col=mix(col,uLit*.93,c*.85*smoothstep(.02,.2,d.y)); }
 float t0=1200./dy,t1=(1200.+uThick)/dy; if(t0<42000.){ float L=min(t1-t0,uThick*7.),dt=L/44.,T=1.; vec3 S=vec3(0.); float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
  float hg=mix(.75,2.1,pow(max(mu,0.),8.));
  for(int k=0;k<44;k++){ vec3 p=d*(t0+dt*(float(k)+j)); float e=den(p,6); if(e>.004){ float l=0.; for(int m=1;m<5;m++) l+=den(p+uSun*float(m*m)*uThick*.045,4)*float(m); float hh=clamp((p.y-1200.)/uThick,0.,1.); vec3 c=mix(uDark,uLit,clamp(exp(-l*.55)*1.12*hg*.8+.12*hh,0.,1.6)); float al=1.-exp(-e*dt*.017); S+=T*al*c; T*=1.-al; if(T<.02)break; } }
  float f=exp(-t0/15000.); col=mix(col,S+col*T,f*smoothstep(.012,.05,d.y)); }
 gl_FragColor=vec4(col,1.); }`;
export const SCENES = [
  { name: '夏の晴れ', sub: '青い空と緑の芝', gl: [.46, .44, .37], sun: [-.45, .66, .60], sunC: [1, .95, .86], sunI: 5.0, zen: [.075, .19, .50], hor: [.34, .54, .88], haze: [.62, .76, .95], lit: [1.5, 1.5, 1.52], dark: [.52, .60, .74], cov: .315, thick: 900, cir: .30, scale: .00115, seed: 3.3, halo: .5, env: .70, exp: .70, winter: 0, fog: .00042, year: 2022, ga: [.075, .130, .026], gb: [.110, .160, .036], gc: [.175, .175, .060], leaf: [.50, .60, .40] },
  { name: 'くもりの日', sub: 'しずかな白い空', gl: [.27, .27, .25], sun: [-.5, .72, .35], sunC: [1, .97, .93], sunI: .75, zen: [.40, .50, .62], hor: [.72, .78, .84], haze: [.76, .82, .87], lit: [1.12, 1.13, 1.15], dark: [.36, .43, .52], fogC: [.56, .63, .69], cov: .50, thick: 800, cir: .2, scale: .00075, seed: 8.1, halo: .25, env: .80, exp: .84, winter: 0, fog: .0006, year: 2023, ga: [.085, .165, .032], gb: [.125, .215, .048], gc: [.25, .28, .085], leaf: [.52, .68, .44] },
  { name: '冬の夕方', sub: '夕日で金色のホール', gl: [.36, .27, .20], sun: [-.60, .17, .78], sunC: [1, .60, .27], sunI: 5.2, zen: [.10, .20, .46], hor: [.50, .60, .74], haze: [.86, .74, .62], lit: [1.25, .92, .72], dark: [.25, .28, .38], fogC: [.62, .56, .54], cov: .42, thick: 600, cir: .3, scale: .00085, seed: 14.2, halo: .8, env: 1.1, exp: .95, winter: 1, fog: .00045, ga: [.21, .155, .080], gb: [.27, .205, .11], gc: [.19, .18, .075], leaf: [.55, .6, .42], lamp: .35 },
  { name: 'クリスマスの夜', sub: '光る建物とかざり', sun: [.45, .62, .4], sunC: [.55, .68, 1], sunI: .10, zen: [.0035, .0075, .022], hor: [.012, .024, .058], haze: [.022, .034, .062], lit: [.045, .052, .072], dark: [.006, .010, .021], cov: .40, thick: 500, cir: .15, scale: .00058, seed: 21.7, halo: .02, env: 1.3, exp: 1.1, winter: 1, fog: .0005, night: 1, ga: [.21, .155, .080], gb: [.27, .205, .11], gc: [.19, .18, .075], leaf: [.5, .55, .4], lamp: 1 },
];
export function makeSky(renderer, scene, w) {
  const n = 256, d = new Uint8Array(n * n * 4), r = rng(77), a = Array.from({ length: n * n }, () => r() * 255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = a[i]; d[i * 4 + 1] = a[((y + 17) & 255) * n + ((x + 37) & 255)]; d[i * 4 + 3] = 255; }
  const nt = new THREE.DataTexture(d, n, n); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = nt.magFilter = THREE.LinearFilter; nt.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(w, w / 4, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter });
  const u = { uN: { value: nt } }; for (const k of ['uZen', 'uHor', 'uHaze', 'uSun', 'uSunC', 'uLit', 'uDark']) u[k] = { value: new THREE.Vector3() }; for (const k of ['uCov', 'uThick', 'uCir', 'uScale', 'uSeed', 'uHalo']) u[k] = { value: 0 };
  const bake = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: SKY, depthTest: false, depthWrite: false, toneMapped: false })); bake.frustumCulled = false;
  const bs = new THREE.Scene(), cam = new THREE.Camera(); bs.add(bake);
  const du = { uMap: { value: rt.texture }, uGround: { value: new THREE.Vector3() }, uStar: { value: 0 }, uRot: { value: 0 }, uSun: u.uSun, uSunC: { value: new THREE.Vector3() }, uDisc: { value: 0 }, uTime: { value: 0 } };
  const mk = env => new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 32), new THREE.ShaderMaterial({ uniforms: du, side: THREE.BackSide, depthWrite: false, defines: env ? { ENV: 1 } : {}, vertexShader: 'varying vec3 vD; void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD; uniform sampler2D uMap; uniform vec3 uGround,uSun,uSunC; uniform float uStar,uRot,uDisc,uTime;
float h(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
void main(){ vec3 d=normalize(vD); float el=asin(clamp(d.y,0.,1.)); vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5+uRot,sqrt(el/1.5707963)); uv.y=clamp(uv.y,.002,.998); vec3 c=textureLod(uMap,uv,0.).rgb;
#ifdef ENV
 c=mix(c,uGround,smoothstep(.02,-.06,d.y));
#else
 if(uStar>0.){ vec3 q=d*170.,i=floor(q); float s=h(i); if(s>.988){ vec3 o=i+.5+.35*(vec3(h(i+1.),h(i+2.),h(i+3.))-.5); float r=length(q-o); c+=uStar*vec3(.8,.9,1.)*smoothstep(.16,.0,r)*(.15+1.3*fract(s*517.))*(.8+.2*sin(uTime*2.+s*900.))*smoothstep(.04,.3,d.y); } }
 c+=uSunC*uDisc*smoothstep(.99990,.99996,dot(d,uSun))*20.;
#endif
 gl_FragColor=vec4(c,1.);
#ifndef ENV
#include <tonemapping_fragment>
#include <colorspace_fragment>
#endif
}` }));
  const dome = mk(false); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const es = new THREE.Scene(); es.add(mk(true)); const pm = new THREE.PMREMGenerator(renderer); let last = null;
  return { dome, du, set(s) {
    const v = (k, a) => u[k].value.set(...a); v('uZen', s.zen); v('uHor', s.hor); v('uHaze', s.haze); v('uSunC', s.sunC); v('uLit', s.lit); v('uDark', s.dark); u.uSun.value.set(...s.sun).normalize(); u.uCov.value = s.cov; u.uThick.value = s.thick; u.uCir.value = s.cir; u.uScale.value = s.scale; u.uSeed.value = s.seed; u.uHalo.value = s.halo;
    const H = w / 4; rt.scissorTest = true; renderer.setRenderTarget(rt); for (let y = 0; y < H; y += H / 8) { rt.scissor.set(0, y, w, H / 8); renderer.setRenderTarget(rt); renderer.render(bs, cam); } rt.scissorTest = false; renderer.setRenderTarget(null);
    const g = s.gb; du.uGround.value.set(...g.map((v, k) => s.gl ? s.gl[k] : (.17 + v * .5) * s.haze[k])); du.uStar.value = s.night ? .35 : 0; du.uSunC.value.set(...s.sunC); du.uDisc.value = s.night || s.sunI < 1 ? 0 : 1;
    if (last) last.dispose(); last = pm.fromScene(es, 0, 1, 6000); return last.texture; } };
}
