import { form, workOrder } from './orders'
import { unit } from './components'
import { room, nameOf } from './room'
import { schedule, execute } from './terminal.js'
import { center, lane, aisle, zones } from './room.js'
const ui = document.querySelector('#ui'),
  params = new URLSearchParams(location.search)
const phone = !!window.matchMedia?.(
  '(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 600px)',
).matches
const stick = { id: null, x: 0, z: 0 }
const glyphs = {
  rack: 'M4 3H20V10H4Z M4 14H20V21H4Z M7 6.5H8 M7 17.5H8 M13 6.5H17 M13 17.5H17',
  logo: 'M3 6L12 2 21 6 12 10Z M3 12L12 16 21 12 M3 18L12 22 21 18',
  arrow: 'M3 12H21 M14 5L21 12 14 19',
  close: 'M6 6L18 18 M6 18L18 6',
  book: 'M12 6Q6 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  sound: 'M3 9H7L12 5V19L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19',
  mute: 'M3 9H7L12 5V19L7 15H3Z M16 9L22 15 M22 9L16 15',
  expand: 'M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15',
  pause: 'M8 5V19 M16 5V19',
  map: 'M2 6L8 3 16 6 22 3V18L16 21 8 18 2 21Z M8 3V18 M16 6V21',
  hint: 'M9 21H15 M9 17C9 13 5 13 5 9A7 7 0 1 1 19 9C19 13 15 13 15 17Z',
  check: 'M4 12L10 18 21 6',
  go: 'M3 11L21 3 13 21 11 13Z',
  left: 'M20 12H4M10 6L4 12 10 18',
}
const icon = (id) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  glyphs[id] +
  '"/></svg>'
const btn = (a, label, cls = '', title = '') =>
  '<button data-a="' +
  a +
  '" class="' +
  cls +
  '" ' +
  (title ? 'title="' + title + '" aria-label="' + title + '"' : '') +
  '>' +
  label +
  '</button>'
const ib = (id, title, a = id) => btn(a, icon(id), 'icon', title)
const two = (n) => String(n).padStart(2, '0')
const line = '<div class="rule"></div>'
const row = (a, b, cls = '') =>
  '<div class="between ' + cls + '">' + a + b + '</div>'
const key = (k) => '<kbd>' + k + '</kbd>'
const tag = (t) => '<div class="eyebrow">' + t + '</div>'
let world
try {
  world = room()
} catch (err) {
  ui.innerHTML =
    '<div class="full center"><article><h2>WebGL 2 required</h2><p>Enable hardware acceleration in your browser and reopen Data Ops.</p></article></div>'
  throw err
}
const { camera, renderer } = world,
  canvas = renderer.domElement
const fresh = () => ({
  stage: 0,
  reads: [],
  hints: 0,
  errors: 0,
  secs: 0,
  log: [],
  begun: false,
})
const newGame = (run = 0) => ({ run, history: [], state: fresh() })
let sensitivity = 1,
  looking = false,
  ctrlTap = false,
  softLook = false,
  lockPending = false
let lowPower = world.software,
  game = newGame(),
  sound = true,
  scale = world.software ? 1 : Math.min(devicePixelRatio, 2),
  showFPS = false,
  storage = true
try {
  let saved = JSON.parse(localStorage.getItem('dataOps.singleHall.2'))
  if (saved) {
    sensitivity = saved.sensitivity ?? 1
    game = saved.game
    sound = saved.sound
    scale = saved.scale
    showFPS = saved.showFPS
    lowPower = saved.lowPower ?? lowPower
  }
} catch {
  storage = false
}
function save() {
  try {
    localStorage.setItem(
      'dataOps.singleHall.2',
      JSON.stringify({ game, sound, scale, showFPS, lowPower, sensitivity }),
    )
  } catch {
    storage = false
  }
}
let cases = schedule(game.run)
const cur = () => cases[game.history.length],
  state = () => game.state
let mode = 'home',
  popup = '',
  view = -1,
  hintOpen = false,
  err = '',
  rack = -1,
  trip = null,
  drag = null,
  keys = {},
  elapsed = 0,
  last = 0,
  lastFrame = -1,
  dirty = true,
  offset = 0.14,
  frames = 0,
  ft = 0,
  fps = 0
const home = { x: 0, y: 1.49, z: 4.64, pitch: -0.106, yaw: 0 }
let pos = { ...home }
let currentScale = scale
function resize() {
  currentScale = scale
  world.resize(scale)
  if (mode === 'rack') offset = innerWidth > 780 ? -0.24 : 0
  dirty = true
}
resize()
addEventListener('resize', resize)
let audio, gain
function audioOn() {
  if (!sound || !window.AudioContext) return
  if (audio) {
    audio.resume()
    gain.gain.value = 0.42
    return
  }
  audio = new AudioContext()
  gain = audio.createGain()
  gain.gain.value = 0.42
  gain.connect(audio.destination)
  const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate),
    samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const source = audio.createBufferSource()
  source.buffer = buffer
  source.loop = true
  let filter = audio.createBiquadFilter()
  filter.frequency.value = 650
  let level = audio.createGain()
  level.gain.value = 0.22
  source.connect(filter).connect(level).connect(gain)
  source.start()
  for (let f of [56, 112, 168.6, 339]) {
    let o = audio.createOscillator(),
      v = audio.createGain()
    o.frequency.value = f
    v.gain.value = 0.025
    o.connect(v).connect(gain)
    o.start()
  }
}
function beep(f = 660, d = 0.075, vol = 0.065) {
  if (!audio || !sound) return
  let o = audio.createOscillator(),
    v = audio.createGain()
  o.frequency.value = f
  v.gain.setValueAtTime(vol, audio.currentTime)
  v.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + d)
  o.connect(v).connect(gain)
  o.start()
  o.stop(audio.currentTime + d)
}
const tools = () =>
  '<div class="tools">' +
  ib(sound ? 'sound' : 'mute', sound ? 'Mute audio' : 'Enable audio', 'audio') +
  (document.fullscreenEnabled ? ib('expand', 'Toggle fullscreen') : '') +
  '</div>'
