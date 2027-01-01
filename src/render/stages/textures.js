// Surface textures, painted by the graphics card when a stage is built. Each recipe describes one tile of a surface: its
// height, color, roughness and how much its hollows are shaded. The color, normal and roughness maps come from that.
import * as THREE from 'three';

export const NOISE = `
  uint mixBits(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v.x ^ v.z; }
  float rnd(ivec3 i) { return float(mixBits(uvec3(i)) >> 8u) / 16777215.; }
  // Noise and cells repeat every per units, so the tile has no seam.
  float rnd(vec2 i, float per, float s) { return rnd(ivec3(ivec2(mod(i, per)), int(s))); }
  float vn(vec2 p, float per, float s) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
    return mix(mix(rnd(i, per, s), rnd(i + vec2(1, 0), per, s), f.x), mix(rnd(i + vec2(0, 1), per, s), rnd(i + vec2(1, 1), per, s), f.x), f.y); }
  float fb(vec2 uv, float per, float s, int n) { float sum = 0., a = .5, t = 0.; for (int k = 0; k < n; k++) { sum += a * vn(uv * per, per, s + float(k)); t += a; a *= .5; per *= 2.; } return sum / t; }
  // Random cells: x is the distance to the nearest border, y a random value for the cell, z the distance to its middle.
  vec3 cells(vec2 uv, float per, float s, float loose) { vec2 p = uv * per, i = floor(p), f = fract(p), near = vec2(0), nearAt = vec2(0); float best = 9., border = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 r = o + .5 + (vec2(rnd(i + o, per, s), rnd(i + o, per, s + 1.)) - .5) * loose - f; float d = dot(r, r); if (d < best) { best = d; near = r; nearAt = o; } }
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 o = nearAt + vec2(x, y); vec2 r = o + .5 + (vec2(rnd(i + o, per, s), rnd(i + o, per, s + 1.)) - .5) * loose - f; if (dot(r - near, r - near) > 1e-5) border = min(border, dot(.5 * (near + r), normalize(r - near))); }
    return vec3(border, rnd(i + nearAt, per, s + 2.), sqrt(best)); }
  // Rows of blocks of random length: x is the distance to the nearest joint in rows, y and z random values for the block.
  vec3 rows(vec2 uv, float n, float perRow, float s, float loose) { float row = floor(uv.y * n), y = fract(uv.y * n); vec2 r = vec2(row, 0);
    float shift = rnd(ivec3(int(mod(row, n)), 3, int(s))), x = uv.x * perRow + shift, i = floor(x), best = 9.; float id = 0.;
    float l = -9., h = 9.;
    for (float k = -1.; k <= 2.; k++) { float j = i + k, at = j + (rnd(ivec3(int(mod(j, perRow)), int(mod(row, n)), int(s) + 9)) - .5) * loose; if (at <= x && at > l) { l = at; id = j; } if (at > x && at < h) h = at; }
    float dx = min(x - l, h - x) * n / perRow, dy = min(y, 1. - y);
    return vec3(min(dx, dy), rnd(ivec3(int(mod(id, perRow)), int(mod(row, n)), int(s) + 21)), rnd(ivec3(int(mod(id, perRow)), int(mod(row, n)), int(s) + 33))); }
  float cracks(vec2 uv, float per, float s, float width) { vec2 w = uv + (vec2(fb(uv, per * 2., s + 5., 4), fb(uv, per * 2., s + 8., 4)) - .5) * .9 / per; return smoothstep(width, 0., cells(w, per, s, .9).x); }
`;

const GRAIN = `
  // Weathered stone without joints. Returns height; c is tinted.
  float stone(vec2 uv, inout vec3 c, float s) {
    float a = fb(uv, 6., s, 7), b = fb(uv, 40., s + 20., 4), pit = smoothstep(.72, .92, vn(uv * 64., 64., s + 30.)) * smoothstep(.45, .7, fb(uv, 8., s + 31., 3));
    float crack = cracks(uv, 3., s + 40., .012) * smoothstep(.45, .6, fb(uv, 4., s + 41., 3));
    c *= .62 + .62 * a; c *= .86 + .28 * b; c *= 1. - .45 * pit; c *= 1. - .6 * crack;
    c = mix(c, c * vec3(1.16, 1.02, .84), smoothstep(.45, .75, fb(uv, 5., s + 50., 4)));
    c = mix(c, c * vec3(.7, .76, .74), smoothstep(.5, .75, fb(uv, 4., s + 55., 5)));
    return a * .6 + b * .16 - pit * .14 - crack * .25; }
`;

