import { STRIDE, type Geo } from './geo';
import { cross, M, norm, sub, type Mat, type Vec } from './math';
import * as GL from './shaders';

/**
 * A small WebGL2 renderer made for this board. What stands still is drawn once and kept: while the camera
 * rests, a frame only redraws the water, the markers and whatever moves on its own (gulls, boats, smoke).
 */

export interface Mesh {
  v: WebGLVertexArrayObject;
  n: number;
  bufs: WebGLBuffer[];
}
/** A flat picture in the world. */
export interface Decal {
  v: WebGLVertexArrayObject;
  x: WebGLTexture;
  bufs: WebGLBuffer[];
}
export interface Item {
  mesh: Mesh;
  model?: Mat;
  /** Mixes the piece towards tintC (0..1). */
  tint?: number;
  tintC?: number[];
  /** Adds light in tintC, brightest at the rim. */
  glow?: number;
  /** Below 1 the item is see-through (previews). */
  alpha?: number;
  noShadow?: boolean;
}
export interface DecalItem {
  d: Decal;
  model: Mat;
  /** Own light; 0 takes the sun. */
  lit?: number;
  op?: number;
  /** Shows through whatever stands in front. */
  over?: boolean;
}
export interface Light {
  dir: Vec;
  sun: Vec;
  sky: Vec;
  gnd: Vec;
  fog: Vec;
  fogD: number;
  soft: number;
}
export interface Water {
  y: number;
  deep: Vec;
  mid: Vec;
  shal: Vec;
  sdf: WebGLTexture | null;
  box: number[];
  /** Strength of the faint tile borders on the sea. */
  grid?: number;
}
export interface Dome {
  h: Vec;
  m: Vec;
  z: Vec;
  g: Vec;
}
export interface Scene {
  /** Changes whenever the solid part of the scene does; the same key reuses what was drawn. */
  key: string;
  solids: Item[];
  /** Always moving and cheap: drawn every frame, casting no shadow. */
  movers?: Item[];
  ghosts?: Item[];
  decals?: DecalItem[];
  water?: Water | null;
  light: Light;
  dome?: Dome;
  bg?: number[];
  hot?: number[][];
  /** Centre and half-width of what the sun's shadow covers. */
  center: Vec;
  ext: number;
  time: number;
  exp: number;
  bloom?: number;
  bloomTh?: number;
  dof?: number;
  vig?: number;
  sat?: number;
  em?: number;
  aoR?: number;
  dim?: number;
  /** x, y, r of the lit discs while dimmed, in pixels of the picture, y up. */
  spots?: number[][];
}
export interface Cam {
  eye: Vec;
  at: Vec;
  fov: number;
  /** Moves the picture inside the frame (fractions of half its size), so the board can sit beside the panels. */
  shift?: number[];
  near?: number;
  far?: number;
  up?: Vec;
}
export interface Quality {
  shadow: number;
  taps: 4 | 8 | 16;
  /** Ambient occlusion samples; 0 turns it off. */
  ao: 0 | 10 | 20;
  dof: 0 | 20 | 40;
  bloom: boolean;
}

interface Program {
  p: WebGLProgram;
  u: Record<string, [WebGLUniformLocation, number]>;
}
interface Target {
  t: WebGLTexture;
  f: WebGLFramebuffer;
  r: WebGLRenderbuffer | null;
  w: number;
  h: number;
}
type Uniform = number | number[] | Float32Array | WebGLTexture | null;
/** Everything whose size follows the picture. The dice tray has a set of its own. */
interface Frame {
  w: number;
  h: number;
  g: Target;
  solid: Target;
  c: Target;
  out: Target;
  a: Target;
  b: Target;
  d: Target[];
  u: Target[];
  /** The sun's shadow map, and how many pixels it is across. */
  sm: WebGLTexture;
  smF: WebGLFramebuffer;
  smN: number;
  solidKey: string;
  shadowKey: string;
}

const LINEAR = 0x2601,
  NEAREST = 0x2600;

