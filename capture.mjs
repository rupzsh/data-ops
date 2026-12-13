import { chromium } from 'playwright'
import { build } from 'esbuild'
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'

const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
page.on('pageerror', console.error)
await page.setContent('<style>body{margin:0}</style>')
const result = await build({
  stdin: {
    contents: `
import {room} from './room.js'
const r=room();r.resize(1)
window.draw=(pos,t)=>{r.draw(pos,14,t);return r.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]}
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
})
await page.addScriptTag({ content: result.outputFiles[0].text })
async function frame(pos, t) {
  return Buffer.from(
    await page.evaluate(([p, t]) => window.draw(p, t), [pos, t]),
    'base64',
  )
}
const home = { x: 0, y: 1.49, z: 4.64, pitch: -0.106, yaw: 0 }
mkdirSync('checks', { recursive: true })
const cameras = {
  hero: home,
  wide: { ...home, z: 5.55, pitch: -0.04 },
  detail: { ...home, z: 2.625, yaw: -1.48 },
  reverse: { ...home, z: -3.3, yaw: 3.04 },
  motion: { ...home, x: 0.23, z: 0.45, yaw: 0.25 },
}
if (!process.argv.includes('--film'))
  for (const [n, p] of Object.entries(cameras))
    writeFileSync('checks/' + n + '.jpg', await frame(p, 1))
if (process.argv.includes('--film')) {
  mkdirSync('frames', { recursive: true })

  for (let i = 0; i < 360; i++) {
    if (existsSync('frames/' + i + '.jpg')) continue
    let t = i / 60,
      a = i / 359
    let p = {
      x: -0.19 * Math.sin(a * Math.PI),
      y: 1.54 - 0.16 * Math.sin(a * Math.PI),
      z: 4.72 - 6.65 * a,
      pitch: -0.09 - 0.05 * Math.sin(a * Math.PI),
      yaw: 0.08 * Math.sin(a * Math.PI * 2) - 0.32 * a * a,
    }
    let b = await frame(p, t)
    if (i % 60 === 0) {
      console.log(i)
      writeFileSync('checks/move' + i + '.jpg', b)
    }
    writeFileSync('frames/' + i + '.jpg', b)
  }
}
await browser.close()
