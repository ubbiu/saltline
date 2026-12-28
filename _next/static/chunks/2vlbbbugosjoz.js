(()=>{"use strict";(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,56226,25750,94736,a=>{let b="/saltline";a.s(["f",0,b],25750);let c=a=>({src:`${b}/stills/${a}-1600.webp`,srcSet:[960,1600,2560].map(c=>`${b}/stills/${a}-${c}.webp ${c}w`).join(", "),sizes:"(max-width: 767px) 90vh, max(100vw, 178vh)"});a.s(["f",0,c],94736);let d=0,e=`
const float WIDE = 85. / 48.;
const vec3 INK = vec3(.034, .030, .062);
const vec3 PINK = vec3(1., .27, .50);
const vec3 SALT = vec3(1., .95, .88);
const vec3 CORAL = vec3(1., .42, .34);
const vec3 LAMP = vec3(1., .76, .34);
const vec3 GLASS = vec3(.31, .88, .75);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
/* Slower, but with no rows or diagonals: for stars, where the eye would find them */
float scatter(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float drift(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
`,f=`
uniform sampler2D coast;
/* Soft edge one pixel wide: positive d is inside */
float edge(float d, float e) { return smoothstep(-.6 * e, .6 * e, d); }
/* A lit tube or a cable: stays visible, but fainter, once thinner than a pixel */
float wire(float d, float w, float e) { float t = max(w, e * .7); return edge(t - d, e) * w / t; }

vec3 nightSky(vec2 v, float horizon, vec2 moon) {
  float up = clamp(v.y / horizon, 0., 1.);
  vec3 c = mix(vec3(.19, .21, .40), vec3(.030, .048, .125), smoothstep(0., .8, up));
  vec3 photo = texture2D(coast, vec2(.05 + (v.x / WIDE + .5) * .825, .928 - up * .872)).rgb;
  c = mix(c, photo * vec3(.17, .21, .38), .62);
  c += (dot(photo, vec3(.3, .5, .2)) - .62) * vec3(.10, .10, .16);

  float star = scatter(floor(v * 210.) + 400.);
  c += SALT * step(.9975, star) * smoothstep(.5, .12, length(fract(v * 210.) - .5)) * 1.3 * up * (.35 + .35 * sin(time * 1.3 + star * 900.));

  float d = length(v - moon);
  c += vec3(.80, .86, 1.) * (.24 * exp(-d * 3.8) + .34 * exp(-d * 16.));
  c = mix(c, vec3(1.12, 1.03, .92) - .26 * drift((v - moon) * 40. + 2.), smoothstep(.052, .049, d));
  return c;
}
`;a.s(["A",0,f,"K",0,e,"M",0,async function(){return createImageBitmap(await fetch(c("coast").src).then(a=>a.blob()),0,0,640,192)},"i",0,async function(){performance.now()-d<7||(await new Promise(a=>setTimeout(a)),d=performance.now())},"j",0,function(a,b){let c="u"<typeof document?new OffscreenCanvas(a,b):Object.assign(document.createElement("canvas"),{width:a,height:b}),d=c.getContext("2d",{willReadFrequently:!0});return d.fillRect(0,0,a,b),d.globalCompositeOperation="lighter",d.lineCap="round",d.lineJoin="round",{el:c,c:d}},"w",0,function(a){return(b=0,c=1)=>b+(a=16807*a%0x7fffffff)/0x7fffffff*(c-b)}],56226)},73772,a=>{var b=a.i(58508),c=a.i(66382);let d={swamp:a.i(35807).a,bridge:b.P,downtown:c.t},e=self.postMessage;self.onmessage=async a=>{let b=Object.fromEntries(Object.entries(await d[a.data]()).map(([a,b])=>[a,b.transferToImageBitmap()]));e(b,Object.values(b))},a.s([])}]);})()