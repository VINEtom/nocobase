/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { describe, expect, it, vi } from 'vitest';

vi.mock('@nocobase/client', () => ({
  useAPIClient: () => ({}),
  useRequest: () => ({ data: [], loading: false, refresh: vi.fn() }),
}));

vi.mock('../EmbedLayout', () => ({
  defaultEmbedShellPages: [],
  normalizeEmbedShellPages: () => [],
  useEmbedTranslation: () => ({ t: (key: string) => key }),
}));

describe('EmbedShellSettings', () => {
  it('parses page and block uid from a standalone embed URL', async () => {
    const { parseEmbedUrl } = await import('../EmbedShellSettings');

    expect(parseEmbedUrl('http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a')).toEqual({
      pageUid: 'pll1hobgi2y',
      blockUid: '7f2f5c8312a',
    });
  });

  it('parses embed URLs with search params, hashes, and public path prefixes', async () => {
    const { parseEmbedUrl } = await import('../EmbedShellSettings');

    expect(parseEmbedUrl('/nocobase/embed/k1efya70sq6/90ee26e8a04?token=test#top')).toEqual({
      pageUid: 'k1efya70sq6',
      blockUid: '90ee26e8a04',
    });
  });

  it('ignores URLs that are not standalone embed pages', async () => {
    const { parseEmbedUrl } = await import('../EmbedShellSettings');

    expect(parseEmbedUrl('/embed-shell/users')).toBeNull();
    expect(parseEmbedUrl('/admin/pll1hobgi2y')).toBeNull();
  });
});
