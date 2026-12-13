// The service panel is a cutaway of the selected unit. Readings come from the local case model.
const icons = [
  '<rect x="2" y="5" width="66" height="27" rx="2" fill="#172532"/><path d="M6 9H64V24H6Z" fill="url(#vents)"/><path d="M7 27H44" stroke="#738a9a" stroke-width="3"/><path d="M50 27H61" stroke="currentColor" stroke-width="3"/>',
  '<circle cx="35" cy="18" r="17" fill="#06121c" stroke="#64798a"/><g class="spin">' +
    Array.from(
      { length: 7 },
      (_, i) =>
        '<path transform="rotate(' +
        (i * 360) / 7 +
        ' 35 18)" d="M35 18Q26 8 36 3L42 5Q35 10 35 18" fill="currentColor"/>',
    ).join('') +
    '</g><circle cx="35" cy="18" r="4" fill="#213442" stroke="#94a9bb"/>',
  '<path d="M11 3H59V33H11Z" fill="#6c8192"/><path d="M14 6H56V26H42V30H28V26H14Z" fill="#06121b"/><path d="M18 11H52" stroke="#ffcc7e" stroke-width="6" stroke-dasharray="2 2"/><rect x="49" y="28" width="7" height="3" fill="currentColor"/>',
  '<rect x="4" y="3" width="62" height="30" rx="3" fill="#32495b"/><path d="M10 14L15 9H35L40 14V28H10Z" fill="#0a151e"/><path d="M17 19V25M25 13V19M33 19V25" stroke="#a6b7c3" stroke-width="3"/><circle cx="53" cy="18" r="4" fill="currentColor"/>',
  '<path d="M12 7H31L36 12H57V31H12Z" fill="#2d495d" stroke="#718895"/><path d="M18 19H51M18 24H51" stroke="currentColor" stroke-width="2" stroke-dasharray="4 2"/>',
]
export function unit(c, index, s, ready) {
  let kind = [0, 1, 2, 3, 4, 2][index],
    done = s.stage >= 3
  let cue = [
    'Drive backplane',
    'Fan tray',
    'Optical interfaces',
    'Power path',
    'Mount points',
    'Switch interfaces',
  ][index]
  let parts = c.parts
    .map((name, i) => {
      let fault = c.part === i,
        cl = ready ? (fault && !done ? 'fault' : 'good') : ''
      if (index === 5 && ready && !s.stage) cl = i === 2 ? 'offline' : 'good'
      return (
        '<button class="component ' +
        cl +
        (fault && s.stage ? ' selected' : '') +
        '" ' +
        (s.stage ? 'disabled' : 'data-a="part' + i + '"') +
        '><svg aria-hidden="true" viewBox="0 0 70 36">' +
        icons[kind] +
        '</svg>' +
        name +
        '</button>'
      )
    })
    .join('')
  let status = !s.stage
    ? ready
      ? 'Select fault location'
      : 'Collect readings'
    : done
      ? 'Restored'
      : 'Isolated'
  return (
    '<section class="unit"><div class="between"><small>' +
    cue.toUpperCase() +
    '  /  ' +
    c.unit +
    '</small><small class="' +
    (done ? 'green' : 'accent') +
    '">' +
    status +
    '</small></div><div class="hardware" style="--n:' +
    Math.min(4, c.parts.length) +
    '">' +
    parts +
    '</div></section>'
  )
}
