import fs from 'node:fs'
import { record } from './hq.mjs'
// The Gilded Delve on a local production build (npm run build && npx next start -p 3000).
// node capture/hq-delve.mjs <frames dir> <saved game .json: one purchase away from a Merchant's visit>
const [out, savedGame] = process.argv.slice(2)
const url = 'http://localhost:3000'
const { state, buy } = JSON.parse(fs.readFileSync(savedGame, 'utf8'))
const prefs = { 'gd.learn': { asked: true, done: [] }, 'gd.profile': { name: 'Mira', portrait: 'frost-baron', frame: 'frame-gold' }, 'gd.settings': { seatIntro: false }, 'gd.pace': 0.5 }
const at = async (p, l) => {
  const b = await l.boundingBox()
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 })
}
await record(out + '/gildeddelve', async (p, r) => {
  const press = async (l, after = 300) => {
    await at(p, l)
    await r.wait(140)
    await l.click()
    await r.wait(after)
  }
  await p.addInitScript((s) => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))), prefs)
  await p.goto(url)
  const play = p.getByRole('button', { name: 'Play', exact: true })
  await play.waitFor()
  await p.waitForTimeout(1500)
  await r.start()
  r.mark('Play against bots, or with friends on one device')
  await r.wait(700)
  await press(play, 900)
  await press(p.getByRole('button', { name: 'Play local' }), 700)
  await press(p.getByRole('button', { name: 'Start game' }), 0)
  r.mark('The market is dealt from its three decks')
  await p.getByRole('timer').waitFor()
  await r.wait(1500)
  r.mark('Take three gems of different colours')
  for (const g of ['Diamond', 'Sapphire', 'Emerald']) await press(p.getByRole('button', { name: new RegExp(`^${g} pile`) }), 160)
  await press(p.getByRole('button', { name: 'Take gems' }), 1500)
  // The same table later in a game: the purchase that brings a Merchant.
  await r.hold(async () => {
    await p.evaluate((g) => localStorage.setItem('gd.game', g), JSON.stringify({ state, log: [] }))
    await p.goto(url)
    await p.getByRole('button', { name: 'Continue game' }).click()
    await p.getByRole('timer').waitFor()
    await p.waitForTimeout(2200)
  })
  r.mark('Every card you own makes the next one cheaper')
  await r.wait(400)
  await press(p.locator(`.market [data-card-id="${buy}"]`), 900)
  await press(p.getByRole('button', { name: 'Buy', exact: true }), 0)
  r.mark('Meet a Merchant’s request and they visit you')
  await r.wait(3600)
})
