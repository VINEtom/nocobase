/**
 * This file is part of the NocoBase (R) project.
 * Copyright (c) 2020-2024 NocoBase Co., Ltd.
 * Authors: NocoBase Team.
 *
 * This project is dual-licensed under AGPL-3.0 and NocoBase Commercial License.
 * For more information, please refer to: https://www.nocobase.com/agreement.
 */

import { defineCollection } from '@nocobase/database';

export default defineCollection({
  name: 'embedShellPages',
  dumpRules: 'required',
  migrationRules: ['overwrite', 'schema-only'],
  shared: true,
  autoGenId: false,
  timestamps: true,
  createdBy: true,
  updatedBy: true,
  logging: true,
  fields: [
    {
      name: 'key',
      type: 'string',
      interface: 'input',
      primaryKey: true,
      allowNull: false,
      unique: true,
      uiSchema: {
        type: 'string',
        title: '{{t("Key")}}',
        'x-component': 'Input',
        required: true,
      },
    },
    {
      name: 'title',
      type: 'string',
      interface: 'input',
      allowNull: false,
      translation: true,
      uiSchema: {
        type: 'string',
        title: '{{t("Title")}}',
        'x-component': 'Input',
        required: true,
      },
    },
    {
      name: 'pageUid',
      type: 'string',
      interface: 'input',
      allowNull: false,
      uiSchema: {
        type: 'string',
        title: '{{t("Page UID")}}',
        'x-component': 'Input',
        required: true,
      },
    },
    {
      name: 'blockUid',
      type: 'string',
      interface: 'input',
      uiSchema: {
        type: 'string',
        title: '{{t("Block UID")}}',
        'x-component': 'Input',
      },
    },
    {
      name: 'sort',
      type: 'integer',
      interface: 'integer',
      defaultValue: 0,
      uiSchema: {
        type: 'number',
        title: '{{t("Sort")}}',
        'x-component': 'InputNumber',
      },
    },
    {
      name: 'enabled',
      type: 'boolean',
      interface: 'checkbox',
      defaultValue: true,
      uiSchema: {
        type: 'boolean',
        title: '{{t("Enabled")}}',
        'x-component': 'Checkbox',
      },
    },
  ],
});
