// Rendu de l'éditeur de photo en WebGL : géométrie (recadrage, quarts de tour, miroir, redressement)
// et réglages appliqués en une seule passe sur le GPU. Même code pour l'aperçu (à la taille de
// l'écran) et pour l'image enregistrée (à la taille réelle) : le résultat est identique, et
// l'aperçu reste fluide sur mobile.
import {
  coverScale,
  frameSize,
  FULL_CROP,
  NEUTRAL_PARAMS,
  type ICropRect,
  type IPhotoEditSettings,
  type IRenderParams
} from './photoEditTypes'

const VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  // Haut de l'image = haut du canvas.
  v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_texel;
uniform vec4 u_crop;
uniform vec2 u_frame;
uniform float u_angle;
uniform float u_scale;
uniform float u_rot;
uniform vec2 u_flip;
uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_temperature;
uniform float u_sharpness;
uniform float u_vignette;
uniform float u_grayscale;
uniform float u_sepia;
uniform float u_fade;

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Pixel de sortie -> position dans l'image source.
vec2 toSource(vec2 uv) {
  vec2 f = u_crop.xy + uv * u_crop.zw;
  vec2 p = (f - 0.5) * u_frame;
  float c = cos(u_angle);
  float s = sin(u_angle);
  vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y) / u_scale;
  vec2 o = q / u_frame + 0.5;
  if (u_flip.x > 0.5) o.x = 1.0 - o.x;
  if (u_flip.y > 0.5) o.y = 1.0 - o.y;
  if (u_rot < 0.5) return o;
  if (u_rot < 1.5) return vec2(o.y, 1.0 - o.x);
  if (u_rot < 2.5) return vec2(1.0 - o.x, 1.0 - o.y);
  return vec2(1.0 - o.y, o.x);
}