/** tile is the width of one tile in stage units, bump how deep the surface is, px its size in pixels. */
export const RECIPES = {
  stone: { tile: 90, bump: 0.06, px: 1024, body: `
    vec3 c = vec3(.5, .49, .47); float h = stone(uv, c, 1.);
    float lichen = smoothstep(.6, .72, fb(uv, 12., 70., 5)) * smoothstep(.5, .7, fb(uv, 3., 75., 3));
    c = mix(c, vec3(.5, .52, .36) * (.7 + .6 * h), lichen * .55);
    o.h = h; o.c = c; o.r = .88 - .12 * h; o.ao = .6 + .6 * h;` },
  // Worn rectangular floor slabs.
  flags: { tile: 420, bump: 0.016, px: 2048, body: `
    vec2 w = uv + (vec2(fb(uv, 14., 3., 3), fb(uv, 14., 6., 3)) - .5) * .008; vec3 b = rows(w, 10., 7., 2., .55);
    vec3 c = vec3(.5, .485, .46); float g = stone(uv * 4., c, 12.);
    float broken = cracks(uv, 9., 90., .02) * step(.72, b.z), gap = smoothstep(.04, .0, b.x + (vn(uv * 90., 90., 4.) - .5) * .05);
    c *= .62 + .62 * b.y; c = mix(c, c * mix(vec3(1.15, 1., .82), vec3(.86, .95, 1.08), b.z), .7);
    float worn = smoothstep(0., .3, b.x); vec3 dirt = vec3(.13, .115, .095) * (.6 + .8 * vn(uv * 200., 200., 8.));
    float soil = smoothstep(.55, .7, fb(uv, 9., 95., 5)) * .55; c = mix(c, dirt * 1.5, soil); c = mix(c, dirt, max(gap, broken * .6));
    o.h = (b.y - .5) * .35 + worn * .5 + g * .35 - gap * .9 - broken * .5 + 0.; o.c = c;
    o.r = .84 - .2 * worn * (1. - soil) + .15 * gap; o.ao = mix(.35, 1., smoothstep(0., .12, b.x)) * (1. - .5 * broken);` },
  // Large irregular cracked slabs, like the ground on the character sheet.
  paving: { tile: 400, bump: 0.02, px: 2048, body: `
    vec2 w = uv + (vec2(fb(uv, 16., 3., 4), fb(uv, 16., 7., 4)) - .5) * .022; vec3 b = cells(w, 8., 2., .85);
    vec3 c = vec3(.53, .49, .43); float g = stone(uv * 4., c, 12.);
    float broken = cracks(uv, 11., 90., .016) * step(.72, b.y), gap = smoothstep(.055, .015, b.x);
    c *= .66 + .55 * b.y; vec3 dirt = vec3(.14, .115, .085) * (.6 + .8 * vn(uv * 220., 220., 8.));
    float soil = smoothstep(.52, .72, fb(uv, 8., 95., 5)) * .6; c = mix(c, dirt * 1.6, soil); c = mix(c, dirt, max(gap, broken * .55));
    float worn = smoothstep(.01, .16, b.x);
    o.h = (b.y - .5) * .3 + worn * .7 + g * .4 - broken * .4; o.c = c; o.r = .88 - .22 * worn * (1. - soil); o.ao = mix(.35, 1., smoothstep(0., .1, b.x)) * (1. - .45 * broken);` },
  // Smooth pale slabs with veins and thin gold joints.
  marble: { tile: 380, bump: 0.006, px: 2048, body: `
    vec2 w = uv + (vec2(fb(uv, 12., 3., 4), fb(uv, 12., 7., 4)) - .5) * .016; vec3 b = cells(w, 7., 2., .8);
    vec2 q = uv + (vec2(fb(uv, 5., 20. , 6), fb(uv, 5., 24., 6)) - .5) * .5; float vein = pow(1. - abs(2. * fb(q, 6., 30., 5) - 1.), 16.);
    vec3 c = mix(vec3(.84, .81, .76), vec3(.68, .69, .74), fb(uv, 6., 40., 5)) * (.84 + .22 * b.y); c = mix(c, vec3(.5, .5, .56), vein * .55);
    float gap = smoothstep(.04, .012, b.x), broken = cracks(uv, 9., 90., .022) * step(.6, b.y); c = mix(c, vec3(.42, .31, .17), gap); c *= 1. - .55 * broken;
    o.h = smoothstep(.0, .07, b.x) * .8 + fb(uv, 60., 50., 3) * .15 - broken * .4; o.c = c; o.r = .42 + .3 * fb(uv, 20., 60., 4) + .2 * gap; o.ao = 1. - .5 * gap;` },
  // Rough blocks in mortar, for walls that are too far away to build block by block.
  masonry: { tile: 150, bump: 0.035, px: 2048, body: `
    vec2 w = uv + (vec2(fb(uv, 18., 3., 3), fb(uv, 18., 6., 3)) - .5) * .014; vec3 b = rows(w, 12., 7., 2., .6);
    vec3 c = vec3(.5, .48, .45); float g = stone(uv * 2., c, 12.); c *= .64 + .6 * b.y; c = mix(c, c * mix(vec3(1.15, 1., .82), vec3(.88, .96, 1.06), b.z), .7);
    float gap = smoothstep(.11, .03, b.x + (vn(uv * 110., 110., 4.) - .5) * .08); vec3 mortar = vec3(.33, .31, .28) * (.6 + .7 * vn(uv * 260., 260., 8.));
    c = mix(c, mortar, gap); float run = smoothstep(.5, .8, fb(vec2(uv.x, uv.y * .25 + .1), 16., 80., 4)); c *= 1. - .35 * run;
    o.h = smoothstep(0., .22, b.x) * .6 + (b.y - .5) * .3 + g * .5 - gap * .3; o.c = c; o.r = .9; o.ao = mix(.45, 1., smoothstep(0., .14, b.x));` },
  rock: { tile: 110, bump: 0.16, px: 1024, body: `
    vec2 w = uv + (vec2(fb(uv, 5., 3., 5), fb(uv, 5., 6., 5)) - .5) * .25; vec3 a = cells(w, 5., 2., .9), b = cells(w, 13., 5., .9); float n = fb(uv, 8., 9., 7);
    float h = a.x * .8 + b.x * .35 + n * .6; o.h = h; o.c = vec3(.42, .4, .38) * (.45 + .8 * n) * (.75 + .4 * a.y) * mix(.55, 1., smoothstep(0., .12, a.x)); o.r = .9; o.ao = mix(.5, 1., smoothstep(0., .15, a.x));` },
  // Old plaster that has fallen off in places and shows brick.
  plaster: { tile: 190, bump: 0.03, px: 2048, body: `
    vec3 b = rows(uv + (vn(uv * 60., 60., 3.) - .5) * .004, 30., 12., 2., .12); float gap = smoothstep(.14, .05, b.x), n = fb(uv, 5., 30., 7), fine = fb(uv, 60., 34., 4);
    vec3 brick = mix(vec3(.4, .2, .13), vec3(.53, .31, .2), b.y) * (.65 + .6 * fine); brick = mix(brick, vec3(.4, .37, .32) * (.6 + .6 * fine), gap);
    float skin = smoothstep(.45, .462, n + (fine - .5) * .06), edge = smoothstep(.43, .46, n) - smoothstep(.462, .5, n);
    vec3 wall = vec3(.66, .6, .5) * (.75 + .35 * fb(uv, 9., 50., 5)) * (.9 + .2 * fine); float run = smoothstep(.42, .75, fb(vec2(uv.x, uv.y * .25), 20., 60., 5)); wall *= mix(vec3(1), vec3(.5, .47, .42), run * .8);
    wall *= 1. - .5 * cracks(uv, 5., 70., .012); wall = mix(wall, vec3(.25, .27, .2), smoothstep(.58, .8, fb(uv, 7., 77., 5)) * .6);
    o.c = mix(brick, wall, skin) * (1. - .35 * edge); o.h = skin * .7 + (1. - skin) * (smoothstep(0., .2, b.x) * .3 + fine * .2) + fine * .1; o.r = .93; o.ao = mix(.65, 1., skin);` },
  // Gray weathered planks; they run along v.
  wood: { tile: 64, bump: 0.03, px: 1024, body: `
    float n = 8., i = floor(uv.x * n), x = fract(uv.x * n), id = rnd(ivec3(int(mod(i, n)), 4, 4)), gap = smoothstep(.06, .02, min(x, 1. - x));
    vec2 g = vec2(uv.x * 1., uv.y * .0625 + id); float grain = fb(vec2(uv.x + (fb(uv, 4., 12., 3) - .5) * .02, fract(uv.y * .125 + id * 3.)), 64., 7. + floor(id * 9.), 4), rings = fb(uv * vec2(2., .5) + id, 16., 9., 4);
    vec3 c = mix(vec3(.2, .13, .085), vec3(.47, .35, .24), grain) * (.65 + .6 * id) * (.75 + .5 * rings); c *= 1. - .85 * gap;
    o.h = grain * .5 + id * .2 - gap * .8; o.c = c; o.r = .74 + .15 * grain; o.ao = 1. - .6 * gap;` },
  // Curved clay roof tiles in rows.
  tiles: { tile: 70, bump: 0.09, px: 1024, body: `
    float n = 8., r = 7., row = floor(uv.y * r), y = fract(uv.y * r), x = uv.x * n + .5 * mod(row, 1.), i = floor(x), f = fract(x) * 2. - 1., id = rnd(ivec3(int(mod(i, n)), int(mod(row, r)), 2));
    float g = fb(uv, 24., 8., 5), round_ = sqrt(max(0., 1. - f * f)); vec3 c = mix(vec3(.3, .15, .1), vec3(.55, .32, .2), id) * (.55 + .7 * g); c = mix(c, vec3(.2, .2, .16), smoothstep(.55, .75, fb(uv, 6., 20., 5)) * .7);
    o.h = round_ * .7 + (1. - y) * .5 + g * .1; o.c = c * mix(.35, 1., round_) * mix(.45, 1., smoothstep(1., .82, y)); o.r = .88; o.ao = mix(.4, 1., round_);` },
  // Wavy sheet iron with rust.
  tin: { tile: 60, bump: 0.05, px: 1024, body: `
    float w = .5 + .5 * sin(uv.x * 6.2831853 * 10.), g = fb(uv, 10., 8., 6), rust = smoothstep(.42, .62, fb(vec2(uv.x, uv.y * .5), 8., 20., 6));
    vec3 c = mix(vec3(.42, .43, .43), mix(vec3(.3, .14, .07), vec3(.5, .27, .13), g), rust) * (.6 + .6 * g); o.h = w * .8 + g * .12; o.c = c * mix(.6, 1., w); o.r = mix(.55, .92, rust); o.ao = mix(.7, 1., w);` },
  // Trodden earth with pebbles.
  earth: { tile: 260, bump: 0.011, px: 2048, body: `
    float a = fb(uv, 7., 3., 8), fine = fb(uv, 90., 12., 4); vec3 p = cells(uv, 46., 20., .9), q = cells(uv, 110., 26., .9); float stoneA = smoothstep(.1, .2, p.x) * step(.8, p.y), stoneB = smoothstep(.12, .25, q.x) * step(.68, q.y);
    vec3 c = mix(vec3(.2, .145, .1), vec3(.4, .31, .225), a) * (.7 + .6 * fine); c = mix(c, vec3(.45, .42, .38) * (.6 + .7 * fract(p.y * 17.)), stoneA); c = mix(c, vec3(.4, .36, .31) * (.6 + .7 * fract(q.y * 23.)), stoneB);
    o.h = a * .9 + fine * .2 + stoneA * .5 * smoothstep(.0, .4, p.x) + stoneB * .22; o.c = c; o.r = .95 - .1 * stoneA; o.ao = .7 + .4 * a;` },
  // Short trodden grass seen from above, with bare earth.
  turf: { tile: 260, bump: 0.022, px: 2048, body: `
    float a = fb(uv, 7., 3., 7), blades = fb(uv + (vec2(fb(uv, 30., 40., 3), fb(uv, 30., 44., 3)) - .5) * .05, 128., 12., 4), fine = vn(uv * 420., 420., 30.); float bare = smoothstep(.56, .68, fb(uv, 6., 60., 6) + (blades - .5) * .2);
    vec3 g = mix(vec3(.07, .12, .03), vec3(.27, .36, .12), blades * .8 + fine * .3) * (.75 + .5 * a); g = mix(g, g * vec3(1.45, 1.15, .7), smoothstep(.45, .7, fb(uv, 11., 70., 5)));
    vec3 e = mix(vec3(.17, .12, .08), vec3(.34, .26, .18), a) * (.7 + .6 * fine); o.c = mix(g, e, bare * .85); o.h = a * .6 + (blades + fine * .4) * .5 * (1. - bare * .7); o.r = .95; o.ao = mix(.55 + .7 * blades, 1., bare);` },
  // Fallen leaves, moss and earth.
  litter: { tile: 220, bump: 0.03, px: 2048, body: `
    float a = fb(uv, 6., 3., 7), fine = fb(uv, 100., 12., 3); vec3 c = mix(vec3(.11, .08, .05), vec3(.25, .18, .11), a) * (.6 + .8 * fine); float h = a * .6 + fine * .15;
    for (int k = 0; k < 4; k++) { float s = 30. + float(k) * 11.; vec3 l = cells(uv + float(k) * .137, 42. + float(k) * 9., s, .95); float leaf = smoothstep(.06, .1, l.x) * step(.5, l.y); float t = fract(l.y * 31.); vec3 lc = mix(vec3(.3, .17, .07), vec3(.46, .33, .15), t) * (.55 + .7 * fract(l.y * 77.)) * (.8 + .5 * l.z); c = mix(c, lc, leaf * .9); h = mix(h, .5 + .12 * float(k) + .25 * l.x + .15 * t, leaf); }
    float moss = smoothstep(.48, .6, fb(uv, 6., 90., 6) + (fine - .5) * .25); c = mix(c, mix(vec3(.07, .12, .025), vec3(.2, .28, .07), fine), moss * .9); h = mix(h, .75 + fine * .4, moss);
    o.h = h; o.c = c; o.r = .93; o.ao = .65 + .4 * fine;` },
  bark: { tile: 60, bump: 0.16, px: 1024, body: `
    vec2 w = vec2(uv.x + (fb(uv, 6., 3., 4) - .5) * .12, uv.y * .5); vec2 q = vec2(w.x * 2., w.y); vec3 a = cells(vec2(fract(w.x), fract(w.y)) * vec2(1., .5), 14., 2., .9); float n = fb(uv, 16., 9., 6), ridge = pow(abs(2. * fb(vec2(w.x, w.y * .25), 16., 20., 4) - 1.), .6);
    o.h = ridge * .9 + n * .3; o.c = mix(vec3(.1, .075, .055), vec3(.36, .29, .22), ridge * .7 + n * .3) * (.7 + .5 * n); o.c = mix(o.c, vec3(.19, .25, .09), smoothstep(.55, .7, fb(uv, 5., 40., 6)) * .6); o.r = .95; o.ao = mix(.4, 1., ridge);` },
  // Plain woven cloth or fired clay, nearly white so that the color comes from the mesh.
  weave: { tile: 40, bump: 0.008, px: 512, body: `
    float n = fb(uv, 90., 3., 3), m = fb(uv, 5., 20., 5); o.h = n + m * .8; o.c = vec3(.72 + .35 * n) * (.68 + .5 * m); o.r = .92; o.ao = .8 + .3 * m;` },
  // Short fur, nearly white so that the color comes from the mesh. nearly white so that the color comes from the mesh.
  fur: { tile: 26, bump: 0.05, px: 1024, body: `
    vec2 w = vec2(uv.x + (fb(uv, 6., 3., 4) - .5) * .1, uv.y); float n = fb(vec2(w.x, w.y * .25), 48., 9., 4), m = fb(uv, 8., 20., 4); o.h = n; o.c = vec3(.55 + .6 * n) * (.75 + .4 * m); o.r = .95; o.ao = .6 + .6 * n;` },
};

