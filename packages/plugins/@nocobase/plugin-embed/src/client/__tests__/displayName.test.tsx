/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  embedShellPagesData: undefined as Array<Record<string, unknown>> | undefined,
  routeParams: {} as Record<string, string>,
  routes: [] as Array<Record<string, unknown>>,
  flowEngine: { context: { _observableCache: {} } },
  flowRoute: vi.fn(),
  location: { search: '', hash: '' },
  navigate: vi.fn(),
  remoteSchemaComponent: vi.fn(),
}));

vi.mock('copy-to-clipboard', () => ({
  default: vi.fn(),
}));

vi.mock('@nocobase/client', async () => {
  const React = await import('react');
  const refresh = vi.fn();
  return {
    AdminProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    CurrentPageUidContext: React.createContext(''),
    CurrentRouteProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    findRouteBySchemaUid: (uid: string) => mocks.routes.find((route) => route.schemaUid === uid),
    FlowRoute: () => {
      mocks.flowRoute();
      return <div data-testid="flow-route">flow-route</div>;
    },
    KeepAlive: ({ children, uid }: { children: (uid: string) => React.ReactNode; uid: string }) => <>{children(uid)}</>,
    LayoutContent: () => null,
    NocoBaseDesktopRouteType: { flowPage: 'flowPage' },
    RemoteSchemaComponent: ({ uid }: { uid: string }) => {
      mocks.remoteSchemaComponent(uid);
      return <div data-testid="remote-schema-uid">{uid}</div>;
    },
    useAllAccessDesktopRoutes: () => ({ allAccessRoutes: mocks.routes }),
    useAPIClient: () => ({
      resource: () => ({
        list: vi.fn(),
      }),
    }),
    useCurrentPageUid: () => mocks.routeParams.name || 'test',
    useCurrentUserContext: () => ({ loading: false, data: { data: { id: 1 } } }),
    useRequest: () => ({ data: mocks.embedShellPagesData, loading: false, refresh }),
  };
});

