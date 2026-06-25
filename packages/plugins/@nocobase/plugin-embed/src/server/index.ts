/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This program is offered under a commercial license.
 * For more information, see <https://www.nocobase.com/agreement>
 */

import { Plugin } from '@nocobase/server';

const defaultEmbedShellPages = [
  {
    key: 'roles',
    title: 'Role test',
    pageUid: 'pll1hobgi2y',
    blockUid: '7f2f5c8312a',
    sort: 10,
    enabled: true,
  },
  {
    key: 'users',
    title: 'User test',
    pageUid: 'k1efya70sq6',
    blockUid: '90ee26e8a04',
    sort: 20,
    enabled: true,
  },
];

export class PluginEmbedServer extends Plugin {
  async load() {
    this.app.acl.allow('embedShellPages', ['list', 'get'], 'loggedIn');
    await this.seedDefaultEmbedShellPages();
  }

  async install() {
    await this.seedDefaultEmbedShellPages();
  }

  async afterEnable() {
    await this.seedDefaultEmbedShellPages();
  }

  private async seedDefaultEmbedShellPages() {
    try {
      const repository = this.app.db.getRepository('embedShellPages');
      if (!repository) {
        return;
      }

      for (const values of defaultEmbedShellPages) {
        await repository.firstOrCreate({
          filterKeys: ['key'],
          values,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.app.log.warn(`Failed to seed embed shell pages: ${message}`);
    }
  }
}

export default PluginEmbedServer;
