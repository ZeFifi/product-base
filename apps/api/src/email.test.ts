import { describe, expect, it, vi } from 'vitest';

import { createMailer } from './email.ts';

describe('createMailer', () => {
  it('writes the e-mail to the log instead of sending it when there is no API key', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const send = createMailer({ EMAIL_FROM: 'Product Base <hello@example.com>' });

    await send({ to: 'user@example.com', subject: 'Welcome', html: '<p>Hello</p>' });

    expect(log).toHaveBeenCalledWith(expect.stringContaining('to=user@example.com'));
    log.mockRestore();
  });
});
