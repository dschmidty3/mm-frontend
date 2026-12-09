// mm/src/__mocks__/uuid.js
// Manual Jest mock for the `uuid` package. uuid v13 ships ESM-only (no CJS
// build at all, "type": "module"), which CRA's jsdom test environment can't
// load, so it's redirected here via package.json's jest.moduleNameMapper.
// Produces real-looking (but not cryptographically random) v4-shaped ids —
// good enough for anything that just needs a unique key in a test.
let counter = 0;

export function v4() {
  counter += 1;
  const hex = counter.toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${hex}`;
}
