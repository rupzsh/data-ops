# Playtest notes

The desktop and narrow layouts were exercised in headless Chromium. The two-shift test visits an unaffected rack, checks evidence gating, intentionally makes mistakes, uses hints, reloads a partial save, completes six cases and starts a second run. The second run asserts 100 points per incident. The interaction check also uses movement, click targets, keyboard inspection and the migration slider.

Rendering checks covered five 1920 × 1080 views and a camera pass. The corridor uses tiled floor panels and overhead strips with simulated specular highlights. Equipment faces repeat across cabinets and shadows use procedural shading. Cables and LED animation add local detail. The service panel is a diagram of the unit, so it can show parts inside the chassis. Rack doors and hands are not simulated.

The test environment exposed SwiftShader software rendering. Hardware frame times and end-to-end input latency remain unmeasured. Press P in the aisle to enable the frame counter and check while moving. The idle rate is intentionally lower.

The Data Ops build also passed a Ctrl tap, release and re-entry test. Moving the mouse without pressing a button aimed at B-03. Pressing E opened the indicated rack and released pointer lock. Opening the map also released it. The profile link targets https://x.com/rupzsh.
