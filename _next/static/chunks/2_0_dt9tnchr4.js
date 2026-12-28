(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,58508,66382,35807,a=>{"use strict";var b=a.i(56226);let c=`
uniform sampler2D city, people;
${b.K}
${b.A}
const float HORIZON = 0.52;
const float EYE = 1.7;
const float LENS = 0.9;
const float SIDE = 10.4;
const float SPAN = 70.;
const vec3 MIST = vec3(.25, .27, .46);

float cam, px, side;
/* How far off each oncoming car is */
vec4 ahead;

float drive() {
  float a = max(0., 1. - push / .2);
  /* Already moving as the fog clears, and moving on as it closes */
  return -36. * a * a + 5. * max(0., push - .2) + fog * (push < .5 ? -55. : 40.);
}
vec3 sky(vec2 v) {
  vec3 c = nightSky(v, HORIZON, vec2(-.19, .385));

  /* Downtown, still awake */
  c += mix(CORAL, PINK, .55) * .52 * exp(-v.x * v.x * 3.2 - max(v.y, 0.) * 6.5);
  float grow = 1. + .12 * push;
  vec2 t = vec2(v.x / (1.3 * grow) + .5, 1. - v.y / (.183 * grow));
  if (t.x > 0. && t.x < 1. && t.y > 0.) {
    vec3 s = texture2D(city, t).rgb;
    c = mix(c, mix(vec3(.13, .10, .22), vec3(.34, .19, .33), t.y * t.y), s.r);
    float room = hash(floor(t * vec2(310., 44.)));
    c += LAMP * s.g * (.35 + .65 * step(.02, fract(room + time * .01)));
    c += (hash(vec2(floor(t.x * 24.), 4.)) < .55 ? PINK : GLASS) * s.b;
  }
  return c;
}

/* Everything standing on the deck. With m = -1 it is seen upside down in the wet road. */
vec3 stand(vec3 c, vec2 v, float m) {
  float first = ceil((cam - 29.) / SPAN);
  for (int i = 0; i < 3; i++) {
    float z = 30. + SPAN * (first + 2. - float(i)) - cam;
    float x = abs(v.x * z / LENS + side), y = (v.y * z / LENS + EYE) * m, e = z / LENS * px;
    if (x > 16. || y < 0. || y > 36.) continue;
    float far = 1. - exp(-z / 170.);
    float leg = .8 + .3 * step(y, 9.) + .35 * step(y, 3.5);
    float mass = edge(leg - abs(x - SIDE), e) * edge(30. - y, e);
    mass = max(mass, edge(SIDE - x, e) * max(edge(.8 - abs(y - 9.8), e), edge(1.2 - abs(y - 26.6), e)));
    /* Deco fins on the crossbeams */
    mass = max(mass, edge(SIDE - x, e) * edge(.12 - abs(fract(x / 1.3) - .5) * 1.3, e) * edge(.9 - abs(y - 11.2), e));
    vec3 stone = vec3(.085, .070, .150) + CORAL * .16 * exp(-y * .16) + PINK * .05;
    c = mix(c, mix(stone, MIST, far), mass);
    float a = abs(x - 9.25), b = abs(y - 8.85);
    float upright = step(2., y) * step(y, 29.), across = step(x, 9.);
    c += PINK * (1. - far * .5) * upright * (wire(a, .07, e) * 1.2 + .30 * exp(-a * 2.6));
    c += GLASS * (1. - far * .5) * across * (wire(b, .07, e) + .22 * exp(-b * 2.6));
    float l = length(vec2(x - SIDE, y - 30.8));
    c += CORAL * pow(.5 + .5 * sin(time * 2.4), 3.) * (edge(max(.25, e) - l, e) + .5 * exp(-l * 1.4));
  }

  /* The cables hang in two upright planes, one along each side */
  float s = v.x < 0. ? -1. : 1.;
  float z = (SIDE - side * s) * LENS / max(abs(v.x), .001);
  float y = (v.y * z / LENS + EYE) * m;
  if (z < 230. && y > 0.) {
    float at = z + cam, e = z / LENS * px, ez = z / max(abs(v.x), .001) * px;
    float t = fract((at - 30.) / SPAN) * 2. - 1.;
    float hang = 5. + 24. * t * t, slope = abs(t) * 1.37;
    float clear = exp(-z / 95.);
    /* Headlights run along the cables as cars go by */
    vec4 d = z - ahead;
    float beam = dot(exp(-d * d * .035), vec4(1.));
    vec3 steel = mix(MIST, vec3(.23, .20, .34) + LAMP * beam * .75, clear);
    c = mix(c, steel, wire(abs(y - hang), .2, e + ez * slope) * .95);
    float rope = abs(fract(at / 5.) - .5) * 5.;
    c = mix(c, steel * 1.12, wire(rope, .055, ez) * step(y, hang) * .95);
    c = mix(c, mix(INK * 1.5, MIST, 1. - clear), edge(1.05 - y, e) * .92);
    float r = abs(y - 1.1);
    c += GLASS * clear * (wire(r, .035, e) * .8 + .16 * exp(-r * 5.));
    /* A lamp on every seventh rope */
    float l = length(vec2(mod(at, 35.) - 2.5, y - 5.2));
    float near = smoothstep(9., 14., z);
    c += LAMP * clear * near * (edge(max(.16, e) - l, max(e, ez)) * 1.2 + .5 * exp(-l * 1.5));
  }
  return c;
}

/* Booth on the left half of the picture, fisher on the right */
vec3 person(vec3 c, vec2 v, vec2 spot, float size, float half_, vec3 neon) {
  float z = spot.y - cam;
  if (z < 2.) return c;
  float x = (v.x * z / LENS + side - spot.x) / size + .5, y = (v.y * z / LENS + EYE) / size;
  if (x < .01 || x > .99 || abs(y) > .99) return c;
  vec3 s = texture2D(people, vec2((x + half_) * .5, 1. - abs(y))).rgb;
  float k = (y < 0. ? .30 * (1. + y) : 1.) * smoothstep(2., 5., z);
  c = mix(c, mix(vec3(.060, .048, .105), MIST, .5 * (1. - exp(-z / 80.))), s.r * k);
  return c + (LAMP * s.g * 1.05 + neon * s.b * 1.3) * k;
}

vec3 car(vec3 c, vec2 v, float z, float x, vec3 light, float wet) {
  if (z < 1.6 || z > 185.) return c;
  float k = LENS / z, e = px / k;
  vec2 q = (v - vec2(x - side, .7 - EYE) * k) / k;
  if (abs(q.x) > 9. || q.y > 9.) return c;
  float seen = exp(-z / 95.) * smoothstep(1.6, 9., z);
  float mass = edge(.95 - abs(q.x), e) * edge(.42 - abs(q.y + .08), e);
  mass = max(mass, edge(.72 - abs(q.x) - max(0., q.y - .3) * .35, e) * edge(.32 - abs(q.y - .62), e));
  c = mix(c, vec3(.040, .034, .075), mass * smoothstep(1.6, 2.4, z));
  float a = abs(q.x) - .66;
  float d = length(vec2(a, q.y));
  c += light * seen * (exp(-d * d / max(.022, e * e * 1.6)) * 2.9 + .75 * exp(-d * 1.9) + .16 * exp(-d * .55));
  /* Smeared down the wet road */
  if (q.y < -.7) c += light * seen * wet * .55 * exp(-a * a * 5.) * exp((q.y + .7) * .38);
  return c;
}

void main() {
  vec2 uv = picture();
  vec2 v = vec2((uv.x - .5) * WIDE, HORIZON - uv.y);
  cam = drive();
  side = look.x * .22;
  px = 1. / size.y;
  ahead = mod(vec4(0., 51.2, 88.2, 151.1) - time * 17. - cam, 190.) - 3.;
  vec3 c;
  float wet = 0.;

  if (v.y >= 0.) {
    c = sky(v);
  } else {
    float z = EYE * LENS / max(-v.y, .0004), x = v.x * z / LENS + side, at = z + cam;
    if (abs(x) < SIDE) {
      float e = z / LENS * px;
      float pool = smoothstep(.30, .72, drift(vec2(x * .55, at * .11)));
      wet = .45 + .55 * pool;
      vec2 r = v + vec2((noise(vec2(x * 7., at * 2.2)) - .5) * .016 * (1.3 - pool), 0.);
      vec3 tar = vec3(.050, .045, .085) + .018 * hash(floor(vec2(x, at) * 26.)) * exp(-z * .12);
      float dash = wire(abs(x), .09, e) * smoothstep(.02, .05, fract(at / 8.)) * smoothstep(.5, .47, fract(at / 8.));
      float line = wire(abs(abs(x) - 5.4), .07, e);
      tar += (LAMP * .42 * dash + SALT * .24 * line) * exp(-z / 70.);
      float shine = wet * .74 * smoothstep(3.6, 42., z);
      c = tar;
      if (shine > .004) c = mix(tar, stand(sky(vec2(r.x, -r.y)), r, -1.), shine);
    } else {
      /* The tide, a long way down */
      float deep = -v.y;
      float wave = sin(v.y * 520. / (.4 + deep * 3.) + sin(v.x * 21. + time * .6) * 2. + time * 1.3) * .005 * (.2 + deep * 2.);
      c = sky(vec2(v.x + wave, deep * .92 + wave)) * mix(vec3(.72, .70, .82), vec3(.34, .33, .48), min(1., deep * 2.4));
      c += vec3(.84, .88, 1.) * .16 * exp(-abs(v.x + .19) * 16.) * smoothstep(0., .004, wave);
    }
  }
  float bank = drift(vec2(uv.x * 2.4 + time * .03, uv.y * 7.));
  c = mix(c, mix(MIST, vec3(.42, .27, .42), exp(-v.x * v.x * 5.)), exp(-abs(v.y) * 26.) * bank * .8);

  c = stand(c, v, 1.);
  c = person(c, v, vec2(-6.6, 16.), 4.6, 0., PINK);
  c = person(c, v, vec2(8.1, 17.), 3.6, 1., SALT);

  /* The one car that isn't moving */
  c = car(c, v, 62. - cam, 4., LAMP * step(.5, fract(time * .8)) * 1.6, wet);
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    c = car(c, v, mod(n * 63. + 7. * sin(n * 5.) + time * 15. - cam, 190.) - 3., 2.5, vec3(1., .16, .20) * .8, wet);
  }
  vec3 white = vec3(1., .88, .68);
  c = car(c, v, ahead.x, -2.6, white, wet);
  c = car(c, v, ahead.y, -2.6, white, wet);
  c = car(c, v, ahead.z, -2.6, white, wet);
  c = car(c, v, ahead.w, -2.6, white, wet);

  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 160.;
  gl_FragColor = vec4(fogged(c), 1.);
}`;a.s(["O",0,function(a,b,c){return d=>{let e=.9/Math.max(2,c-(-36*Math.max(0,1-d/.2)**2+5*Math.max(0,d-.2)));return[50+a*e*48/85*100,(.52-(b-1.7)*e)*100]}},"P",0,async function(){let a=await async function(){let{el:a,c}=(0,b.j)(1536,216),d=(0,b.w)(23),e=a=>Math.exp(-(((a/1536-.5)*3.1)**2));c.fillStyle="#700";for(let a=-20;a<1536;a+=d(16,34))c.fillRect(a,202-118*e(a)*d(.4,1),d(20,44),216);await (0,b.i)();for(let a=10;a<1506;){let b=d(24,54),f=12+178*e(a+b/2)*d(.32,1),g=f>90?3:f>45?2:1;c.fillStyle="#f00";for(let d=0;d<g;d++)c.fillRect(a+d*b*.13,216-f*(1-(g-1-d)*.13),b*(1-.26*d),f);3===g&&d()>.4&&c.fillRect(a+b/2-1,216-f-18,2.5,20);for(let e=216-.72*f;e<210;e+=6)for(let f=a+4;f<a+b-5;f+=6)d()>.4||(c.fillStyle=`rgb(0 ${Math.round(d(70,230))} 0)`,c.fillRect(f,e,2.6,2.8));d()>.5&&f>34&&(c.fillStyle="#00f",d()>.5?c.fillRect(a+g*b*.13,216-f-1,b*(1-.26*g),2.4):c.fillRect(a+.5*b-1.2,216-.92*f,2.4,f*d(.25,.5))),a+=b+d(-7,5)}return a}();await (0,b.i)();let c=function(){let{el:a,c}=(0,b.j)(640,320),d=(a,b)=>{c.fillStyle=a,c.fill(new Path2D(b))},e=(a,b,d)=>{c.strokeStyle=a,c.lineWidth=b,c.stroke(new Path2D(d))};d("#f00","M40 306h240v14H40zM92 196h136v112H92zM92 118h10v80h-10zM218 118h10v80h-10zM155 118h7v80h-7zM70 98h180l-10 22H80z"),d("#0c0","M102 122h53v74h-53zM162 122h56v74h-56z"),e("#0f0",3,"M84 124h152"),c.globalCompositeOperation="source-over",d("#f00","M178 196c0-22 6-31 17-32-7-4-9-20 3-21 12 0 12 17 4 21 11 2 16 11 16 32z"),c.globalCompositeOperation="lighter",e("#f00",5,"M104 98V62M216 98V62");let f="M102 46h28M116 46v34M144 46h22v34h-22zM182 46v34h22M218 46v34h22";e("#004",13,f),e("#00f",5,f),d("#f00","M250 262h16v46h-16z"),e("#f00",7,"M258 268L292 118"),e("#00a",3,"M262 250l4-17M270 214l4-17M278 179l4-17M286 143l4-17"),c.save(),c.translate(320,0),d("#f00","M118 318l6-82c-14-34-8-72 14-84-8-8-9-24-1-32l-15 1v-6l18-3c3-15 27-15 30 0l17 4v6h-14c7 10 5 25-4 31 16 7 22 22 25 40l27 14-5 11-31-9c2 20 0 34-2 42l7 67h-26l-8-58-10 58z"),e("#f00",3.4,"M196 208L300 84"),e("#500",1.6,"M300 84c5 60 7 130 6 200"),d("#f00","M52 280h34l-4 39H56z"),e("#f00",2.4,"M54 282c2-20 28-20 30 0M232 318v-32h22v32zM234 286c2-14 16-14 18 0"),d("#0f0","M237 291h12v22h-12z");let g=c.createRadialGradient(243,302,4,243,302,62);return g.addColorStop(0,"rgb(0 130 0)"),g.addColorStop(1,"#000"),c.fillStyle=g,c.fillRect(180,238,130,82),c.restore(),a}();return await (0,b.i)(),{city:a,people:c}},"q",0,c],58508);let d=`
uniform sampler2D far, middle, front, palm;
${b.K}
${b.A}
const float HORIZON = 0.72;
const float LENS = 0.9;
const float FRONT = 45.0;
const vec3 MIST = vec3(.25, .27, .46);

float cam, eye, px, lights;

void path() {
  float a = max(0., 1. - push / .2);
  cam = -26. * a * a + 5. * max(0., push - .2) + fog * (push < .5 ? -20. : 16.) + look.x * .5;
  eye = 1.7 + 2.5 * max(0., push - .2);
  /* Windows come on across the city, then go out until one is left */
  lights = .05 + .81 * smoothstep(-.02, .5, push) * (1. - smoothstep(.76, .97, push));
}

/* Red is the wall, green says how early each window comes on, blue is neon */
vec3 wall(vec3 c, vec3 s, vec2 at, vec3 stone, float haze, float tint) {
  vec3 glow = mix(MIST, vec3(.44, .25, .42), .55);
  c = mix(c, mix(stone * (.45 + 1.1 * s.r), glow, haze), smoothstep(.04, .22, s.r));
  float on = smoothstep(1. - lights, 1.03 - lights, s.g);
  float mood = noise(at * tint);
  vec3 lamp = mix(mix(LAMP, vec3(1., .60, .42), smoothstep(.35, .7, mood)), vec3(.62, .88, .92), smoothstep(.72, .80, mood));
  c = mix(c, lamp * (.62 + .38 * s.g), on * (1. - haze * .45));
  vec3 neon = mix(PINK, GLASS, smoothstep(.46, .54, noise(vec2(at.x * tint * .6 + 3., 2.))));
  return c + neon * s.b * (1. - haze * .5);
}

/* The city from back to front. With m = -1 it hangs upside down in the wet street. */
vec3 town(vec3 c, vec2 v, float m) {
  vec2 p = vec2(v.x * 420. / LENS + cam, (v.y * 420. / LENS + eye) * m);
  if (p.y > 0. && p.y < 330.) c = wall(c, texture2D(far, vec2(p.x / 960. + .5, 1. - p.y / 330.)).rgb, p, vec3(.15, .11, .22), .62, .03);

  p = vec2(v.x * 150. / LENS + cam, (v.y * 150. / LENS + eye) * m);
  if (p.y > 0. && p.y < 122.) c = wall(c, texture2D(middle, vec2((p.x + 205.) / 372., 1. - p.y / 122.)).rgb, p, vec3(.14, .10, .21), .34, .08);
  c = mix(c, vec3(.42, .25, .42), .34 * exp(-max(p.y, 0.) * .055));

  p = vec2(v.x * FRONT / LENS + cam, (v.y * FRONT / LENS + eye) * m);
  if (p.y < 0. || p.y > 52.) return c;
  vec3 s = texture2D(front, vec2((p.x + 98.) / 156., 1. - p.y / 52.)).rgb;
  float e = FRONT / LENS * px;
  float wallAt = smoothstep(.04, .22, s.r);
  c = mix(c, vec3(.115, .085, .175) * (.40 + 1.1 * s.r) + CORAL * .10 * exp(-p.y * .20), wallAt);
  float on = smoothstep(1. - lights, 1.03 - lights, s.g);
  float mood = hash(floor(vec2(p.x / 6.3, p.y / 3.1)));
  c = mix(c, mix(LAMP, vec3(1., .62, .46), mood) * (.60 + .40 * s.g), on * .96);
  c += (p.x < 2. ? PINK : GLASS) * s.b * 1.2;

  /* The diner spills onto the pavement */
  vec2 q = (p - vec2(-26., 2.6)) / vec2(11., 3.2);
  c += LAMP * .26 * exp(-dot(q, q) * 1.3);

  /* The elevator, up and down all night with nobody in it */
  float lift = 2.2 + 21. * (.5 - .5 * cos(time * .22));
  vec2 b = abs(p - vec2(6.8, lift));
  float cab = edge(1.15 - b.x, e) * edge(1.45 - b.y, e);
  c = mix(c, vec3(1., .90, .70) * (.82 + .18 * step(.08, abs(p.x - 6.8))), cab);
  c += LAMP * .34 * exp(-length(max(b - vec2(1.1, 1.4), 0.)) * .8) * (1. - cab);

  /* The one that stays lit, and whoever is in it */
  vec2 w = p - vec2(19.3, 23.6);
  float pane = edge(1.15 - abs(w.x), e) * edge(1.25 - abs(w.y), e);
  float body = edge(.26 - length((w - vec2(.1, .25)) * vec2(1.1, 1.)), e);
  body = max(body, edge(.46 - abs(w.x - .1) - max(0., w.y + .25) * .8, e) * step(w.y, -.02));
  float wave_ = .28 * sin(time * 3.2) * smoothstep(.80, .9, push);
  vec2 hand = w - vec2(.48, -.12);
  body = max(body, edge(.085 - abs(hand.x - hand.y * (.45 + wave_)), e) * step(0., hand.y) * step(hand.y, .75));
  float last = smoothstep(.70, .95, push);
  c = mix(c, mix(vec3(1., .84, .52) * (1. + .25 * last), vec3(.16, .08, .10), body), pane * smoothstep(-.05, .1, push));
  c += LAMP * (.12 + .42 * last) * exp(-length(max(abs(w) - vec2(1.1, 1.2), 0.)) * .75) * (1. - pane);

  /* Street lamps */
  float post = mod(p.x + 3., 22.) - 11.;
  float d = length(vec2(post, p.y - 5.6));
  c = mix(c, INK, wire(abs(post), .06, e) * step(p.y, 5.5));
  return c + LAMP * (exp(-d * d * 22.) * 1.5 + .36 * exp(-d * 1.15));
}

/* Traffic going past, side on */
vec3 car(vec3 c, vec2 v, float z, float x, float way, float wet) {
  float k = z / LENS, e = k * px;
  vec2 q = vec2((v.x * k - x) * way, v.y * k + eye);
  if (abs(q.x) > 14. || q.y > 4. || q.y < -7.) return c;
  float mass = edge(2.15 - abs(q.x), e) * edge(.36 - abs(q.y - .66), e);
  mass = max(mass, edge(1.15 - abs(q.x + .2) - max(0., q.y - .95) * .9, e) * edge(.32 - abs(q.y - 1.2), e));
  mass = max(mass, edge(.33 - length(vec2(abs(q.x) - 1.3, q.y - .33)), e));
  c = mix(c, vec3(.036, .030, .066), mass);
  float glass = edge(.88 - abs(q.x + .2) - max(0., q.y - .95) * .9, e) * edge(.17 - abs(q.y - 1.2), e) * step(.05, abs(q.x + .2));
  c = mix(c, vec3(.17, .13, .24), glass);
  float a = length(q - vec2(2.12, .72)), b = length(q - vec2(-2.12, .76));
  vec3 white = vec3(1., .88, .68), red = vec3(1., .16, .20);
  float ahead = q.x - 2.1;
  c += white * (exp(-a * a * 40.) * 1.8 + .5 * exp(-a * 2.2));
  if (ahead > 0.) c += white * .34 * exp(-ahead * .28) * exp(-pow((q.y - .62 + ahead * .03) / (.14 + ahead * .10), 2.));
  c += red * (exp(-b * b * 40.) * 1.5 + .42 * exp(-b * 2.2));
  if (q.y < 0.) c += wet * exp(q.y * .8) * (white * .5 * exp(-pow(q.x - 2.4, 2.) * 1.6) + red * .5 * exp(-pow(q.x + 2.2, 2.) * 2.5));
  return c;
}

void main() {
  vec2 uv = picture();
  vec2 v = vec2((uv.x - .5) * WIDE, HORIZON - uv.y);
  px = 1. / size.y;
  path();
  vec2 moon = vec2(-.19, .585);
  vec3 c = nightSky(v, HORIZON, moon);
  c += mix(CORAL, PINK, .55) * .42 * exp(-max(v.y, 0.) * 4.2);

  float ground = -eye * LENS / FRONT;
  float wet = 0.;
  if (v.y > ground) {
    c = town(c, v, 1.);
  } else {
    float z = eye * LENS / -v.y, x = v.x * z / LENS + cam, e = z / LENS * px;
    /* How much ground one pixel covers going away from you */
    float ez = z / -v.y * px;
    float road = step(z, 38.);
    float pool = smoothstep(.30, .70, drift(vec2(x * .16, z * .42)));
    wet = road * (.5 + .5 * pool) + (1. - road) * .4;
    vec3 tar = mix(vec3(.090, .072, .130), vec3(.046, .041, .080), road);
    tar += .016 * hash(floor(vec2(x, z) * 20.)) * exp(-z * .06);
    float joint = wire(abs(fract(x / 3.) - .5) * 3., .03, e) * (1. - road);
    tar *= 1. - .35 * joint;
    tar += LAMP * .40 * wire(abs(z - 27.), .11, ez) * smoothstep(.0, .03, fract(x / 7.)) * smoothstep(.5, .47, fract(x / 7.));
    tar += SALT * .16 * wire(abs(z - 37.6), .16, ez);
    vec2 r = v + vec2((noise(vec2(x * 3.5, z * 3.)) - .5) * .013 * (1.35 - pool), 0.);
    float shine = wet * mix(.20, .72, smoothstep(6., 34., z));
    vec3 hang = nightSky(vec2(r.x, -r.y), HORIZON, moon) + mix(CORAL, PINK, .55) * .42 * exp(r.y * 4.2);
    c = mix(tar, town(hang, r, -1.), shine);
  }

  float bank = drift(vec2(uv.x * 2.6 - time * .03, uv.y * 7. - time * .015));
  c = mix(c, vec3(.36, .25, .42), exp(-abs(v.y + .02) * 17.) * smoothstep(.3, .85, bank) * .42);

  vec2 lane = mod(vec2(0., 61.) - time * 13. - cam * 1., 118.) - 59.;
  c = car(c, v, 31., lane.x, -1., wet);
  c = car(c, v, 31., lane.y, -1., wet);
  c = car(c, v, 23., mod(74. + time * 14. - cam, 96.) - 48., 1., wet);

  /* Palms by the kerb, one every 34 m */
  vec2 near = vec2(v.x * 17. / LENS + cam, v.y * 17. / LENS + eye);
  near.x = mod(near.x + 32.5, 34.) - 17.;
  near.x += sin(time * .8) * .0016 * near.y * near.y;
  if (abs(near.x) < 7.4 && near.y > 0. && near.y < 14.8) {
    float leaf = texture2D(palm, vec2(near.x / 15. + .5, 1. - near.y / 15.)).r;
    c = mix(c, vec3(.030, .024, .058), leaf);
  }

  /* The page darkens this part to carry text: give the street its light back */
  c *= 1. + .65 * smoothstep(.48, .66, uv.y) * smoothstep(.90, .76, uv.y);
  /* Too bright to show: dim evenly, so amber stays amber */
  c /= max(1., max(c.r, max(c.g, c.b)));

  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 160.;
  gl_FragColor = vec4(fogged(c), 1.);
}`;function e(a,b,c,d,f,g=1){let[h,i]=f,{x:j,w:k}=c,l=c.y-c.h,m=c.y;for(let e of 3===g?[.76,.15,.09]:2===g?[.86,.14]:[1]){let f=c.h*e;l=m-f,a.fillStyle=`rgb(${d} 0 0)`,a.fillRect(j,l,k,f+1);let g=Math.max(1,Math.floor((k-.5*h)/h)),n=(k-g*h)/2;a.fillStyle=`rgb(${Math.min(255,d+34)} 0 0)`;for(let b=0;b<=g;b++)a.fillRect(j+n+b*h-.09*h,l,.18*h,f);a.fillRect(j-.12*h,l-.1*i,k+.24*h,.24*i);for(let c=l+.42*i;c<m-.8*i;c+=i)for(let e=0;e<g;e++){let f=.7>b()?Math.round(b(58,228)):0;a.fillStyle=`rgb(${Math.round(.62*d)} ${f} 0)`,a.fillRect(j+n+(e+.2)*h,c,.6*h,.58*i)}m=l,j+=.14*k,k*=.72}return{x:j+k/2,top:l}}let f=(a,b,c,d)=>{a.save(),a.globalCompositeOperation="lighter",a.strokeStyle="#00f",a.shadowColor="#00f",a.shadowBlur=c,a.lineWidth=b,a.beginPath(),d(),a.stroke(),a.restore()};async function g(a,c,d,g,h,i){let{el:j,c:k}=(0,b.j)(a,c);k.globalCompositeOperation="source-over";let l=(0,b.w)(d);for(let d of[!0,!1])for(let j=-20;j<a;){let m=l(...g),n=c*i((j+m/2)/a)*(d?l(.55,1):l(.28,.72)),{x:o,top:p}=e(k,l,{x:j,y:c,w:m,h:n},d?92:128,h,n>.45*c?3:n>.25*c?2:1);if(n>.45*c&&l()>.35&&(k.fillStyle="#900",k.fillRect(o-1.5,p-.07*c,3,.07*c)),l()>.62){let a=j+.5*m;f(k,.2*h[0],1.4*h[0],()=>{k.moveTo(a,c-.7*n),k.lineTo(a,c-n*l(.3,.45))})}j+=m*l(.8,d?1.15:1.5),l()>.7&&await (0,b.i)()}return j}a.s(["k",0,(a,b)=>c=>[50+(a-(-26*Math.max(0,1-c/.2)**2+5*Math.max(0,c-.2)))*.9/45*(48/85)*100,(.72-(b-(1.7+2.5*Math.max(0,c-.2)))*.9/45)*100],"q",0,d,"t",0,async function(){let a=await g(1536,528,11,[44,92],[7,8],a=>.26+.7*Math.exp(-(((a-.47)*4.2)**2)));await (0,b.i)();let c=await g(2048,672,29,[74,138],[15,18],a=>.5+.36*Math.sin(19*a+1.1));await (0,b.i)();let d=await async function(){let{el:a,c}=(0,b.j)(2340,780);c.globalCompositeOperation="source-over";let d=(0,b.w)(41),g=a=>(a+98)*15,h=a=>(52-a)*15,i=(a,b,d,e,f,i)=>{c.fillStyle=`rgb(${a} ${b} 0)`,c.fillRect(g(d),h(e+i),15*f,15*i)},j=(a,b,f,i,j=1)=>e(c,d,{x:g(a),y:h(0),w:15*b,h:15*f},i,[36,46.5],j);j(-98,15,25,120,2),j(-81,12,37,104,3),j(-68,13,17,132),j(-54,12.5,32,112,2),await (0,b.i)(),j(-11,11.5,9.6,126),j(28,11,18.8,120),j(40.5,17,34,108,2),await (0,b.i)(),j(4,21,26,134),i(168,0,3.6,25.6,21.8,.9),i(134,0,16.95,22,4.9,3.2),i(74,0,17.8,22.1,3,3),i(134,0,8.4,0,1.05,25.4),i(66,0,5.1,0,3.4,27.4),i(150,0,4.9,27.2,3.8,.6);for(let a=3;a<27;a+=3.1)i(120,0,5.1,a,3.4,.16);f(c,2.6,12,()=>{for(let a of[5,8.6])c.moveTo(g(a),h(.4)),c.lineTo(g(a),h(27.2))}),i(110,255,12.4,0,4.2,2.7),i(120,0,14.4,0,.2,2.7),i(190,0,11.2,3,6.6,.5),i(120,0,10.2,26,.25,2.2),i(120,0,13,26,.25,2.2),i(142,0,9.8,28,3.8,2.7),c.fillStyle="rgb(160 0 0)",c.beginPath(),c.moveTo(g(9.5),h(30.7)),c.lineTo(g(11.7),h(32.2)),c.lineTo(g(13.9),h(30.7)),c.fill(),i(128,0,20.8,26,3.6,2.9),i(100,255,21.6,26,1,2),c.strokeStyle="rgb(150 0 0)",c.lineWidth=2.4,c.beginPath(),c.moveTo(g(16),h(26.4)),c.lineTo(g(16.3),h(27.2)),c.lineTo(g(17.3),h(27.2)),c.lineTo(g(17.9),h(28.3)),c.moveTo(g(17.3),h(27.2)),c.lineTo(g(17.6),h(26.4)),c.stroke();for(let a=0;a<=14;a++){let b=a/14;c.fillStyle="rgb(120 255 0)",c.beginPath(),c.arc(g(13.7+7.2*b),h(29.4-2.6*b*(1-b)),2.7,0,7),c.fill()}await (0,b.i)(),c.fillStyle="rgb(150 0 0)",c.beginPath(),c.roundRect(g(-37.5),h(5.4),345,84,[36,36,0,0]),c.fill(),i(196,0,-36.8,4.7,21.6,.3),c.fillStyle="rgb(120 255 0)",c.beginPath(),c.roundRect(g(-36.3),h(4),309,39,12),c.fill();for(let a=-33.8;a<-17;a+=3.4)i(110,0,a,3.4,.06,.6),i(110,0,a-.3,3.2,.66,.22);for(let[a,b]of(i(96,0,-36.3,1.4,20.6,.62),[[-33.2,1],[-31.6,.92],[-27.4,1.3],[-22.6,.95]]))c.fillStyle="rgb(96 0 0)",c.beginPath(),c.arc(g(a),h(2.35+.5*b),3.75,0,7),c.fill(),c.beginPath(),c.roundRect(g(a-.42),h(2+.55*b),12.6,.9*b*15,4.5),c.fill();for(let a=-36.3;a<-15.6;a+=2.95)i(150,0,a,1.4,.13,2.6);for(let a of(i(150,0,-20,0,2.2,3.7),i(110,255,-19.7,.25,1.6,3.2),[5.15,.95]))f(c,2.4,13,()=>{c.moveTo(g(-37),h(a)),c.lineTo(g(-15),h(a))});i(130,0,-31.6,5.4,.2,1.2),i(130,0,-20.4,5.4,.2,1.2),i(70,0,-33,5.9,14.2,4.2),i(132,0,-33.15,10,14.5,.25);let k=new Path2D("M0 0v10h4.6l3-3V3l-3-3zM12 0v10M16.4 10V0l7 10V0M35 0h-7v10h7M28 5h5.4M39.4 10V0h7v5h-7M42.6 5l3.8 5");return c.save(),c.globalCompositeOperation="lighter",c.translate(g(-32),h(9.3)),c.scale(3.93,3.93),c.strokeStyle="#00f",c.shadowColor="#00f",c.shadowBlur=16,c.lineWidth=1.15,c.stroke(k),c.restore(),a}();await (0,b.i)();let h=function(){let{el:a,c}=(0,b.j)(640,640),d=(0,b.w)(5);c.fillStyle="#f00",c.strokeStyle="#f00",c.beginPath(),c.moveTo(302,640),c.bezierCurveTo(314,480,300,330,322,176),c.lineTo(334,176),c.bezierCurveTo(322,330,338,480,336,640),c.fill();for(let a=0;a<15;a++){let b=-(1.13*Math.PI)+a/14*Math.PI*1.26+d(-.06,.06),e=d(165,225),[f,g]=[328+Math.cos(b)*e,178+Math.sin(b)*e*.62+62],[h,i]=[328+Math.cos(b)*e*.55,178+Math.sin(b)*e*.78-26];c.lineWidth=3,c.beginPath(),c.moveTo(328,180),c.quadraticCurveTo(h,i,f,g),c.stroke();for(let a=4;a<34;a++){let e=a/34,[j,k]=[(1-e)**2*328+2*e*(1-e)*h+e*e*f,(1-e)**2*180+2*e*(1-e)*i+e*e*g],l=46*Math.sin(Math.PI*(.15+.8*e));c.lineWidth=3.4*(1-.5*e),c.beginPath(),c.moveTo(j,k),c.lineTo(j+15*Math.cos(b)+d(-4,4),k+l),c.stroke()}}return a}();return await (0,b.i)(),{far:a,middle:c,front:d,palm:h}}],66382);let h=`
uniform sampler2D shapes, coast;
const float SHORE = .58;
${b.K}
/* Nearer things slide further as you move. */
vec2 shift(float near) { return vec2(look.x * .006 + (push - .5) * .02, look.y * .003) * near; }

/* 0 is the dusk you drove in under, 1 is full night. */
float late() { return smoothstep(.04, .8, push); }
vec3 mist() { return mix(vec3(.43, .28, .38), vec3(.25, .31, .48), late()); }

/* A lit tube from a to b */
vec3 tube(vec2 uv, vec2 a, vec2 b, vec3 colour) {
  vec2 k = vec2(WIDE, 1.);
  vec2 pa = (uv - a) * k, ba = (b - a) * k;
  float d = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.));
  return mix(colour, vec3(1.), .45 * smoothstep(.0028, .0008, d)) * (smoothstep(.0030, .0014, d) + .5 * exp(-d * 60.));
}

/* Everything above the water. Called again, upside down, for the reflection. */
vec3 above(vec2 uv) {
  float up = clamp((SHORE - uv.y) / SHORE, 0., 1.);
  float dusk = 1. - late();
  vec3 c = mix(mix(vec3(.18, .24, .42), vec3(.46, .25, .34), dusk), mix(vec3(.030, .050, .130), vec3(.090, .150, .270), dusk), smoothstep(0., .85, up));

  /* The clear stretch of sky left of the towers in the coast photograph */
  vec3 photo = texture2D(coast, vec2(.05 + uv.x * .825, .056 + clamp(uv.y / SHORE, 0., 1.) * .872)).rgb;
  float body = dot(photo, vec3(.3, .5, .2));
  c = mix(c, photo * mix(vec3(.17, .23, .40), mix(vec3(.50, .36, .50), vec3(.20, .30, .46), smoothstep(.05, .7, up)), dusk), mix(.62, .80, dusk));
  c += (body - .62) * vec3(.10, .10, .16);

  /* The city you left, glowing behind the trees, with its signs along the shore */
  vec2 city = (uv - vec2(.02, SHORE)) * vec2(1., 1.9);
  c += CORAL * mix(.38, .62, dusk) * exp(-dot(city, city) * 8.);

  float star = scatter(floor(uv * vec2(WIDE, 1.) * 210.));
  c += SALT * late() * step(.9975, star) * smoothstep(.5, .12, length(fract(uv * vec2(WIDE, 1.) * 210.) - .5)) * 1.3 * up * (.35 + .35 * sin(time * 1.3 + star * 900.));

  vec2 moon = (uv - vec2(.535, .33 - .08 * push)) * vec2(WIDE, 1.);
  float d = length(moon);
  /* Bent by a slower noise, so the clouds never line up into bands */
  vec2 air = uv * vec2(2.6, 5.) + vec2(time * .010, 0.);
  float cloud = drift(air + 1.4 * noise(air * .8 + 4.));
  c += mix(vec3(1., .78, .74), vec3(.80, .86, 1.), late()) * mix(.45, 1., late()) * (.30 * exp(-d * 3.6) + .38 * exp(-d * 15.));
  c = mix(c, vec3(1.12, 1.03, .92) - .26 * drift(moon * 34. + 2.), smoothstep(.067, .063, d) * mix(.62, 1., late()));
  /* Clouds catch the moonlight near it and are only shadows further off */
  vec3 lit = mix(vec3(.07, .09, .19), vec3(.20, .18, .31), dusk) + vec3(.36, .36, .44) * exp(-d * 5.);
  c = mix(c, lit, smoothstep(.5, .9, cloud) * mix(.25, .5, smoothstep(.05, .2, d)));

  float far = texture2D(shapes, uv + shift(.1)).r;
  c = mix(c, mix(INK, mist(), .34), far);

  /* Marlight Avenue, small and far off */
  if (uv.x < .26 && up < .12) for (int i = 0; i < 7; i++) {
    float n = float(i);
    vec2 a = vec2(.008 + n * .031, SHORE - .012 - .016 * hash(vec2(n, 5.)));
    float on = .7 + .3 * step(.12, fract(time * .31 + hash(vec2(n, 9.))));
    c += tube(uv, a, a + vec2(.007 + .009 * hash(vec2(n, 3.)), 0.), mod(n, 2.) < .5 ? PINK : GLASS) * on * .75;
  }

  /* Fog lies between the far trees and the near ones */
  float bank = drift(vec2(uv.x * 3. - time * .035, uv.y * 8.));
  c = mix(c, mist(), exp(-pow((uv.y - SHORE + .02) / .10, 2.)) * bank * .85);

  float mid = texture2D(shapes, uv + shift(.35)).g;
  c = mix(c, mix(INK, mist(), .05 + .17 * smoothstep(.30, SHORE, uv.y)), mid);

  /* The bait hut keeps its neon on */
  vec2 hut = uv + shift(.35);
  if (abs(hut.x - .7288) < .08 && up < .26) {
    c += tube(hut, vec2(.7085, .5605), vec2(.7288, .5375), PINK);
    c += tube(hut, vec2(.7288, .5375), vec2(.7490, .5605), PINK);
    c += tube(hut, vec2(.7150, .5760), vec2(.7430, .5760), GLASS) * .9;
  }

  /* Warning light on the mast */
  vec2 light = (uv + shift(.35) - vec2(.70, .100)) * vec2(WIDE, 1.);
  float blink = pow(.5 + .5 * sin(time * 2.4), 3.);
  float l = length(light);
  c += CORAL * (.25 + .75 * blink) * (exp(-l * l * 26000.) * 2. + .45 * exp(-l * 28.));
  return c;
}

void main() {
  vec2 uv = picture();
  vec3 c;

  vec2 eyes = vec2(.545, .800);
  float seen = smoothstep(.05, .3, push);

  if (uv.y < SHORE) {
    c = above(uv);
  } else {
    float near = (uv.y - SHORE) / (1. - SHORE);
    vec2 r = (uv - eyes) * vec2(WIDE, 2.7);
    float ring = length(r);
    float wave = sin(uv.y * 330. / (.35 + near) + sin(uv.x * 17. + time * .5) * 2.2 + time * 1.2) * .0032 * (.25 + near);
    wave += seen * sin(ring * 150. - time * 3.4) * .0055 * exp(-ring * 6.);
    vec2 mirror = vec2(uv.x + wave, SHORE - (uv.y - SHORE) * .92 + wave * .8);
    c = above(mirror) * mix(vec3(.84, .80, .86), vec3(.44, .42, .56), near);
    /* Moonlight broken up on the ripples */
    float path = exp(-abs(uv.x - .535) * (26. - 14. * near));
    c += mix(vec3(1., .74, .70), vec3(.84, .88, 1.), late()) * .30 * path * smoothstep(.35, 1., wave / (.0032 * (.25 + near)));

    /* Something looks back, and now and then it blinks */
    float awake = seen * step(.06, fract(time * .23));
    vec2 e = (uv - eyes) * vec2(WIDE, 1.);
    e.x = abs(e.x) - .0125;
    float eye = length(e * vec2(1., 1.6));
    c += GLASS * awake * (smoothstep(.0052, .0032, eye) + .35 * exp(-eye * 95.));
  }

  /* Low fog over the water */
  float bank = drift(vec2(uv.x * 2.4 + time * .045, uv.y * 6. - time * .01));
  c = mix(c, mist() * .92, exp(-pow((uv.y - SHORE - .035) / .085, 2.)) * smoothstep(.25, .8, bank) * .72);

  for (int i = 0; i < 26; i++) {
    float n = float(i);
    vec2 seed = vec2(hash(vec2(n, 1.)), hash(vec2(n, 2.)));
    vec2 fly = vec2(seed.x, .42 + seed.y * .42);
    fly += vec2(sin(time * (.21 + seed.y * .2) + n * 2.), cos(time * (.27 + seed.x * .2) + n)) * vec2(.030, .035);
    float glow = pow(max(0., sin(time * (.7 + seed.x * .6) + n * 1.7)), 2.);
    float f = length((uv + shift(.7) - fly) * vec2(WIDE, 1.));
    c += LAMP * glow * wake * (exp(-f * f * 90000.) * 1.8 + .42 * exp(-f * 62.));
  }

  float sway = (sin(time * .9 + uv.x * 9.) + .5 * sin(time * 1.7 + uv.x * 23.)) * .0035 * smoothstep(1., .55, uv.y);
  float reeds = texture2D(shapes, clamp(uv + shift(1.6) + vec2(sway, 0.), .001, .999)).b;
  c = mix(c, INK * .55, reeds);

  c += (hash(gl_FragCoord.xy + fract(time)) - .5) / 160.;
  gl_FragColor = vec4(fogged(c), 1.);
}`;a.s(["a",0,async function(){let a=await async function(){let{el:a,c}=(0,b.j)(2048,1156);c.lineJoin="miter";let d=(0,b.w)(7),e=a=>{c.fillStyle=a,c.strokeStyle=a},f=.58*1156;e("#f00");for(let a=-40;a<2088;a+=9){let b=24+20*Math.sin(a/170)+12*Math.sin(a/61+2);c.beginPath(),c.ellipse(a,f,d(9,26),Math.max(12,b+d(-8,22)),0,0,7),c.fill()}await (0,b.i)(),e("#0f0");let g=(a,b,e,f)=>{let g=b-e,h=d(-.03,.03)*g;c.beginPath(),c.moveTo(a-2.1*f,b),c.bezierCurveTo(a-.8*f,b-.07*g,a-.6*f,b-.2*g,a-.42*f+h/2,b-.5*g),c.lineTo(a+h,e),c.lineTo(a+.42*f+h/2,b-.5*g),c.bezierCurveTo(a+.6*f,b-.2*g,a+.8*f,b-.07*g,a+2.1*f,b),c.fill();for(let e=0;e<5;e++){let e=a+d(-(5*f),5*f);c.beginPath(),c.ellipse(e,b,.22*f,d(.5*f,1.4*f),0,0,7),c.fill()}let i=Math.round(g/52);for(let e=0;e<i;e++){let j=.42+e/i*.58,k=b-g*j,l=f*d(3,6.2)*(1.35-.75*j),m=e%2?1:-1,n=a+h*j,o=n+m*l,p=k-d(4,26);c.lineWidth=Math.max(2,.17*f*(1.3-j)),c.beginPath(),c.moveTo(n,k),c.quadraticCurveTo(n+m*l*.5,k+8,o,p),c.stroke();for(let a=0;a<15;a++){let b=d(.2,1.08),e=n+(o-n)*b,f=k+(p-k)*b;if(c.beginPath(),c.ellipse(e,f-d(0,9),d(10,27),d(4,11),d(-.3,.3),0,7),c.fill(),a%2)continue;let g=d(18,84);c.beginPath(),c.moveTo(e-4,f),c.quadraticCurveTo(e-2,f+.6*g,e+d(-4,4),f+g),c.quadraticCurveTo(e+4,f+.5*g,e+5,f),c.fill()}}};g(112.64,.67*1156,-60,38),await (0,b.i)(),g(337.92,722.5,.1*1156,22),await (0,b.i)(),g(501.76,693.6,312.12,13),await (0,b.i)(),g(870.4,691.288,369.92,11),await (0,b.i)(),g(1679.36,705.16,.2*1156,17),await (0,b.i)(),g(1935.36,786.08,-80,42),await (0,b.i)();let[h,i]=[.1*1156,693.6];c.lineWidth=3;let j=a=>3+(a-h)/(i-h)*15;for(let a of(c.beginPath(),[-1,1]))c.moveTo(1433.6+a*j(h),h),c.lineTo(1433.6+a*j(i),i);let k=1;for(let a=h;a<i-22;a+=22,k=-k)c.moveTo(1433.6+k*j(a),a),c.lineTo(1433.6-k*j(a+22),a+22);for(let a of(c.stroke(),c.lineWidth=1.4,c.beginPath(),[-1,1]))for(let[b,d]of[[.13,.115],[.3,.085]])c.moveTo(1433.6,1156*b),c.lineTo(1433.6+a*d*2048,.595*1156);c.stroke(),c.fillRect(1455.6,.558*1156,74,46),c.beginPath(),c.moveTo(1447.6,647.36),c.lineTo(1492.6,618.46),c.lineTo(1537.6,647.36),c.fill(),await (0,b.i)(),e("#00f");for(let a=0;a<620;a++){a%100==99&&await (0,b.i)();let e=d(-.02,1.02),f=(.05+.4*Math.pow(2*Math.abs(e-.52),2.2))*d(.45,1.1)*1156,g=2048*e,h=d(-.24,.24)*f,i=d(2.5,6.5);c.beginPath(),c.moveTo(g-i,1160),c.quadraticCurveTo(g-.5*i+.2*h,1156-.6*f,g+h,1156-f),c.quadraticCurveTo(g+.7*i+.2*h,1156-.55*f,g+i,1160),c.fill(),a%9==0&&f>138.72&&(c.beginPath(),c.ellipse(g+.93*h,1156-.95*f,6,25,h/f,0,7),c.fill())}return a}();return await (0,b.i)(),{shapes:a}},"q",0,h],35807)}]);