export class Renderer {
  readonly g: WebGL2RenderingContext;
  private pr: Record<string, Program> = {};
  private q: Quality;
  private empty: WebGLVertexArrayObject;
  private white: WebGLTexture;
  private none: WebGLTexture;
  private sea: WebGLVertexArrayObject;
  private seaN: number;
  private frames = new Map<string, Frame>();
  private cur!: Program;
  private unit = 0;
  private aniso: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null;
  /** View-projection of the last main picture, for projecting points to the screen. */
  vp: Mat = M.id();

  constructor(
    readonly canvas: HTMLCanvasElement,
    quality: Quality,
    { keep = false, sea = 90 } = {},
  ) {
    const g = canvas.getContext('webgl2', {
      antialias: false,
      alpha: keep,
      premultipliedAlpha: true,
      preserveDrawingBuffer: keep,
      powerPreference: 'high-performance',
    });
    if (!g) throw new Error('no webgl2');
    this.g = g;
    if (!g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets');
    this.aniso = g.getExtension('EXT_texture_filter_anisotropic');
    this.empty = g.createVertexArray()!;
    this.white = this.tex(1, 1, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, NEAREST, new Uint8Array([255, 255, 255, 255]));
    this.none = this.tex(1, 1, g.RG16F, g.RG, g.FLOAT, NEAREST, new Float32Array([4, 4]));
    // The sea: a grid that is finest under the board, where the waves are seen up close.
    const w: number[] = [];
    const N = 60;
    const f = (k: number) => {
      const t = (k / N) * 2 - 1;
      return Math.sign(t) * t * t * sea;
    };
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const [a, b, c, d] = [f(i), f(i + 1), f(j), f(j + 1)];
        w.push(a, c, a, d, b, c, b, c, a, d, b, d);
      }
    this.sea = g.createVertexArray()!;
    g.bindVertexArray(this.sea);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(w), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindVertexArray(null);
    this.seaN = w.length / 2;
    this.q = quality;
    this.setQuality(quality);
  }

  setQuality(q: Quality) {
    const defs = `\n#define TAPS ${q.taps}\n#define AOS ${q.ao || 10}\n#define DOFS ${q.dof || 20}\n`;
    const old = this.q,
      first = !this.pr.solid;
    this.q = q;
    if (first || old.taps !== q.taps || old.ao !== q.ao || old.dof !== q.dof) {
      for (const p of Object.values(this.pr)) this.g.deleteProgram(p.p);
      const P = (v: string, f: string) => this.program(v, f.replace('\n', defs));
      this.pr = {
        depth: P(GL.VS_DEPTH, GL.FS_DEPTH),
        gbuf: P(GL.VS_SOLID, GL.FS_GBUF),
        ao: P(GL.VS_FULL, GL.FS_AO),
        aoBlur: P(GL.VS_FULL, GL.FS_AOBLUR),
        solid: P(GL.VS_SOLID, GL.FS_SOLID),
        water: P(GL.VS_WATER, GL.FS_WATER),
        sky: P(GL.VS_FULL, GL.FS_SKY),
        decal: P(GL.VS_DECAL, GL.FS_DECAL),
        down: P(GL.VS_FULL, GL.FS_DOWN),
        up: P(GL.VS_FULL, GL.FS_UP),
        comp: P(GL.VS_FULL, GL.FS_COMP),
        aa: P(GL.VS_FULL, GL.FS_AA),
        copy: P(GL.VS_FULL, GL.FS_COPY),
      };
    }
    for (const f of this.frames.values()) f.solidKey = f.shadowKey = '';
  }

