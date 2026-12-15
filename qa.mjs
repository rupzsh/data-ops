import { chromium } from 'playwright'
const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
const page = await browser.newPage({ viewport: { width: 900, height: 620 } })
const errors = []
page.on('pageerror', (e) => console.error(e.stack) || errors.push(e.message))
page.on('console', (m) => console.log(m.text().slice(0, 600)))
await page.goto(
  'file://' + process.cwd() + '/dist/index.html' + (process.argv[2] || ''),
)
async function shot(n) {
  await page.screenshot({ path: n + '.jpg', quality: 92 })
}
import { workOrder } from './orders.js'
import { schedule } from './terminal.js'
import assert from 'node:assert/strict'
const click = async (a) =>
  page
    .locator('[data-a="' + a + '"]')
    .first()
    .evaluate((el) => el.click())
const wait = async (sel) =>
  page.locator(sel).first().waitFor({ timeout: 50000 })
await shot('home')
await click('guide')
await click('close')
await click('start')
await shot('walk')
await click('map')
await shot('map')
await click('go71')
await wait('.console')
assert.match(await page.locator('.console').innerText(), /F-12/)
await click('back')
await click('map')
await click('go0')
await wait('.console')
await click('back')
await click('pause')
await click('close')
for (let run = 0; run < 2; run++) {
  for (let c of schedule(run)) {
    const i = c.id
    if (c.linux) {
      await click('navigate')
      await wait('#cmd')
      if (!run && !c.level) {
        await page.fill('#cmd', '<bad>')
        await page.keyboard.press('Enter')
        await wait('#history')
        await shot('rejected')
      }
      for (let st of c.steps) {
        if (!run) {
          await click('explain')
          await click('fill')
          if (!c.level && st === c.steps[1]) await shot('terminal')
        } else await page.fill('#cmd', st[1])
        await page.keyboard.press('Enter')
      }
      await wait('.report')
      await click('next')
      continue
    }
    await click('navigate')
    await wait('.console')
    await click('part' + c.part)
    await wait('.error')
    for (let n of c.need) await click('read' + n)
    if (!run && !i) {
      await click('part0')
      await click('hint')
      await click('hint')
      await page.reload()
      await click('start')
      await click('navigate')
      await wait('.console')
      await click('log')
      await click('close')
    }
    await click('part' + c.part)
    const order = workOrder(i, c, run)
    for (let j = 1; j <= c.actions.length; j++) {
      if (j !== order.step) {
        if (!run) {
          await click('act1')
          await wait('.error')
        }
        await click('act0')
        continue
      }
      const fill = async (v) => {
        if (order.options) await page.locator('.order input').nth(v).check()
        else
          await page.locator('.order input').evaluate((e, n) => {
            e.value = n
            e.dispatchEvent(new Event('input', { bubbles: true }))
          }, v)
        await click('apply')
      }
      if (!run) {
        await fill(order.options ? (order.correct + 1) % 3 : 0)
        await wait('.error')
        await click('log')
        await click('close')
      }
      await fill(order.correct ?? (run ? 7 : 5))
    }
    await wait('.report')
    if (run)
      assert.equal(
        await page.locator('.score strong').first().innerText(),
        '100',
      )
    console.log(run, c.title, await page.locator('.score').innerText())
    await click('next')
  }
  await wait('[data-a=report8]')
  if (run === 0) {
    await click('restart')
    await click('new')
  }
}
await shot('summary')
assert.deepEqual(errors, [])
console.log('PASS')
await browser.close()
