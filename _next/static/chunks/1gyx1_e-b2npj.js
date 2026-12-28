(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,99325,a=>{"use strict";var b=a.i(25750),c=a.i(90072),d=a.i(8560),e=a.i(34878),f=a.i(56226),g=a.i(28527),h=a.i(99541);let i=`
precision highp float;
uniform float light, time;
uniform vec3 eye;
const vec3 TUBE = vec3(2.30, 2.36, -0.90);
const vec3 GLOW = vec3(1., .90, .80);
const vec3 PINK = vec3(1., .27, .50);
const vec3 GLASS = vec3(.31, .88, .75);
const vec3 LAMP = vec3(1., .72, .30);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}

/* Light from the whole length of the tube */
float lit(vec3 p, vec3 n) {
  float sum = 0.;
  for (int i = -1; i <= 1; i++) {
    vec3 to = vec3(float(i) * TUBE.x * .72, TUBE.yz) - p;
    float d2 = dot(to, to);
    sum += max(0., dot(n, to) / sqrt(d2)) / (1. + d2 * .22);
  }
  return sum * light;
}

/* Its reflection in something smooth */
float streak(vec3 p, vec3 r, float sharp) {
  if (r.y < .02) return 0.;
  vec3 hit = p + r * (TUBE.y - p.y) / r.y;
  vec2 d = vec2(max(abs(hit.x) - TUBE.x, 0.), hit.z - TUBE.z);
  return exp(-dot(d, d) * sharp) * light;
}

/* The back wall: the elevator you came down in, and a roller door with the city's light under it */
vec3 wall(vec2 p) {
  vec3 c = vec3(.095, .072, .150) * (.65 + .5 * noise(p * vec2(.6, 2.2)));
  c *= 1. - .35 * smoothstep(.05, .0, abs(fract(p.x / 3.1) - .5) * 3.1);
  c += vec3(.20, .15, .19) * light * exp(-pow(p.x / 5.5, 2.) - pow((p.y - 2.6) / 2.4, 2.));

  vec2 q = p - vec2(5., 0.);
  float in_ = step(abs(q.x), 3.1) * step(p.y, 4.);
  float slat = fract(p.y * 3.);
  c = mix(c, vec3(.120, .085, .175) * (.55 + .75 * slat) + PINK * .10 * exp(-p.y * 1.1), in_);
  float gap = step(abs(q.x), 3.1) * smoothstep(.42, .36, p.y);
  c = mix(c, mix(vec3(1., .52, .56), LAMP, .35 * noise(p * 1.4)), gap);
  float side = max(abs(q.x) - 3.1, 0.);
  c += mix(PINK, vec3(1., .48, .42), .5) * .60 * exp(-max(p.y - .4, 0.) * 1.5 - side * 1.1);

  q = p - vec2(-3.9, 0.);
  float shaft = step(abs(q.x), 1.25) * step(p.y, 3.4);
  vec3 cab = LAMP * (.50 + .38 * smoothstep(3.4, 1., p.y)) * (.86 + .14 * step(.06, abs(abs(q.x) - .62)));
  c = mix(c, mix(cab, vec3(.10, .08, .15), smoothstep(.70, .74, abs(q.x))), shaft);
  c += LAMP * .30 * exp(-length(max(abs(q - vec2(0., 1.5)) - vec2(.7, 1.6), 0.)) * 1.1) * (1. - shaft);
  float neon = length(vec2(abs(q.x) - 1.45, max(p.y - 4.2, 0.)));
  c = mix(c, GLASS * 1.1, smoothstep(.065, .035, neon));
  c += GLASS * .36 * exp(-neon * 2.4);
  return c * smoothstep(7.5, 3.5, p.y);
}
`,j={vertexShader:`
attribute float part;
uniform mat4 pose;
uniform float side;
varying vec3 at, facing;
varying float along, made;
void main() {
  vec4 w = pose * vec4(position, 1.);
  at = w.xyz;
  facing = mat3(pose) * normal;
  along = position.z;
  made = part;
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x, w.y * side, w.z, 1.);
}`,fragmentShader:`${i}
uniform vec3 paint, before;
uniform float wipe, side;
varying vec3 at, facing;
varying float along, made;
void main() {
  /* The mirrored car is lit as if seen from under the floor */
  vec3 v = normalize(vec3(eye.x, eye.y * side, eye.z) - at), n = normalize(facing), r = reflect(-v, n);
  float graze = pow(1. - max(0., dot(n, v)), 4.);

  /* New paint runs from the nose to the tail, with a bright edge */
  float line = 1.55 - wipe * 3.1;
  vec3 coat = mix(before, paint, smoothstep(line - .05, line + .05, along));
  float edge = exp(-abs(along - line) * 16.) * step(.001, wipe) * step(wipe, .999);

  float m = floor(made + .5);
  vec3 base = coat;
  float gloss = 1., rough = 9.;
  if (m == 1.) { base = vec3(.115, .100, .165); gloss = .35; rough = 3.; }
  else if (m == 2.) { base = vec3(.050, .045, .075); gloss = .12; rough = 2.; }
  else if (m == 3.) { base = vec3(.62, .60, .70); gloss = .8; rough = 5.; }
  else if (m == 4.) { base = vec3(.060, .055, .110); gloss = 1.1; rough = 14.; }
  else if (m == 5.) { base = vec3(.92, .87, .84); }

  /* The room gives a little back from where you stand, so a colour reads as itself */
  float fill = .30 + .42 * max(0., dot(n, v)) * (.4 + .6 * light);
  vec3 c = base * (fill * smoothstep(9., 1., length(at.xz)) + .10 + .80 * lit(at, n));
  /* What the bodywork mirrors: dark floor below, the pink door and the green shaft behind */
  vec3 room = mix(vec3(.05, .04, .09), vec3(.20, .14, .30), smoothstep(-.15, .35, r.y));
  float level = exp(-pow((r.y - .08) * 3.6, 2.));
  room += PINK * .75 * level * smoothstep(.2, .95, dot(r, normalize(vec3(.40, 0., -.9))));
  room += GLASS * .55 * level * smoothstep(.55, 1., dot(r, normalize(vec3(-.34, 0., -.9))));
  c += room * gloss * (.16 + .84 * graze);
  c += GLOW * streak(at, r, rough) * gloss * .85;
  c += PINK * .20 * graze * smoothstep(.2, -.8, n.z);
  if (m == 6.) c = vec3(1., .16, .22);
  if (m == 7.) c = vec3(1., .86, .60);
  if (m == 0.) c += (paint * .6 + .4) * edge;

  c *= smoothstep(-.02, .22, at.y) * .5 + .5;
  if (side < 0.) c *= exp(-at.y * .9);
  gl_FragColor = vec4(c, 1.);
}`},k="varying vec3 at; void main() { at = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }",l={vertexShader:k,fragmentShader:`${i}
uniform vec3 cars[3], paint;
varying vec3 at;
void main() {
  vec3 v = normalize(eye - at);
  float px = fwidth(length(at.xz));
  float worn = noise(at.xz * 1.3) * .6 + noise(at.xz * 4.7) * .4;
  float damp = smoothstep(.35, .7, noise(at.xz * .55 + 3.));
  vec3 c = vec3(.105, .080, .150) * (.7 + .6 * worn);
  c *= .30 + 1.15 * lit(at, vec3(0., 1., 0.));

  float shade = 1.;
  for (int i = 0; i < 3; i++) {
    vec2 q = at.xz - cars[i].xy;
    float a = cars[i].z;
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    float d = length(max(abs(q) - vec2(.42, 1.02), 0.));
    shade *= 1. - .88 * exp(-d * d * 7.);
  }
  c *= shade;

  /* Turntables, with the one under the light switched on */
  for (int i = 0; i < 3; i++) {
    float d = length(at.xz - cars[i].xy), front = smoothstep(1.2, .0, length(cars[i].xy));
    float ring = smoothstep(.028 + px, .012, abs(d - 1.72));
    c += mix(vec3(.16, .12, .22), GLASS, front) * ring;
    c += (GLASS * .13 * exp(-abs(d - 1.72) * 5.) + paint * .10 * exp(-max(d - 1., 0.) * 1.4) * light) * front;
  }

  /* Mirror image of the wall and the tube, broken up by the wet */
  vec3 n = normalize(vec3((noise(at.xz * vec2(5., 2.)) - .5) * .030, 1., (noise(at.xz * vec2(4., 3.) + 9.) - .5) * .05));
  vec3 r = reflect(-v, n);
  float graze = .16 + .84 * pow(1. - max(0., v.y), 3.);
  if (r.z < -.02) c += wall((at + r * (-11.0 - at.z) / r.z).xy) * graze * (.45 + .40 * damp) * (.35 + .65 * shade);
  c += GLOW * streak(at, r, 14.) * .55 * shade * smoothstep(2.8, 1.2, at.z);

  gl_FragColor = vec4(c, mix(.80, .60, damp));
}`},m={vertexShader:k,fragmentShader:`${i}
varying vec3 at;
void main() { gl_FragColor = vec4(wall(at.xy), 1.); }`},n={vertexShader:k,fragmentShader:`${i}
varying vec3 at;
void main() {
  vec2 p = vec2(max(abs(at.x) - TUBE.x, 0.), at.y - TUBE.y);
  float d = length(p), px = fwidth(at.y);
  float core = smoothstep(.045 + px, .045 - px, d);
  /* Housing above, and the two wires it hangs on */
  float top = smoothstep(px, -px, abs(at.y - TUBE.y - .11) - .045) * step(abs(at.x), TUBE.x + .08);
  float wire = smoothstep(.012 + px, .012 - px, abs(abs(at.x) - 1.7)) * step(TUBE.y + .1, at.y);
  float a = max(max(core, top), wire * .8);
  vec3 c = mix(vec3(.05, .04, .08), mix(vec3(.22, .19, .28), vec3(1., .97, .92), light), core);
  float glow = (.42 * exp(-d * 3.4) + .10 * exp(-d * .9)) * light;
  gl_FragColor = vec4(c * a + GLOW * glow, a);
}`},o={vertexShader:"void main() { gl_Position = vec4(position.xy, 0., 1.); }",fragmentShader:`precision highp float;
uniform vec2 stage;
uniform float time, fog;
${g.s}
void main() { gl_FragColor = fogLayer(); }`},p=null;function q(){return(p??=async function(){let a=await fetch(`${b.f}/cars/cars.bin`).then(a=>{if(!a.ok)throw Error("cars.bin");return a.arrayBuffer()}),d=new DataView(a).getUint32(0,!0),e=JSON.parse(new TextDecoder().decode(new Uint8Array(a,4,d))),f=4+d;return e.map(b=>{let d=new Int16Array(a,f+b.place,4*b.points),e=new Float32Array(3*b.points),g=new Float32Array(b.points);for(let a=0;a<b.points;a++){for(let b=0;b<3;b++)e[3*a+b]=d[4*a+b]/8192;g[a]=d[4*a+3]}let h=new Float32Array(3*b.points),i=new Int8Array(a,f+b.facing,4*b.points);for(let a=0;a<b.points;a++)for(let b=0;b<3;b++)h[3*a+b]=i[4*a+b]/127;let j=new c.ld;return j.setAttribute("position",new c.f5(e,3)),j.setAttribute("normal",new c.f5(h,3)),j.setAttribute("part",new c.f5(g,1)),j.setIndex(new c.f5(new Uint16Array(a,f+b.index,3*b.triangles),1)),j})}()).catch(()=>p=null),p}let r=e.G.map(({colour:a})=>new c.Es().setStyle(a,c.Rg)),s=(a,b,c)=>Math.min(devicePixelRatio,1.5,Math.sqrt(c/(a*b)));async function t(a,b,c,d){let e=[...b.children];for(let d of e)await (0,h.d)(),await a.compileAsync(d,c,b);for(let a of e)a.visible=!1;for(let d of e)await (0,h.d)(),d.visible=!0,a.render(b,c),d.visible=!1;for(let a of e)a.visible=!0;let{domElement:f}=a,{clientWidth:g,clientHeight:i}=f;if(g&&i){let a=s(g,i,d);await (0,h.B)(f,Math.floor(g*a),Math.floor(i*a))}await (0,h.d)()}a.s(["CAR",0,j,"VEIL",0,o,"createGarageScene",0,async function(a){let b=(0,g.v)(a);if(!b)return null;let h=await q();await (0,f.i)();let i=new d.T({canvas:a,context:b});i.debug.checkShaderErrors=!1,i.outputColorSpace=c.Rg,i.setClearColor(657428,1);let k=new c.P6,p=new c.zm(30,1,.5,60),u={light:{value:1},time:{value:0},eye:{value:new c.cE}},v=[new c.cE,new c.cE,new c.cE],w={value:r[e.D.paints[0]].clone()},x=(a,b,d)=>{let e=new c.kE(a,b);return e.frustumCulled=!1,e.renderOrder=d,k.add(e),e},y=h.map((a,b)=>{let d=r[e.D.paints[b]],f={pose:{value:new c.nd},paint:{value:d.clone()},before:{value:d.clone()},wipe:{value:1}};for(let b of[-1,1]){let d=new c.Zg({...j,uniforms:{...u,...f,side:{value:b}},side:c.Vs});d.transparent=!0,x(a,d,b<0?1:3)}return{...f,shown:e.D.paints[b],since:-10}});x(new c.CQ(60,9),new c.Zg({...m,uniforms:u}),0).position.set(0,4.5,-11);let z=x(new c.CQ(60,31),new c.Zg({...l,uniforms:{...u,cars:{value:v},paint:w},transparent:!0}),2);z.rotation.x=-Math.PI/2,z.position.z=4.5,x(new c.CQ(14,9),new c.Zg({...n,uniforms:u,transparent:!0,depthWrite:!1,premultipliedAlpha:!0}),4).position.set(0,2.36,-.9);let A={...u,stage:{value:new c.wq},fog:{value:0}},B=x(new c.CQ(2,2),new c.Zg({...o,uniforms:A,transparent:!0,depthTest:!1}),9);await t(i,k,p,21e5);let C=new c.$i,D=!1;return{draw(b,c){let{clientWidth:d,clientHeight:f}=a;if(!d||!f)return;let g=s(d,f,21e5);i.getViewport(C),(C.z!==d||C.w!==f||i.getPixelRatio()!==g)&&(i.setPixelRatio(g),i.setSize(d,f,!1)),D=!!c.still;let h=c.push,j=D?1:Math.min(1,Math.max(0,h/.05));u.light.value=j>=1?1:j<.25?1.6*j:j<.55?.4-(j-.25)*.9:.13+(j-.55)*1.933,u.time.value=b%1e3;let l=D?Math.round((0,e.C)(h)):(0,e.C)(h);y.forEach((a,c)=>{let d=e.D.paints[c];d!==a.shown&&(a.before.value.lerpColors(a.before.value,a.paint.value,a.wipe.value),a.paint.value.copy(r[d]),a.shown=d,a.since=b),a.wipe.value=D?1:Math.min(1,(b-a.since)/.9);let f=(c-l)*Math.PI*2/3,g=3.5*Math.sin(f),h=(Math.cos(f)-1)*3.5,i=.72+.5*c*!D+e.D.turns[c]+(D?0:.32*b);a.pose.value.makeRotationY(i).setPosition(g,0,h),v[c].set(g,h,i)});let m=y[Math.round(l)];w.value.lerpColors(m.before.value,m.paint.value,m.wipe.value);let n=d/f,o=n<.8,q=2*Math.tan(p.fov*Math.PI/360),t=1-Math.min(1,h/.14),x=Math.max(8.1*!o,3.15/(q*n))*(1+(D?0:.4*t*t));p.aspect=n,p.position.set(.45*c.lookX,1.55-.12*c.lookY,x),p.lookAt(0,o?.72:.84,0),p.setViewOffset(d,f,0,f*(o?f<640?.2:.1:.12),d,f),p.updateMatrixWorld(),u.eye.value.copy(p.position),A.fog.value=c.fog,A.stage.value.set(a.width,a.height),B.visible=c.fog>0,i.render(k,p)}}},"loadCars",0,q,"paints",0,r,"ratioFor",0,s,"settle",0,t])}]);