// One small drawing surface of its own, because the stage is made before it can reach the game's renderer.
let gl;
function context() {
  if (gl && !gl.isContextLost()) return gl;
  gl = document.createElement('canvas').getContext('webgl2', { antialias: false, depth: false });
  if (!gl) throw new Error('The stage needs WebGL 2.');
  return gl;
}

/** Runs a fragment shader once and returns its pixels, one array for each output. */
export function paint(source, width, height, outputs = 1, bands = 1) {
  const g = context(), compile = (type, text) => {
    const s = g.createShader(type);
    g.shaderSource(s, text);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(`Stage texture: ${g.getShaderInfoLog(s)}`);
    return s;
  };
  const program = g.createProgram(), vs = compile(g.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }');
  const fs = compile(g.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; precision highp int; uniform vec2 size;\n${Array.from({ length: outputs }, (_, i) => `layout(location = ${i}) out vec4 out${i};`).join('\n')}\n${NOISE}\n${source}`);
  g.attachShader(program, vs);
  g.attachShader(program, fs);
  g.linkProgram(program);
  const buffer = g.createFramebuffer(), targets = [];
  g.bindFramebuffer(g.FRAMEBUFFER, buffer);
  for (let i = 0; i < outputs; i++) {
    const t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t);
    g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, width, height);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0);
    targets.push(t);
  }
  g.drawBuffers(targets.map((_, i) => g.COLOR_ATTACHMENT0 + i));
  g.viewport(0, 0, width, height);
  g.useProgram(program);
  g.uniform2f(g.getUniformLocation(program, 'size'), width, height);
  // Slow pictures are painted in bands, so that one draw never holds the graphics card for long.
  g.enable(g.SCISSOR_TEST);
  for (let i = 0; i < bands; i++) {
    const from = Math.floor((i * height) / bands);
    g.scissor(0, from, width, Math.floor(((i + 1) * height) / bands) - from);
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (bands > 1) g.flush();
  }
  const pixels = targets.map((_, i) => {
    const data = new Uint8Array(width * height * 4);
    g.readBuffer(g.COLOR_ATTACHMENT0 + i);
    g.readPixels(0, 0, width, height, g.RGBA, g.UNSIGNED_BYTE, data);
    return data;
  });
  targets.forEach(t => g.deleteTexture(t));
  g.deleteFramebuffer(buffer);
  for (const s of [vs, fs]) g.deleteShader(s);
  g.deleteProgram(program);
  return pixels;
}

export function picture(data, width, height, { color = true, wrap = THREE.RepeatWrapping } = {}) {
  const t = new THREE.DataTexture(data, width, height);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 6;
  t.needsUpdate = true;
  return t;
}

/** The color, normal and roughness maps of a recipe. */
export function surfaceMaps(name) {
  const { px, bump, body } = RECIPES[name];
  const [color, normal, rough] = paint(`${GRAIN}
    struct Surf { float h; vec3 c; float r; float ao; };
    Surf surf(vec2 uv) { Surf o; ${body} return o; }
    void main() { vec2 uv = gl_FragCoord.xy / size; float e = 1. / size.x; Surf s = surf(uv);
      vec2 d = vec2(surf(uv + vec2(e, 0)).h, surf(uv + vec2(0, e)).h) - s.h;
      out0 = vec4(pow(clamp(s.c, 0., 1.), vec3(1. / 2.2)), 1); out1 = vec4(normalize(vec3(-d / e * ${bump.toFixed(4)}, 1)) * .5 + .5, 1);
      out2 = vec4(clamp(s.ao, 0., 1.), clamp(s.r, .04, 1.), 0, 1); }`, px, px, 3);
  return { map: picture(color, px, px), normalMap: picture(normal, px, px, { color: false }), roughnessMap: picture(rough, px, px, { color: false }) };
}