  /** Frees the GPU memory at once instead of whenever the page lets go of the canvas. */
  dispose() {
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // ------------------------------------------------------------------ resources

  private program(vs: string, fs: string): Program {
    const g = this.g,
      p = g.createProgram()!;
    for (const [type, src] of [
      [g.VERTEX_SHADER, vs],
      [g.FRAGMENT_SHADER, fs],
    ] as [number, string][]) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      g.attachShader(p, s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(s) ?? 'shader');
      g.deleteShader(s);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS) && !g.isContextLost()) throw new Error(g.getProgramInfoLog(p) ?? 'program');
    const u: Program['u'] = {};
    const n = (g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number) || 0;
    for (let i = 0; i < n; i++) {
      const a = g.getActiveUniform(p, i)!;
      u[a.name.replace('[0]', '')] = [g.getUniformLocation(p, a.name)!, a.type];
    }
    return { p, u };
  }

  tex(w: number, h: number, inner: number, fmt: number, type: number, filter: number, data: ArrayBufferView | null = null): WebGLTexture {
    const g = this.g,
      x = g.createTexture()!;
    g.bindTexture(g.TEXTURE_2D, x);
    g.texImage2D(g.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, filter);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, filter);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return x;
  }

  private target(w: number, h: number, depth = false, half = true): Target {
    const g = this.g;
    const t = half ? this.tex(w, h, g.RGBA16F, g.RGBA, g.HALF_FLOAT, LINEAR) : this.tex(w, h, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, LINEAR);
    const f = g.createFramebuffer()!;
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    let r: WebGLRenderbuffer | null = null;
    if (depth) {
      r = g.createRenderbuffer();
      g.bindRenderbuffer(g.RENDERBUFFER, r);
      g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h);
      g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, r);
    }
    return { t, f, r, w, h };
  }

  private frame(name: string, w: number, h: number): Frame {
    const g = this.g,
      old = this.frames.get(name),
      smN = name === 'main' ? Math.min(this.q.shadow, g.getParameter(g.MAX_TEXTURE_SIZE) as number) : 1024;
    if (old && old.w === w && old.h === h && old.smN === smN) return old;
    if (old) {
      g.deleteTexture(old.sm);
      g.deleteFramebuffer(old.smF);
      for (const t of [old.g, old.solid, old.c, old.out, old.a, old.b, ...old.d, ...old.u]) {
        g.deleteTexture(t.t);
        g.deleteFramebuffer(t.f);
        g.deleteRenderbuffer(t.r);
      }
    }
    const T = (k: number, depth = false, half = true) => this.target(Math.max(1, w >> k), Math.max(1, h >> k), depth, half);
    const sm = this.tex(smN, smN, g.DEPTH_COMPONENT32F, g.DEPTH_COMPONENT, g.FLOAT, LINEAR),
      smF = g.createFramebuffer()!;
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
    g.bindFramebuffer(g.FRAMEBUFFER, smF);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, sm, 0);
    const f: Frame = {
      w,
      h,
      sm,
      smF,
      smN,
      g: T(0, true),
      solid: T(0, true),
      c: T(0, true),
      out: T(0, false, false),
      a: T(1),
      b: T(1),
      d: [T(2), T(3), T(4), T(5)],
      u: [T(3), T(4), T(5)],
      solidKey: '',
      shadowKey: '',
    };
    this.frames.set(name, f);
    return f;
  }

  /** Sizes the canvas in device pixels. */
  size(w: number, h: number) {
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  mesh(geo: Geo): Mesh {
    const g = this.g,
      v = g.createVertexArray()!,
      a = g.createBuffer()!,
      e = g.createBuffer()!;
    g.bindVertexArray(v);
    g.bindBuffer(g.ARRAY_BUFFER, a);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(geo.v), g.STATIC_DRAW);
    for (const [loc, size, at] of [
      [0, 3, 0],
      [1, 3, 12],
      [2, 3, 24],
      [3, 4, 36],
    ]) {
      g.enableVertexAttribArray(loc);
      g.vertexAttribPointer(loc, size, g.FLOAT, false, STRIDE * 4, at);
    }
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, e);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(geo.i), g.STATIC_DRAW);
    g.bindVertexArray(null);
    return { v, n: geo.i.length, bufs: [a, e] };
  }

  free(m: Mesh | Decal) {
    this.g.deleteVertexArray(m.v);
    m.bufs.forEach((b) => this.g.deleteBuffer(b));
    if ('x' in m) this.g.deleteTexture(m.x);
  }

  /** A picture as a card in the world: upright in x,y or lying flat in x,z. */
  decal(pic: HTMLCanvasElement, w: number, h: number, flat = false): Decal {
    const g = this.g,
      x = g.createTexture()!;
    g.bindTexture(g.TEXTURE_2D, x);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, pic);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const a = w / 2,
      b = h / 2;
    const at = (x0: number, y0: number, u: number, v: number) => (flat ? [x0, 0, -y0, u, v] : [x0, y0, 0, u, v]);
    const quad = [at(-a, -b, 0, 0), at(a, -b, 1, 0), at(-a, b, 0, 1), at(a, -b, 1, 0), at(a, b, 1, 1), at(-a, b, 0, 1)].flat();
    const v = g.createVertexArray()!,
      buf = g.createBuffer()!;
    g.bindVertexArray(v);
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(quad), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 3, g.FLOAT, false, 20, 0);
    g.enableVertexAttribArray(1);
    g.vertexAttribPointer(1, 2, g.FLOAT, false, 20, 12);
    g.bindVertexArray(null);
    return { v, x, bufs: [buf] };
  }

  // ------------------------------------------------------------------ drawing

  private use(name: string, u: Record<string, Uniform>) {
    this.cur = this.pr[name];
    this.g.useProgram(this.cur.p);
    this.unit = 0;
    this.set(u);
  }

  private set(u: Record<string, Uniform>) {
    const g = this.g;
    for (const k in u) {
      const at = this.cur.u[k];
      if (!at) continue;
      const [l, type] = at,
        v = u[k];
      if (type === g.FLOAT) g.uniform1f(l, v as number);
      else if (type === g.INT) g.uniform1i(l, v as number);
      else if (type === g.FLOAT_VEC2) g.uniform2fv(l, v as number[]);
      else if (type === g.FLOAT_VEC3) g.uniform3fv(l, v as number[]);
      else if (type === g.FLOAT_VEC4) g.uniform4fv(l, v as number[]);
      else if (type === g.FLOAT_MAT4) g.uniformMatrix4fv(l, false, v as number[]);
      else {
        g.activeTexture(g.TEXTURE0 + this.unit);
        g.bindTexture(g.TEXTURE_2D, v as WebGLTexture);
        g.uniform1i(l, this.unit++);
      }
    }
  }

  private bind(t: Target | null) {
    const g = this.g;
    g.bindFramebuffer(g.FRAMEBUFFER, t ? t.f : null);
    g.viewport(0, 0, t ? t.w : this.canvas.width, t ? t.h : this.canvas.height);
  }

  private full(t: Target | null, name: string, u: Record<string, Uniform>) {
    this.bind(t);
    this.quad(name, u);
  }
  private quad(name: string, u: Record<string, Uniform>) {
    this.use(name, u);
    this.g.bindVertexArray(this.empty);
    this.g.drawArrays(this.g.TRIANGLES, 0, 3);
  }

  private draw(m: Mesh) {
    this.g.bindVertexArray(m.v);
    this.g.drawElements(this.g.TRIANGLES, m.n, this.g.UNSIGNED_INT, 0);
  }

  /** Draws a scene of w x h pixels into the frame called name; show() puts it on the screen. */
  render(name: string, w: number, h: number, sc: Scene, cam: Cam) {
    const g = this.g,
      I = M.id(),
      F = this.frame(name, w, h),
      asp = w / h,
      up = cam.up ?? [0, 1, 0],
      shift = cam.shift ?? [0, 0];
    const pj = M.persp(cam.fov, asp, cam.near ?? 0.5, cam.far ?? 140);
    pj[8] += shift[0];
    pj[9] += shift[1];
    const VP = M.mul(pj, M.look(cam.eye, cam.at, up));
    if (name === 'main') this.vp = VP;
    const fwd = norm(sub(cam.at, cam.eye)),
      rt = norm(cross(fwd, up)),
      upv = cross(rt, fwd),
      tan = [Math.tan(cam.fov / 2) * asp, Math.tan(cam.fov / 2)];
    const L = sc.light,
      c0 = sc.center,
      S = sc.ext,
      sun = norm(L.dir);
    const LVP = M.mul(M.ortho(-S, S, -S, S, 1, 45), M.look([c0[0] + sun[0] * 20, c0[1] + sun[1] * 20, c0[2] + sun[2] * 20], c0, [0, 1, 0]));
    const camKey = VP.map((x) => x.toFixed(5)).join();
    const shadowKey = `${sc.key}|${sun.map((x) => x.toFixed(4)).join()}|${S}`;
    const bg = sc.bg ?? [0, 0, 0, 0],
      keep = bg[3] < 1;

    g.disable(g.BLEND);
    g.depthMask(true);
    g.enable(g.DEPTH_TEST);
    g.enable(g.CULL_FACE);
    g.cullFace(g.BACK);

    // 1. The sun's shadow map: redrawn when a piece moves or the sun turns with the camera.
    if (F.shadowKey !== shadowKey) {
      F.shadowKey = shadowKey;
      F.solidKey = '';
      g.bindFramebuffer(g.FRAMEBUFFER, F.smF);
      g.viewport(0, 0, F.smN, F.smN);
      g.clear(g.DEPTH_BUFFER_BIT);
      g.enable(g.POLYGON_OFFSET_FILL);
      g.polygonOffset(1.5, 3);
      this.use('depth', { uVP: LVP });
      for (const it of sc.solids)
        if (!it.noShadow) {
          this.set({ uModel: it.model ?? I });
          this.draw(it.mesh);
        }
      g.disable(g.POLYGON_OFFSET_FILL);
    }

    const hot = new Float32Array(96),
      hots = (sc.hot ?? []).slice(0, 24);
    hots.forEach((x, i) => hot.set(x, i * 4));
    const com: Record<string, Uniform> = {
      uVP: VP,
      uCam: cam.eye,
      uSun: sun,
      uSunC: L.sun,
      uSky: L.sky,
      uGnd: L.gnd,
      uFogC: L.fog,
      uFog: L.fogD,
      uLVP: LVP,
      uSoft: L.soft / S / 2,
      uRes: [w, h],
      uSM: F.sm,
    };
    const lit = (it: Item) => {
      this.set({ uModel: it.model ?? I, uTint: it.tint ?? 0, uTintC: it.tintC ?? [1, 1, 1], uGlow: it.glow ?? 0, uAlpha: it.alpha ?? 1 });
      this.draw(it.mesh);
    };
    const solidU = { ...com, uHot: hot, uHotN: hots.length, uEm: sc.em ?? 3.2 };

    // 2. The solids: kept from the last frame unless the scene or the camera changed.
    const solidKey = `${camKey}|${hots.join()}`;
    if (F.solidKey !== solidKey) {
      F.solidKey = solidKey;
      this.bind(F.g);
      g.clearColor(0, 0, 0, 0);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      this.use('gbuf', { uVP: VP, uCam: cam.eye, uFwd: fwd });
      for (const it of sc.solids) {
        this.set({ uModel: it.model ?? I });
        this.draw(it.mesh);
      }
      g.disable(g.DEPTH_TEST);
      g.disable(g.CULL_FACE);
      if (this.q.ao) {
        this.full(F.a, 'ao', { uG: F.g.t, uVP: VP, uCam: cam.eye, uFwd: fwd, uRt: rt, uUp: upv, uTan: tan, uShift: shift, uRad: sc.aoR ?? 0.22 });
        this.full(F.b, 'aoBlur', { uA: F.a.t, uG: F.g.t, uDir: [1 / F.a.w, 0] });
        this.full(F.a, 'aoBlur', { uA: F.b.t, uG: F.g.t, uDir: [0, 1 / F.a.h] });
      }
      this.bind(F.solid);
      g.clearColor(bg[0], bg[1], bg[2], bg[3]);
      g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
      if (sc.dome)
        this.quad('sky', {
          uFwd: fwd,
          uRt: rt,
          uUp: upv,
          uTan: tan,
          uShift: shift,
          uSun: sun,
          uH: sc.dome.h,
          uMd: sc.dome.m,
          uZ: sc.dome.z,
          uGl: sc.dome.g,
          uT: 0,
        });
      g.enable(g.DEPTH_TEST);
      g.enable(g.CULL_FACE);
      this.use('solid', { ...solidU, uAO: this.q.ao ? F.a.t : this.white });
      for (const it of sc.solids) lit(it);
    }
    g.bindFramebuffer(g.READ_FRAMEBUFFER, F.solid.f);
    g.bindFramebuffer(g.DRAW_FRAMEBUFFER, F.c.f);
    g.blitFramebuffer(0, 0, w, h, 0, 0, w, h, g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT, NEAREST);
    this.bind(F.c);
    g.enable(g.DEPTH_TEST);
    g.enable(g.CULL_FACE);

    // 3. What moves on its own, the water, then everything see-through.
    if (sc.movers?.length) {
      this.use('solid', { ...solidU, uAO: this.white });
      for (const it of sc.movers) lit(it);
    }
    g.disable(g.CULL_FACE);
    if (sc.water) {
      const wt = sc.water;
      this.use('water', {
        ...com,
        uY: wt.y,
        uCtr: [c0[0], c0[2]],
        uSDF: wt.sdf ?? this.none,
        uBox: wt.box,
        uT: sc.time,
        uDeep: wt.deep,
        uMid: wt.mid,
        uShal: wt.shal,
        uGrid: wt.grid ?? 0,
      });
      g.bindVertexArray(this.sea);
      g.drawArrays(g.TRIANGLES, 0, this.seaN);
    }
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.depthMask(false);
    if (sc.decals?.length) {
      this.use('decal', com);
      const unit = this.unit;
      for (const d of sc.decals) {
        this.unit = unit;
        if (d.over) g.disable(g.DEPTH_TEST);
        this.set({ uModel: d.model, uLit: d.lit ?? 0, uOp: d.op ?? 1, uTex: d.d.x });
        g.bindVertexArray(d.d.v);
        g.drawArrays(g.TRIANGLES, 0, 6);
        if (d.over) g.enable(g.DEPTH_TEST);
      }
    }
    if (sc.ghosts?.length) {
      g.enable(g.CULL_FACE);
      g.depthMask(true);
      this.use('solid', { ...solidU, uAO: this.white });
      for (const it of sc.ghosts) lit(it);
      g.disable(g.CULL_FACE);
    }
    g.depthMask(true);
    g.disable(g.BLEND);
    g.disable(g.DEPTH_TEST);

    // 4. Bloom, blur, tone.
    const bloom = this.q.bloom ? (sc.bloom ?? 0) : 0;
    if (bloom) {
      this.full(F.d[0], 'down', { uA: F.c.t, uPx: [2 / w, 2 / h], uTh: sc.bloomTh ?? 1.05 });
      for (let i = 1; i < 4; i++) this.full(F.d[i], 'down', { uA: F.d[i - 1].t, uPx: [1 / F.d[i - 1].w, 1 / F.d[i - 1].h], uTh: 0 });
      for (let i = 0; i < 3; i++) this.full(F.u[i], 'up', { uA: F.d[i + 1].t, uPx: [1 / F.d[i + 1].w, 1 / F.d[i + 1].h] });
    }
    const spots = new Float32Array(48),
      sp = (sc.spots ?? []).slice(0, 16);
    sp.forEach((x, i) => spots.set(x, i * 3));
    this.full(F.out, 'comp', {
      uA: F.c.t,
      uB1: bloom ? F.u[0].t : this.white,
      uB2: bloom ? F.u[1].t : this.white,
      uB3: bloom ? F.u[2].t : this.white,
      uG: F.g.t,
      uPx: [1 / w, 1 / h],
      uBloom: bloom,
      uDof: this.q.dof ? ((sc.dof ?? 0) * h) / 900 : 0,
      uFocus: Math.hypot(...sub(cam.at, cam.eye)),
      uExp: sc.exp,
      uVig: sc.vig ?? 0,
      uKeep: keep ? 1 : 0,
      uSat: sc.sat ?? 1.06,
      uDim: sc.dim ?? 0,
      uSpot: spots,
      uSpotN: sp.length,
    });
  }

  /** Puts a rendered frame on the canvas: the whole of it, or a rectangle (left, bottom, width, height) laid over the rest. */
  show(name: string, rect?: number[], opacity = 1) {
    const F = this.frames.get(name),
      g = this.g;
    if (!F) return;
    if (!rect) {
      this.full(null, 'aa', { uA: F.out.t, uPx: [1 / F.w, 1 / F.h] });
      return;
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(rect[0], rect[1], rect[2], rect[3]);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    this.quad('copy', { uA: F.out.t, uOp: opacity });
    g.disable(g.BLEND);
  }

  /** Screen position of a world point as fractions of the main picture, y down; z is the distance from the eye. */
  project(p: Vec): [number, number, number] {
    const q = M.pt(this.vp, p);
    return [(q[0] / q[3]) * 0.5 + 0.5, 0.5 - (q[1] / q[3]) * 0.5, q[3]];
  }
}
