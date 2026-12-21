import { describe, it, expect } from 'vitest';
import * as pwaVite from '../../src/vite/index.js';

describe('createAgentManifestFields (@qozara/pwa-vite)', () => {
  it('generates standard WebAPK share_target and navigate-existing launch_handler fields', () => {
    const createFn = (pwaVite as Record<string, unknown>).createAgentManifestFields as (
      opts?: Record<string, unknown>
    ) => Record<string, unknown>;
    expect(typeof createFn).toBe('function');

    const fields = createFn();
    expect(fields).toEqual({
      share_target: {
        action: '/',
        method: 'GET',
        enctype: 'application/x-www-form-urlencoded',
        params: {
          title: 'qozara_share_title',
          text: 'qozara_share_text',
          url: 'qozara_share_url',
        },
      },
      launch_handler: {
        client_mode: 'navigate-existing',
      },
    });
  });

  it('allows overriding share action path and client_mode', () => {
    const createFn = (pwaVite as Record<string, unknown>).createAgentManifestFields as (
      opts?: Record<string, unknown>
    ) => Record<string, unknown>;

    const fields = createFn({
      actionPath: '/app/',
      clientMode: 'focus-existing',
    });
    expect(fields).toMatchObject({
      share_target: {
        action: '/app/',
      },
      launch_handler: {
        client_mode: 'focus-existing',
      },
    });
  });
});
