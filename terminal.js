import { incidents } from './incidents.js'
const tasks = [
  [
    'Missing snapshot',
    'The nightly copy stopped. Find the failed job and resume it from the storage console.',
    3,
    'vault-01',
    [
      [
        'List the files in the shift directory.',
        'ls',
        'List directory contents with ls.',
        'handover.txt   backup.log',
      ],
      [
        'Read the handover note.',
        'cat handover.txt',
        'cat prints the contents of a file.',
        'Find ERROR in backup.log. Resume the failed job with retry JOB_ID.',
      ],
      [
        'Filter the backup log for ERROR.',
        'grep ERROR backup.log',
        'grep finds lines matching a word. Put the word before the file.',
        '02:13 ERROR snap-42 • storage mount returned late',
      ],
      [
        'Retry the failed job by its ID.',
        'retry snap-42',
        'retry is a command in this simulator. Use the ID after ERROR.',
        'snap-42 completed • checksum OK',
      ],
    ],
    'Snapshot snap-42 verified. No missing blocks.',
    'Use ls to discover files, cat to read short notes, and grep to isolate errors in longer logs.',
  ],
  [
    'No room to render',
    'Build jobs have stalled. Find the full filesystem and free up disposable cache space.',
    16,
    'build-02',
    [
      [
        'Check free disk space in readable units.',
        'df -h',
        'df reports filesystem usage. The -h option shows units like G and M.',
        'Mount        Size   Used   Use%\n/             48G    12G    25%\n/work         80G    80G   100%',
      ],
      [
        'Measure each folder inside the full mount.',
        'du -sh /work/*',
        'du measures files. -s gives a total per path, -h adds units, and * matches each folder.',
        '4G    /work/jobs\n75G   /work/cache\n1G    /work/logs',
      ],
      [
        'Run the simulator’s clean tool on the disposable cache path.',
        'clean /work/cache',
        'Use clean with the cache directory you found. Preserve jobs and logs.',
        'Expired cache released • 75G',
      ],
      [
        'Verify the new disk usage.',
        'df -h',
        'Run the same disk check again.',
        '/work   80G   5G   7%',
      ],
    ],
    '75 GB reclaimed. Render queue moving.',
    'df shows capacity by filesystem. du shows which directories use it. Verify space again after cleanup.',
  ],
  [
    'Silent relay',
    'Messages are waiting for delivery. Read the latest events and restore the relay service.',
    8,
    'edge-03',
    [
      [
        'Read the last three lines of relay.log.',
        'tail -n 3 relay.log',
        'tail reads the end of a file. -n sets the number of lines.',
        '02:29 uplink restored\n02:29 relay stopped\n02:30 waiting • 163 messages',
      ],
      [
        'Check the relay service status.',
        'systemctl status relay',
        'systemctl status reports whether the service is running.',
        'relay.service • inactive (dead)\nuplink healthy • safe to start',
      ],
      [
        'Start the inactive service.',
        'systemctl start relay',
        'Use start with the service name.',
        'Starting relay.service…',
      ],
      [
        'Confirm that the relay is active.',
        'systemctl status relay',
        'Check the status again after starting it.',
        'relay.service • active (running)\nqueue • 0',
      ],
    ],
    'Relay online. All 163 messages delivered.',
    'tail shows recent events. Use systemctl to check the service, start it when safe, and confirm its new state.',
  ],
]
export function schedule(run) {
  const hardware = incidents(run).map((c, id) => ({
    ...c,
    id,
    level: id >> 1,
    rack: c.rack + 24 * (id >> 1),
  }))
  return tasks.flatMap(
    ([title, brief, rack, system, steps, success, lesson], level) => [
      ...hardware.slice(level * 2, level * 2 + 2),
      {
        title,
        brief,
        rack: ((rack + run * 5) % 24) + 24 * level,
        system,
        steps,
        success,
        lesson,
        level,
        linux: true,
        unit: 'U18',
        priority: 'LINUX',
      },
    ],
  )
}
export function execute(c, s, raw) {
  let cmd = raw
    .trim()
    .replace(/\s+/g, ' ')
    .replaceAll(' ./', ' ')
    .replace(/\.service$/, '')
    .replace('tail -3 ', 'tail -n 3 ')
    .replace('du -hs ', 'du -sh ')
    .replace(/^ls \.$/, 'ls')
  const current = c.steps[s.stage]
  if (cmd === 'du -sh /work/*' && c.level === 1 && s.stage === 3)
    return ['4G    /work/jobs\n0     /work/cache\n1G    /work/logs']
  if (cmd === current[1]) return [current[3], true]
  if (cmd === 'help')
    return [
      'Commands for this job • ' +
        [...new Set(c.steps.map((t) => t[1].split(' ')[0]))].join('  ') +
        '\nAlso available • pwd  ls  cat  clear  help\nHint explains the current command.',
    ]
  if (cmd === 'pwd') return ['/home/ops']
  if (['ls', 'ls -l', 'ls -a', 'ls -la', 'ls -al'].includes(cmd))
    return [
      [tasks[0][4][0][3], '', 'relay.log'][c.level],
      s.stage === 0 && !c.level,
    ]
  if (cmd === 'cat backup.log' && !c.level)
    return ['02:12 OK snap-41\n' + c.steps[2][3] + '\n02:14 OK snap-43']
  if (cmd === 'cat relay.log' && c.level === 2)
    return ['02:28 carrier lost\n' + c.steps[0][3]]
  const known = c.steps.find((t) => t[1] === cmd)
  if (known && !/^(clean|retry|systemctl start)/.test(cmd))
    return [known[3] + '\nComplete the highlighted objective to advance.']
  return [
    'Command rejected. Check the name, arguments and current objective. Type help for available commands.',
    false,
    true,
  ]
}
