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

import { useFieldSchema } from '@formily/react';
import {
  AdminProvider,
  CurrentPageUidContext,
  CurrentRouteProvider,
  findRouteBySchemaUid,
  FlowRoute,
  KeepAlive,
  LayoutContent,
  NocoBaseDesktopRouteType,
  RemoteSchemaComponent,
  useAllAccessDesktopRoutes,
  useAPIClient,
  useCurrentPageUid,
  useCurrentUserContext,
  useRequest,
} from '@nocobase/client';
import { useFlowEngine } from '@nocobase/flow-engine';
import { App, Button, Layout, Result, Space } from 'antd';
import copy from 'copy-to-clipboard';
import React, { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
// @ts-ignore
import pkg from './../../package.json';

export interface EmbedShellPageConfig {
  key: string;
  title: string;
  pageUid: string;
  blockUid?: string;
  sort?: number;
  enabled?: boolean;
}

export const defaultEmbedShellPages: EmbedShellPageConfig[] = [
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

export const embedShellPages = defaultEmbedShellPages;

const embedShellDefaultPage = defaultEmbedShellPages[0];

export function normalizeEmbedShellPages(records?: EmbedShellPageConfig[]) {
  const pages = (records || [])
    .filter((page) => page?.key && page?.title && page?.pageUid && page.enabled !== false)
    .map((page) => ({
      key: page.key,
      title: page.title,
      pageUid: page.pageUid,
      blockUid: page.blockUid || undefined,
      sort: page.sort ?? 0,
      enabled: page.enabled !== false,
    }))
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

  return pages.length ? pages : defaultEmbedShellPages;
}

export function findEmbedShellPage(pageKey?: string, pages: EmbedShellPageConfig[] = defaultEmbedShellPages) {
  if (!pageKey) {
    return pages[0] || embedShellDefaultPage;
  }

  return pages.find((page) => page.key === pageKey);
}

function getEmbedShellPageKey(pageKey?: string, pages: EmbedShellPageConfig[] = defaultEmbedShellPages) {
  return findEmbedShellPage(pageKey, pages)?.key;
}

function getEmbedShellHref(pageKey: string, location: { search?: string; hash?: string }) {
  return `/embed-shell/${pageKey}${location.search || ''}${location.hash || ''}`;
}

export function useEmbedShellPages() {
  const api = useAPIClient();
  const result = useRequest(async () => {
    try {
      const response = await api.resource('embedShellPages').list({
        paginate: false,
        sort: ['sort'],
      });
      return normalizeEmbedShellPages(response?.data?.data);
    } catch {
      return defaultEmbedShellPages;
    }
  });

  return {
    ...result,
    data: result.data || defaultEmbedShellPages,
  };
}

let lastCopySuccessAt = 0;

export function copyEmbedLink(
  url: string,
  message: { success?: (content: string) => void } | undefined,
  successText: string,
) {
  copy(url);

  const now = Date.now();
  if (now - lastCopySuccessAt < 300) {
    return;
  }
  lastCopySuccessAt = now;
  message?.success?.(successText);
}

export const EmbedAdminLayout = () => {
  return (
    // @ts-ignore
    <Layout style={{ height: '100%', '--nb-header-height': '0px' }}>
      <LayoutContent />
    </Layout>
  );
};
Object.assign(EmbedAdminLayout, { displayName: 'EmbedAdminLayout' });

export const EmbedLayout = () => {
  const result = useCurrentUserContext();
  const noUser = result.loading === false && !result.data?.data?.id;
  if (noUser) {
    return <NotAuthorized />;
  }
  return (
    <AdminProvider>
      <EmbedAdminLayout />
    </AdminProvider>
  );
};
Object.assign(EmbedLayout, { displayName: 'EmbedLayout' });

export function EmbedPage() {
  const { blockUid } = useParams();
  const pageUid = useCurrentPageUid();

  return <EmbedPageRenderer pageUid={pageUid} blockUid={blockUid} />;
}
Object.assign(EmbedPage, { displayName: 'EmbedPage' });

export interface EmbedPageRendererProps {
  pageUid?: string;
  blockUid?: string;
}

export function EmbedPageRenderer({ pageUid, blockUid }: EmbedPageRendererProps) {
  const { allAccessRoutes } = useAllAccessDesktopRoutes();
  const routeNode = useMemo(
    () => (pageUid ? findRouteBySchemaUid(pageUid, allAccessRoutes) : undefined),
    [allAccessRoutes, pageUid],
  );
  const isFlowPage = routeNode?.type === NocoBaseDesktopRouteType.flowPage;

  if (!pageUid) {
    return null;
  }

  if (isFlowPage) {
    return (
      <CurrentPageUidContext.Provider value={pageUid}>
        <CurrentRouteProvider uid={pageUid}>
          <EmbedFlowPage pageUid={pageUid} />
        </CurrentRouteProvider>
      </CurrentPageUidContext.Provider>
    );
  }

  const currentPageUid = blockUid || pageUid;

  return (
    <KeepAlive uid={currentPageUid}>
      {(uid) => (
        <CurrentPageUidContext.Provider value={uid}>
          <CurrentRouteProvider uid={uid}>
            <RemoteSchemaComponent uid={uid} />
          </CurrentRouteProvider>
        </CurrentPageUidContext.Provider>
      )}
    </KeepAlive>
  );
}
Object.assign(EmbedPageRenderer, { displayName: 'EmbedPageRenderer' });

export interface EmbedShellLayoutProps {
  children?: React.ReactNode;
}

export function EmbedShellLayout({ children }: EmbedShellLayoutProps) {
  const result = useCurrentUserContext();
  const noUser = result.loading === false && !result.data?.data?.id;

  if (noUser) {
    return <NotAuthorized />;
  }

  return <EmbedShellLayoutContent>{children}</EmbedShellLayoutContent>;
}
Object.assign(EmbedShellLayout, { displayName: 'EmbedShellLayout' });

function EmbedShellLayoutContent({ children }: EmbedShellLayoutProps) {
  const { pageKey } = useParams();
  const location = useLocation();
  const pagesResult = useEmbedShellPages();
  const pages = pagesResult.data;
  const activePageKey = getEmbedShellPageKey(pageKey, pages);
  const defaultPage = pages[0] || embedShellDefaultPage;

  if (!pageKey) {
    return <Navigate replace to={getEmbedShellHref(defaultPage.key, location)} />;
  }

  return (
    <AdminProvider>
      <Layout style={{ minHeight: '100vh', '--nb-header-height': '0px' } as React.CSSProperties}>
        <EmbedShellNav activePageKey={activePageKey} pages={pages} />
        <Layout.Content style={{ minHeight: 0, background: '#fff' }}>
          {children || <EmbedShellPage key={pageKey} pages={pages} />}
        </Layout.Content>
      </Layout>
    </AdminProvider>
  );
}
Object.assign(EmbedShellLayoutContent, { displayName: 'EmbedShellLayoutContent' });

export interface EmbedShellNavProps {
  activePageKey?: string;
  pages?: EmbedShellPageConfig[];
}

export function EmbedShellNav({ activePageKey, pages = defaultEmbedShellPages }: EmbedShellNavProps) {
  const { pageKey } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useEmbedTranslation();
  const activeKey = activePageKey ?? getEmbedShellPageKey(pageKey, pages);

  return (
    <nav
      aria-label={t('Embedded page navigation')}
      style={{
        alignItems: 'center',
        background: '#fff',
        borderBottom: '1px solid #f0f0f0',
        display: 'flex',
        minHeight: 48,
        padding: '8px 16px',
        position: 'relative',
        zIndex: 1000,
      }}
    >
      <Space size={8} wrap>
        {pages.map((page) => {
          const active = page.key === activeKey;
          const href = getEmbedShellHref(page.key, location);
          return (
            <Button
              aria-current={active ? 'page' : undefined}
              data-embed-shell-href={href}
              data-embed-shell-page-key={page.key}
              key={page.key}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                navigate(href);
              }}
              type={active ? 'primary' : 'text'}
            >
              {t(page.title)}
            </Button>
          );
        })}
      </Space>
    </nav>
  );
}
Object.assign(EmbedShellNav, { displayName: 'EmbedShellNav' });

