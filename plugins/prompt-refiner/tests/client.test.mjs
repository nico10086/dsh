/**
 * Headless verification of the client half.
 *
 * Uses a tiny React stand-in with per-component hook state. Covers: module
 * shape, three slot registrations, per-session switch writes, style selection,
 * the confirmation dialog rendering and its three decisions, and locale
 * dictionaries.
 *
 * Run with the managed Node: node tests/client.test.mjs
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const zhMeta = JSON.parse(await readFile(new URL('../locale/zh.json', import.meta.url), 'utf8'));

let captured = null;
globalThis.window = {
  __ModuleLoader__: {
    load(entry) {
      captured = entry;
    },
  },
  addEventListener() {},
  removeEventListener() {},
};

await import('../client.js');
assert.ok(captured !== null, 'module registered through window.__ModuleLoader__');
assert.equal(captured.id, '@local/dsh-prompt-refiner');

let currentComponent = null;
let hookIndex = 0;
const hookRecords = new WeakMap();
function recordFor(component) {
  let record = hookRecords.get(component);
  if (record === undefined) {
    record = { states: [], effects: [] };
    hookRecords.set(component, record);
  }
  return record;
}

const fakeReact = {
  createElement(type, props, ...children) {
    const resolved = children.length === 0 ? undefined : children.length === 1 ? children[0] : children;
    return { type, props: { ...(props ?? {}), children: resolved } };
  },
  useState(initial) {
    const record = recordFor(currentComponent);
    const index = hookIndex++;
    if (!(index in record.states)) record.states[index] = typeof initial === 'function' ? initial() : initial;
    const setter = (value) => {
      record.states[index] = typeof value === 'function' ? value(record.states[index]) : value;
    };
    return [record.states[index], setter];
  },
  useEffect(callback) {
    const record = recordFor(currentComponent);
    const index = hookIndex++;
    if (!(index in record.effects)) record.effects[index] = callback();
  },
};

function render(component, props) {
  currentComponent = component;
  hookIndex = 0;
  try {
    return component(props);
  } finally {
    currentComponent = null;
  }
}

const plugin = captured.factory((name) => {
  if (name === 'react') return fakeReact;
  throw new Error(`unexpected module: ${name}`);
});
assert.equal(typeof plugin.apply, 'function');
assert.deepEqual(plugin.inject, ['slots', 'locale', 'remote', 'remote.settings']);

const registrations = new Map();
const locales = {};
const settings = {
  style: 'concise',
  sessionStates: '{}',
  uiPending: '',
  uiDecision: '',
  confirmBeforeSend: 'true',
  provider: 'deepseek-official',
  model: 'deepseek-flash',
  revision: 1,
};
const mutateCalls = [];

function namespaceRow() {
  return {
    ns: 'prompt-refiner',
    revision: settings.revision,
    value: {
      style: settings.style,
      sessionStates: settings.sessionStates,
      uiPending: settings.uiPending,
      uiDecision: settings.uiDecision,
      confirmBeforeSend: settings.confirmBeforeSend === 'true',
      provider: settings.provider,
      model: settings.model,
    },
  };
}

const ctx = {
  effect(callback) {
    callback();
    return () => {};
  },
  locale: {
    register(ns, dicts) {
      locales[ns] = dicts;
      return () => {};
    },
  },
  slots: {
    inject(key, callback) {
      callback();
      return () => {};
    },
    register(options, component) {
      registrations.set(options.id, { options, component });
      return () => {};
    },
  },
  remote: {
    settings: {
      async describe() {
        return { ok: true, value: { namespaces: [namespaceRow()] } };
      },
      async mutate(ns, ops, revision) {
        mutateCalls.push({ ns, ops, revision });
        assert.equal(ns, 'prompt-refiner');
        for (const op of ops) settings[op.path[0]] = op.value;
        settings.revision += 1;
        return { ok: true, value: namespaceRow() };
      },
    },
    $on() {
      return () => {};
    },
  },
};

plugin.apply(ctx);
await new Promise((resolve) => setTimeout(resolve, 20));

const t = (key) => locales['prompt-refiner']?.zh?.[key] ?? zhMeta?.meta?.[key] ?? key;
const withT = (component, props = {}) => render(component, { t, ...props });

function find(node, predicate) {
  if (node === null || node === undefined) return undefined;
  if (typeof node === 'string') return undefined;
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = find(child, predicate);
      if (hit !== undefined) return hit;
    }
    return undefined;
  }
  if (typeof node === 'object') {
    if (node.type !== undefined && predicate(node)) return node;
    return find(node.props?.children, predicate);
  }
  return undefined;
}

function texts(node, out = []) {
  if (node === null || node === undefined) return out;
  if (typeof node === 'string') {
    out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) texts(child, out);
    return out;
  }
  if (typeof node === 'object') texts(node.props?.children, out);
  return out;
}

function findButtonByText(node, label) {
  return find(node, (candidate) => candidate.type === 'button' && texts(candidate).some((value) => value === label));
}

// 1. Three slots are registered under their expected names.
assert.ok(registrations.has('prompt-refiner'), 'composer button registered');
assert.ok(registrations.has('prompt-refiner.dialog'), 'settings dialog registered');
assert.ok(registrations.has('prompt-refiner.confirm'), 'confirmation dialog registered');
assert.equal(registrations.get('prompt-refiner').options.name, 'conversation.input.right');
assert.equal(registrations.get('prompt-refiner.dialog').options.name, 'shell.overlay');
assert.equal(registrations.get('prompt-refiner.confirm').options.name, 'shell.overlay');
console.log('PASS slot registration');

// 2. Button renders for the current session, off by default.
let button = withT(registrations.get('prompt-refiner').component, { sessionId: 's1' });
assert.equal(button.type, 'button');
assert.equal(button.props['aria-label'], '提示词优化');
assert.equal(button.props['aria-pressed'], 'false');
button = withT(registrations.get('prompt-refiner').component, { sessionId: 's1' });
assert.equal(button.props['aria-pressed'], 'false');
console.log('PASS button render');

// 3. Open the settings dialog, toggle the per-session switch, pick a style.
button.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
let dialog = withT(registrations.get('prompt-refiner.dialog').component);
assert.ok(dialog, 'settings dialog rendered after open');
let switchNode = find(dialog, (node) => node.props?.role === 'switch');
assert.ok(switchNode, 'switch rendered');
assert.equal(switchNode.props['aria-checked'], 'false');
const dialogText = texts(dialog).join(' ');
assert.match(dialogText, /本会话/);
assert.match(dialogText, /精简/);
assert.match(dialogText, /标准/);
assert.match(dialogText, /详细/);
assert.match(dialogText, /deepseek-official \/ deepseek-flash/);

switchNode.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
assert.equal(JSON.parse(settings.sessionStates).s1, true, 'per-session switch written');
dialog = withT(registrations.get('prompt-refiner.dialog').component);
switchNode = find(dialog, (node) => node.props?.role === 'switch');
assert.equal(switchNode.props['aria-checked'], 'true');
assert.match(texts(dialog).join(' '), /已开启/);
console.log('PASS per-session switch');

const standardButton = findButtonByText(dialog, '标准');
assert.ok(standardButton, 'standard style option rendered');
standardButton.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
assert.equal(settings.style, 'standard', 'style written');
dialog = withT(registrations.get('prompt-refiner.dialog').component);
assert.match(texts(dialog).join(' '), /150–400/);
console.log('PASS style selection');

// 4. Confirmation dialog: shows the refined prompt, supports editing, and confirms.
settings.uiPending = JSON.stringify({
  s1: { id: 'p1', style: 'concise', original: '原始需求', refined: '优化后的提示词', createdAt: Date.now() },
});
button = withT(registrations.get('prompt-refiner').component, { sessionId: 's1' });
button.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
let confirm = withT(registrations.get('prompt-refiner.confirm').component);
confirm = withT(registrations.get('prompt-refiner.confirm').component);
assert.ok(confirm, 'confirmation dialog rendered for the pending prompt');
const confirmText = texts(confirm).join(' ');
assert.match(confirmText, /确认优化后的提示词/);
assert.match(confirmText, /优化后的提示词/);
let textarea = find(confirm, (node) => node.type === 'textarea');
assert.ok(textarea, 'editor rendered');
assert.equal(textarea.props.value, '优化后的提示词');
textarea.props.onChange({ target: { value: '用户实时编辑后的提示词' } });
confirm = withT(registrations.get('prompt-refiner.confirm').component);
textarea = find(confirm, (node) => node.type === 'textarea');
assert.equal(textarea.props.value, '用户实时编辑后的提示词');
let sendButton = findButtonByText(confirm, '确认发送');
assert.ok(sendButton, 'confirm button rendered');
sendButton.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
const decision = JSON.parse(settings.uiDecision);
assert.equal(decision.p1.action, 'confirm');
assert.equal(decision.p1.text, '用户实时编辑后的提示词');
console.log('PASS confirmation dialog with edited text');

// 5. "Use original" decision is written as the original action.
settings.uiPending = JSON.stringify({
  s1: { id: 'p2', style: 'concise', original: '原始需求', refined: '优化后的提示词', createdAt: Date.now() },
});
button = withT(registrations.get('prompt-refiner').component, { sessionId: 's1' });
button.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
confirm = withT(registrations.get('prompt-refiner.confirm').component);
const originalButton = findButtonByText(confirm, '用原文发送');
assert.ok(originalButton, 'use-original button rendered');
originalButton.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
assert.equal(JSON.parse(settings.uiDecision).p2.action, 'original');
console.log('PASS use-original decision');

// 6. Cancel writes the cancel action.
settings.uiPending = JSON.stringify({
  s1: { id: 'p3', style: 'concise', original: '原始需求', refined: '优化后的提示词', createdAt: Date.now() },
});
button = withT(registrations.get('prompt-refiner').component, { sessionId: 's1' });
button.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
confirm = withT(registrations.get('prompt-refiner.confirm').component);
const cancelButton = findButtonByText(confirm, '取消发送');
assert.ok(cancelButton, 'cancel button rendered');
cancelButton.props.onClick();
await new Promise((resolve) => setTimeout(resolve, 20));
assert.equal(JSON.parse(settings.uiDecision).p3.action, 'cancel');
console.log('PASS cancel decision');

// 7. Locale dictionaries cover both languages.
assert.ok(locales['prompt-refiner']?.zh?.['confirm.title']);
assert.ok(locales['prompt-refiner']?.en?.['confirm.title']);
console.log('PASS locale dictionaries');

console.log('ALL CLIENT CHECKS PASSED');
