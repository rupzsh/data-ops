// Standalone training models. No connections to external hardware.
export function incidents(run) {
  const alt = run % 2,
    bay = alt ? 2 : 5,
    fan = alt ? 3 : 2,
    link = alt ? 1 : 2,
    v = alt ? 240 : 120,
    feed = alt ? 'A' : 'B',
    vol = alt ? 'cache' : 'archive'
  return [
    {
      title: 'Array degraded',
      rack: 14,
      priority: 'P2',
      system: 'Storage',
      host: 'store-03',
      unit: 'U18',
      brief:
        'The backup array lost redundancy during the night run. Keep it online and restore mirror protection.',
      metric: 'Mirror pairs',
      values: ['3 / 4', '3 / 4', 'Rebuilding', '4 / 4'],
      steps: [
        'Identify the failed member',
        'Replace it without downtime',
        'Monitor the rebuild',
        'Verify redundancy',
      ],
      checks: [
        [
          'RAID status',
          'RAID 10  ·  4 mirrors  /  8 × 1.92 TB SSD\nState: DEGRADED     Hot swap: YES\nPair ' +
            Math.ceil(bay / 2) +
            ' has one online copy. Backup verified.',
        ],
        [
          'Drive log',
          'Controller event 0x0c\nSLOT 0' +
            bay +
            '   media errors  428   FAILED\nAll remaining drives report healthy.',
        ],
        [
          'I/O latency',
          'Read  4.1 ms     Write  7.3 ms\nService responding. No pending writes.',
        ],
      ],
      parts: Array.from({ length: 8 }, (_, i) => 'Bay 0' + (i + 1)),
      part: bay - 1,
      need: [0, 1],
      partTip:
        'Select the bay marked FAILED in the drive log. Removing its twin could destroy the only remaining copy.',
      actions: [
        [
          [
            'Fit matching hot spare',
            'New 1.92 TB enterprise SSD accepted. The controller has started copying from its mirror.',
          ],
          [
            'Initialize the array',
            'Initialization would discard the existing volume. Preserve the healthy members.',
          ],
          [
            'Fit a 960 GB SSD',
            'The replacement is smaller than the original member.',
          ],
        ],
        [
          [
            'Track rebuild',
            'Rebuild complete. The mirror now has two synchronized copies.',
          ],
          [
            'Pull the mirror partner',
            'The source must stay online until the rebuild finishes.',
          ],
        ],
        [
          [
            'Run consistency check',
            'All four pairs consistent. No unreadable blocks.',
          ],
          ['Clear alarm history', 'Clearing events cannot verify the mirror.'],
        ],
      ],
      hints: [
        'Read the RAID status and drive log. Match the failed slot to a bay.',
        'Select Bay 0' +
          bay +
          ' and fit the 1.92 TB SAS hot spare. The smaller drive cannot hold the mirror.',
        'Track the rebuild and finish with a consistency check.',
      ],
      lesson:
        'RAID 10 stripes across mirrors. A failed member leaves its partner as the only current copy until the rebuild completes. RAID does not replace backups.',
      success: 'RAID 10   OPTIMAL   •   8 online   •   0 errors',
    },
    {
      title: 'Thermal runaway',
      rack: 7,
      priority: 'P1',
      system: 'Cooling',
      host: 'render-08',
      unit: 'U24',
      brief:
        'A render node is throttling under load. Find out whether the room or the chassis is running hot.',
      metric: 'CPU package',
      values: ['94 °C', '94 °C', '66 °C', '57 °C', '61 °C'],
      steps: [
        'Isolate the cooling fault',
        'Protect running jobs',
        'Restore airflow',
        'Return load safely',
        'Verify under load',
      ],
      checks: [
        [
          'Air sensors',
          'Front inlet   21 °C   •   neighbors 20–22 °C\nCPU   94 °C    Throttle threshold  90 °C',
        ],
        [
          'Fan tachometers',
          [1, 2, 3, 4]
            .map(
              (n) =>
                'FAN ' +
                n +
                '   ' +
                (fan === n ? '    0 RPM   STALL' : 9800 + n * 70 + ' RPM   OK'),
            )
            .join('\n'),
        ],
        [
          'Workload',
          'GPU jobs  12 active  •  2 spare nodes\nMigration available. Fan modules are hot-swap.',
        ],
      ],
      parts: ['Fan 1', 'Fan 2', 'Fan 3', 'Fan 4'],
      part: fan - 1,
      need: [0, 1],
      partTip:
        'The inlet is normal. Compare the four fan speeds and select the stalled module.',
      actions: [
        [
          ['Drain to spare nodes', '12 jobs migrated. CPU falling to 66 °C.'],
          [
            'Raise throttle limit',
            'Throttling protects the chip. Raising the limit increases heat stress.',
          ],
          [
            'Lower room setpoint',
            'The adjacent inlets are already in range. This fault is inside one server.',
          ],
        ],
        [
          [
            'Replace fan module',
            'Fan ' + fan + ' reports 9,910 RPM. Airflow recovered.',
          ],
          [
            'Adjust room cooling',
            'Check the fan tachometer. Room airflow cannot spin a failed motor.',
          ],
        ],
        [
          ['Stage jobs back', 'Jobs returned in batches. No thermal events.'],
          [
            'Leave node drained',
            'The spare pool is still carrying this host’s workload.',
          ],
        ],
        [
          [
            'Sample loaded temperatures',
            'CPU stabilized at 61 °C. No throttling.',
          ],
          [
            'Check idle temperature',
            'An idle sample cannot validate sustained cooling.',
          ],
        ],
      ],
      hints: [
        'Read Air sensors and Fan tachometers. Compare neighboring inlets.',
        'Select Fan ' +
          fan +
          ', move ' +
          (alt ? 7 : 5) +
          ' jobs to A and the rest to B. Replace the stalled fan.',
        'Stage jobs back before sampling loaded temperatures.',
      ],
      lesson:
        'Normal inlet readings across the row narrow the problem to the chassis. A tachometer measures fan speed. Verify the repair under the original workload.',
      success: 'CPU 61 °C   •   4 fans online   •   12 jobs',
    },
    {
      title: 'Packets in the dark',
      rack: 21,
      priority: 'P2',
      system: 'Network',
      host: 'edge-10',
      unit: 'U40',
      brief:
        'One member of a bonded uplink is corrupting frames. Keep the other path in service while you isolate the cause.',
      metric: 'CRC errors / s',
      values: ['146', '146', '0 • isolated', '0 • isolated', '0', '0'],
      steps: [
        'Trace the noisy link',
        'Move traffic off the link',
        'Fix the optical path',
        'Restore the bond',
        'Test both members',
      ],
      checks: [
        [
          'Port counters',
          [1, 2]
            .map(
              (n) =>
                'Port ' + n + '   10G   CRC/s ' + (n === link ? '146' : '0'),
            )
            .join('\n') + '\nLACP active • peer can carry full load.',
        ],
        [
          'Optical power',
          [1, 2]
            .map(
              (n) =>
                'RX ' + n + '   ' + (n === link ? '−19.4' : ' −4.2') + ' dBm',
            )
            .join('\n') + '\nMinimum RX −14 dBm. Both TX normal.',
        ],
        [
          'Loopback test',
          'Both optical modules pass local diagnostics.\nKnown-good jumper restores receive power on ' +
            link +
            '.',
        ],
      ],
      parts: ['Port 1', 'Port 2'],
      part: link - 1,
      need: [0, 1, 2],
      partTip:
        'The path with CRC errors also has receive power below the minimum. Compare negative dBm values.',
      actions: [
        [
          [
            'Drain affected member',
            'Peer holds traffic. Selected member out of rotation.',
          ],
          [
            'Disable entire bond',
            'Both members down would disconnect this rack.',
          ],
        ],
        [
          ['Replace fiber jumper', 'RX now −4.4 dBm. Carrier detected.'],
          [
            'Swap optical module',
            'The local module passed. The known-good jumper already isolated the problem.',
          ],
          ['Increase MTU', 'Frame size does not restore weak optical power.'],
        ],
        [
          ['Rejoin LACP', 'Both links collecting and distributing traffic.'],
          ['Force static bond', 'The peer expects LACP negotiation.'],
        ],
        [
          [
            'Measure new CRC deltas',
            '60 seconds under load. No new CRC errors.',
          ],
          [
            'Reset counters only',
            'A zeroed counter is not a measurement. Sample new traffic.',
          ],
        ],
      ],
      hints: [
        'Collect port counters, optical power and loopback evidence.',
        'Select Port ' +
          link +
          ' and drain only that member. Fit an OM4 duplex LC–LC jumper.',
        'Rejoin LACP, then measure new CRC deltas.',
      ],
      lesson:
        'A CRC failure means a corrupted frame. Weak receive power and a passing jumper substitution point to the fiber path. Compare new errors over time, since historical counters persist.',
      success: '2 × 10 Gb/s   •   RX healthy   •   0 new CRC',
    },
    {
      title: 'Single feed',
      rack: 2,
      priority: 'P2',
      system: 'Power',
      host: 'db-03',
      unit: 'U12',
      brief:
        'Database traffic looks normal, but a power redundancy alarm is active. Identify which component lost output.',
      metric: 'Active supplies',
      values: ['1 / 2', '1 / 2', '1 / 2', '2 / 2', '2 / 2'],
      steps: [
        'Compare both feeds',
        'Check failover capacity',
        'Restore the failed supply',
        'Verify load sharing',
      ],
      checks: [
        [
          'PDU readings',
          'PDU A   231 V   steady\nPDU B   230 V   steady\nBoth branches healthy.',
        ],
        [
          'PSU telemetry',
          ['A', 'B']
            .map(
              (n) =>
                'PSU ' +
                n +
                '   AC OK   DC ' +
                (feed === n ? 'FAULT    0 W' : 'OK     540 W'),
            )
            .join('\n'),
        ],
        [
          'Power budget',
          'Installed: 2 × 800 W hot-swap modules\nPeak host draw: ' +
            (alt ? 670 : 620) +
            ' W   •   current: 540 W',
        ],
      ],
      parts: ['PDU A', 'PSU A', 'PSU B', 'PDU B'],
      part: feed === 'A' ? 1 : 2,
      need: [0, 1, 2],
      partTip:
        'Both distribution units provide AC. Choose the supply with failed DC output.',
      actions: [
        [
          [
            'Confirm single-PSU capacity',
            (alt ? 670 : 620) +
              ' W peak is within the remaining 800 W capacity.',
          ],
          ['Cycle both feeds', 'That would bring down a live database.'],
        ],
        [
          [
            'Dispatch matched PSU swap',
            'Service team completed a matched replacement. Both supplies report healthy.',
          ],
          [
            'Reset the rack PDU',
            'The upstream supply is healthy. A reset would affect other hosts.',
          ],
        ],
        [
          ['Measure both outputs', '270 W per supply. Redundancy restored.'],
          [
            'Ping database',
            'The host was reachable even with one failed supply.',
          ],
        ],
      ],
      hints: [
        'Compare the PDU, PSU and power budget reports. AC input and DC output describe different stages.',
        'Choose PSU ' +
          feed +
          ' and enter ' +
          (alt ? 130 : 180) +
          ' W of spare peak capacity.',
        'Dispatch a matched swap, then measure both outputs.',
      ],
      lesson:
        'Dual supplies can mask a hardware failure. Healthy AC input with no DC output points to the supply. Service availability alone does not prove redundancy.',
      success: 'A 270 W   •   B 270 W   •   N+1 restored',
    },
    {
      title: 'No space left',
      rack: 16,
      priority: 'P1',
      system: 'Linux',
      host: 'ingest-05',
      unit: 'U32',
      brief:
        'Ingest workers cannot create new files, yet the storage dashboard shows free capacity. Preserve customer data.',
      metric: 'Free inodes',
      values: ['0', '0', '0', '188k', '188k', '188k'],
      steps: [
        'Find the exhausted resource',
        'Contain the growth',
        'Release unused entries',
        'Prevent recurrence',
        'Verify new writes',
      ],
      checks: [
        ['Block usage', 'df -h\n/data   61%    /cache   42%    /archive   58%'],
        [
          'Inode usage',
          'df -i\n/data   38%    /cache   ' +
            (alt ? '100%' : '28%') +
            '   /archive   ' +
            (alt ? '40%' : '100%'),
        ],
        [
          'File inventory',
          '/' +
            vol +
            '/tmp • 188k expired empty fragments\nProducer: retry worker • retention disabled\n/data contains active customer objects.',
        ],
      ],
      parts: ['/data', '/cache', '/archive'],
      part: alt ? 1 : 2,
      need: [0, 1, 2],
      partTip:
        'Select the mount at 100% inode usage. Free bytes alone are insufficient.',
      actions: [
        [
          ['Pause retry worker', 'New fragment creation stopped.'],
          [
            'Restart all workers',
            'The retry loop would generate more fragments.',
          ],
        ],
        [
          [
            'Expire stale fragments',
            'Released 188,000 inodes from verified expired temporary files.',
          ],
          [
            'Delete customer objects',
            'Customer data is protected and on another mount.',
          ],
          [
            'Compress large files',
            'Reducing bytes does not free enough file entries.',
          ],
        ],
        [
          [
            'Enable retention and resume',
            'Expiry policy active. Retry worker resumed.',
          ],
          ['Keep retries paused', 'Queued work still needs a running worker.'],
        ],
        [
          [
            'Create and read test object',
            'Write and read succeeded. Ingest queue draining.',
          ],
          [
            'Check free bytes',
            'The original failure occurred with plenty of bytes free.',
          ],
        ],
      ],
      hints: [
        'Check block usage, inode usage and file inventory.',
        'Choose /' +
          vol +
          ', pause the retry worker and set expiry to ' +
          (alt ? 48 : 24) +
          ' hours.',
        'Enable retention and resume. Test actual object creation.',
      ],
      lesson:
        'Each file consumes an inode, even if empty. Millions of small files can exhaust filesystem metadata while substantial byte capacity remains.',
      success: '188k inodes free   •   Read/write passed',
    },
    {
      title: 'Stranded replicas',
      rack: 10,
      priority: 'P1',
      system: 'Switching',
      host: 'leaf-11',
      unit: 'U42',
      brief:
        'Replication failed immediately after a switch change. Physical links are up. Recover the intended network without expanding access.',
      metric: 'Replica lag',
      values: ['412 s', '412 s', '412 s', '31 s', '0 s'],
      steps: [
        'Compare intended and live state',
        'Protect the current config',
        'Correct the access VLAN',
        'Verify replication',
      ],
      checks: [
        [
          'Link state',
          'Eth 7   UP   10G   CRC 0\nEth 8   UP   10G   CRC 0\nUplink  UP   allowed VLANs 120, 240',
        ],
        [
          'Port inventory',
          'Eth 7   backup console    VLAN 30\nEth 8   replica-02        VLAN ' +
            v +
            '\nEth 9   unused            disabled',
        ],
        [
          'Live config',
          'Eth 7   access   30\nEth 8   access   ' +
            (alt ? 120 : 240) +
            '\nEth 9   shutdown\nReplica gateway unreachable.',
        ],
      ],
      parts: ['Eth 7', 'Eth 8', 'Eth 9', 'Uplink'],
      part: 1,
      need: [0, 1, 2],
      partTip:
        'Check which access port differs from its assigned VLAN in inventory.',
      actions: [
        [
          [
            'Save rollback point',
            'Current configuration captured. Scoped change authorized.',
          ],
          ['Reload switch', 'Reload interrupts all attached systems.'],
        ],
        [
          [
            'Set access VLAN ' + v,
            'Replica MAC learned on VLAN ' + v + '. Replication resumed.',
          ],
          [
            'Set access VLAN ' + (alt ? 120 : 240),
            'That is the current incorrect assignment.',
          ],
          [
            'Allow all VLANs',
            'A replica access port must carry only its assigned network.',
          ],
        ],
        [
          [
            'Check lag and commit',
            'Gateway reachable. Replica caught up. Configuration persisted.',
          ],
          [
            'Check link LED',
            'The physical port was already up. Verify the application.',
          ],
        ],
      ],
      hints: [
        'Compare link state, port inventory and live config.',
        'Select Eth 8. Save a rollback point before making the change.',
        'Set access VLAN ' +
          v +
          ' from inventory and check lag before committing.',
      ],
      lesson:
        'A physical link can be healthy while traffic lands in the wrong broadcast domain. Compare live configuration with the source of truth and verify application recovery.',
      success: 'Replica synchronized   •   Lag 0 s   •   Saved',
    },
  ].map((item, i) => ({ ...item, rack: (item.rack + run * 5) % 24 }))
}
