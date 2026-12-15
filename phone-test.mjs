import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
mkdirSync('checks', { recursive: true })
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})
const errors = []
for (const [width, height, phone] of [
  [390, 844, true],
  [844, 390, true],
  [1100, 700, false],
]) {
  const p = await browser.newPage({
    viewport: { width, height },
    isMobile: phone,
    hasTouch: phone,
  })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await p.goto(pathToFileURL('dist/index.html').href)
  const ui = p.locator('#ui'),
    tap = async (a) =>
      p
        .locator('[data-a="' + a + '"]')
        .first()
        [phone ? 'tap' : 'click']({ timeout: 7000 })
  const shot = async (name) =>
    p.screenshot({ path: 'checks/' + width + name + '.jpg', quality: 92 })
  await tap('guide')
  if (phone)
    assert.doesNotMatch(await ui.innerText(), /Ctrl|WASD|press E|Mouse-look/i)
  await tap('close')
  await tap('start')
  await p.waitForTimeout(800)
  await shot('walk')
  if (!phone) {
    assert.match(await ui.innerText(), /Ctrl/i)
    assert.equal(await p.locator('#stick').count(), 0)
    await p.close()
    continue
  }
  assert.equal(await p.locator('.dock,.prompt,.touch').count(), 0)
  const stick = p.locator('#stick')
  const box = await stick.boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const session = await p.context().newCDPSession(p)
  const touch = (type, ...touchPoints) =>
    session.send('Input.dispatchTouchEvent', {
      type: 'touch' + type,
      touchPoints,
    })
  const point = (x, y, id = 1) => ({ x, y, id })
  await touch('Start', point(x, y))
  const forward = point(x, y - 48)
  await touch('Move', forward)
  await p.waitForTimeout(850)
  const look = point(width * 0.73, height * 0.55, 2)
  await touch('Start', forward, look)
  await touch('Move', forward, point(look.x - 146, look.y, 2))
  await p.waitForTimeout(390)
  await touch('End', point(look.x - 146, look.y, 2))
  const button = p.locator('#inspect')
  console.log(
    width,
    await button.innerText(),
    await stick.getAttribute('style'),
  )
  assert.match(await stick.getAttribute('style'), /--dy: -/)
  await shot('aim')
  if (width === 390) {
    // Keep the stick held in its neutral position and inspect with a second finger.
    await touch('Move', point(x, y))
    const rect = await button.boundingBox()
    assert.equal(await button.isDisabled(), false)
    const select = point(rect.x + rect.width / 2, rect.y + rect.height / 2, 3)
    await touch('Start', point(x, y), select)
    await touch('End', select)
    await touch('End')
  } else {
    await touch('End')
    await p.waitForTimeout(200)
    assert.equal(
      await stick.evaluate((e) => e.style.getPropertyValue('--dy')),
      '',
    )
    await button.tap({ timeout: 4500 })
  }
  await p.locator('.console').waitFor({ timeout: 12000 })
  console.log(
    'Inspected',
    await p.locator('.console .eyebrow').first().innerText(),
  )
  await tap('back')
  await touch('Start', point(x, y))
  await touch('Move', forward)
  await touch('Cancel')
  assert.equal(
    await stick.evaluate((e) => e.style.getPropertyValue('--dy')),
    '',
  )
  await tap('map')
  await tap('close')
  await tap('hint')
  await tap('close')
  await p.close()
}
await browser.close()
assert.deepEqual(errors, [])
console.log('PASS')
