import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('canvas[width]')).toBeVisible()
})

test('seek, step, change camera and speed, and finish a replay', async ({ page }) => {
  await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Starting chess position')
  await button(page, '9. White Nf5').click()
  await expect(page.locator('[aria-current="step"]')).toHaveText('Nf5')
  await button(page, 'Previous move').click()
  await expect(page.locator('[aria-current="step"]')).toHaveText('Qg5')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[aria-current="step"]')).toHaveText('Nf5')
  await button(page, '4. White Kf1').click()
  await expect(page.locator('.move-cue')).toHaveText('4. Kf1')
  await expect(button(page, 'Camera, White POV')).toBeVisible()
  await button(page, 'Flip board').click()
  await button(page, 'Camera, Black POV').click()
  await button(page, 'Cinematic').click()
  await button(page, 'Camera, Cinematic').click()
  await button(page, 'Overview').click()
  await button(page, 'Fullscreen').click()
  await button(page, 'Exit fullscreen').click()
  await button(page, 'Playback speed, 1×').click()
  await button(page, '2×').click()
  await button(page, 'First position').click()
  await button(page, 'Play').click()
  await expect(page.locator('.move-cue')).toBeVisible()
  await button(page, 'Pause').click()
  await expect(button(page, 'Play')).toBeEnabled()
  await button(page, 'End').click()
  await expect(page.locator('.outcome')).toContainText('White wins')
  await button(page, 'Replay').click()
  await expect(page.locator('.outcome')).toHaveCount(0)
})

test('phone accepts a PGN file after rejecting an illegal move without losing the current match', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await button(page, 'Import game').click()
  await button(page, 'PGN file or text').click()
  await page.getByLabel('Paste PGN').fill('1. e5')
  await page.getByRole('dialog').getByText('Import game', { exact: true }).last().click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('h1')).toHaveText('The Immortal Game')
  await page.locator('input[type=file]').setInputFiles({
    name: 'example.pgn',
    mimeType: 'application/x-chess-pgn',
    buffer: Buffer.from('[Event "Phone upload"]\n\n1. d4 d5 2. c4 *'),
  })
  await expect(page.getByLabel('Paste PGN')).toHaveValue(/d4/)
  await page.getByRole('dialog').getByRole('button', { name: 'Import game' }).click()
  await expect(page.locator('h1')).toHaveText('Phone upload')
  await button(page, 'Next move').click()
  await expect(page.locator('.move-cue')).toHaveText('1. d4')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('selects an archived game by month and link, including ratings and clock comments', async ({ page }) => {
  const url = 'https://www.chess.com/game/live/34567890'
  await page.route('**/api/archive/**', async (route) => {
    const path = route.request().url()
    if (path.endsWith('/archives'))
      return route.fulfill({
        json: {
          archives: ['2024/01', '2024/07'].map((m) => 'https://api.chess.com/pub/player/mila/games/' + m),
        },
      })
    return route.fulfill({
      json: {
        games: path.endsWith('/07')
          ? []
          : [
              {
                url,
                rules: 'chess',
                white: { username: 'Mila' },
                black: { username: 'Kurt' },
                time_class: 'blitz',
                end_time: 1704124800,
                pgn: '[White "Mila"]\n[Black "Kurt"]\n[WhiteElo "1300"]\n\n1. c4 {[%clk 0:02:55.1]} e5 1-0',
              },
            ],
      },
    })
  })
  await button(page, 'Import game').click()
  await button(page, 'Chess.com').click()
  await page.getByLabel('Chess.com username').fill('Mila')
  await button(page, 'Find games').click()
  await expect(page.getByRole('status')).toHaveText(/No matching/)
  await page.getByLabel('Archive month').selectOption('2024/01')
  await page.getByLabel('Opponent, game link or ID').fill(url)
  await page.getByRole('button', { name: /Mila vs Kurt/ }).click()
  await button(page, 'Next move').click()
  await expect(page.locator('.game-card')).toContainText('1300')
  await expect(page.locator('.clock')).toHaveText('02:55')
})

test('cancels an export, then downloads a valid MP4 from a new replay', async ({ page }) => {
  test.setTimeout(90000)
  await button(page, 'Export video').click()
  await button(page, 'Create video').click()
  await button(page, 'Cancel export').click()
  await button(page, 'Import game').click()
  await button(page, 'PGN file or text').click()
  await page.getByLabel('Paste PGN').fill('[White "Red"]\n[Black "Blue"]\n\n1. f3 e5 2. g4 Qh4#')
  await page.locator('dialog .primary').click()
  await button(page, 'Export video').click()
  await page.getByLabel('Resolution').selectOption('480')
  await page.locator('.video-settings select').last().selectOption('3')
  await button(page, 'Create video').click()
  const link = page.getByRole('link', { name: 'Download MP4' })
  await expect(link).toBeVisible({ timeout: 65000 })
  const event = page.waitForEvent('download')
  await link.click()
  const download = await event
  expect(download.suggestedFilename()).toBe('Red-vs-Blue.mp4')
  const bytes = await readFile(await download.path())
  expect(bytes.toString('ascii', 4, 8)).toBe('ftyp')
  for (const box of ['moov', 'mdat', 'avc1', 'mp4a']) expect(bytes.includes(box)).toBe(true)
  expect(bytes.length).toBeGreaterThan(30000)
})

