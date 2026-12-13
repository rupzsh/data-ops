export function workOrder(index, c, run) {
  let v = run % 2 ? 240 : 120,
    spare = run % 2 ? 7 : 5,
    age = run % 2 ? 48 : 24,
    peak = run % 2 ? 670 : 620
  return [
    {
      step: 1,
      title: 'Fit a replacement',
      details:
        'Controller backplane • SAS only. Match the original 1.92 TB enterprise SSD. The mirror partner must stay online.',
      options: [
        'SAS  •  960 GB  •  SSD',
        'NVMe  •  1.92 TB  •  SSD',
        'SAS  •  1.92 TB  •  SSD',
      ],
      correct: 2,
      fail: 'Check both capacity and interface. The backplane cannot accept NVMe and an undersized drive cannot hold the mirror.',
    },
    {
      step: 1,
      title: 'Migrate 12 jobs',
      details:
        'Node A has room for ' +
        spare +
        ' more jobs. Node B can take ' +
        (13 - spare) +
        '. Move the full queue before opening the fan tray.',
      range: [0, 12, 1],
      display: (n) =>
        'Node A  ·  ' + n + ' jobs     /     Node B  ·  ' + (12 - n) + ' jobs',
      check: (n) => n <= spare && 12 - n <= 13 - spare,
      fail:
        'One spare is over capacity. Keep A at or below ' +
        spare +
        ' jobs and B at or below ' +
        (13 - spare) +
        '.',
    },
    {
      step: 2,
      title: 'Patch the isolated member',
      details:
        'The link uses 10GBASE-SR optics and an OM4 multimode run. Both ends have duplex LC sockets. Select the matching spare.',
      options: [
        'OM4  •  LC–LC  •  duplex',
        'OS2  •  LC–LC  •  single-mode',
        'OM4  •  SC–SC  •  duplex',
      ],
      correct: 0,
      fail: 'Match the fiber class and both connector types. This link requires OM4 multimode and LC sockets.',
    },
    {
      step: 1,
      title: 'Check failover capacity',
      details:
        'One 800 W module remains. Current load is 540 W. Peak demand is ' +
        peak +
        ' W. Enter the spare capacity at peak before authorizing service.',
      label: 'Headroom at peak (W)',
      correct: 800 - peak,
      fail: 'Subtract peak demand from the remaining supply rating. Use peak load, not the current draw.',
    },
    {
      step: 2,
      title: 'Set the expiry threshold',
      details:
        'Only empty retry fragments in ' +
        c.parts[c.part] +
        '/tmp are in scope. Keep files younger than ' +
        age +
        ' h. The expired batch is ' +
        age +
        '–' +
        (age + 11) +
        ' h old. Release the whole batch.',
      range: [0, 72, 6],
      display: (n) => 'Expire fragments aged ' + n + ' h or older',
      correct: age,
      fail: 'Too low removes active fragments. Too high leaves some of the expired batch. Match the youngest expired fragment.',
    },
    {
      step: 2,
      title: 'Configure Eth 8',
      details:
        'Port mode is locked to access. The replica must use its assigned broadcast domain. Read the inventory entry in the log before applying the change.',
      label: 'Access VLAN ID',
      correct: v,
      fail: 'That ID differs from the replica inventory. Open Log and read the Eth 8 assignment.',
    },
  ][index]
}
export function form(order, btn, icon) {
  let html =
    '<div class="order"><strong>' +
    order.title +
    '</strong><p>' +
    order.details +
    '</p>'
  if (order.options) {
    html +=
      '<div class="list">' +
      order.options
        .map(
          (v, i) =>
            '<label><input type="radio" name="value" value="' +
            i +
            '">' +
            v +
            '</label>',
        )
        .join('') +
      '</div>'
  } else if (order.range) {
    let [a, b, step] = order.range
    html +=
      '<output>' +
      order.display(a) +
      '</output><input type="range" aria-label="' +
      order.title +
      '" min="' +
      a +
      '" max="' +
      b +
      '" step="' +
      step +
      '" value="' +
      a +
      '" name="value">'
  } else
    html +=
      '<label>' +
      order.label +
      '<input autocomplete="off" class="field" name="value" type="number" min="0" placeholder="Enter value"></label>'
  return (
    html +
    btn('apply', 'Apply work order ' + icon('arrow'), 'primary') +
    '</div>'
  )
}
