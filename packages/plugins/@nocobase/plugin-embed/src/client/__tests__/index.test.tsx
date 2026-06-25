/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const registerExtraMenuItems = vi.fn();
const pluginSettingsAdd = vi.fn();
const routerAdd = vi.fn();
const schemaSettingsAddItem = vi.fn();

interface MockApp {
  getRouteUrl?: (name: string) => string;
  pluginSettingsManager?: { add: typeof pluginSettingsAdd };
  router: { add: typeof routerAdd };
  schemaSettingsManager: { addItem: typeof schemaSettingsAddItem };
  apiClient?: {
    auth: { setToken: ReturnType<typeof vi.fn> };
    createStorage: ReturnType<typeof vi.fn>;
    storage?: unknown;
    storagePrefix: string;
  };
}

type PluginEmbedClientConstructor = new (app: MockApp) => {
  beforeLoad(): Promise<void>;
  load(): Promise<void>;
};

vi.mock('@nocobase/client', () => {
  class Plugin {
    app: MockApp;
    pluginSettingsManager: MockApp['pluginSettingsManager'];
    router: MockApp['router'];
    schemaSettingsManager: MockApp['schemaSettingsManager'];

    constructor(app: MockApp) {
      this.app = app;
      this.pluginSettingsManager = app.pluginSettingsManager;
      this.router = app.router;
      this.schemaSettingsManager = app.schemaSettingsManager;
    }
  }

  return {
    PageTabs: () => null,
    Plugin,
    RootPageModel: {
      registerExtraMenuItems,
    },
    useAPIClient: () => ({}),
    useRequest: () => ({ data: [], loading: false, refresh: vi.fn() }),
  };
});

describe('PluginEmbedClient', () => {
  beforeEach(() => {
    pluginSettingsAdd.mockClear();
    registerExtraMenuItems.mockClear();
    routerAdd.mockClear();
    schemaSettingsAddItem.mockClear();
  });

  it('registers copy embed link actions for legacy and flow pages', async () => {
    const { default: PluginEmbedClient } = await import('../index');
    const app = {
      pluginSettingsManager: { add: pluginSettingsAdd },
      router: { add: routerAdd },
      schemaSettingsManager: { addItem: schemaSettingsAddItem },
    };

    const plugin = new (PluginEmbedClient as unknown as PluginEmbedClientConstructor)(app);

    await plugin.load();

    expect(schemaSettingsAddItem).toHaveBeenCalledWith(
      'PageSettings',
      'embed',
      expect.objectContaining({
        type: 'item',
      }),
    );
    expect(registerExtraMenuItems).toHaveBeenCalledWith(
      expect.objectContaining({
        group: 'common-actions',
        keyPrefix: 'embed',
      }),
    );
  });

  it('registers a block-level embed route under the source page path', async () => {
    const { default: PluginEmbedClient } = await import('../index');
    const app = {
      pluginSettingsManager: { add: pluginSettingsAdd },
      router: { add: routerAdd },
      schemaSettingsManager: { addItem: schemaSettingsAddItem },
    };

    const plugin = new (PluginEmbedClient as unknown as PluginEmbedClientConstructor)(app);

    await plugin.load();

    expect(routerAdd).toHaveBeenCalledWith(
      'embed.block',
      expect.objectContaining({
        path: '/embed/:name/:blockUid',
      }),
    );
  });

  it('registers thin shell routes for named embedded pages', async () => {
    const { default: PluginEmbedClient } = await import('../index');
    const app = {
      pluginSettingsManager: { add: pluginSettingsAdd },
      router: { add: routerAdd },
      schemaSettingsManager: { addItem: schemaSettingsAddItem },
    };

    const plugin = new (PluginEmbedClient as unknown as PluginEmbedClientConstructor)(app);

    await plugin.load();

    expect(routerAdd).toHaveBeenCalledWith(
      'embed-shell',
      expect.objectContaining({
        path: '/embed-shell',
      }),
    );
    expect(routerAdd).toHaveBeenCalledWith(
      'embed-shell.page',
      expect.objectContaining({
        path: '/embed-shell/:pageKey',
      }),
    );

    const pageRoute = routerAdd.mock.calls.find(([name]) => name === 'embed-shell.page')?.[1];
    expect(pageRoute?.Component.displayName).toBe('EmbedShellLayout');
  });

  it('accepts URL tokens on thin shell routes', async () => {
    const { default: PluginEmbedClient } = await import('../index');
    const setToken = vi.fn();
    const createStorage = vi.fn(() => 'session-storage');
    const app = {
      getRouteUrl: (name: string) => `/${name}`,
      pluginSettingsManager: { add: pluginSettingsAdd },
      router: { add: routerAdd },
      schemaSettingsManager: { addItem: schemaSettingsAddItem },
      apiClient: {
        auth: { setToken },
        createStorage,
        storage: undefined,
        storagePrefix: '',
      },
    };
    window.history.replaceState({}, '', '/embed-shell/roles?token=test-token');

    const plugin = new (PluginEmbedClient as unknown as PluginEmbedClientConstructor)(app);

    await plugin.beforeLoad();

    expect(setToken).toHaveBeenCalledWith('test-token');
    expect(createStorage).toHaveBeenCalledWith('sessionStorage');
    expect(app.apiClient.storage).toBe('session-storage');
  });

  it('registers the embed shell configuration page', async () => {
    const { default: PluginEmbedClient } = await import('../index');
    const app = {
      pluginSettingsManager: { add: pluginSettingsAdd },
      router: { add: routerAdd },
      schemaSettingsManager: { addItem: schemaSettingsAddItem },
    };

    const plugin = new (PluginEmbedClient as unknown as PluginEmbedClientConstructor)(app);

    await plugin.load();

    expect(pluginSettingsAdd).toHaveBeenCalledWith(
      'embed.shell-pages',
      expect.objectContaining({
        Component: expect.any(Function),
      }),
    );
  });
});