test('story captions follow a seek, survive mute and are optional in the player and film', async ({
  page,
}) => {
  test.setTimeout(70000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  const seek = async (value: number) => {
    await page.locator('.scrubber').evaluate((el, t) => {
      const update = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      update.call(el, String(t))
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, value)
  }
  const line = page.locator('.narration')
  const stage = page.locator('.viewport canvas')
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(button(page, 'Story')).toHaveAttribute('aria-pressed', 'true')
  await seek(10.858)
  await expect(line).toHaveText(/stone cry out|already gone/)
  const firstLoss = await line.innerText()
  const pose = await stage.screenshot()
  await seek(127.25)
  await expect(line).toHaveText(/The queen (saw the ending|took one last look)/)
  await seek(10.858)
  await expect(line).toHaveText(firstLoss)
  expect((await stage.screenshot()).equals(pose)).toBe(true)
  await page.keyboard.press('m')
  await expect(button(page, 'Unmute')).toBeEnabled()
  await expect(line).toBeVisible()
  await button(page, 'Story').click()
  await expect(button(page, 'Story')).toHaveAttribute('aria-pressed', 'false')
  await expect(line).toHaveCount(0)
  await expect(page.locator('.move-cue')).toHaveText('2... exf4')
  await button(page, 'Export video').click()
  await expect(page.getByRole('checkbox', { name: 'Include sound effects' })).toBeChecked()
  await button(page, 'Cancel').click()
  await page.keyboard.press('s')
  await expect(line).toBeVisible()
  await button(page, 'Export video').click()
  await page.getByRole('checkbox', { name: 'Include narration and sound effects' }).uncheck()
  await expect(page.locator('.hint')).toContainText('Story captions · Silent')
  await button(page, 'Cancel').click()
  await button(page, 'Camera, White POV').click()
  await button(page, 'Overview').click()
  await expect(line).toHaveCount(0)
  await expect(button(page, 'Story')).toHaveCount(0)
  await button(page, 'Unmute').click()
  await button(page, 'Play').click()
  await expect(button(page, 'Pause')).toBeVisible()
  await button(page, 'Pause').click()
  await expect(button(page, 'Play')).toBeVisible()
  expect(errors).toEqual([])
})

test('a PGN annotation highlights the move in Black POV and keeps that seat for export', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await button(page, 'Camera, White POV').click()
  await button(page, 'Black POV').click()
  await button(page, 'Import game').click()
  await page.getByLabel('Paste PGN').fill('1.e4 e5 $3 2.Nf3 *')
  await page.locator('dialog .primary').click()
  await button(page, '1. Black e5 brilliant').click()
  await expect(page.locator('.move-cue')).toContainText('!! Brilliant')
  await button(page, 'Next move').click()
  await expect(page.locator('.move-cue')).not.toContainText('Brilliant')
  await expect(button(page, 'Camera, Black POV')).toBeVisible()
  await button(page, 'Export video').click()
  await expect(page.locator('.film-summary')).toContainText('Player POV · Black side')
})

test('fixed POV keeps the selected side when switching away from tracking', async ({ page }) => {
  await button(page, 'Camera, White POV').click()
  await button(page, 'Black POV').click()
  await button(page, 'Camera, Black POV').click()
  await button(page, 'Fixed POV').click()
  await expect(button(page, 'Flip board')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Export video').click()
  await expect(page.locator('.film-summary')).toContainText('Fixed POV · Black side')
})

test('story shuffles the opening on replay and retains it when paused or rewound', async ({ page }) => {
  const line = page.locator('.narration')
  const start = async () => {
    await expect(line).toBeVisible()
    await button(page, 'Pause').click()
    return line.innerText()
  }
  await button(page, 'Play').click()
  const first = await start()
  await button(page, 'First position').click()
  await button(page, 'Play').click()
  expect(await start()).toEqual(first)
  await button(page, 'End').click()
  await button(page, 'Replay').click()
  const second = await start()
  expect(new Set([first, second])).toEqual(
    new Set(['At moonrise, the stone began to breathe.', 'Did you see that? The statues moved.']),
  )
})
