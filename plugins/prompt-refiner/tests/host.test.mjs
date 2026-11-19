/**
 * Headless verification of the host half.
 *
 * Covers: per-session enable map, three rewrite styles, confirmation handshake
 * (confirm with edited text / use original / cancel / no client / timeout),
 * failure fallback, source filtering, child-session exclusion, and the live
 * (volatile) Config schema.
 *
 * Run with the managed Node: node tests/host.test.mjs
 */
import assert from 'node:assert/strict';
import { apply, Config } from '../index.js';

const ref = (box) => ({ get: () => box.value });
const box = (value) => ({ value });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function userMessage(text, id = 'm1') {
  return { id, role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] };
}

function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return Object.freeze(value);
}

function llmChunks(text) {
  return (async function* () {
    yield { type: 'block-start', index: 0, blockType: 'text' };
    yield { type: 'text-delta', index: 0, text };
    yield { type: 'finish', reason: { kind: 'stop' } };
  })();
}

function createWorld(options = {}) {
  const boxes = {
    style: box(options.style ?? 'concise'),
    sessionStates: box(JSON.stringify(options.sessionStates ?? { 'session-root': true })),
    confirmBeforeSend: box(options.confirmBeforeSend ?? false),
    confirmTimeoutMs: box(options.confirmTimeoutMs ?? 300000),
    provider: box('deepseek-official'),
    model: box('deepseek-flash'),
    timeoutMs: box(20000),
    maxOutputTokens: box(1400),
    contextMessages: box(8),
    includeProjectInfo: box(true),
    skipTrivialMessages: box(true),
    uiPending: box(''),
    uiDecision: box(''),
  };
  const config = Object.fromEntries(Object.entries(boxes).map(([key, target]) => [key, ref(target)]));
  const calls = [];
  const updateCalls = [];
  let scheduled = false;
  const settings =
    options.settings === false
      ? undefined
      : {
          async update(ns, patch) {
            updateCalls.push({ ns, patch });
            for (const [key, value] of Object.entries(patch)) {
              if (boxes[key] !== undefined) boxes[key].value = value;
            }
            if (!scheduled && typeof options.onPending === 'function' && patch.uiPending !== undefined) {
              const pending = JSON.parse(patch.uiPending);
              const entry = Object.values(pending)[0];
              if (entry !== undefined) {
                scheduled = true;
                setTimeout(() => {
                  const decision = options.onPending(entry);
                  boxes.uiDecision.value = JSON.stringify({ [entry.id]: decision });
                }, 60);
              }
            }
          },
        };
  const events = new Map();
  const history = options.history ?? [
    { id: 'h1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: '之前的问题' }] },
    { id: 'h2', role: 'assistant', source: { kind: 'model', provider: 'p', model: 'm' }, content: [{ type: 'text', text: '之前的回答' }] },
  ];
  const session = {
    id: options.sessionId ?? 'session-root',
    header: { id: options.sessionId ?? 'session-root' },
    deriveMessages: () => history,
  };
  const agent = {
    id: options.sessionId ?? 'session-root',
    session,
    ctx: {
      effect(callback) {
        return callback();
      },
      on(name, listener) {
        events.set(name, listener);
        return () => events.delete(name);
      },
    },
  };
  const ctx = {
    logger: { warn() {} },
    effect(callback) {
      return callback();
    },
    on(name, listener) {
      events.set(name, listener);
      return () => events.delete(name);
    },
    get(name) {
      if (name === 'settings') return settings;
      if (name === 'typertGateway') return { hasLiveClient: () => options.liveClient !== false };
      if (name === 'workingDirectory') return { get: () => 'C:\\work\\demo' };
      if (name === 'fs') {
        return {
          resolve: async () => ({ targetKey: 't', displayPath: 'C:\\work\\demo' }),
          listDir: async () => [
            { name: 'src', type: 'directory', target: { targetKey: 'a', displayPath: 'a' } },
            { name: 'README.md', type: 'file', target: { targetKey: 'b', displayPath: 'b' } },
          ],
        };
      }
      return undefined;
    },
    llm: {
      stream(request) {
        calls.push(request);
        return options.llm ? options.llm(request) : llmChunks(options.refined ?? '优化后的提示词');
      },
    },
    agents: { list: () => [agent] },
  };

  apply(ctx, config);
  const handler = events.get('agent/pre-step');
  assert.equal(typeof handler, 'function', 'agent/pre-step handler registered for the root agent');

  async function run(text = '帮我写个贪吃蛇', signal) {
    const original = deepFreeze(userMessage(text));
    const runtimeContext = deepFreeze({
      id: 'ctx1',
      role: 'user',
      source: { kind: 'runtime-context' },
      content: [{ type: 'text', text: 'runtime facts' }],
    });
    const controller = new AbortController();
    const decision = await handler(
      { messages: [original], turn: 1, step: 1, signal: signal ?? controller.signal },
      async () => ({ kind: 'enter', messages: [original, runtimeContext] }),
    );
    return { decision, original, runtimeContext };
  }

  return { ctx, config, calls, updateCalls, run, boxes, events };
}

async function run() {
  // 1. Concise style is the default: short prompt, style-specific system text.
  {
    const world = createWorld();
    const { decision } = await world.run();
    assert.equal(world.calls.length, 1);
    assert.equal(world.calls[0].provider, 'deepseek-official');
    assert.match(world.calls[0].system, /精简/);
    assert.ok(world.calls[0].maxTokens <= 700, 'concise token cap applied');
    assert.match(world.calls[0].messages[0].content[0].text, /C:\\work\\demo/);
    assert.equal(decision.kind, 'enter');
    assert.equal(decision.messages.length, 2);
    assert.equal(decision.messages[0].content[0].text, '优化后的提示词');
    assert.equal(decision.messages[0].id, 'm1');
    assert.equal(decision.messages[1].source.kind, 'runtime-context');
    assert.ok(Object.isFrozen(decision.messages[0]));
    console.log('PASS concise rewrite + context');
  }

  // 2. Per-session switch: an absent or false session entry never rewrites.
  {
    const world = createWorld({ sessionStates: {} });
    const { decision, original } = await world.run();
    assert.equal(world.calls.length, 0);
    assert.equal(decision.messages[0], original);
    console.log('PASS per-session off');
  }

  // 3. Standard and detailed styles pick their own prompts and token ceilings.
  for (const [style, marker, cap] of [
    ['standard', /标准/, 900],
    ['detailed', /详细/, 1400],
  ]) {
    const world = createWorld({ style });
    const { decision } = await world.run(style === 'standard' ? '写个登录页' : '做一个完整的黑洞模拟器');
    assert.match(world.calls[0].system, marker);
    assert.ok(world.calls[0].maxTokens <= cap);
    assert.equal(decision.messages[0].content[0].text, '优化后的提示词');
    console.log(`PASS ${style} style`);
  }

  // 4. Trivial acknowledgements cost no call.
  {
    const world = createWorld();
    const { decision, original } = await world.run('谢谢');
    assert.equal(world.calls.length, 0);
    assert.equal(decision.messages[0], original);
    console.log('PASS trivial skip');
  }

  // 5. Confirmation: the user edits and confirms; only the edited text is admitted.
  {
    const world = createWorld({
      confirmBeforeSend: true,
      onPending: (entry) => {
        assert.equal(entry.original, '帮我写个贪吃蛇');
        assert.equal(entry.refined, '优化后的提示词');
        return { action: 'confirm', text: '用户实时编辑后的提示词', at: Date.now() };
      },
    });
    const { decision } = await world.run();
    assert.equal(decision.messages[0].content[0].text, '用户实时编辑后的提示词');
    const pendingWrites = world.updateCalls.filter((call) => call.patch.uiPending !== undefined);
    assert.ok(pendingWrites.length >= 2, 'pending published then cleared');
    assert.equal(JSON.parse(world.boxes.uiPending.value)['session-root'], undefined, 'pending cleared');
    console.log('PASS confirmation with edited text');
  }

  // 6. User chooses the original message.
  {
    const world = createWorld({
      confirmBeforeSend: true,
      onPending: () => ({ action: 'original', at: Date.now() }),
    });
    const { decision, original } = await world.run();
    assert.equal(decision.messages[0].content[0].text, '帮我写个贪吃蛇');
    assert.equal(decision.messages[0].id, original.id);
    console.log('PASS confirmation with original');
  }

  // 7. User cancels: the step is rejected and the message is not executed.
  {
    const world = createWorld({
      confirmBeforeSend: true,
      onPending: () => ({ action: 'cancel', at: Date.now() }),
    });
    const { decision } = await world.run();
    assert.deepEqual(decision, { kind: 'reject' });
    console.log('PASS confirmation cancel');
  }

  // 8. No live client: skip confirmation and admit the rewrite directly.
  {
    const world = createWorld({ confirmBeforeSend: true, liveClient: false });
    const { decision } = await world.run();
    assert.equal(decision.messages[0].content[0].text, '优化后的提示词');
    assert.equal(world.updateCalls.length, 0, 'no pending state without a client');
    console.log('PASS no-client fallback');
  }

  // 9. Settings unavailable: still rewrite, skip confirmation.
  {
    const world = createWorld({ confirmBeforeSend: true, settings: false });
    const { decision } = await world.run();
    assert.equal(decision.messages[0].content[0].text, '优化后的提示词');
    console.log('PASS no-settings fallback');
  }

  // 10. Unanswered confirmation times out into the original message.
  {
    const world = createWorld({ confirmBeforeSend: true, confirmTimeoutMs: 1000, onPending: undefined });
    const { decision } = await world.run();
    assert.equal(decision.messages[0].content[0].text, '帮我写个贪吃蛇');
    console.log('PASS confirmation timeout');
  }

  // 11. Model failure keeps the original message.
  {
    const world = createWorld({
      llm: () => {
        throw new Error('provider exploded');
      },
    });
    const { decision, original } = await world.run();
    assert.equal(decision.messages[0], original);
    console.log('PASS failure fallback');
  }

  // 12. Other user-role sources are ignored.
  {
    const world = createWorld();
    const agentMessage = deepFreeze({
      id: 'team1',
      role: 'user',
      source: { kind: 'agent-message' },
      content: [{ type: 'text', text: '团队消息' }],
    });
    const decision = await world.events.get('agent/pre-step')(
      { messages: [agentMessage], turn: 1, step: 1, signal: new AbortController().signal },
      async () => ({ kind: 'enter', messages: [agentMessage] }),
    );
    assert.equal(world.calls.length, 0);
    assert.equal(decision.messages[0], agentMessage);
    console.log('PASS non-human source');
  }

  // 13. Child sessions never get a listener.
  {
    const events = new Map();
    const child = {
      id: 'child',
      session: { header: { id: 'child', parentSession: 'root', origin: 'subagent' } },
      ctx: {
        effect(callback) {
          return callback();
        },
        on(name, listener) {
          events.set(name, listener);
          return () => events.delete(name);
        },
      },
    };
    const ctx = {
      logger: { warn() {} },
      effect(callback) {
        return callback();
      },
      on(name, listener) {
        events.set(name, listener);
        return () => events.delete(name);
      },
      get: () => undefined,
      llm: { stream: () => llmChunks('x') },
      agents: { list: () => [] },
    };
    apply(ctx, {});
    const created = events.get('agent/created');
    assert.equal(typeof created, 'function');
    created({ agent: child });
    assert.equal(events.has('agent/pre-step'), false, 'no pre-step listener for a child session');
    console.log('PASS child skipped');
  }

  // 13b. Registry enumeration survives a renamed or missing method.
  {
    const makeRoot = (id) => ({
      id,
      session: { header: { id } },
      ctx: {
        effect(callback) {
          return callback();
        },
        on(name, listener) {
          events.set(name, listener);
          return () => events.delete(name);
        },
      },
    });
    const events = new Map();
    const root = makeRoot('root-legacy');
    const legacyCtx = {
      logger: { warn() {} },
      effect(callback) {
        return callback();
      },
      on(name, listener) {
        events.set(name, listener);
        return () => events.delete(name);
      },
      get: () => undefined,
      llm: { stream: () => llmChunks('x') },
      agents: { roots: () => [root] },
    };
    apply(legacyCtx, {});
    assert.equal(events.has('agent/pre-step'), true, 'legacy registry method still enumerates live agents');

    const bare = new Map();
    const bareCtx = {
      logger: { warn() {} },
      effect(callback) {
        return callback();
      },
      on(name, listener) {
        bare.set(name, listener);
        return () => bare.delete(name);
      },
      get: () => undefined,
      llm: { stream: () => llmChunks('x') },
      agents: {},
    };
    apply(bareCtx, {});
    assert.equal(typeof bare.get('agent/created'), 'function', 'no enumeration method does not abort the plugin');
    console.log('PASS registry enumeration tolerant');
  }

  // 14. Every config field stays volatile so the dialog works without a reload.
  {
    const json = Config.toJSON();
    const root = json.refs?.[String(json.uid)] ?? json;
    assert.ok(root.dict, 'object schema found');
    for (const field of [
      'style',
      'sessionStates',
      'confirmBeforeSend',
      'confirmTimeoutMs',
      'provider',
      'model',
      'timeoutMs',
      'maxOutputTokens',
      'contextMessages',
      'includeProjectInfo',
      'skipTrivialMessages',
      'uiPending',
      'uiDecision',
    ]) {
      const node = json.refs?.[String(root.dict[field])] ?? root.dict[field];
      assert.equal(node.meta.volatile, true, `${field} is volatile`);
    }
    console.log('PASS volatile schema');
  }

  await sleep(10);
  console.log('ALL HOST CHECKS PASSED');
}

await run();
