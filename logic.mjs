import fs from 'node:fs'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
const nop = () => {},
  gradient = () => ({ addColorStop: nop })
const ctx = {
  beginPath: nop,
  lineTo: nop,
  moveTo: nop,
  fill: nop,
  fillRect: nop,
  fillText: nop,
  createLinearGradient: gradient,
  createRadialGradient: gradient,
}
const cmd = { focus: nop },
  entry = { value: '' },
  ui = {
    children: [],
    style: {},
    querySelector(s) {
      if (s === '#cmd' && ui.innerHTML.includes('id="cmd"')) return cmd
      if (s === '#history' || s === '.console') return {}
      if (s.includes('.order') && entry.value) return entry
    },
  }
const doc = {
  body: { prepend: nop, classList: { toggle: nop } },
  createElement: () => ({ getContext: () => ctx }),
  querySelector: () => ui,
  getElementById: nop,
  addEventListener: nop,
}
Object.assign(globalThis, {
  window: {},
  innerWidth: 1200,
  innerHeight: 760,
  devicePixelRatio: 1,
  document: doc,
  addEventListener: nop,
  location: { search: '' },
  requestAnimationFrame: nop,
  localStorage: { getItem: () => null, setItem: nop },
  assert,
  entry,
  cmd,
})
class MockRenderer {
  domElement = {}
  capabilities = { getMaxAnisotropy: () => 4 }
  getContext() {
    return { getExtension: nop, flush: nop, fenceSync: nop }
  }
  setPixelRatio() {}
  setSize() {}
  render(scene, camera) {
    camera.updateMatrixWorld()
    assert.ok(scene.children.some((m) => m.isInstancedMesh && m.count === 3))
  }
}
globalThis.MockRenderer = MockRenderer
const code =
  fs.readFileSync('main.js', 'utf8') +
  `
action('start')
function arrive(i){
 let n=0
 while(trip){
 tick(1/30)
 assert.ok(++n<500)
 assert.ok(Math.abs(pos.z)>4.8||Math.abs(pos.x-4.5*lane(pos.x))<.91)
 }
 assert.equal(rack,i)
 assert.equal(mode,'rack')
 world.draw(pos,i,2)
 assert.equal(pick(),i)
}
for(let i=0;i<72;i++){
 action('map');assert.equal(ui.innerHTML.match(/data-a="go[0-9]+"/g).length,72)
 action('go'+i);arrive(i);action('back')
}
for(let run=0;run<2;run++){
 if(run)action('new')
 for(let c of cases){
 action('navigate');arrive(c.rack)
 if(c.linux){
 for(const step of c.steps){cmd.value=step[1];action('send')}
 }else{
 for(let n of c.need)action('read'+n)
 action('part'+c.part)
 const o=workOrder(c.id,c,run)
 for(let j=1;j<=c.actions.length;j++){
 if(j!==o.step)action('act0')
 else{entry.value=String(o.correct??(run?7:5));action('apply');entry.value=''}
 }
 }
 assert.equal(mode,'report',c.title)
 assert.equal(game.history.at(-1).score,100)
 action('next')
 }
 assert.equal(mode,'summary')
 assert.equal(game.history.length,9)
}
console.log('Passed 72 rack routes, map, picking, scene geometry, 2 full shifts with 900 points each')
`
const result = await build({
  stdin: { contents: code, resolveDir: process.cwd() },
  bundle: true,
  write: false,
  plugins: [
    {
      name: 'mock',
      setup(b) {
        b.onLoad({ filter: /room\.js$/ }, () => ({
          contents: fs
            .readFileSync('room.js', 'utf8')
            .replace('new T.WebGLRenderer', 'new MockRenderer'),
        }))
      },
    },
  ],
})
new Function(result.outputFiles[0].text)()
