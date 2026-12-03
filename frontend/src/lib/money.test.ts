import { expect, test } from 'vitest'
import { formatNzd, parseNzdToMinorUnits, sumNzd } from './money'

test('NZD amounts preserve the signed 64-bit endpoint in exact cents', () => {
  expect(parseNzdToMinorUnits('92233720368547758.07')).toBe(
    9223372036854775807n
  )
  expect(parseNzdToMinorUnits('92233720368547758.08')).toBeNull()
  expect(parseNzdToMinorUnits('0.10')).toBe(10n)
  expect(parseNzdToMinorUnits('0.1')).toBeNull()
  expect(parseNzdToMinorUnits('0.00')).toBeNull()
  expect(parseNzdToMinorUnits('1e2')).toBeNull()
})

test('display and addition keep the currency decimals intact', () => {
  expect(sumNzd(['0.10', '0.20', '1000.00'])).toBe('1000.30')
  expect(formatNzd('92233720368547758.07')).toBe('NZ$92,233,720,368,547,758.07')
})
