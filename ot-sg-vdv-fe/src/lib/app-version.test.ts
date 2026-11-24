import { DEFAULT_APP_VERSION, resolveAppVersion } from './app-version'

test('defaults to develop when BUILD_NUMBER is unset', () => {
  expect(DEFAULT_APP_VERSION).toBe('develop')
  expect(resolveAppVersion(undefined)).toBe('develop')
})

test('defaults to develop when BUILD_NUMBER is empty', () => {
  expect(resolveAppVersion('')).toBe('develop')
})

test('uses BUILD_NUMBER verbatim', () => {
  expect(resolveAppVersion('42')).toBe('42')
  expect(resolveAppVersion('1.4.0-rc1')).toBe('1.4.0-rc1')
})
