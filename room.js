import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const nameOf = (i) =>
  'ABCDEF'[Math.floor(i / 12)] + '-' + String((i % 12) + 1).padStart(2, '0')
export const aisle = (i) => Math.floor(i / 24)
export const center = (i) => 4.5 * aisle(i)
export const lane = (x) => Math.min(2, Math.max(0, Math.round(x / 4.5)))
export const zones = ['Storage', 'Compute', 'Exchange']
export function room() {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
  document.body.prepend(renderer.domElement)
  const gl = renderer.getContext(),
    debug = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!debug &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    )
  let fence
  function busy() {
    if (!fence) return false
    if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return true
    gl.deleteSync(fence)
    fence = null
    return false
  }
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(67, 1, 0.025, 40)
  scene.background = new T.Color(0x93bacc)
  scene.fog = new T.FogExp2(0x7098ac, 0.035)
  let seed = 187
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function paint(w, h, fn) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    const rect = (x, y, a, b, col) => {
      g.fillStyle = col
      g.fillRect(x, y, a, b)
    }
    const grad = (x, y, a, b, colors, horiz = false) => {
      let f = g.createLinearGradient(
        x,
        y,
        x + (horiz ? a : 0),
        y + (horiz ? 0 : b),
      )
      colors.forEach((s, i) => f.addColorStop(i / (colors.length - 1), s))
      rect(x, y, a, b, f)
    }
    const txt = (str, x, y, size, col = '#eff6f8') => {
      g.fillStyle = col
      g.font = 'bold ' + size + 'px Arial,sans-serif'
      g.fillText(str, x, y)
    }
    fn(rect, grad, txt, g)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = Math.min(
      software ? 2 : 8,
      renderer.capabilities.getMaxAnisotropy(),
    )
    return t
  }
  const solid = new T.MeshBasicMaterial({ vertexColors: true })
  let groups = new Map(),
    side = 0,
    zc = 0
  function put(geo, x, y, z, col, map) {
    geo.translate(x, y, z)
    if (side) {
      geo.rotateY((-side * Math.PI) / 2)
      geo.translate(side * 1.23, 0, zc)
    }
    if (!map) {
      let arr = [],
        normal = geo.attributes.normal,
        c = new T.Color(col)
      for (let i = 0; i < normal.count; i++) {
        let q =
          0.75 +
          normal.getY(i) * 0.52 +
          normal.getZ(i) * 0.13 -
          normal.getX(i) * 0.06
        arr.push(c.r * q, c.g * q, c.b * q)
      }
      geo.setAttribute('color', new T.Float32BufferAttribute(arr, 3))
    }
    let key = map || solid
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(geo)
  }
  function box(x, y, z, w, h, d, c) {
    put(new T.BoxGeometry(w, h, d), x, y, z, c)
  }
  function plane(x, y, z, w, h, map, rot = 0, rx = 0) {
    put(new T.PlaneGeometry(w, h).rotateX(rx).rotateY(rot), x, y, z, 0, map)
  }
  function cable(points, r, c, n = 10) {
    put(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
        n,
        r,
        6,
      ),
      0,
      0,
      0,
      c,
    )
  }
  const rail = 0x344654,
    steel = 0x94abba,
    black = 0x101925,
    orange = 0xff812e
  const faces = Array.from({ length: 6 }, (_, k) =>
    paint(768, 2048, (r, l, t, g) => {
      r(0, 0, 768, 2048, '#050b10')
      for (let i = 0; i < 20; i++) {
        let y = i * 102 + 3,
          light = (k + i) % 5 === 0,
          net = i === 2 || i === 3 || (k === 4 && i < 9)
        if (i === 9 && k % 2 === 1) continue
        l(
          5,
          y,
          758,
          96,
          light || net
            ? ['#d5e6e9', '#667a86', '#536570', '#24323f']
            : ['#617483', '#293642', '#1d2832', '#101721'],
        )
        for (let a of [10, 725]) {
          l(a, y + 4, 31, 88, ['#16212a', '#61778a', '#182630'], true)
          for (let b of [15, 79]) {
            r(a + 10, y + b, 10, 8, '#05090f')
            r(a + 11, y + b + 2, 7, 2, '#95a3aa')
          }
        }
        if (net) {
          for (let j = 0; j < 24; j++) {
            let x = 56 + j * 27
            r(x, y + 29, 25, 30, '#a7bdc7')
            r(x + 2, y + 32, 21, 24, '#09121c')
            r(x + 6, y + 50, 12, 2, '#bb9651')
            t(j + 1, x + 2, y + 23, 10)
            if (rand() < 0.75)
              r(x + 4, y + 63, 7, 4, rand() < 0.2 ? '#ffa22a' : '#79ffbc')
          }
          t('SWITCH    /    25G   ETHERNET', 55, y + 87, 11)
          continue
        }
        let bays = k === 1 ? 4 : 8
        for (let j = 0; j < bays; j++) {
          let w = 539 / bays,
            x = 56 + j * w
          r(x, y + 9, w - 2, 80, '#070d12')
          l(x + 3, y + 11, w - 8, 74, ['#4a5963', '#192632', '#0c141d'])
          for (let a = 0; a < 5; a++)
            for (let b = 0; b < (w - 22) / 8; b++)
              r(x + 9 + b * 8, y + 20 + a * 9, 5, 6, '#050a0f')
          r(x + 6, y + 69, w - 14, 12, '#425362')
          r(x + 10, y + 72, w - 30, 6, '#121e28')
          r(x + 8, y + 11, 14, 4, rand() < 0.4 ? '#52ffa8' : '#668290')
          if (rand() < 0.18) r(x + w - 20, y + 69, 9, 12, '#289fee')
        }
        r(602, y + 12, 111, 70, '#0b141e')
        for (let a = 0; a < 8; a++) r(612, y + 17 + a * 7, 40, 3, '#34434f')
        r(664, y + 17, 39, 14, light ? '#a9f2ff' : '#2c5267')
        t('RX ' + (k + 1) + '80', 661, y + 52, 10)
        r(668, y + 63, 9, 8, '#50feba')
        r(684, y + 63, 11, 8, '#3882b5')
      }
      l(0, 0, 768, 2048, ['#b3e5ff22', '#00000000', '#00112715', '#010816bd'])
      for (let i = 0; i < 14000; i++)
        r(rand() * 768, rand() * 2048, 2, 2, '#99ccee0c')
    }),
  )
  const tags = zones.map((_, n) =>
    paint(1024, 1536, (r, l, t) => {
      for (let i = 0; i < 24; i++) {
        let x = (i % 4) * 256,
          y = Math.floor(i / 4) * 256
        r(x, y, 256, 256, '#d6e2e7')
        r(x, y, 20, 256, i < 12 ? '#12a1c2' : '#ff9c36')
        t(nameOf(i + n * 24), x + 31, y + 184, 108, '#0a1721')
      }
    }),
  )
  const labels = tags[0]
  const lamps = [],
    dots = [],
    tints = []
  for (let i = 0; i < 24; i++) {
    side = i < 12 ? -1 : 1
    zc = 4.125 - (i % 12) * 0.75
    box(0, 1.16, -0.536, 0.745, 2.24, 1.04, black)
    plane(0, 1.13, 0.004, 0.63, 1.91, faces[Math.floor(rand() * 6)])
    for (let s of [-1, 1]) {
      box(0.341 * s, 1.15, 0.012, 0.052, 2.28, 0.078, 0x202f3b)
      box(0.321 * s, 1.16, 0.052, 0.004, 2.19, 0.006, steel)
      box(0.36 * s, 1.15, 0.053, 0.006, 2.25, 0.008, 0x4b606c)
      box(0.294 * s, 1.26, 0.065, 0.019, 0.29, 0.05, black)
      box(0.295 * s, 1.26, 0.094, 0.009, 0.25, 0.009, rail)
    }
    for (let a = 0; a < 20; a++) {
      let y = 2.085 - a * 0.0955
      if (a % 2 === 0) box(0, y, 0.012, 0.63, 0.007, 0.024, rail)
      for (let j = 0; j < 3; j++) {
        dots.push(side * 1.208, y - 0.051, zc + side * (0.248 + j * 0.013))
        tints.push(
          ...(j === 1
            ? [0.15, 0.7, 1]
            : rand() < 0.08
              ? [1, 0.46, 0.07]
              : [0.18, 1, 0.53]),
        )
      }
    }
    box(0, 0.1, 0.001, 0.726, 0.143, 0.1, 0x152230)
    box(0, 2.18, 0.001, 0.695, 0.175, 0.1, rail)
    box(0, 2.264, 0.052, 0.74, 0.012, 0.015, steel)
    box(0, 2.09, 0.027, 0.66, 0.014, 0.05, 0x0b161e)
    let p = new T.PlaneGeometry(0.27, 0.108),
      uv = p.attributes.uv
    for (let j = 0; j < 4; j++)
      uv.setXY(
        j,
        (uv.getX(j) + (i % 4)) / 4,
        (uv.getY(j) + 5 - Math.floor(i / 4)) / 6,
      )
    put(p, 0, 2.175, 0.052, 0, labels)
    box(-0.235, 2.17, 0.058, 0.089, 0.035, 0.015, 0x071522)
    box(-0.235, 2.17, 0.068, 0.072, 0.019, 0.008, 0x7beaff)
    box(0.237, 2.18, 0.06, 0.084, 0.059, 0.019, black)
    for (let j = 0; j < 3; j++)
      box(0.237, 2.163 + j * 0.015, 0.071, 0.062, 0.004, 0.005, steel)
    if (i % 3 !== 1) {
      let count = 4 + Math.floor(rand() * 6)
      for (let j = 0; j < count; j++) {
        let x = -0.26 + 0.048 * j,
          h = 0.05 + rand() * 0.25
        cable(
          [
            [x, 1.848, 0.014],
            [x, 1.836, 0.086],
            [x + 0.034, 1.79 - h, 0.11],
            [0.267 + j * 0.005, 1.72 - h, 0.085],
            [0.305, 1.92, 0.015],
          ],
          0.0048,
          [0x218dea, 0x125eab, 0x49b5d1, 0xe99425, 0x155487][(j + i) % 5],
        )
        box(x, 1.848, 0.03, 0.018, 0.016, 0.043, steel)
      }
    }
    if (i % 4 === 0 || i % 5 === 2)
      for (let j = 0; j < 5; j++)
        cable(
          [
            [-0.24 + j * 0.024, 2.29, -0.29],
            [-0.24 + j * 0.024, 2.56 + j * 0.021, -0.24],
            [-0.2, 2.68 + j * 0.017, 0.32],
            [0.12, 2.7 + j * 0.02, 0.44],
          ],
          0.009,
          j === 0 ? orange : 0x197ac3,
        )
  }
  side = 0
  const floor = paint(1536, 4096, (r, l, t, g) => {
    l(
      0,
      0,
      1536,
      4096,
      [
        '#152537',
        '#526b80',
        '#96aec0',
        '#bdd2d9',
        '#9fb7c6',
        '#51677c',
        '#172634',
      ],
      true,
    )
    for (let y = 0; y < 4096; y += 205) {
      for (let x = 0; x < 1536; x += 256) {
        r(x, y, 256, 205, 'rgba(20,41,60,' + rand() * 0.08 + ')')
        r(x, y, 256, 2, '#233447b8')
        r(x, y + 2, 256, 1, '#c4e2f19a')
        r(x, y, 2, 205, '#142638aa')
        for (let a of [9, 243])
          for (let b of [9, 193]) r(x + a, y + b, 4, 4, '#2c4554')
        if ((x === 256 || x === 1024) && y % 615 !== 0) {
          r(x + 18, y + 16, 220, 174, '#30485e55')
          for (let a = 0; a < 21; a++)
            for (let b = 0; b < 16; b++)
              r(x + 24 + a * 10, y + 22 + b * 10, 6, 6, '#0d1c2ad9')
        }
      }
    }
    for (let j of [395, 1131]) {
      r(j, 516, 10, 3064, '#eda345')
      for (let a = 0; a < 15; a++) r(j, 518 + a * 205, 10, 3, '#62432c')
    }
    for (let y of [481, 3590]) {
      for (let j = 0; j < 13; j++) {
        let x = 396 + j * 59
        g.fillStyle = '#f1ae4b'
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + 20, y)
        g.lineTo(x + 38, y + 24)
        g.lineTo(x + 18, y + 24)
        g.fill()
      }
    }
    for (let i = 0; i < 30000; i++)
      r(rand() * 1536, rand() * 4096, 2, 2, '#08162b10')
    for (let y = 400; y < 4096; y += 614) {
      let light = g.createRadialGradient(768, y, 2, 768, y, 295)
      light.addColorStop(0, '#e0faff88')
      light.addColorStop(1, '#bbeaff00')
      r(400, y - 300, 740, 600, light)
    }
  })
  plane(0, 0, 0, 4.5, 12, floor, 0, -Math.PI / 2)
  box(0, 3.25, 0, 4.5, 0.06, 12, 0x546877)
  for (let s of [-1, 1]) {
    for (let end of [-1, 1]) {
      box(s * 1.74, 1.14, end * 4.49, 1.04, 2.26, 0.07, 0x172532)
      for (let a of [1.28, 2.19])
        box(s * a, 1.15, end * 4.54, 0.044, 2.18, 0.026, rail)
      for (let a of [0.1, 1.19, 2.19])
        box(s * 1.73, a, end * 4.54, 0.9, 0.029, 0.03, rail)
      for (let a = 0; a < 7; a++)
        box(s * 1.73, 0.32 + a * 0.035, end * 4.54, 0.72, 0.015, 0.011, rail)
      box(s * 1.72, 1.63, end * 4.55, 0.44, 0.18, 0.024, steel)
      box(s * 1.72, 1.69, end * 4.57, 0.42, 0.036, 0.017, orange)
      for (let a = 0; a < 4; a++)
        box(
          s * 1.72,
          1.65 - a * 0.023,
          end * 4.568,
          0.34 - a * 0.02,
          0.01,
          0.015,
          black,
        )
    }
    for (let z = -5.9; z < 6; z += 0.6) {
      box(s * 0.75, 3.185, z, 1.48, 0.04, 0.021, rail)
      box(s * 0.88, 2.57, z, 0.45, 0.028, 0.045, steel)
      if (z < 4.6 && z > -4.6) box(s * 1.11, 2.89, z, 0.02, 0.65, 0.02, steel)
    }
    for (let j = 0; j < 6; j++)
      cable(
        [
          [s * (0.71 + j * 0.06), 2.622, -5.98],
          [s * (0.71 + j * 0.06), 2.622, 0],
          [s * (0.71 + j * 0.06), 2.622, 5.98],
        ],
        0.027,
        j < 2 ? orange : 0x18354b,
      )
    for (let x of [0.646, 1.14]) {
      box(s * x, 2.62, 0, 0.021, 0.121, 12, rail)
      box(s * x, 2.573, 0, 0.028, 0.015, 12, steel)
    }
    for (let x of [0.25, 0.48]) box(s * x, 3.164, 0, 0.031, 0.072, 12, rail)
    box(s * 1.5, 2.88, 0, 0.38, 0.37, 12, 0x577489)
    for (let z = -5.4; z < 6; z += 1.2)
      box(s * 1.5, 2.88, z, 0.4, 0.395, 0.035, steel)
  }
  const walls = zones.map((_, n) =>
    paint(2048, 1408, (r, l, t, g) => {
      l(0, 0, 2048, 1408, ['#536b7c', '#afc2cc', '#849ba8', '#425969'])
      for (let i = 0; i < 2048; i += 256) r(i, 0, 3, 1408, '#344958')
      r(0, 1356, 2048, 52, '#203441')
      r(402, 322, 579, 1086, '#1a2a37')
      l(426, 350, 531, 1052, ['#68899a', '#3d5867', '#293f54'])
      r(484, 441, 167, 492, '#182a35')
      l(494, 453, 147, 469, ['#e5fcff', '#7bafba', '#285467'])
      for (let i = 0; i < 8; i++) r(495, 471 + i * 55, 145, 5, '#456970')
      r(419, 1060, 546, 7, '#ffc250')
      r(853, 887, 60, 139, '#1b2a38')
      r(792, 923, 102, 17, '#ccdce2')
      r(477, 1238, 420, 121, '#435665')
      r(1070, 513, 653, 357, '#122936')
      t('0' + (n + 1), 1103, 792, 315)
      t('AISLE', 1477, 646, 62, '#ffb236')
      t('DATA', 1477, 721, 62)
      t('OPS', 1477, 793, 62)
      r(1096, 925, 115, 151, '#112337')
      r(1108, 939, 89, 41, '#57ffce')
      for (let j = 0; j < 12; j++)
        r(1110 + (j % 3) * 30, 996 + Math.floor(j / 3) * 17, 23, 10, '#8099a1')
      r(542, 205, 307, 82, '#008068')
      t('EXIT   →', 571, 266, 62)
      for (let x of [138, 1810]) {
        r(x, 480, 119, 753, '#243645')
        for (let y = 495; y < 1225; y += 22) r(x + 5, y, 109, 10, '#607989')
      }
    }),
  )
  const wall = walls[0]
  for (const x of [-2.31, 11.31]) {
    let m = new T.Mesh(
      new T.BoxGeometry(0.13, 3.25, 12),
      new T.MeshBasicMaterial({ color: 0x50677a }),
    )
    m.position.set(x, 1.6, 0)
    scene.add(m)
  }
  for (let [n, name] of zones.entries()) {
    const sign = paint(1024, 172, (r, g, t) => {
      r(0, 0, 1024, 172, '#0b1b2a')
      r(0, 0, 270, 172, ['#62d6e9', '#ffab4a', '#6ae3b2'][n])
      t(['A / B', 'C / D', 'E / F'][n], 26, 118, 91, '#0b1b2a')
      t(name.toUpperCase(), 328, 119, 91)
    })
    const material = new T.MeshBasicMaterial({ map: sign })
    for (let end of [-1, 1])
      for (let dir of [-1, 1]) {
        let mesh = new T.Mesh(new T.PlaneGeometry(1.84, 0.31), material)
        mesh.position.set(n * 4.5, 2.54, end * 3.74 + dir * 0.015)
        mesh.rotation.y = dir > 0 ? 0 : Math.PI
        scene.add(mesh)
      }
  }
  for (let s of [-1, 1])
    plane(0, 1.61, s * 6, 4.5, 3.23, wall, s === 1 ? Math.PI : 0)
  for (let z = -5.4; z < 6; z += 1.8) {
    box(0, 3.07, z, 0.446, 0.15, 1.52, black)
    box(0, 3, z, 0.429, 0.033, 1.49, steel)
    for (let s of [-1, 1]) {
      box(s * 0.097, 2.976, z, 0.161, 0.02, 1.4, 0xffffff)
    }
  }
  for (let [mat, parts] of groups) {
    const material =
      mat === solid ? solid : new T.MeshBasicMaterial({ map: mat })
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 site;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsite=position;\n#ifdef USE_INSTANCING\nsite=(instanceMatrix*vec4(position,1.)).xyz;\n#endif',
        )
      shader.fragmentShader =
        'varying vec3 site;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 vec3 P=site;
 float pool=0.5+0.5*cos(P.z*3.49066);
 float mid=4.5*clamp(floor(P.x/4.5+.5),0.,2.);
 float wall=abs(P.x-mid);
 vec3 V=normalize(cameraPosition-P);
 if(P.y<.001){
 float gap=1.23-wall;
 float contact=mix(.11,1.,smoothstep(0.,.39,gap));
 contact=mix(contact,1.,smoothstep(4.45,4.64,abs(P.z)));
 float edge=smoothstep(0.,.34,6.-abs(P.z));
 outgoingLight*=contact*(.54+pool*.35)*mix(.5,1.,edge);
 vec2 reflectPt=P.xz-V.xz*2.98/max(.03,V.y);
 float blur=.035+.028*length(cameraPosition-P);
 float width=1.-smoothstep(.115,.15+blur,abs(reflectPt.x-mid));
 float along=1.-smoothstep(5.8,6.5,abs(reflectPt.y));
 outgoingLight+=vec3(.42,.62,.76)*width*along*(.58+.25*cos(reflectPt.y*3.49));
 }else if(wall>1.02 && abs(P.z)<5.96){
 float edge=pow(1.-abs(V.x),3.);
 outgoingLight*=vec3(.68,.83,.97)*(.55+.57*pool)*(.4+.65*smoothstep(.0,1.9,P.y));
 outgoingLight+=vec3(.045,.122,.195)*edge*(.15+.85*pool);
 }else if(abs(P.z)>5.96){
 outgoingLight*=.55+.78*exp(-wall*wall*.85)*smoothstep(0.,2.7,P.y);
 }else if(P.y>2.95&&wall<.19&&P.y<2.99)outgoingLight=vec3(.88,1.,1.);else outgoingLight*=.44+.6*pool;
 #include <opaque_fragment>`,
        )
    }
    const geo = mergeGeometries(parts)
    if (mat === labels || mat === wall) {
      const maps = mat === labels ? tags : walls
      maps.forEach((map, i) => {
        const m = material.clone()
        m.map = map
        m.onBeforeCompile = material.onBeforeCompile
        const mesh = new T.Mesh(geo, m)
        mesh.position.x = i * 4.5
        scene.add(mesh)
      })
    } else {
      const mesh = new T.InstancedMesh(geo, material, 3)
      for (let n = 0; n < 3; n++)
        mesh.setMatrixAt(n, new T.Matrix4().makeTranslation(n * 4.5, 0, 0))
      scene.add(mesh)
    }
    parts.forEach((g) => g.dispose())
  }
  groups.clear()
  const glow = paint(128, 128, (r, l, t, g) => {
    let f = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    ;['#ffffffff', '#ffffff43', '#ffffff16', '#ffffff05', '#ffffff00'].forEach(
      (v, j) => f.addColorStop(j / 4, v),
    )
    r(0, 0, 128, 128, f)
  })
  function halo(x, y, z, w, h, col, o) {
    let m = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color: col,
        opacity: o,
      }),
    )
    m.scale.set(w, h, 1)
    m.position.set(x, y, z)
    scene.add(m)
    return m
  }
  for (let z = -5.4; z < 6; z += 1.8)
    for (let x of [0, 4.5, 9]) halo(x, 2.93, z, 2.35, 0.88, 0x97e3ff, 0.35)
  for (let i = 0; i < 24; i++) {
    let s = i < 12 ? -1 : 1,
      z = 4.125 - (i % 12) * 0.75
    let a = new T.Mesh(
      new T.BoxGeometry(0.052, 0.036, 0.093),
      new T.MeshBasicMaterial({ color: 0xff8311 }),
    )
    a.position.set(s * 1.139, 2.17, z - s * 0.235)
    scene.add(a)
    lamps.push([
      a,
      halo(s * 1.09, 2.17, z - s * 0.235, 0.95, 0.88, 0xff780a, 1.3),
    ])
  }
  const alarm = new T.Mesh(
    new T.BoxGeometry(0.024, 0.016, 0.062),
    new T.MeshBasicMaterial({ color: 0xff9425 }),
  )
  scene.add(alarm)
  const flare = halo(0, 0, 0, 0.38, 0.33, 0xff6606, 0.92)
  const points = new T.BufferGeometry()
  points.setAttribute('position', new T.Float32BufferAttribute(dots, 3))
  points.setAttribute('color', new T.Float32BufferAttribute(tints, 3))
  const leds = new T.Points(
    points,
    new T.ShaderMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 }, height: { value: 800 } },
      vertexShader: `varying vec3 tint;uniform float time,height;void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
 float id=float(gl_VertexID); float a=fract(sin(id*23.25+floor(time*6.))*1223.);
 tint=color*(a>.82?.13:1.)*min(1.,5./-mv.z);
 gl_PointSize=clamp(.016*height/-mv.z,2.3,42.);}`,
      fragmentShader: `varying vec3 tint; void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(tint,exp(-d*8.)+1.-smoothstep(.08,.16,d));}`,
    }),
  )
  for (let x of [0, 4.5, 9]) {
    let copy = leds.clone()
    copy.position.x = x
    scene.add(copy)
  }
  function resize(scale) {
    renderer.setPixelRatio(scale)
    renderer.setSize(innerWidth, innerHeight)
    leds.material.uniforms.height.value = renderer.domElement.height
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  function draw(pos, target, time, offset = 0, unit = 18) {
    alarm.visible = flare.visible = target >= 0
    if (target >= 0) {
      let s = target % 24 < 12 ? -1 : 1
      alarm.position.set(
        center(target) + s * 1.165,
        0.17 + unit * 0.045,
        4.125 - (target % 12) * 0.75 + s * 0.242,
      )
      flare.position.copy(alarm.position)
      flare.position.x = center(target) + s * 1.12
      flare.material.opacity = 0.92 + 0.47 * Math.sin(time * 5)
    }
    camera.position.set(pos.x, pos.y, pos.z)
    camera.rotation.set(pos.pitch, pos.yaw, 0, 'YXZ')
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * offset,
      0,
      innerWidth,
      innerHeight,
    )
    lamps.forEach(([m, h], i) => {
      m.visible = h.visible = i === target % 24
      if (m.visible) {
        let s = i < 12 ? -1 : 1
        m.position.x = center(target) + s * 1.139
        h.position.x = center(target) + s * 1.09
      }
      h.material.opacity = 1.3 + 0.6 * Math.sin(time * 5)
    })
    leds.material.uniforms.time.value = time
    renderer.render(scene, camera)
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
  }
  return { draw, resize, camera, renderer, busy, software }
}