function intro() {
  let count = game.history.length,
    started = state().begun
  return (
    '<div class="full intro"><div class="bar"><div class="brand">' +
    icon('logo') +
    'DATA OPS <small>HALL 01</small></div>' +
    tools() +
    '</div><section class="title">' +
    tag('Data center simulator') +
    '<h1>DATA<br><span>OPS</span></h1><div class="byline">by <a href="https://x.com/rupzsh" target="_blank" rel="noopener noreferrer">@rupzsh</a><a class="follow" href="https://x.com/rupzsh" target="_blank" rel="noopener noreferrer">Follow on X ↗</a></div><p>' +
    (count === 9
      ? 'Shift complete. Review your incident reports.'
      : started
        ? 'Incident ' + two(count + 1) + ' of 09 &nbsp; / &nbsp; ' + cur().title
        : 'Nine incidents. Three aisles. One night shift.') +
    '</p><div class="launch">' +
    btn(
      'start',
      (count === 9
        ? 'Shift report'
        : started
          ? 'Resume shift'
          : 'Start shift') + icon('arrow'),
      'primary',
    ) +
    btn('guide', icon('book') + 'Field guide', 'ghost') +
    '</div></section><footer class="foot"><small><i class="dot"></i>HALL 01 &nbsp; / &nbsp; NIGHT SHIFT</small><div class="row"><small>' +
    (storage ? 'LOCAL SIMULATION' : 'SESSION ONLY') +
    '</small><i class="stripes"></i></div></footer></div>'
  )
}
function phoneControls() {
  return (
    '<div class="phone-controls"><div id="stick" aria-label="Movement joystick"><i></i></div><button id="inspect" disabled>' +
    icon('rack') +
    '<span>Inspect</span></button><div class="quick">' +
    ib('map', 'Map') +
    ib('hint', 'Hint') +
    '</div></div>'
  )
}
function hud() {
  let c = cur()
  return (
    '<div class="full hud' +
    (phone ? ' phone' : '') +
    '"><article class="ticket">' +
    row(
      tag('Incident ' + two(game.history.length + 1) + ' / 09'),
      '<span class="tag">' + c.priority + '</span>',
    ) +
    '<h2>' +
    c.title +
    '</h2><p>' +
    c.brief +
    '</p>' +
    line +
    row(
      '<strong>' + zones[c.level] + ' · ' + nameOf(c.rack) + '</strong>',
      '<small>' + c.system + ' · ' + c.unit + '</small>',
    ) +
    btn(
      'navigate',
      trip
        ? 'Walking to ' + nameOf(c.rack) + '…'
        : icon('go') + 'Go to rack ' + nameOf(c.rack) + icon('arrow'),
      'primary',
    ) +
    '</article><div class="tools right"><div class="mono"><i class="dot"></i>HALL 01 &nbsp; <span id="timer">00:00</span></div>' +
    ib('pause', 'Pause shift') +
    '</div><i class="reticle"></i>' +
    (phone
      ? phoneControls()
      : '<div id="prompt" class="prompt" hidden></div><div class="dock"><span>' +
        key('WASD') +
        ' Move</span><span>' +
        key('Ctrl') +
        ' <b id="lookState">Mouse-look</b></span><span>' +
        key('E') +
        ' Inspect</span>' +
        btn('map', key('M') + 'Map') +
        btn('hint', key('H') + 'Hint') +
        '</div><div class="touch"><i></i><button data-key="w">↑</button><i></i><button data-key="a">←</button><button data-key="s">↓</button><button data-key="d">→</button></div>') +
    '</div>'
  )
}
function consolePanel() {
  let c = cur(),
    s = state(),
    step = s.stage
  let shell = row(
    tag(
      zones[aisle(rack)] +
        ' / ' +
        nameOf(rack) +
        ' &nbsp; / &nbsp; ' +
        (rack === c.rack ? c.unit : 'Inventory'),
    ),
    ib('close', 'Back to aisle', 'back'),
  )
  if (c.rack !== rack)
    return (
      '<article class="console">' +
      shell +
      '<h2>Rack healthy</h2><pre>Inlet  ' +
      (20 + (rack % 4)) +
      ' °C    •    Link up\nPower redundant    •    No active alarms</pre><p>The incident is at rack ' +
      nameOf(c.rack) +
      '. Look for the amber light.</p>' +
      line +
      btn('navigate', 'Go to affected rack ' + icon('arrow'), 'primary') +
      '</article>'
    )
  if (c.linux) {
    const [goal, command, hint] = c.steps[step]
    return (
      '<article class="console linux">' +
      shell +
      '<h2>' +
      c.title +
      '</h2>' +
      tag('Objective ' + (step + 1) + ' / ' + c.steps.length) +
      '<p>' +
      goal +
      '</p><div class="tty"><pre id="history"></pre><div><label for="cmd">ops@' +
      c.system +
      ':~$</label><input id="cmd" spellcheck="false" autocapitalize="off" autocomplete="off" maxlength="120" placeholder="type help"></div></div>' +
      row(
        btn('explain', hintOpen ? 'Hide hint' : 'Hint') + btn('back', 'Exit'),
        btn('send', 'Run ↵', 'primary'),
      ) +
      (hintOpen
        ? '<p>' + hint + '</p>' + btn('fill', 'Use ' + command, 'sample')
        : '') +
      '</article>'
    )
  }
  let ready = c.need.every((i) => s.reads.includes(i))
  let body =
    shell +
    '<h2>' +
    c.title +
    '</h2><p>' +
    c.brief +
    '</p>' +
    row(
      '<small>' + c.host + ' &nbsp; / &nbsp; ' + c.metric + '</small>',
      '<strong>' + c.values[step] + '</strong>',
      'meter',
    )
  body +=
    '<div class="progress">' +
    c.steps
      .map(
        (v, i) =>
          '<i class="' +
          (i < step ? 'past' : i === step ? 'now' : '') +
          '"></i>',
      )
      .join('') +
    '</div>' +
    tag('Step ' + (step + 1) + ' of ' + c.steps.length) +
    '<h3>' +
    c.steps[step] +
    '</h3>'
  if (!step) {
    body +=
      '<div class="checks">' +
      c.checks
        .map(([a], i) =>
          btn(
            'read' + i,
            (s.reads.includes(i) ? '✓ ' : '') + a,
            (view === i ? 'on ' : '') + (s.reads.includes(i) ? 'read' : ''),
          ),
        )
        .join('') +
      '</div><pre>' +
      (view < 0
        ? 'Run diagnostics above. Compare the readings before selecting a component.'
        : c.checks[view][1]) +
      '</pre><small>' +
      (ready
        ? 'Select a component on the service panel.'
        : 'EVIDENCE &nbsp; ' +
          c.need.filter((i) => s.reads.includes(i)).length +
          ' / ' +
          c.need.length +
          ' REQUIRED') +
      '</small>'
  } else {
    let o = workOrder(c.id, c, game.run)
    let a = c.actions[step - 1],
      order = a.map((_, i) => i),
      at = (game.history.length + step + game.run) % a.length
    order.unshift(...order.splice(a.length - at))
    body +=
      '<div class="result">' +
      s.log.at(-1) +
      '</div>' +
      (step === o.step
        ? form(o, btn, icon)
        : '<div class="list">' +
          order
            .map((i) => btn('act' + i, a[i][0] + icon('arrow'), 'action'))
            .join('') +
          '</div>')
  }
  body += unit(c, c.id, s, ready)
  if (err) body += '<div role="alert" class="note error">' + err + '</div>'
  if (hintOpen)
    body +=
      '<div class="note"><b>Hint ' +
      s.hints +
      '/3</b> &nbsp; ' +
      c.hints[s.hints - 1] +
      '</div>'
  body +=
    '<div class="tools">' +
    btn(
      'hint',
      icon('hint') +
        (hintOpen && s.hints === 3
          ? 'Hide hint'
          : hintOpen
            ? 'Next hint'
            : s.hints
              ? 'Show hint'
              : 'Hint'),
    ) +
    btn('log', icon('book') + 'Log') +
    btn('back', icon('left') + 'Aisle') +
    '</div>'
  return '<article class="console">' + body + '</article>'
}
const clock = (n) => two(Math.floor(n / 60)) + ':' + two(Math.floor(n % 60))
function report() {
  let n = game.history.length,
    c = cases[n - 1],
    s = game.history[n - 1]
  return (
    '<div class="full center"><article class="report">' +
    tag('Incident ' + two(n) + ' / 09 &nbsp; • &nbsp; Resolved') +
    '<h2>' +
    c.title +
    '</h2><pre>' +
    c.success +
    '</pre>' +
    stats(s) +
    '<strong>Field notes</strong><p>' +
    c.lesson +
    '</p>' +
    btn(
      'next',
      (n === 9 ? 'View shift report' : 'Next · ' + cur().title) + icon('arrow'),
      'primary',
    ) +
    '</article></div>'
  )
}
function stats(s) {
  return (
    '<div class="score">' +
    [
      [s.score, 'POINTS'],
      [clock(s.secs), 'TIME'],
      [s.hints, 'HINTS'],
      [s.errors, 'ERRORS'],
    ]
      .map(
        ([val, k]) =>
          '<div><strong>' + val + '</strong><small>' + k + '</small></div>',
      )
      .join('') +
    '</div>'
  )
}
function summary() {
  let sum = (k) => game.history.reduce((n, s) => n + s[k], 0)
  return (
    '<div class="full center"><article class="report">' +
    tag('Hall 01 &nbsp; / &nbsp; All systems online') +
    '<h2>Shift complete</h2>' +
    stats({
      score: sum('score'),
      secs: sum('secs'),
      hints: sum('hints'),
      errors: sum('errors'),
    }) +
    '<div class="list">' +
    cases
      .map((c, i) =>
        btn(
          'report' + i,
          two(i + 1) +
            ' &nbsp; ' +
            c.title +
            '<small>' +
            game.history[i].score +
            ' / 100 ›</small>',
          'action',
        ),
      )
      .join('') +
    '</div>' +
    btn('restart', 'New shift · alternate faults ' + icon('arrow'), 'primary') +
    '</article></div>'
  )
}
function modal() {
  let c = cur(),
    s = state(),
    body = '',
    title = ''
  if (popup === 'guide') {
    title = 'Field guide'
    body =
      '<p>Use the open paths at either end of the rows to change aisles. Find each amber alarm, investigate the readings and restore service. This is a training simulation. All equipment and commands are fictional and local.</p>' +
      line +
      '<div class="list">' +
      (phone
        ? [
            ['Move', 'Left joystick'],
            ['Look around', 'Swipe the room'],
            ['Inspect', 'Aim and tap Inspect'],
            ['Linux console', 'Type help or tap Hint'],
          ]
        : [
            ['Linux console', 'Type help · Enter to run'],
            ['Move / look', 'WASD · drag or arrows'],
            ['Toggle mouse-look', 'Tap Ctrl'],
            ['Inspect a rack', 'Click it or aim + E'],
            ['Walk automatically', 'Go to rack · M for map'],
            ['Hint / pause', 'H · P or Esc'],
          ]
      )
        .map(([a, b]) => row('<b>' + a + '</b>', phone ? b : key(b)))
        .join('') +
      '</div>' +
      line +
      (phone
        ? ''
        : '<p>Tap Ctrl in the aisle and move the mouse to look around. Aim at a rack and click or press E. Tap Ctrl again to release the cursor.</p>') +
      '<p>Run the diagnostic tests. Select the part supported by the evidence. Apply the work order, then verify service. The log keeps readings and completed steps. Long operations use simulated time.</p><p>Each incident starts at 100 points. Each new hint costs 5 and a rejected repair costs 10. No time penalty. Progress saves in this browser when local storage is available.</p>' +
      btn('close', 'Got it ' + icon('check'), 'primary')
  } else if (popup === 'map') {
    title = 'Hall 01'
    body =
      '<p>Walk across either end of the hall or select a rack. Amber marks your ticket.</p><div class="hallmap">' +
      zones
        .map((name, j) => {
          const here = lane(pos.x) === j
          return (
            '<section><small>' +
            name +
            (here ? ' • YOU' : '') +
            '</small>' +
            Array.from({ length: 12 }, (_, k) =>
              [11 - k + 24 * j, 23 - k + 24 * j]
                .map((i) =>
                  btn(
                    'go' + i,
                    nameOf(i),
                    i === c.rack
                      ? 'target'
                      : here &&
                          Math.abs(pos.z - (4.125 - (i % 12) * 0.75)) < 0.376
                        ? 'here'
                        : '',
                  ),
                )
                .join(''),
            ).join('') +
            '</section>'
          )
        })
        .join('') +
      '</div><center><small>ENTRY</small></center>'
  } else if (popup === 'hint') {
    title = 'Dispatch'
    body =
      '<p>In ' +
      zones[c.level] +
      ', look for the amber light on ' +
      nameOf(c.rack) +
      ', row ' +
      nameOf(c.rack)[0] +
      '. ' +
      (phone ? 'Tap' : 'Click') +
      ' that cabinet or use automatic navigation. Diagnostic hints are available at the rack.</p>' +
      btn('navigate', 'Go to rack ' + icon('go'), 'primary')
  } else if (popup === 'log') {
    title = 'Service log'
    body =
      tag('Initial readings') +
      c.checks
        .map(([a, b], i) =>
          s.reads.includes(i) ? '<pre>' + a + '\n' + b + '</pre>' : '',
        )
        .join('') +
      (s.reads.length === 0 ? '<p>No tests yet.</p>' : '') +
      tag('Work completed') +
      '<p>' +
      s.log.join('<br>') +
      '</p><small>' +
      s.errors +
      ' errors &nbsp; / &nbsp; ' +
      s.hints +
      ' hints</small>'
  } else if (popup === 'restart') {
    title = 'Start another shift?'
    body =
      '<p>This replaces your saved shift and changes rack locations and fault details.</p>' +
      btn('new', 'Start new shift ' + icon('arrow'), 'primary')
  } else if (popup.startsWith('report')) {
    let i = +popup.slice(6)
    title = cases[i].title
    body =
      stats(game.history[i]) +
      '<p>' +
      cases[i].lesson +
      '</p><pre>' +
      cases[i].success +
      '</pre>'
  } else {
    title = 'Shift paused'
    body =
      tools() +
      line +
      '<div class="list">' +
      btn(
        'quality',
        'Resolution · ' +
          (scale === 1 ? 'Native CSS pixels' : scale.toFixed(2) + '×') +
          '  ↻',
      ) +
      btn('dynamic', 'Adaptive resolution · ' + (lowPower ? 'On' : 'Off')) +
      btn(
        'sensitivity',
        (phone ? 'Swipe sensitivity · ' : 'Mouse sensitivity · ') +
          ['Low', 'Normal', 'High'][sensitivity],
      ) +
      btn('fps', 'Frame counter · ' + (showFPS ? 'On' : 'Off')) +
      btn('guide', 'Field guide') +
      btn('home', 'Save and exit to title') +
      btn('restart', 'Restart shift') +
      '</div>' +
      btn('close', 'Resume shift ' + icon('arrow'), 'primary')
  }
  return (
    '<div class="full modal"><article>' +
    row('<h2>' + title + '</h2>', ib('close', 'Close', 'close')) +
    body +
    '</article></div>'
  )
}
function render() {
  if (mode !== 'walk' || popup || trip) releaseLook()
  dirty = true
  keys = {}
  drag = null
  resetStick()
  const previous = ui.querySelector(
    '.order input:checked,.order input:not([type=radio])',
  )
  ui.innerHTML =
    '<svg style="position:absolute;width:0;height:0"><defs><pattern id="vents" patternUnits="userSpaceOnUse" width="4" height="4"><circle cx="2" cy="2" r="1.25" fill="#8195a5"/></pattern></defs></svg>' +
    { home: intro, walk: hud, rack: consolePanel, report, summary }[mode]() +
    (popup ? modal() : '') +
    (showFPS
      ? '<small style="position:fixed;bottom:4px;right:6px;background:#041019;padding:3px" id="fps"></small>'
      : '')
  if (phone && mode === 'walk' && !popup) {
    const button = ui.querySelector('#inspect')
    const inspect = () => {
      if (!trip && !button.disabled) travel(Number(button.dataset.i))
    }
    button.onclick = inspect
    // Secondary touches may never generate a click while the other thumb is moving.
    button.onpointerup = (e) => {
      if (e.isPrimary || e.pointerType !== 'touch') return
      if (button.contains(document.elementFromPoint(e.clientX, e.clientY)))
        inspect()
    }
    const base = ui.querySelector('#stick')
    base.onpointerdown = (e) => {
      if (stick.id !== null) return
      e.preventDefault()
      cancelRoute()
      audioOn()
      const r = base.getBoundingClientRect()
      Object.assign(stick, {
        id: e.pointerId,
        base,
        cx: r.left + r.width / 2,
        cy: r.top + r.height / 2,
        r: r.width * 0.33,
      })
      base.setPointerCapture(e.pointerId)
      moveStick(e)
    }
    base.onpointermove = moveStick
    base.onpointerup =
      base.onpointercancel =
      base.onlostpointercapture =
        (e) => {
          if (stick.id === e.pointerId) resetStick()
        }
  }
  const cmd = ui.querySelector('#cmd')
  if (cmd && !popup) {
    let h = ui.querySelector('#history')
    h.textContent =
      (phone
        ? 'Training shell • Type help or tap Hint.\n'
        : 'Training shell • Tab completes words. Type help or use Hint.\n') +
      (state().transcript || []).join('\n')
    h.scrollTop = h.scrollHeight
    cmd.value = state().draft || ''
    cmd.focus({ preventScroll: true })
    cmd.oninput = () => (state().draft = cmd.value)
    let history = state().commands || [],
      index = history.length
    cmd.onkeydown = (e) => {
      if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        index = clamp(index + (e.key === 'ArrowUp' ? -1 : 1), 0, history.length)
        cmd.value = history[index] || ''
        state().draft = cmd.value
      }
    }
  }
  if (previous && ui.querySelector('.order')) {
    const field =
      previous.type === 'radio'
        ? ui.querySelector('.order input[value="' + previous.value + '"]')
        : ui.querySelector('.order input')
    if (field && field.type === previous.type) {
      if (field.type === 'radio') field.checked = true
      else field.value = previous.value
      if (field.type === 'range')
        field.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }
  if (popup)
    for (let layer of ui.children)
      if (!layer.classList.contains('modal')) layer.inert = true
  if (params.get('hud') === '0') ui.style.display = 'none'
}
function openRack(i) {
  mode = 'rack'
  rack = i
  err = ''
  hintOpen = false
  view = state().reads.at(-1) ?? -1
  pos = {
    x: center(i),
    y: 1.47,
    z: 4.125 - (i % 12) * 0.75,
    yaw: i % 24 < 12 ? Math.PI / 2 : -Math.PI / 2,
    pitch: -0.13,
  }
  offset = innerWidth > 780 ? -0.24 : 0
  trip = null
  render()
}
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
function travel(i) {
  popup = ''
  mode = 'walk'
  offset = 0
  const x = center(i),
    z = 4.125 - (i % 12) * 0.75
  const nodes = []
  if (lane(pos.x) !== aisle(i) || Math.abs(x - pos.x) > 0.91) {
    const end = Math.abs(pos.z) >= 4.84 ? pos.z : pos.z + z >= 0 ? 5.23 : -5.23
    if (Math.abs(pos.z) < 4.84) nodes.push([lane(pos.x) * 4.5, end])
    nodes.push([x, end])
  }
  nodes.push([x, z])
  trip = { i, nodes, t: 0 }
  segment()
  render()
}
function segment() {
  const [x, z] = trip.nodes.shift()
  const d = Math.hypot(pos.x - x, pos.z - z)
  Object.assign(trip, {
    x,
    z,
    start: { ...pos },
    duration: Math.max(0.38, d / 4.65 + 0.32),
    t: 0,
    direction: d < 0.55 ? pos.yaw : Math.atan2(pos.x - x, pos.z - z),
  })
}
function walk() {
  mode = 'walk'
  trip = null
  offset = 0
  popup = ''
  render()
}
function wrong(message) {
  state().errors++
  err = message
  beep(142, 0.26)
}
function advance(message) {
  let s = state()
  s.log.push(message)
  s.stage++
  err = ''
  hintOpen = false
  beep(973, 0.18)
  if (s.stage === cur().steps.length) {
    s.score = Math.max(0, 100 - s.hints * 5 - s.errors * 10)
    game.history.push(s)
    game.state = fresh()
    game.state.begun = true
    mode = 'report'
    setTimeout(() => beep(1318, 0.25), 130)
  }
}
ui.oninput = (e) => {
  if (e.target.type === 'range')
    ui.querySelector('output').textContent = workOrder(
      cur().id,
      cur(),
      game.run,
    ).display(+e.target.value)
}
function action(a) {
  let c = cur(),
    s = state()
  if (a !== 'audio') audioOn()
  beep()
  if (a === 'hint' && mode === 'rack' && c.linux && rack === c.rack)
    return action('explain')
  if (a === 'send') {
    let raw = ui.querySelector('#cmd').value.trim()
    if (!raw) return
    s.draft = ''
    s.commands = [...(s.commands || []), raw].slice(-24)
    if (raw === 'clear') s.transcript = []
    else {
      let [out, pass, fail] = execute(c, s, raw)
      s.transcript = [...(s.transcript || []), '$ ' + raw, out].slice(-36)
      if (pass) advance(c.steps[s.stage][0])
      if (fail) wrong(out)
    }
  } else if (a === 'explain') {
    hintOpen = !hintOpen
    if (hintOpen && !(s.seen ||= []).includes(s.stage)) {
      s.seen.push(s.stage)
      s.hints++
    }
  } else if (a === 'fill') {
    s.draft = c.steps[s.stage][1]
  } else if (a === 'audio') {
    sound = !sound
    if (!sound && gain) gain.gain.value = 0
    else audioOn()
  } else if (a === 'expand') {
    ;(document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    ).catch(() => {})
    return
  } else if (a === 'start' || a === 'next') {
    if (!c) mode = 'summary'
    else {
      s.begun = true
      if (a === 'start') {
        pos = { ...home }
        pos.z = 5.3
        pos.yaw = -0.02
      }
      walk()
    }
  } else if (a === 'home') {
    mode = 'home'
    offset = 0.14
    pos = { ...home }
    trip = null
    popup = ''
  } else if (a === 'new') {
    game = newGame(game.run + 1)
    cases = schedule(game.run)
    pos = { ...home }
    pos.z = 5.3
    state().begun = true
    walk()
  } else if (a === 'navigate') travel(c.rack)
  else if (a.startsWith('go')) travel(+a.slice(2))
  else if (a === 'close') popup = ''
  else if (a === 'back') walk()
  else if (a === 'quality') {
    scale = scale === 1 ? Math.min(2, Math.max(1.5, devicePixelRatio)) : 1
    resize()
  } else if (a === 'dynamic') lowPower = !lowPower
  else if (a === 'sensitivity') sensitivity = (sensitivity + 1) % 3
  else if (a === 'fps') showFPS = !showFPS
  else if (a === 'hint' && mode === 'rack' && rack === c.rack) {
    if (!hintOpen) {
      hintOpen = true
      s.hints = Math.max(1, s.hints)
    } else if (s.hints < 3) s.hints++
    else hintOpen = false
  } else if (a.startsWith('read')) {
    view = +a.slice(4)
    if (!s.reads.includes(view)) s.reads.push(view)
    err = ''
  } else if (a.startsWith('part')) {
    if (!c.need.every((i) => s.reads.includes(i)))
      err =
        'Collect the required readings first. Unread tests have no check mark.'
    else if (+a.slice(4) !== c.part) wrong(c.partTip)
    else
      advance(
        c.parts[c.part] +
          ' identified. ' +
          [
            'One live copy remains. Match the capacity and interface of the failed SSD.',
            '12 active jobs. Two spare nodes can take the load.',
            'Other member healthy. Preserve connectivity.',
            'One healthy 800 W module remains. Check the power budget.',
            'The retry worker continues to generate empty files.',
            'Inventory and live assignments differ. The rollback slot is empty.',
          ][c.id],
      )
  } else if (a === 'apply') {
    const o = workOrder(c.id, c, game.run),
      input = ui.querySelector(
        '.order input:checked,.order input:not([type=radio])',
      )
    if (!input || input.value === '')
      err = 'Choose a value before applying this work order.'
    else if (o.check ? o.check(+input.value) : +input.value === o.correct)
      advance(c.actions[s.stage - 1][0][1])
    else wrong(o.fail)
  } else if (a.startsWith('act')) {
    let option = c.actions[s.stage - 1][+a.slice(3)]
    if (a === 'act0') advance(option[1])
    else wrong(option[1])
  } else popup = a
  save()
  render()
  if (mode === 'rack' && !popup && (err || hintOpen || a.startsWith('read'))) {
    let el = ui.querySelector('.console')
    el.scrollTop = el.scrollHeight
  }
}
ui.onclick = (e) => {
  let a = e.target.closest('[data-a]')
  if (a) action(a.dataset.a)
}
function pick(x = innerWidth / 2, y = innerHeight / 2) {
  const pos = camera.position
  const v = camera.position
    .clone()
    .set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight, 0.5)
    .unproject(camera)
    .sub(camera.position)
    .normalize()
  if (Math.abs(v.x) < 0.0001) return -1
  const row = lane(pos.x),
    mid = 4.5 * row
  if (Math.abs(pos.x - mid) > 1.16) return -1
  let t = (mid + Math.sign(v.x) * 1.22 - pos.x) / v.x,
    z = pos.z + v.z * t,
    h = pos.y + v.y * t
  if (t <= 0 || t > 6 || Math.abs(z) >= 4.5 || h < 0 || h > 2.3) return -1
  return row * 24 + (v.x < 0 ? 0 : 12) + Math.floor((4.5 - z) / 0.75)
}
function cancelRoute() {
  if (trip && phone) {
    ui.querySelector('[data-a=navigate]').innerHTML =
      icon('go') + 'Go to rack ' + nameOf(cur().rack) + icon('arrow')
  }
  trip = null
  offset = 0
}
function resetStick() {
  stick.base?.style.removeProperty('--dx')
  stick.base?.style.removeProperty('--dy')
  Object.assign(stick, { id: null, base: null, x: 0, z: 0 })
}
function moveStick(e) {
  if (e.pointerId !== stick.id) return
  const dx = e.clientX - stick.cx,
    dy = e.clientY - stick.cy
  const length = Math.hypot(dx, dy) || 0.001
  const distance = Math.min(length / stick.r, 1)
  const speed = Math.max(0, (distance - 0.12) / 0.88)
  stick.x = (dx / length) * speed
  stick.z = (dy / length) * speed
  stick.base.style.setProperty(
    '--dx',
    (dx / length) * distance * stick.r + 'px',
  )
  stick.base.style.setProperty(
    '--dy',
    (dy / length) * distance * stick.r + 'px',
  )
}
addEventListener('resize', resetStick)
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
// A Ctrl tap toggles pointer lock. Ignore Ctrl combinations such as zoom or copy.
function indicateLook() {
  document.body.classList.toggle('looking', looking)
  const label = document.getElementById('lookState')
  if (label) label.textContent = looking ? 'Release cursor' : 'Mouse-look'
}
function releaseLook() {
  ctrlTap = false
  looking = false
  softLook = false
  drag = null
  if (document.pointerLockElement === canvas) document.exitPointerLock()
  indicateLook()
}
function fallbackLook() {
  lockPending = false
  if (looking && document.pointerLockElement !== canvas) softLook = true
}
function toggleLook() {
  if (looking) {
    releaseLook()
    return
  }
  if (mode !== 'walk' || popup || trip || lockPending) return
  drag = null
  looking = true
  indicateLook()
  if (!canvas.requestPointerLock) {
    fallbackLook()
    return
  }
  lockPending = true
  try {
    canvas.requestPointerLock()?.catch(fallbackLook)
  } catch {
    fallbackLook()
  }
}
document.addEventListener('pointerlockchange', () => {
  lockPending = false
  if (document.pointerLockElement === canvas) {
    softLook = false
    if (!looking || popup || mode !== 'walk' || trip) releaseLook()
  } else releaseLook()
})
document.addEventListener('pointerlockerror', fallbackLook)
function rotateView(dx, dy) {
  const factor = [0.0018, 0.003, 0.0045][sensitivity]
  pos.yaw -= dx * factor
  pos.pitch = clamp(pos.pitch - dy * factor, -1.3, 1.3)
  dirty = true
}
document.addEventListener('mousemove', (e) => {
  if (
    looking &&
    (softLook || document.pointerLockElement === canvas) &&
    mode === 'walk' &&
    !popup &&
    !trip
  )
    rotateView(e.movementX, e.movementY)
})
function inspectAim() {
  const target = document.querySelector('#prompt')
  if (target && !target.hidden && !trip) travel(Number(target.dataset.i))
}
canvas.onpointerdown = (e) => {
  if (looking) {
    if (e.button === 0) inspectAim()
    return
  }
  if (mode !== 'walk' || popup) return
  if (drag) return
  cancelRoute()
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 }
  canvas.setPointerCapture(e.pointerId)
  audioOn()
}
canvas.onpointermove = (e) => {
  if (!drag || drag.id !== e.pointerId) return
  let dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  drag.x = e.clientX
  drag.y = e.clientY
  drag.d += Math.abs(dx) + Math.abs(dy)
  const gain = phone ? 2 : 1
  rotateView(dx * gain, dy * gain)
}
canvas.onpointerup = (e) => {
  if (drag?.id !== e.pointerId) return
  if (drag.d < 6) {
    let i = pick(e.clientX, e.clientY)
    if (i >= 0) travel(i)
  }
  drag = null
}
canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
  if (drag?.id === e.pointerId) drag = null
}
ui.onpointerdown = (e) => {
  if (e.target.dataset.key) {
    offset = 0
    keys[e.target.dataset.key] = true
    e.target.setPointerCapture(e.pointerId)
    trip = null
  }
}
ui.onpointerup = ui.onpointercancel = (e) => {
  if (e.target.dataset.key) keys[e.target.dataset.key] = false
}
addEventListener('keydown', (e) => {
  let k = e.key.toLowerCase()
  if (e.target.id === 'cmd' && k === 'tab' && !e.shiftKey && e.target.value) {
    const parts = cur().steps[state().stage][1].split(' ')
    let prefix = e.target.value.split(' '),
      word = prefix.length - 1
    if (parts[word]?.startsWith(prefix[word])) {
      e.preventDefault()
      prefix[word] = parts[word]
      state().draft = e.target.value =
        prefix.join(' ') + (word < parts.length - 1 ? ' ' : '')
    }
    return
  }
  if (k === 'control') {
    if (!e.repeat)
      ctrlTap =
        mode === 'walk' &&
        !popup &&
        !trip &&
        !e.altKey &&
        !e.metaKey &&
        !e.shiftKey
    return
  }
  ctrlTap = false
  if (k === 'escape' && looking) {
    releaseLook()
    return
  }
  if (!popup && e.target.tagName === 'INPUT' && k === 'enter') {
    e.preventDefault()
    action(e.target.id === 'cmd' ? 'send' : 'apply')
    return
  }
  if (e.target.tagName === 'INPUT' && k !== 'escape') return
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
  if (k === 'escape' || k === 'p') {
    if (popup) action('close')
    else if (k === 'escape' && mode === 'rack') action('back')
    else if (['rack', 'walk'].includes(mode)) action('pause')
    return
  }
  if (popup) return
  if (k === 'h' && (mode === 'walk' || mode === 'rack')) action('hint')
  if (mode !== 'walk') return
  if (k === 'e') inspectAim()
  if (k === 'm') action('map')
  if (
    [
      'a',
      's',
      'd',
      'w',
      'arrowleft',
      'arrowright',
      'arrowup',
      'arrowdown',
    ].includes(k)
  ) {
    keys[k] = true
    trip = null
    offset = 0
    e.preventDefault()
  }
})
addEventListener('keyup', (e) => {
  if (e.key === 'Control' && ctrlTap) {
    ctrlTap = false
    toggleLook()
  }
  keys[e.key.toLowerCase()] = false
})
addEventListener(
  'wheel',
  () => {
    ctrlTap = false
  },
  { passive: true },
)
addEventListener(
  'pointerdown',
  () => {
    ctrlTap = false
  },
  true,
)
addEventListener('blur', () => {
  resetStick()
  releaseLook()
  keys = {}
  drag = null
  save()
})
addEventListener('pagehide', save)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    save()
    audio?.suspend()
    if (!popup && ['walk', 'rack'].includes(mode)) {
      popup = 'pause'
      render()
    }
  } else {
    last = 0
    if (sound) audio?.resume()
  }
})
let stepTime = 0
function tick(dt) {
  if (trip) {
    let { i, x, z, start, duration, direction, nodes } = trip
    trip.t += dt
    const n = clamp(trip.t / duration, 0, 1),
      a = n * n * (3 - 2 * n)
    const b = nodes.length
      ? 0
      : clamp(1 - (duration - trip.t) / Math.min(duration, 0.44), 0, 1)
    pos.x = start.x + (x - start.x) * a
    pos.z = start.z + (z - start.z) * a
    let yaw =
      start.yaw + angle(direction - start.yaw) * Math.min(1, trip.t / 0.32)
    pos.yaw = yaw + angle(((i % 24 < 12 ? 1 : -1) * Math.PI) / 2 - yaw) * b
    offset = innerWidth > 780 ? -0.24 * b : 0
    pos.pitch = start.pitch * (1 - a) - 0.13 * a
    if (n >= 1) {
      if (nodes.length) segment()
      else openRack(i)
    }
    return true
  }
  const axis = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0)
  let x = axis('d', 'a') + stick.x,
    z = axis('s', 'w') + stick.z,
    turn = axis('arrowleft', 'arrowright'),
    tilt = axis('arrowup', 'arrowdown')
  pos.yaw += turn * dt * 1.9
  pos.pitch = clamp(pos.pitch + tilt * dt * 1.4, -1.3, 1.3)
  let l = (dt * 2) / Math.max(1, Math.hypot(x, z)),
    c = Math.cos(pos.yaw),
    s = Math.sin(pos.yaw)
  let mid = lane(pos.x) * 4.5,
    cross = Math.abs(pos.z) >= 4.84
  pos.x = clamp(
    pos.x + (x * c + z * s) * l,
    cross ? -1.87 : mid - 0.89,
    cross ? 10.87 : mid + 0.89,
  )
  const blocked = Math.abs(pos.x - lane(pos.x) * 4.5) > 0.89
  pos.z = clamp(
    pos.z + (z * c - x * s) * l,
    blocked && pos.z > 0 ? 4.84 : -5.61,
    blocked && pos.z < 0 ? -4.84 : 5.61,
  )
  if (x || z) {
    stepTime += dt
    if (stepTime > 0.46) {
      stepTime = 0
      beep(94, 0.12, 0.09)
    }
  }
  return x || z || turn || tilt || drag
}
function syncPrompt() {
  let prompt = document.querySelector('#prompt'),
    pickId = pick()
  if (phone) {
    const b = ui.querySelector('#inspect')
    if (b && b.dataset.i !== String(pickId)) {
      b.dataset.i = pickId
      b.disabled = pickId < 0
      b.querySelector('span').textContent =
        pickId < 0 ? 'Inspect' : nameOf(pickId)
      b.setAttribute(
        'aria-label',
        pickId < 0 ? 'Inspect' : 'Inspect ' + nameOf(pickId),
      )
      ui.querySelector('.reticle').classList.toggle('aimed', pickId >= 0)
    }
    return
  }
  if (prompt) {
    prompt.hidden = pickId < 0
    if (pickId >= 0 && prompt.dataset.i !== String(pickId)) {
      prompt.dataset.i = pickId
      prompt.innerHTML = key('E') + ' &nbsp; Inspect ' + nameOf(pickId)
    }
  }
}
function frame(ms) {
  requestAnimationFrame(frame)
  let delta = last ? (ms - last) / 1000 : 0
  last = ms
  if (document.hidden) return
  let moving = false
  if (!popup) {
    elapsed += delta
    if (mode === 'walk' || mode === 'rack') state().secs += Math.min(delta, 1)
    if (mode === 'walk') moving = tick(Math.min(0.1, delta))
    if (params.has('tour') && mode === 'home') {
      let t = elapsed * 0.31
      pos = {
        x: 0.17 * Math.sin(t),
        y: 1.46 + 0.07 * Math.cos(t),
        z: 4.6 - 4.15 * (1 - Math.cos(t)),
        yaw: -0.19 * Math.sin(t),
        pitch: -0.085 + 0.035 * Math.sin(2 * t),
      }
      offset = 0
      moving = true
    }
  }
  if (moving || currentScale !== scale) dirty = true
  if (
    (dirty || (!popup && ms - lastFrame > (mode === 'walk' ? 80 : 180))) &&
    !world.busy()
  ) {
    let desired =
      lowPower && moving && mode === 'walk'
        ? Math.min(scale, Math.max(0.48, Math.min(0.8, 690 / innerWidth)))
        : scale
    if (currentScale !== desired) {
      currentScale = desired
      world.resize(desired)
    }

    world.draw(
      pos,
      mode === 'home'
        ? 14
        : mode === 'report' || mode === 'summary'
          ? -1
          : cur()?.rack,
      elapsed,
      innerWidth < 640 ? 0 : offset,
      mode === 'home' ? 18 : Number(cur()?.unit.slice(1)),
    )
    if (mode === 'walk' && !trip) syncPrompt()
    lastFrame = ms
    dirty = false
    frames++
  }
  if (ms - ft > 750) {
    fps = Math.round((1000 * frames) / (ms - ft))
    frames = 0
    ft = ms
    let el = document.querySelector('#fps')
    if (el) el.textContent = fps + ' FPS' + (!moving ? ' · IDLE' : '')
    let timer = document.querySelector('#timer')
    if (timer) timer.textContent = clock(state().secs)
  }
}
const presets = {
  hall: { ...home, x: -1.55, z: 5.43, yaw: -1.3, pitch: -0.07 },
  hero: home,
  wide: { ...home, z: 5.55, pitch: -0.04 },
  detail: { ...home, z: 2.625, yaw: -1.48 },
  reverse: { ...home, z: -3.3, yaw: 3.04 },
  motion: { ...home, x: 0.23, z: 0.45, yaw: 0.25 },
}
if (presets[params.get('cam')]) {
  pos = { ...presets[params.get('cam')] }
  offset = 0
}
render()
requestAnimationFrame(frame)
