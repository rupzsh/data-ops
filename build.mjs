import fs from 'node:fs'
import { build } from 'esbuild'
let js = (
  await build({
    entryPoints: ['main.js'],
    bundle: true,
    minify: true,
    write: false,
    legalComments: 'none',
  })
).outputFiles[0].text
let font = ''
for (let [name, w, alias] of [
  ['barlow-condensed', 700, 'Display'],
  ['barlow', 500, 'Text'],
  ['barlow', 700, 'Text'],
  ['ibm-plex-mono', 500, 'Mono'],
]) {
  let data = fs
    .readFileSync(
      'node_modules/@fontsource/' +
        name +
        '/files/' +
        name +
        '-latin-' +
        w +
        '-normal.woff2',
    )
    .toString('base64')
  font +=
    '@font-face{font-family:' +
    alias +
    ';font-weight:' +
    w +
    ';src:url(data:font/woff2;base64,' +
    data +
    ')}'
}
const notices = [
  'three',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/ibm-plex-mono',
]
  .map(
    (n) => n + '\n' + fs.readFileSync('node_modules/' + n + '/LICENSE', 'utf8'),
  )
  .join('\n\n')
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync(
  'dist/index.html',
  '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Data Ops by @rupzsh • Data Center Simulator</title><style>' +
    font +
    fs.readFileSync('style.css') +
    '</style><body><main id="ui"></main><script>' +
    js.replaceAll('</script', '<\\/script') +
    '</script><template id="licenses">' +
    notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
    '</template>',
)