void main() {
  vec2 src = clamp(toSource(v_uv), 0.0, 1.0);
  vec3 c = texture2D(u_tex, src).rgb;

  // Netteté : masque flou (différence avec la moyenne des 4 voisins).
  if (u_sharpness > 0.0) {
    vec3 blur = (texture2D(u_tex, src + vec2(u_texel.x, 0.0)).rgb + texture2D(u_tex, src - vec2(u_texel.x, 0.0)).rgb
      + texture2D(u_tex, src + vec2(0.0, u_texel.y)).rgb + texture2D(u_tex, src - vec2(0.0, u_texel.y)).rgb) * 0.25;
    c = clamp(c + (c - blur) * u_sharpness * 2.0, 0.0, 1.0);
  }

  // Exposition : en lumière linéaire (approchée), comme un vrai temps de pose.
  c = pow(c, vec3(2.2)) * exp2(u_exposure * 1.5);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));

  // Luminosité : courbe gamma (éclaircit les tons moyens sans brûler les blancs).
  c = pow(c, vec3(exp2(-u_brightness * 0.8)));

  // Hautes lumières / ombres : seulement sur les zones claires / sombres.
  float L = luma(c);
  c += u_highlights * 0.3 * smoothstep(0.45, 1.0, L);
  c += u_shadows * 0.3 * (1.0 - smoothstep(0.0, 0.55, L));

  // Contraste autour du gris moyen.
  float k = u_contrast >= 0.0 ? 1.0 + u_contrast : 1.0 + u_contrast * 0.7;
  c = (c - 0.5) * k + 0.5;

  // Température : plus chaud (orangé) ou plus froid (bleuté).
  c += vec3(0.08, 0.015, -0.08) * u_temperature;

  // Saturation.
  float g = luma(c);
  c = mix(vec3(g), c, 1.0 + u_saturation);

  // Vibrance : surtout les couleurs encore ternes.
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  g = luma(c);
  c = mix(vec3(g), c, 1.0 + u_vibrance * (1.0 - clamp(sat, 0.0, 1.0)) * 1.2);

  // Filtres : noir et blanc, sépia, délavé (noirs relevés).
  g = luma(c);
  c = mix(c, vec3(g), u_grayscale);
  vec3 sepia = vec3(dot(c, vec3(0.393, 0.769, 0.189)), dot(c, vec3(0.349, 0.686, 0.168)), dot(c, vec3(0.272, 0.534, 0.131)));
  c = mix(c, sepia, u_sepia);
  c = c * (1.0 - u_fade * 0.18) + u_fade * 0.1;

  // Vignettage : assombrit (> 0) ou éclaircit (< 0) les bords de l'image finale.
  float m = smoothstep(0.35, 1.05, length(v_uv - 0.5) * 1.4142);
  if (u_vignette >= 0.0) c *= 1.0 - u_vignette * m * 0.65;
  else c = mix(c, vec3(1.0), -u_vignette * m * 0.5);

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`

const PARAM_UNIFORMS: (keyof IRenderParams)[] = [
  'exposure',
  'brightness',
  'contrast',
  'highlights',
  'shadows',
  'saturation',
  'vibrance',
  'temperature',
  'sharpness',
  'vignette',
  'grayscale',
  'sepia',
  'fade'
]

export interface IRenderOptions {
  // Ignore le recadrage (cadre entier, onglet Recadrer).
  fullFrame?: boolean
  // Image d'origine telle quelle (comparaison avant / après).
  original?: boolean
  params: IRenderParams
}

export class PhotoEditRenderer {
  private gl: WebGLRenderingContext
  private program: WebGLProgram
  private texture: WebGLTexture
  private uniforms = new Map<string, WebGLUniformLocation | null>()
  sourceWidth = 0
  sourceHeight = 0

  constructor(readonly canvas: HTMLCanvasElement, options: { preserveDrawingBuffer?: boolean } = {}) {
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: !!options.preserveDrawingBuffer, premultipliedAlpha: false, antialias: false })
    if (!gl) throw new Error('WebGL indisponible')
    this.gl = gl
    this.program = this.createProgram()
    gl.useProgram(this.program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(this.program, 'a_pos')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    this.texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  }

  private compile(type: number, source: string): WebGLShader {
    const gl = this.gl
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader error')
    return shader
  }

  private createProgram(): WebGLProgram {
    const gl = this.gl
    const program = gl.createProgram()!
    gl.attachShader(program, this.compile(gl.VERTEX_SHADER, VERTEX_SHADER))
    gl.attachShader(program, this.compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Program error')
    return program
  }

  private uniform(name: string): WebGLUniformLocation | null {
    if (!this.uniforms.has(name)) this.uniforms.set(name, this.gl.getUniformLocation(this.program, name))
    return this.uniforms.get(name)!
  }

  // Image, ou image d'une vidéo (élément <video>, VideoFrame : dimensions passées à part).
  setSource(image: TexImageSource, width?: number, height?: number) {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    const sized = image as { width?: number; height?: number }
    this.sourceWidth = width ?? sized.width ?? 1
    this.sourceHeight = height ?? sized.height ?? 1
  }

  // Dessine dans le canvas, redimensionné à `width` × `height` pixels.
  render(settings: IPhotoEditSettings, width: number, height: number, options: IRenderOptions) {
    const gl = this.gl
    if (this.canvas.width !== width) this.canvas.width = width
    if (this.canvas.height !== height) this.canvas.height = height
    gl.viewport(0, 0, width, height)

    const original = !!options.original
    const rotation = original ? 0 : settings.rotation
    const angle = original ? 0 : settings.straighten
    const frame = frameSize(this.sourceWidth, this.sourceHeight, rotation)
    const crop: ICropRect = original || options.fullFrame ? FULL_CROP : settings.crop
    const params = original ? NEUTRAL_PARAMS : options.params

    gl.uniform1i(this.uniform('u_tex'), 0)
    gl.uniform2f(this.uniform('u_texel'), 1 / this.sourceWidth, 1 / this.sourceHeight)
    gl.uniform4f(this.uniform('u_crop'), crop.x, crop.y, crop.w, crop.h)
    gl.uniform2f(this.uniform('u_frame'), frame.width, frame.height)
    gl.uniform1f(this.uniform('u_angle'), (angle * Math.PI) / 180)
    gl.uniform1f(this.uniform('u_scale'), coverScale(frame.width, frame.height, angle))
    gl.uniform1f(this.uniform('u_rot'), rotation)
    gl.uniform2f(this.uniform('u_flip'), !original && settings.flipH ? 1 : 0, !original && settings.flipV ? 1 : 0)
    for (const key of PARAM_UNIFORMS) gl.uniform1f(this.uniform(`u_${key}`), params[key])

    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  toBlob(type = 'image/jpeg', quality = 0.95): Promise<Blob> {
    return new Promise((resolve, reject) =>
      this.canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Impossible de générer l'image"))), type, quality)
    )
  }

  dispose() {
    this.gl.deleteTexture(this.texture)
    this.gl.deleteProgram(this.program)
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
