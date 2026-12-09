import { describe, expect, it } from 'vitest';

import { crestsThatFit } from './matchDayCrests';

describe('M02 crest row', () => {
  it('fits all ten across the Figma width (328pt)', () => {
    expect(crestsThatFit(328, 10)).toBe(10);
  });
  it('drops crests from the right on a narrower card', () => {
    expect(crestsThatFit(311, 10)).toBe(9);
  });
  it('never shows more crests than it has', () => {
    expect(crestsThatFit(400, 4)).toBe(4);
    expect(crestsThatFit(0, 10)).toBe(0);
  });
});
