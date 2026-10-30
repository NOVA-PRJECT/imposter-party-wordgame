import { afterEach, expect, test, vi } from 'vitest';
afterEach(() => vi.restoreAllMocks());
test('blocked browser storage cannot prevent the game from loading or changing sound/theme', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
  const audio = await import('../src/lib/audioManager');
  const theme = await import('../src/lib/themeManager');
  expect(() => audio.toggleMute()).not.toThrow();
  expect(() => theme.getSavedTheme()).not.toThrow();
  expect(() => theme.applyTheme('dark')).not.toThrow();
  expect(document.documentElement.dataset.theme).toBe('dark');
});
