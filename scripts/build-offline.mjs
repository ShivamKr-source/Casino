import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'

const build = new URL('../dist/', import.meta.url)
const read = (path) => readFileSync(new URL(path, build), 'utf8')
let html = read('index.html')

const scripts = [...html.matchAll(/<script type="module" crossorigin src="([^"]+)"><\/script>/g)]
const styles = [...html.matchAll(/<link rel="stylesheet" crossorigin href="([^"]+)">/g)]
assert.equal(scripts.length, 1, 'The offline file needs one complete JavaScript bundle')
assert.equal(styles.length, 1, 'The offline file needs one complete CSS bundle')

const script = read(scripts[0][1])
const style = read(styles[0][1])
assert.doesNotMatch(script, /<\/script/i)
assert.doesNotMatch(style, /<\/style/i)
for (const [, url] of style.matchAll(/url\(\s*["']?([^"'\s)]+)/g)) {
  assert.ok(url.startsWith('data:') || url.startsWith('#'), 'CSS asset must be embedded for offline use')
}

const icon = readFileSync(new URL('vesper.svg', build)).toString('base64')
html = html.replace(scripts[0][0], () => '<script type="module">\n' + script + '\n</script>')
html = html.replace(styles[0][0], () => '<style>\n' + style + '\n</style>')
html = html.replace('href="./vesper.svg"', 'href="data:image/svg+xml;base64,' + icon + '"')

writeFileSync(new URL('Vesper Roulette.html', build), html)
