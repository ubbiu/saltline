(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,(()=>{"use strict";return[34878,a=>{let b=(a,b,c)=>{let d=Math.min(1,Math.max(0,(c-a)/(b-a)));return d*d*(3-2*d)};a.s(["C",0,a=>b(.36,.46,a)+b(.62,.72,a),"D",0,{paints:[0,2,1],mine:0,turns:[0,0,0]},"G",0,[{name:"Coral",colour:"#ff6a5a"},{name:"Sea glass",colour:"#3fd6b6"},{name:"Sodium lamp",colour:"#ffab33"},{name:"Flamingo",colour:"#ff3f80"},{name:"Violet hour",colour:"#6a55e0"},{name:"Salt",colour:"#f6e9dc"}],"c",0,[{name:"Low Tide",text:"There's a dent in the back seat, exactly the size of your parcel. The engine is still warm."},{name:"Breakwater",text:"Sand in the footwells, a hotel key in the ashtray. Somebody checked in and never checked out."},{name:"Night Heron",text:"The radio is already on. A voice is reading out street names, and it has just reached yours."}],"e",0,[.27,.54,.86]])},99317,a=>{let b=[{id:"offshore",name:"Offshore",time:"19:42",x:16,y:122,height:13},{id:"beachfront",name:"Beachfront",time:"20:30",x:48,y:104,height:19},{id:"swamp",name:"Swamp",time:"22:10",x:40,y:44,height:10},{id:"bridge",name:"Bridge",time:"00:30",x:82,y:38,height:20},{id:"downtown",name:"Downtown",time:"02:45",x:122,y:78,height:28},{id:"garage",name:"Garage",time:"04:10",x:100,y:122,height:12},{id:"sunrise",name:"Sunrise",time:"06:02",x:60,y:140,height:12}],c=a=>{let[b,c]=a.split(":").map(Number);return(b<12?b+24:b)*60+c};function d(a){let d=Math.min(Math.max(Math.floor(a),0),b.length-1),e=b[d],f=b[Math.min(d+1,b.length-1)],g=Math.min(Math.max(a-d,0),1),h=Math.round(c(e.time)+(c(f.time)-c(e.time))*g),i=a=>String(a).padStart(2,"0");return{position:a,stop:d,clock:`${i(Math.floor(h/60)%24)}:${i(h%60)}`,night:Math.min(1,Math.max(0,(h-1230)/120),Math.max(0,(1802-h)/92)),x:e.x+(f.x-e.x)*g,y:e.y+(f.y-e.y)*g}}let e=new Set,f=d(0);a.s(["G",0,function(a){return e.add(a),a(f),()=>void e.delete(a)},"U",0,d,"h",0,()=>f,"i",0,"M70-80C66-40 86-20 78 12C72 38 98 52 92 78C88 100 84 122 62 146","j",0,function(a){f=d(a),e.forEach(a=>a(f))},"q",0,b,"w",0,"M-60-80H260V260H96c-16-22-30-44-34-68-3-20 10-34 6-52-3-14-20-18-30-34C24 84 14 60 18 36 21 14 0-10-60-14z"])},56226,25750,94736,a=>{let b="/saltline";a.s(["f",0,b],25750);let c=a=>({src:`${b}/stills/${a}-1600.webp`,srcSet:[960,1600,2560].map(c=>`${b}/stills/${a}-${c}.webp ${c}w`).join(", "),sizes:"(max-width: 767px) 90vh, max(100vw, 178vh)"});a.s(["f",0,c],94736);let d=0,e=`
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
`;a.s(["A",0,f,"K",0,e,"M",0,async function(){return createImageBitmap(await fetch(c("coast").src).then(a=>a.blob()),0,0,640,192)},"i",0,async function(){performance.now()-d<7||(await new Promise(a=>setTimeout(a)),d=performance.now())},"j",0,function(a,b){let c="u"<typeof document?new OffscreenCanvas(a,b):Object.assign(document.createElement("canvas"),{width:a,height:b}),d=c.getContext("2d",{willReadFrequently:!0});return d.fillRect(0,0,a,b),d.globalCompositeOperation="lighter",d.lineCap="round",d.lineJoin="round",{el:c,c:d}},"w",0,function(a){return(b=0,c=1)=>b+(a=16807*a%0x7fffffff)/0x7fffffff*(c-b)}],56226)},28527,99541,a=>{let b=()=>{},c=!1,d=new Promise(a=>b=a),e={quick:d,slow:d},f=()=>new Promise(a=>requestAnimationFrame(()=>setTimeout(a)));async function g(a,b,c){await f(),a.width=b,await f(),a.height=c}a.s(["B",0,g,"b",0,()=>b(),"d",0,f,"h",0,()=>void(c=!0),"w",0,function(a,b){e[b]=e[b].then(async()=>{c||await new Promise(a=>"requestIdleCallback"in window?requestIdleCallback(()=>a(),{timeout:400}):setTimeout(a,60)),c||await a().catch(()=>{})})}],99541);let h=`
float fogHash(vec2 p) { return fract(sin(dot(p, vec2(27.6, 157.3))) * 43758.5453); }
float fogNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(fogHash(i), fogHash(i + vec2(1, 0)), f.x), mix(fogHash(i + vec2(0, 1)), fogHash(i + 1.), f.x), f.y);
}
vec4 fogLayer() {
  vec2 q = gl_FragCoord.xy / stage.y;
  float n = fogNoise(q * 2.3 + vec2(time * .05, 0.)) * .6 + fogNoise(q * 5.1 - vec2(time * .04, time * .02)) * .4;
  float level = exp(-pow((q.y - .40) / .30, 2.));
  float density = smoothstep(0., 1., fog * 2.3 - (1. - level) * .6 - n * .7);
  vec3 veil = mix(vec3(.17, .18, .32), vec3(.56, .35, .42), level) * (.78 + .44 * n);
  /* Neon still glowing somewhere behind it */
  float across = q.x * stage.y / stage.x;
  veil += vec3(1., .26, .48) * .16 * exp(-pow((across - .68) / .16, 2.) - pow((q.y - .55) / .2, 2.));
  veil += vec3(.20, .80, .72) * .09 * exp(-pow((across - .28) / .18, 2.) - pow((q.y - .42) / .16, 2.));
  return vec4(veil, density);
}
`,i=`#extension GL_EXT_shader_texture_lod : enable
precision highp float;
/* No picture here has smaller copies. Saying so spares the driver working out which one to use, and seconds of compiling. */
#ifdef GL_EXT_shader_texture_lod
vec4 plain(sampler2D picture, vec2 at) { return texture2DLodEXT(picture, at, 0.); }
#define texture2D plain
#endif
uniform vec2 stage, size, focus, look;
uniform float time, night, push, wake, fog;
/* Position in the 85:48 picture, cropped the way object-fit: cover would. */
vec2 picture() {
  vec2 px = vec2(gl_FragCoord.x, stage.y - gl_FragCoord.y);
  return (px - (stage - size) * focus) / size;
}
${h}
vec3 fogged(vec3 c) {
  vec4 veil = fogLayer();
  return mix(c, veil.rgb, veil.a);
}
`,j=new WeakMap;function k(a,b){return j.has(a)||j.set(a,async function(a,b){let c=a.getContext("webgl",{alpha:!1,antialias:!1,powerPreference:"low-power"});if(!c)return null;c.getExtension("EXT_shader_texture_lod");let d=c.createProgram(),e=[[c.VERTEX_SHADER,"attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }"],[c.FRAGMENT_SHADER,i+b]].map(([a,b])=>{let e=c.createShader(a);return c.shaderSource(e,b),c.compileShader(e),c.attachShader(d,e),e});c.linkProgram(d);let f=c.getExtension("KHR_parallel_shader_compile");for(;f&&!c.isContextLost()&&!c.getProgramParameter(d,f.COMPLETION_STATUS_KHR);)await new Promise(a=>setTimeout(a,30));if(!c.getProgramParameter(d,c.LINK_STATUS))return c.isContextLost()||console.error("Scene:",...e.map(a=>c.getShaderInfoLog(a))),null;c.useProgram(d),c.bindBuffer(c.ARRAY_BUFFER,c.createBuffer()),c.bufferData(c.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),c.STATIC_DRAW);let g=c.getAttribLocation(d,"p");return c.enableVertexAttribArray(g),c.vertexAttribPointer(g,2,c.FLOAT,!1,0,0),{gl:c,program:d}}(a,b)),j.get(a)}let l=["EXT_color_buffer_float","EXT_color_buffer_half_float","WEBGL_clip_cull_distance","OES_texture_float_linear","WEBGL_multisampled_render_to_texture","WEBGL_render_shared_exponent","EXT_texture_filter_anisotropic","KHR_parallel_shader_compile"];a.s(["a",0,async function(a,b,c,d){let[e,h]=await Promise.all([k(a,b),c]);if(!e||e.gl.isContextLost())return null;let{gl:i,program:j}=e,l=a=>i.getUniformLocation(j,a);for(let[a,[b,c]]of Object.entries(h).entries())await f(),i.activeTexture(i.TEXTURE0+a),i.bindTexture(i.TEXTURE_2D,i.createTexture()),i.texImage2D(i.TEXTURE_2D,0,i.RGBA,i.RGBA,i.UNSIGNED_BYTE,c),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE),i.uniform1i(l(b),a);let m=Object.fromEntries(["stage","size","focus","look","time","night","push","wake","fog"].map(a=>[a,l(a)])),n=()=>{let{clientWidth:b,clientHeight:c}=a,e=Math.min(devicePixelRatio,1.5,Math.sqrt(d/(b*c||1)));return[Math.round(b*e),Math.round(c*e)]},[o,p]=n();return o&&p&&await g(a,o,p),i.viewport(0,0,o,p),await f(),{draw(b,c){let[d,e]=n();if(!d||!e)return;(a.width!==d||a.height!==e)&&(a.width=d,a.height=e,i.viewport(0,0,d,e));let f=Math.max(d,85*e/48);i.uniform2f(m.stage,d,e),i.uniform2f(m.size,f,48*f/85),i.uniform2f(m.focus,c.fx,c.fy),i.uniform2f(m.look,c.lookX,c.lookY),i.uniform1f(m.time,b%1e3),i.uniform1f(m.night,c.night),i.uniform1f(m.push,c.push),i.uniform1f(m.wake,c.wake),i.uniform1f(m.fog,c.fog),i.drawArrays(i.TRIANGLES,0,3)}}},"p",0,k,"s",0,h,"v",0,function(a){let b=a.getContext("webgl2",{alpha:!1,antialias:!0,powerPreference:"low-power"});for(let a of(b?.getParameter(b.MAX_TEXTURE_SIZE),l))b?.getExtension(a);return b}],28527)}]})(),86159,a=>{a.v(b=>Promise.all(["static/chunks/1_wqy3f1-95a7.js","static/chunks/41-0jsyj-lb6d.js"].map(b=>a.l(b))).then(()=>b(98712)))},97748,a=>{a.v(b=>Promise.all(["static/chunks/1gyx1_e-b2npj.js","static/chunks/41-0jsyj-lb6d.js"].map(b=>a.l(b))).then(()=>b(99325)))},72744,a=>{a.v(b=>Promise.all(["static/chunks/2fcxoz4l38h7k.js","static/chunks/41-0jsyj-lb6d.js"].map(b=>a.l(b))).then(()=>b(62071)))}]);