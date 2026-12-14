import { describe, expect, it, vi } from 'vitest';
import { UserFacingError, errorResponse, isUnreadableInput } from './errors';

describe('errorResponse', () => {
  it('passes user-facing messages through', async () => {
    const res = errorResponse(new UserFacingError('Too big', 413), { context: 't', fallback: 'x' });
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: 'Too big' });
  });

  it('answers 422, not 500, for a file the image library cannot read', async () => {
    expect(isUnreadableInput(new Error('Input buffer contains unsupported image format'))).toBe(true);
    expect(isUnreadableInput(new Error('VipsJpeg: Premature end of input file'))).toBe(true);
    expect(isUnreadableInput(new Error('ECONNRESET'))).toBe(false);
    const res = errorResponse(new Error('Input buffer contains unsupported image format'), { context: 't', fallback: 'Could not read this image.' });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: 'Could not read this image.' });
  });

  it('hides internal errors behind the fallback', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = errorResponse(new Error('/srv/secret path exploded'), { context: 't', fallback: 'Something went wrong.' });
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Something went wrong.' });
  });
});
