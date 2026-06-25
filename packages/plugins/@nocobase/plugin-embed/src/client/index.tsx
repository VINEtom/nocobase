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

import { uid } from '@formily/shared';
import { PageTabs, Plugin, RootPageModel } from '@nocobase/client';
import {
  EmbedLayout,
  EmbedPage,
  EmbedShellLayout,
  copyEmbedLink,
  getEmbedUrl,
  useBlockSettingProps,
} from './EmbedLayout';
import { EmbedShellSettings } from './EmbedShellSettings';
// @ts-ignore
import pkg from './../../package.json';

const Key = 'embed';
const UrlPrefix = `/${Key}`;
const ShellKey = 'embed-shell';
const ShellUrlPrefix = `/${ShellKey}`;

function matchesRoutePrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

class PluginEmbedClient extends Plugin {
  async beforeLoad() {
    const url = new URL(window.location.href);
    const token = url.searchParams.get('token');
    const prefix = this.app.getRouteUrl('embed');
    const shellPrefix = this.app.getRouteUrl(ShellKey);
    const pathname = window.location.pathname;
    if (token && (matchesRoutePrefix(pathname, prefix) || matchesRoutePrefix(pathname, shellPrefix))) {
      this.app.apiClient.storagePrefix = `${uid().toUpperCase()}_`;
      this.app.apiClient.storage = this.app.apiClient.createStorage('sessionStorage');
      this.app.apiClient.auth.setToken(token);
    }
  }
  async load() {
    this.router.add(Key, {
      path: UrlPrefix,
      Component: EmbedLayout,
    });

    this.router.add(`${Key}.page`, {
      path: `${UrlPrefix}/:name`,
      Component: EmbedPage,
    });

    this.router.add(`${Key}.block`, {
      path: `${UrlPrefix}/:name/:blockUid`,
      Component: EmbedPage,
    });

    this.router.add(`${Key}.page.tab`, {
      path: `${UrlPrefix}/:name/tabs/:tabUid`,
      Component: PageTabs,
    });

    this.router.add(ShellKey, {
      path: ShellUrlPrefix,
      Component: EmbedShellLayout,
    });

    this.router.add(`${ShellKey}.page`, {
      path: `${ShellUrlPrefix}/:pageKey`,
      Component: EmbedShellLayout,
    });

    this.schemaSettingsManager.addItem('PageSettings', Key, {
      type: 'item',
      useComponentProps: useBlockSettingProps,
    });

    this.app.pluginSettingsManager.add(Key, {
      title: `{{t("Embed NocoBase", { ns: "${pkg.name}" })}}`,
      icon: 'LinkOutlined',
      aclSnippet: `pm.${Key}`,
    });

    this.app.pluginSettingsManager.add(`${Key}.shell-pages`, {
      title: `{{t("Embedded shell pages", { ns: "${pkg.name}" })}}`,
      Component: EmbedShellSettings,
      aclSnippet: `pm.${Key}.shell-pages`,
    });

    RootPageModel.registerExtraMenuItems({
      group: 'common-actions',
      keyPrefix: Key,
      sort: 10,
      items: (model, t) => [
        {
          key: Key,
          label: t('Copy embedded link', { ns: pkg.name }),
          onClick: () => {
            copyEmbedLink(
              getEmbedUrl(model.uid, model.uid),
              model.context.message,
              t('Copy successful', { ns: pkg.name }),
            );
          },
        },
      ],
    });
  }
}

export default PluginEmbedClient;