export interface EmbedShellPageProps {
  pageKey?: string;
  pages?: EmbedShellPageConfig[];
}

export function EmbedShellPage(props: EmbedShellPageProps) {
  const params = useParams();
  const { t } = useEmbedTranslation();
  const page = findEmbedShellPage(props.pageKey ?? params.pageKey, props.pages);

  if (!page) {
    return <Result status="404" title="404" subTitle={t('Embedded page not found')} />;
  }

  return <EmbedPageRenderer pageUid={page.pageUid} blockUid={page.blockUid} />;
}
Object.assign(EmbedShellPage, { displayName: 'EmbedShellPage' });

function EmbedFlowPage({ pageUid }: { pageUid: string }) {
  const flowEngine = useFlowEngine();
  const route = useMemo(
    () => ({
      name: 'embed.page',
      path: '/embed/:name/:blockUid',
      pathname: `/admin/${pageUid}`,
      params: { name: pageUid },
    }),
    [pageUid],
  );

  flowEngine.context['_observableCache']['route'] = route;

  useEffect(() => {
    flowEngine.context['_observableCache']['route'] = route;
  }, [flowEngine, route]);

  return <FlowRoute key={pageUid} />;
}
Object.assign(EmbedFlowPage, { displayName: 'EmbedFlowPage' });

export function NotAuthorized() {
  return <Result status="403" title="403" subTitle="Sorry, you are not authorized to access this page." />;
}
Object.assign(NotAuthorized, { displayName: 'NotAuthorized' });

export function useEmbedTranslation() {
  return useTranslation(pkg.name, { nsMode: 'fallback' });
}

export function useBlockSettingProps() {
  const { name: pageUid } = useParams();
  const fieldSchema = useFieldSchema();
  const { message } = App.useApp();
  const { t } = useEmbedTranslation();
  return {
    title: t('Copy embedded link'),
    onClick: () => {
      const url = getEmbedUrl(pageUid, fieldSchema['x-uid']);
      copyEmbedLink(url, message, t('Copy successful'));
    },
  };
}

export function getEmbedUrl(currentUid: string | undefined, embedUid: string) {
  const url = new URL(window.location.href);
  url.pathname = url.pathname.replace('/admin', '/embed');

  if (currentUid && embedUid) {
    url.pathname = url.pathname.replace(currentUid, embedUid);
  }

  if (embedUid && !url.pathname.includes(embedUid)) {
    url.pathname = `${url.pathname.replace(/\/$/, '')}/${embedUid}`;
  }

  url.search = '';
  return url.toString();
}
