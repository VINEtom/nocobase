/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { useAPIClient, useRequest } from '@nocobase/client';
import {
  Alert,
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from 'antd';
import React, { useMemo, useState } from 'react';
import {
  defaultEmbedShellPages,
  EmbedShellPageConfig,
  normalizeEmbedShellPages,
  useEmbedTranslation,
} from './EmbedLayout';

type EmbedShellPageRecord = EmbedShellPageConfig & {
  createdAt?: string;
  updatedAt?: string;
};

type EmbedShellPageFormValues = EmbedShellPageRecord & {
  embedUrl?: string;
};

export function parseEmbedUrl(value?: string): Pick<EmbedShellPageRecord, 'pageUid' | 'blockUid'> | null {
  const urlText = value?.trim();
  if (!urlText) {
    return null;
  }

  try {
    const baseUrl = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
    const url = new URL(urlText, baseUrl);
    const segments = url.pathname.split('/').filter(Boolean);
    const embedIndex = segments.indexOf('embed');
    const pageUid = segments[embedIndex + 1];
    const blockUid = segments[embedIndex + 2] === 'tabs' ? undefined : segments[embedIndex + 2];

    if (embedIndex < 0 || !pageUid) {
      return null;
    }

    return {
      pageUid: decodeURIComponent(pageUid),
      blockUid: blockUid ? decodeURIComponent(blockUid) : undefined,
    };
  } catch {
    return null;
  }
}

function buildEmbedUrl(record: EmbedShellPageRecord) {
  if (!record.pageUid) {
    return undefined;
  }

  return record.blockUid ? `/embed/${record.pageUid}/${record.blockUid}` : `/embed/${record.pageUid}`;
}

function normalizeRecord(values: EmbedShellPageFormValues): EmbedShellPageRecord {
  const record = { ...values };
  Reflect.deleteProperty(record, 'embedUrl');
  return {
    ...record,
    blockUid: record.blockUid || undefined,
    enabled: record.enabled !== false,
    sort: record.sort ?? 0,
  };
}

export function EmbedShellSettings() {
  const api = useAPIClient();
  const { message } = App.useApp();
  const { t } = useEmbedTranslation();
  const [form] = Form.useForm<EmbedShellPageFormValues>();
  const [editingRecord, setEditingRecord] = useState<EmbedShellPageRecord | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const request = useRequest(async () => {
    try {
      const response = await api.resource('embedShellPages').list({
        paginate: false,
        sort: ['sort'],
      });

      setLoadError(false);
      return response?.data?.data || [];
    } catch {
      setLoadError(true);
      return [];
    }
  });

  const records = useMemo(() => request.data || [], [request.data]);
  const enabledPages = useMemo(() => normalizeEmbedShellPages(records), [records]);

  const openCreate = () => {
    setEditingRecord(null);
    form.setFieldsValue({
      embedUrl: undefined,
      enabled: true,
      sort: (records.length + 1) * 10,
    });
    setModalOpen(true);
  };

  const openEdit = (record: EmbedShellPageRecord) => {
    setEditingRecord(record);
    form.setFieldsValue({
      ...normalizeRecord(record),
      embedUrl: buildEmbedUrl(record),
    });
    setModalOpen(true);
  };

  const fillEmbedFieldsFromUrl = (value?: string) => {
    const parsedUrl = parseEmbedUrl(value);
    if (!parsedUrl) {
      return;
    }

    form.setFieldsValue(parsedUrl);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingRecord(null);
    form.resetFields();
  };

  const saveRecord = async () => {
    const values = normalizeRecord(await form.validateFields());
    setSaving(true);
    try {
      if (editingRecord) {
        await api.resource('embedShellPages').update({
          filterByTk: editingRecord.key,
          values,
        });
      } else {
        await api.resource('embedShellPages').create({
          values,
        });
      }
      message.success(t('Saved successfully'));
      closeModal();
      await request.refresh();
    } finally {
      setSaving(false);
    }
  };

  const removeRecord = async (record: EmbedShellPageRecord) => {
    await api.resource('embedShellPages').destroy({
      filterByTk: record.key,
    });
    message.success(t('Deleted successfully'));
    await request.refresh();
  };

  const createDefaultPages = async () => {
    const existingKeys = new Set(records.map((record) => record.key));
    for (const page of defaultEmbedShellPages) {
      const values = normalizeRecord(page);
      if (existingKeys.has(page.key)) {
        await api.resource('embedShellPages').update({
          filterByTk: page.key,
          values,
        });
      } else {
        await api.resource('embedShellPages').create({
          values,
        });
      }
    }
    message.success(t('Default configuration saved'));
    await request.refresh();
  };

  return (
    <Card
      title={t('Embedded shell pages')}
      extra={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => request.refresh()}>
            {t('Refresh')}
          </Button>
          <Button onClick={createDefaultPages}>{t('Create default configuration')}</Button>
          <Button icon={<PlusOutlined />} type="primary" onClick={openCreate}>
            {t('Add page')}
          </Button>
        </Space>
      }
    >
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {loadError && (
          <Alert
            showIcon
            type="warning"
            message={t('Configuration table is not ready')}
            description={t(
              'Please restart the app and run the NocoBase upgrade command to synchronize the embedShellPages table.',
            )}
          />
        )}
        <Typography.Text type="secondary">
          {t(
            'Configure the pages used by /embed-shell/:pageKey. Enabled records override the built-in roles/users fallback.',
          )}
        </Typography.Text>
        <Table<EmbedShellPageRecord>
          dataSource={records}
          loading={request.loading}
          pagination={false}
          rowKey="key"
          columns={[
            {
              title: t('Key'),
              dataIndex: 'key',
              width: 160,
              render: (value) => <Typography.Text code>{value}</Typography.Text>,
            },
            {
              title: t('Title'),
              dataIndex: 'title',
              width: 180,
            },
            {
              title: t('Page UID'),
              dataIndex: 'pageUid',
              width: 180,
              render: (value) => <Typography.Text code>{value}</Typography.Text>,
            },
            {
              title: t('Block UID'),
              dataIndex: 'blockUid',
              width: 200,
              render: (value) => (value ? <Typography.Text code>{value}</Typography.Text> : '-'),
            },
            {
              title: t('Sort'),
              dataIndex: 'sort',
              width: 100,
            },
            {
              title: t('Status'),
              dataIndex: 'enabled',
              width: 120,
              render: (enabled) => (
                <Tag color={enabled === false ? 'default' : 'green'}>
                  {enabled === false ? t('Disabled') : t('Enabled')}
                </Tag>
              ),
            },
            {
              title: t('Embed URL'),
              width: 240,
              render: (_, record) => <Typography.Text copyable>{`/embed-shell/${record.key}`}</Typography.Text>,
            },
            {
              title: t('Actions'),
              width: 160,
              render: (_, record) => (
                <Space>
                  <Button type="link" onClick={() => openEdit(record)}>
                    {t('Edit')}
                  </Button>
                  <Popconfirm
                    title={t('Delete this page?')}
                    okText={t('Delete')}
                    cancelText={t('Cancel')}
                    onConfirm={() => removeRecord(record)}
                  >
                    <Button danger type="link">
                      {t('Delete')}
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
        {!records.length && (
          <Typography.Text type="secondary">
            {t('No custom pages yet. The shell currently uses the built-in fallback: {{pages}}', {
              pages: enabledPages.map((page) => page.key).join(', '),
            })}
          </Typography.Text>
        )}
      </Space>
      <Modal
        destroyOnClose
        confirmLoading={saving}
        open={modalOpen}
        title={editingRecord ? t('Edit embedded page') : t('Add embedded page')}
        onCancel={closeModal}
        onOk={saveRecord}
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            label={t('Key')}
            name="key"
            rules={[
              { required: true, message: t('Key is required') },
              {
                pattern: /^[A-Za-z0-9_-]+$/,
                message: t('Only letters, numbers, underscores and hyphens are allowed'),
              },
            ]}
          >
            <Input disabled={Boolean(editingRecord)} placeholder="users" />
          </Form.Item>
          <Form.Item label={t('Title')} name="title" rules={[{ required: true, message: t('Title is required') }]}>
            <Input placeholder={t('User test')} />
          </Form.Item>
          <Form.Item label={t('Embed link')} name="embedUrl">
            <Input
              placeholder="http://localhost:13002/embed/pll1hobgi2y/7f2f5c8312a"
              onBlur={(event) => fillEmbedFieldsFromUrl(event.target.value)}
              onChange={(event) => fillEmbedFieldsFromUrl(event.target.value)}
            />
          </Form.Item>
          <Form.Item
            label={t('Page UID')}
            name="pageUid"
            rules={[{ required: true, message: t('Page UID is required') }]}
          >
            <Input placeholder="k1efya70sq6" />
          </Form.Item>
          <Form.Item label={t('Block UID')} name="blockUid">
            <Input placeholder="90ee26e8a04" />
          </Form.Item>
          <Form.Item label={t('Sort')} name="sort">
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label={t('Enabled')} name="enabled" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}

EmbedShellSettings.displayName = 'EmbedShellSettings';
