import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector4 } from 'three'

export const themes = {
  bot: { body: '#FFFFFF', eye: '#1D8CF8', blush: '#FFB3C0' },
  classic: { body: '#4B86C8', eye: '#FFFFFF', blush: '#FFB3C0' },
} as const
export type Theme = keyof typeof themes

// The mobile studio has no environment texture or shadow passes. Work in
// linear light, with a broad warm softbox, cool bounce and soft grazing rim.
export function createSurface() {
  const uniforms = {
    bodyInk: { value: new Color(themes.bot.body) },
    eyeInk: { value: new Color(themes.bot.eye) },
    pink: { value: new Color(themes.bot.blush) },
    rose: { value: 0 },
    gaze: { value: new Vector2() },
    leftEye: { value: new Vector4() },
    rightEye: { value: new Vector4() },
  }

  const material = new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 rest;
      varying vec3 p;
      varying vec3 n;
      void main() {
        p = rest * 10.;
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 bodyInk, eyeInk, pink;
      uniform float rose;
      uniform vec2 gaze;
      uniform vec4 leftEye, rightEye;
      varying vec3 p;
      varying vec3 n;

      // Closest point on the very same capped circular arc as sculpt.py.
      float stroke(vec2 q, vec4 eye) {
        float c = cos(radians(eye.z)), s = sin(radians(eye.z));
        q = mat2(c, -s, s, c) * q;
        float a = abs(eye.w);
        if (a < .005) {
          q.x -= clamp(q.x, -eye.x, eye.x);
        } else {
          float r = eye.x / a;
          q.y = q.y * sign(eye.w) + r * (1. + cos(a)) * .5;
          float theta = clamp(atan(q.x, q.y), -a, a);
          q -= vec2(sin(theta), cos(theta)) * r;
        }
        return length(q) - eye.y;
      }

      void main() {
        vec3 N = normalize(n);
        float key = dot(N, normalize(vec3(-.54, .84, .61)));
        float bounce = max(0., dot(N, normalize(vec3(.85, .28, .34))));
        float wrap = smoothstep(-.85, 1., key);
        float rim = pow(clamp(1. - N.z, 0., 1.), 2.3);
        vec3 light = vec3(.40,.515,.708) + vec3(.50,.40,.255) * wrap;
        light += vec3(.095,.105,.13) * bounce * bounce;
        light += vec3(.047,.042,.024) * max(N.y, 0.);
        vec3 color = bodyInk * light;
        float satin = pow(max(dot(N, normalize(vec3(-.38,.63,1.))), 0.), 12.);
        color += vec3(.066,.058,.051) * satin;
        float classic = 1. - bodyInk.r;
        color *= vec3(1., 1. + .10 * classic, 1. + .20 * classic);
        vec3 edgeLight = mix(vec3(.89,.963,1.), vec3(.28,.65,1.), classic);
        color = mix(color, edgeLight, rim * (.75 + .12 * N.y));
        color += .055 * vec3(.8,.94,1.) * smoothstep(.73, 1., N.y);


        // Draw on the front surface in unstrained coordinates. There are no
        // decal planes to clip, even when the cloud is folded or seen edge-on.
        if (p.z > 0.) {
          vec2 cheek = (vec2(abs(p.x), p.y) - vec2(9.4, -8.8)) / vec2(4.7, 2.6);
          float fade = max(0., 1. - dot(cheek, cheek));
          color = mix(color, pink * (.78 + .22 * light), rose * fade * fade);

          vec2 face = p.xy - gaze + vec2(0., 2.6);
          vec2 q = vec2(5.33 - abs(face.x), face.y);
          float d = stroke(q, face.x < 0. ? leftEye : rightEye);
          float aa = max(fwidth(d) * .57, .014);
          float edge = exp(-abs(d) * 5.);
          color *= 1. - .105 * exp(-max(0., d) * 1.85);
          vec3 enamel = eyeInk * clamp(.96 + q.y * .022, .8, 1.1);
          enamel += vec3(.035,.055,.066) * edge * smoothstep(-1., 2., q.y);
          enamel += vec3(.002,.036,.044) * smoothstep(-3., 4., q.y);
          color = mix(enamel, color, smoothstep(-aa, aa, d));
        }
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  })
  return { material, uniforms }
}

export function createShadow() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { opacity: { value: 0.3 } },
    vertexShader: /* glsl */ `
      varying vec2 coord;
      void main() {
        coord = (uv - .5) * 2.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float opacity;
      varying vec2 coord;
      void main() {
        float r = dot(coord, coord);
        float fade = exp(-4.9*r) * .86 + exp(-9.*r) * .14;
        gl_FragColor = vec4(.025, .20, .55, opacity * fade);
        #include <colorspace_fragment>
      }
    `,
  })
  const shadow = new Mesh(new PlaneGeometry(7.6, 1.08), material)
  shadow.position.set(0, -2.3, -3)
  return shadow
}
