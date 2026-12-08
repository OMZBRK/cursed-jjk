import { offlineModeUuid } from './auth.service';

describe('offlineModeUuid', () => {
  it('matches the UUID a Paper server computes in offline mode', () => {
    expect(offlineModeUuid('Notch')).toBe('b50ad385-829d-3141-a216-7e7d7539ba7f');
  });

  it('is a dashed UUIDv3 with the IETF variant', () => {
    const uuid = offlineModeUuid('Some_Player');
    expect(uuid).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-3[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('is stable and case-sensitive', () => {
    expect(offlineModeUuid('abc')).toBe(offlineModeUuid('abc'));
    expect(offlineModeUuid('abc')).not.toBe(offlineModeUuid('ABC'));
  });
});