vi.mock('@nocobase/flow-engine', () => ({
  useFlowEngine: () => mocks.flowEngine,
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  const React = await import('react');
  return {
    ...actual,
    Navigate: ({ replace, to }: { replace?: boolean; to: string }) =>
      React.createElement('div', {
        'data-replace': String(Boolean(replace)),
        'data-testid': 'navigate',
        'data-to': to,
      }),
    useLocation: () => mocks.location,
    useNavigate: () => mocks.navigate,
    useParams: () => mocks.routeParams,
  };
});

describe('embed layout display names', () => {
  beforeEach(() => {
    mocks.embedShellPagesData = undefined;
    mocks.routeParams = {};
    mocks.routes = [];
    mocks.flowEngine.context._observableCache = {};
    mocks.location = { search: '', hash: '' };
    mocks.flowRoute.mockClear();
    mocks.navigate.mockClear();
    mocks.remoteSchemaComponent.mockClear();
    window.history.replaceState({}, '', '/');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('exposes display names for the embed page layout chain', async () => {
    const {
      EmbedAdminLayout,
      EmbedLayout,
      EmbedPage,
      EmbedPageRenderer,
      EmbedShellLayout,
      EmbedShellNav,
      EmbedShellPage,
      NotAuthorized,
    } = await import('../EmbedLayout');

    expect(EmbedAdminLayout.displayName).toBe('EmbedAdminLayout');
    expect(EmbedLayout.displayName).toBe('EmbedLayout');
    expect(EmbedPage.displayName).toBe('EmbedPage');
    expect(EmbedPageRenderer.displayName).toBe('EmbedPageRenderer');
    expect(EmbedShellLayout.displayName).toBe('EmbedShellLayout');
    expect(EmbedShellNav.displayName).toBe('EmbedShellNav');
    expect(EmbedShellPage.displayName).toBe('EmbedShellPage');
    expect(NotAuthorized.displayName).toBe('NotAuthorized');
  });

  it('renders the flow route when the source page is a flow page', async () => {
    mocks.routeParams = { name: 'pll1hobgi2y', blockUid: '7f2f5c8312a' };
    mocks.routes = [{ schemaUid: 'pll1hobgi2y', type: 'flowPage' }];
    const { EmbedPage } = await import('../EmbedLayout');

    render(<EmbedPage />);

    expect(screen.getByTestId('flow-route')).toBeInTheDocument();
    expect(mocks.remoteSchemaComponent).not.toHaveBeenCalled();
    expect(mocks.flowEngine.context._observableCache.route).toMatchObject({
      pathname: '/admin/pll1hobgi2y',
      params: { name: 'pll1hobgi2y' },
    });
  });

  it('renders the block uid when a schema page embed URL includes a block segment', async () => {
    mocks.routeParams = { name: 'pll1hobgi2y', blockUid: '7f2f5c8312a' };
    mocks.routes = [{ schemaUid: 'pll1hobgi2y', type: 'page' }];
    const { EmbedPage } = await import('../EmbedLayout');

    render(<EmbedPage />);

    expect(screen.getByTestId('remote-schema-uid')).toHaveTextContent('7f2f5c8312a');
    expect(mocks.remoteSchemaComponent).toHaveBeenCalledWith('7f2f5c8312a');
  });

  it('maps the roles shell page to the role flow page uid', async () => {
    mocks.routeParams = { pageKey: 'roles' };
    mocks.routes = [{ schemaUid: 'pll1hobgi2y', type: 'flowPage' }];
    const { EmbedShellPage } = await import('../EmbedLayout');

    render(<EmbedShellPage />);

    expect(screen.getByTestId('flow-route')).toBeInTheDocument();
    expect(mocks.remoteSchemaComponent).not.toHaveBeenCalled();
    expect(mocks.flowEngine.context._observableCache.route).toMatchObject({
      pathname: '/admin/pll1hobgi2y',
      params: { name: 'pll1hobgi2y' },
    });
  });

  it('maps the users shell page to the user block uid for schema rendering', async () => {
    mocks.routeParams = { pageKey: 'users' };
    mocks.routes = [{ schemaUid: 'k1efya70sq6', type: 'page' }];
    const { EmbedShellPage } = await import('../EmbedLayout');

    render(<EmbedShellPage />);

    expect(screen.getByTestId('remote-schema-uid')).toHaveTextContent('90ee26e8a04');
    expect(mocks.remoteSchemaComponent).toHaveBeenCalledWith('90ee26e8a04');
  });

  it('renders the shell navigation together with the selected shell page', async () => {
    mocks.routeParams = { pageKey: 'users' };
    mocks.routes = [{ schemaUid: 'k1efya70sq6', type: 'page' }];
    const { EmbedShellLayout } = await import('../EmbedLayout');

    render(<EmbedShellLayout />);

    expect(screen.getByRole('navigation', { name: 'Embedded page navigation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Role test' })).toHaveAttribute(
      'data-embed-shell-href',
      '/embed-shell/roles',
    );
    expect(screen.getByRole('button', { name: 'User test' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'User test' })).toHaveAttribute(
      'data-embed-shell-href',
      '/embed-shell/users',
    );
    expect(screen.getByTestId('remote-schema-uid')).toHaveTextContent('90ee26e8a04');
  });

  it('redirects the bare shell route to the default URL-driven page', async () => {
    mocks.routeParams = {};
    mocks.location = { search: '?token=test-token', hash: '#section' };
    const { EmbedShellLayout } = await import('../EmbedLayout');

    render(<EmbedShellLayout />);

    expect(screen.getByTestId('navigate')).toHaveAttribute('data-to', '/embed-shell/roles?token=test-token#section');
    expect(screen.getByTestId('navigate')).toHaveAttribute('data-replace', 'true');
  });

  it('uses React Router navigation when the shell navigation changes pages', async () => {
    mocks.routeParams = { pageKey: 'users' };
    mocks.routes = [
      { schemaUid: 'k1efya70sq6', type: 'page' },
      { schemaUid: 'pll1hobgi2y', type: 'flowPage' },
    ];
    mocks.location = { search: '?token=test-token', hash: '' };
    window.history.replaceState({}, '', '/embed-shell/users?token=test-token');
    const { EmbedShellLayout } = await import('../EmbedLayout');

    render(<EmbedShellLayout />);

    fireEvent.click(screen.getByRole('button', { name: 'Role test' }));

    expect(mocks.navigate).toHaveBeenCalledWith('/embed-shell/roles?token=test-token');
    expect(`${window.location.pathname}${window.location.search}`).toBe('/embed-shell/users?token=test-token');
  });

  it('uses configured shell pages from the server resource', async () => {
    mocks.embedShellPagesData = [
      {
        key: 'orders',
        title: 'Orders',
        pageUid: 'orders-page',
        blockUid: 'orders-block',
        enabled: true,
        sort: 1,
      },
    ];
    mocks.routeParams = { pageKey: 'orders' };
    mocks.routes = [{ schemaUid: 'orders-page', type: 'page' }];
    const { EmbedShellLayout } = await import('../EmbedLayout');

    render(<EmbedShellLayout />);

    expect(screen.getByRole('button', { name: 'Orders' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('remote-schema-uid')).toHaveTextContent('orders-block');
  });

  it('deduplicates copy success messages fired by overlapping menu handlers', async () => {
    const { copyEmbedLink } = await import('../EmbedLayout');
    const message = { success: vi.fn() };
    const now = vi.spyOn(Date, 'now');

    now.mockReturnValue(1000);
    copyEmbedLink('http://localhost/embed/a', message, 'Copy successful');
    copyEmbedLink('http://localhost/embed/a', message, 'Copy successful');

    expect(message.success).toHaveBeenCalledTimes(1);

    now.mockReturnValue(1400);
    copyEmbedLink('http://localhost/embed/a', message, 'Copy successful');

    expect(message.success).toHaveBeenCalledTimes(2);
  });
});
