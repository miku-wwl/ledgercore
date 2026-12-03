import { expect, test } from '@playwright/test'

const password = 'LedgerCore-E2E-Password!'

async function register(page: import('@playwright/test').Page, name: string, email: string) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Create an account' }).click()
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Banking overview' })).toBeVisible()
}

async function openAccount(page: import('@playwright/test').Page, name: string) {
  const firstAccountCta = page.getByRole('button', { name: 'Open your first account' })
  if (await firstAccountCta.count()) await firstAccountCta.click()
  else await page.getByRole('button', { name: 'Open account', exact: true }).first().click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Account name').fill(name)
  await dialog.getByRole('button', { name: 'Open account', exact: true }).click()
  await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible()
}

test('registers, transfers, recovers a lost response, pages history, and enforces ownership', async ({ page, browser }) => {
  const aliceEmail = `e2e-${crypto.randomUUID()}@example.test`
  await register(page, 'Alex Ledger', aliceEmail)
  await expect(page.getByRole('heading', { name: 'Banking overview' })).toBeVisible()
  await openAccount(page, 'Everyday account')
  await page.getByRole('button', { name: 'Open account', exact: true }).first().click()
  const secondDialog = page.getByRole('dialog')
  await secondDialog.getByLabel('Account name').fill('Savings account')
  await secondDialog.getByRole('button', { name: 'Open account', exact: true }).click()
  await expect(page.getByRole('link', { name: /Savings account/ })).toBeVisible()

  const transferNav = page.getByRole('link', { name: 'Transfer', exact: true })
  await transferNav.click()
  const sourceSelect = page.getByLabel('From account')
  const targetSelect = page.getByLabel('To account')
  await sourceSelect.selectOption({ label: 'Everyday account · NZ$1,000.00' })
  await targetSelect.selectOption({ label: 'Savings account' })

  await page.getByLabel('Amount').fill('2000.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Confirm transfer/ }).click()
  await expect(page.getByRole('alert').getByText('Transfer not posted')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('not have enough available funds')

  await page.getByLabel('Amount').fill('30.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Confirm transfer/ }).click()
  await expect(page.getByRole('heading', { name: 'Transfer complete' })).toBeVisible()
  await page.getByRole('button', { name: 'Make another transfer' }).click()

  let droppedTransferId = ''
  const recoveryKeys: string[] = []
  let dropFirstTransferResponse = true
  await page.route('**/api/transfers', async (route) => {
    recoveryKeys.push(route.request().headers()['idempotency-key'])
    if (dropFirstTransferResponse) {
      dropFirstTransferResponse = false
      const response = await route.fetch()
      expect(response.status()).toBe(200)
      const body = await response.json() as { transferId: string }
      droppedTransferId = body.transferId
      await route.abort('internetdisconnected')
      return
    }
    await route.continue()
  })

  await page.getByLabel('Amount').fill('25.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Confirm transfer/ }).evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })
  await expect(page.getByRole('alert').getByText('Transfer result unknown')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('original request is saved')

  await page.reload()
  await expect(page.getByRole('alert').getByText('Transfer result unknown')).toBeVisible()
  await page.getByRole('button', { name: 'Check the saved transfer' }).click()
  await expect(page.getByRole('heading', { name: 'Transfer complete' })).toBeVisible()
  await expect(page.getByText(droppedTransferId)).toBeVisible()
  expect(recoveryKeys).toEqual([expect.any(String), recoveryKeys[0]])

  await page.getByRole('button', { name: 'Make another transfer' }).click()
  await page.getByLabel('Amount').fill('1.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Confirm transfer/ }).click()
  await expect(page.getByRole('heading', { name: 'Transfer complete' })).toBeVisible()
  await page.getByRole('button', { name: 'Make another transfer' }).click()
  await page.getByLabel('Amount').fill('2.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Confirm transfer/ }).click()
  await expect(page.getByRole('heading', { name: 'Transfer complete' })).toBeVisible()

  await page.getByRole('link', { name: 'Overview', exact: true }).click()
  await expect(page.getByTestId('total-balance')).toHaveText('NZ$2,000.00')
  await expect(page.getByRole('link', { name: /Everyday account/ })).toContainText('NZ$942.00')
  await expect(page.getByRole('link', { name: /Savings account/ })).toContainText('NZ$1,058.00')

  await page.getByRole('link', { name: /Everyday account/ }).click()
  await expect(page.getByText('Ledger and projection match')).toBeVisible()

  await page.getByRole('link', { name: 'History', exact: true }).click()
  await page.getByLabel('Choose account for transaction history').selectOption({ label: 'Everyday account' })
  await expect(page.getByRole('button', { name: /Outgoing 25.00 NZD with Savings account/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Load older activity/ })).toBeVisible()
  await page.getByRole('button', { name: /Load older activity/ }).click()
  await expect(page.getByRole('button', { name: /Outgoing 30.00 NZD with Savings account/ })).toBeVisible()
  await page.getByRole('button', { name: /Outgoing 25.00 NZD with Savings account/ }).click()
  await expect(page.getByRole('dialog').getByText('Balanced journal entry')).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('This account')
  await expect(page.getByRole('dialog')).toContainText('Counterparty')

  const bobContext = await browser.newContext()
  const bobPage = await bobContext.newPage()
  const bobEmail = `e2e-bob-${crypto.randomUUID()}@example.test`
  await register(bobPage, 'Robin Counterparty', bobEmail)
  await expect(bobPage.getByRole('heading', { name: 'Banking overview' })).toBeVisible()
  await openAccount(bobPage, 'Robin account')
  const bobAccountHref = await bobPage.getByRole('link', { name: /Robin account/ }).getAttribute('href')
  const bobAccountId = bobAccountHref?.split('/').at(-1)
  expect(bobAccountId).toBeTruthy()
  const unauthorizedStatus = await page.evaluate(async (id) => {
    const response = await fetch(`/api/accounts/${id}`, { credentials: 'include' })
    return response.status
  }, bobAccountId)
  expect(unauthorizedStatus).toBe(404)

  await bobContext.close()
  await page.getByRole('button', { name: 'Close' }).click().catch(() => undefined)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
  await page.getByLabel('Email').fill(aliceEmail)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByTestId('total-balance')).toHaveText('NZ$2,000.00')

  await page.screenshot({ path: test.info().outputPath('banking-dashboard-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click()
  await expect(page.getByRole('dialog').getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: test.info().outputPath('banking-dashboard-mobile.png'), fullPage: false })
})

const legacyStorageKey = 'ledgercore.pending-transfer.v1'

test('keeps an unowned legacy request quarantined across account switches', async ({ page }) => {
  const aliceEmail = `legacy-alice-${crypto.randomUUID()}@example.test`
  await register(page, 'Alex Legacy', aliceEmail)
  await openAccount(page, 'Old owner everyday')
  await openAccount(page, 'Old owner savings')
  const accounts = await (await page.request.get('/api/accounts')).json()
  const session = await (await page.request.get('/api/auth/me')).json()
  const raw = JSON.stringify({
    intent: { sourceAccountId: accounts[0].id, targetAccountId: accounts[1].id, amount: '77.43' },
    idempotencyKey: 'quarantined-previous-key',
  })
  await page.evaluate(({ slot, value }) => sessionStorage.setItem(slot, value), { slot: legacyStorageKey, value: raw })

  const requests: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/transfers') {
      requests.push(request.postDataJSON().amount)
    }
  })
  await page.goto('/transfer')
  const review = page.getByRole('button', { name: 'Review transfer' })
  await expect(page.getByText('Unverified saved transfer')).toBeVisible()
  await expect(review).toBeDisabled()
  await expect(page.getByLabel('Amount')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Check the saved transfer' })).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('legacy-gate.png'), fullPage: true })

  await page.getByRole('link', { name: 'Review my transaction history' }).click()
  await expect(page.getByRole('heading', { name: 'Transaction history' })).toBeVisible()
  await expect(page.getByLabel('Choose account for transaction history')).toContainText('Old owner everyday')
  await page.getByRole('link', { name: 'Transfer', exact: true }).click()
  await page.getByRole('button', { name: 'Acknowledge and continue' }).click()
  const acknowledgement = page.getByRole('dialog', { name: 'Continue to a separate transfer?' })
  await expect(acknowledgement).toContainText('remains unknown')
  await page.screenshot({ path: test.info().outputPath('legacy-acknowledgement.png'), fullPage: true })
  await acknowledgement.getByRole('button', { name: 'Cancel' }).click()
  await expect(review).toBeDisabled()
  await page.getByRole('button', { name: 'Acknowledge and continue' }).click()
  await acknowledgement.getByRole('button', { name: 'Continue to a separate transfer' }).click()
  await expect(review).toBeEnabled()
  expect(requests).toEqual([])

  await page.getByLabel('From account').selectOption({ label: 'Old owner everyday · NZ$1,000.00' })
  await page.getByLabel('To account').selectOption({ label: 'Old owner savings' })
  await page.getByLabel('Amount').fill('13.79')
  await review.click()
  await page.getByRole('button', { name: 'Confirm transfer' }).click()
  await expect(page.getByRole('heading', { name: 'Transfer complete' })).toBeVisible()
  expect(requests).toEqual(['13.79'])

  const scoped = `ledgercore.pending-transfer.v2:${session.id}`
  await page.evaluate(({ slot, value }) => sessionStorage.setItem(slot, value), {
    slot: scoped, value: JSON.stringify({ ...JSON.parse(raw), customerId: session.id }),
  })
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
  await register(page, 'Robin Legacy', `legacy-robin-${crypto.randomUUID()}@example.test`)
  await openAccount(page, 'Other owner everyday')
  await openAccount(page, 'Other owner savings')
  await page.getByRole('link', { name: 'Transfer', exact: true }).click()
  await expect(page.getByText('Unverified saved transfer')).toBeVisible()
  await expect(review).toBeDisabled()
  await expect(page.getByLabel('Amount')).toHaveValue('')
  await expect(page.getByLabel('From account')).not.toContainText('Old owner')
  await expect(page.getByRole('button', { name: 'Check the saved transfer' })).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText('quarantined-previous-key')
  await page.getByRole('link', { name: 'Review my transaction history' }).click()
  await expect(page.getByLabel('Choose account for transaction history')).not.toContainText('Old owner')

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to continue' })).toBeVisible()
  await page.getByLabel('Email').fill(aliceEmail)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.getByRole('link', { name: 'Transfer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Check the saved transfer' })).toBeVisible()
  await expect(review).toBeDisabled()
  expect(await page.evaluate((slot) => sessionStorage.getItem(slot), legacyStorageKey)).toBe(raw)
  expect(requests).toEqual(['13.79'])
})

test('retains malformed legacy bytes when account history is unavailable', async ({ page }) => {
  await register(page, 'Offline history', `legacy-offline-${crypto.randomUUID()}@example.test`)
  await openAccount(page, 'History everyday')
  await openAccount(page, 'History savings')
  const malformed = '{"not-readable":'
  await page.evaluate(({ slot, value }) => sessionStorage.setItem(slot, value), { slot: legacyStorageKey, value: malformed })
  await page.route('**/api/accounts/*/transactions*', (route) => route.abort('internetdisconnected'))
  await page.goto('/transfer')
  await page.getByRole('link', { name: 'Review my transaction history' }).click()
  await expect(page.getByText('History could not be loaded.')).toBeVisible({ timeout: 10_000 })
  await page.getByRole('link', { name: 'Transfer', exact: true }).click()
  await page.getByRole('button', { name: 'Acknowledge and continue' }).click()
  await expect(page.getByRole('dialog')).toContainText('even if your history is empty or unavailable')
  await page.getByRole('button', { name: 'Continue to a separate transfer' }).click()
  await expect(page.getByRole('button', { name: 'Review transfer' })).toBeEnabled()
  await expect(page.getByText('The saved request remains unverified.')).toBeVisible()
  expect(await page.evaluate((slot) => sessionStorage.getItem(slot), legacyStorageKey)).toBe(malformed)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Review transfer' })).toBeDisabled()
})

test('blocks new transfer confirmation when the original key cannot be saved', async ({ page }) => {
  await register(page, 'Storage unavailable', `storage-blocked-${crypto.randomUUID()}@example.test`)
  await openAccount(page, 'Storage everyday')
  await openAccount(page, 'Storage savings')
  const transfers: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/transfers') {
      transfers.push(request.url())
    }
  })
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('ledgercore.pending-transfer.v2:')) throw new DOMException('Blocked', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
  await page.goto('/transfer')
  await page.getByLabel('From account').selectOption({ label: 'Storage everyday · NZ$1,000.00' })
  await page.getByLabel('To account').selectOption({ label: 'Storage savings' })
  await page.getByLabel('Amount').fill('1.00')
  await page.getByRole('button', { name: 'Review transfer' }).click()
  await page.getByRole('button', { name: 'Confirm transfer' }).click()
  await expect(page.getByRole('alert')).toContainText('could not save this request')
  expect(transfers).toEqual([])
})
