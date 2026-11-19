window.__ModuleLoader__.load({
  id: '@local/dsh-prompt-refiner',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'prompt-refiner';
    const ENTRY_ID = 'prompt-refiner';
    const STYLE_IDS = ['concise', 'standard', 'detailed'];
    const BRAND = 'var(--dsw-alias-brand-primary)';
    const LABEL = 'var(--dsw-alias-label-primary)';
    const LABEL_2 = 'var(--dsw-alias-label-secondary)';
    const BORDER = 'var(--dsw-alias-border-l1)';
    const BORDER_2 = 'var(--dsw-alias-border-l2)';
    const LAYER_2 = 'var(--dsw-alias-bg-layer-2)';
    const OVERLAY = 'var(--dsw-alias-bg-overlay)';
    const ERROR = 'var(--dsw-alias-state-error-primary)';

    const zh = {
      'button.title': '提示词优化',
      'button.on': '本会话：提示词优化已开启，点击设置',
      'button.off': '本会话：提示词优化已关闭，点击开启',
      'dialog.title': '提示词优化',
      'dialog.desc': '开启后，你发出的每条消息会先由模型改写成更专业、更具体的提示词；发送前会先弹出确认框，你可以直接修改。',
      'dialog.switch': '本会话自动优化我发送的消息',
      'dialog.switchHintOn': '已开启：只对当前会话生效，其他会话不受影响。',
      'dialog.switchHintOff': '已关闭：当前会话的消息原样发送。',
      'dialog.styleLabel': '改写风格',
      'dialog.model': '优化模型',
      'dialog.loading': '正在读取设置…',
      'dialog.failed': '操作失败：',
      'dialog.unavailable': '设置服务暂不可用，请稍后重试。',
      'dialog.close': '关闭',
      'style.concise': '精简',
      'style.concise.desc': '80–250 字，一段话或几条要点，不写长章节',
      'style.standard': '标准',
      'style.standard.desc': '150–400 字，目标 / 要求 / 交付与验收',
      'style.detailed': '详细',
      'style.detailed.desc': '≤1500 字，完整规格含假设与待确认',
      'confirm.title': '确认优化后的提示词',
      'confirm.desc': 'DSH 尚未执行这条消息。你可以直接修改下面的提示词，确认后才会交给 DSH。',
      'confirm.originalToggle': '查看原始消息',
      'confirm.originalHide': '收起原始消息',
      'confirm.send': '确认发送',
      'confirm.useOriginal': '用原文发送',
      'confirm.cancel': '取消发送',
      'confirm.waiting': '已提交，等待 DSH 继续…',
      'confirm.empty': '提示词不能为空，请修改后再发送。',
      'confirm.style': '风格',
      'confirm.hint': 'Ctrl+Enter 确认发送',
    };
    const en = {
      'button.title': 'Prompt Refiner',
      'button.on': 'This session: prompt refinement is on. Click to configure.',
      'button.off': 'This session: prompt refinement is off. Click to turn it on.',
      'dialog.title': 'Prompt Refiner',
      'dialog.desc': 'When on, every message you send is first rewritten into a more professional, specific prompt. A confirmation dialog lets you edit it before DSH runs it.',
      'dialog.switch': 'Refine my messages in this session',
      'dialog.switchHintOn': 'On: this session only; other sessions are unaffected.',
      'dialog.switchHintOff': 'Off: messages in this session are sent unchanged.',
      'dialog.styleLabel': 'Rewrite style',
      'dialog.model': 'Refiner model',
      'dialog.loading': 'Reading settings…',
      'dialog.failed': 'Action failed: ',
      'dialog.unavailable': 'Settings are unavailable right now. Try again later.',
      'dialog.close': 'Close',
      'style.concise': 'Concise',
      'style.concise.desc': '80–250 chars, one paragraph or a few bullets, no long sections',
      'style.standard': 'Standard',
      'style.standard.desc': '150–400 chars: goal / requirements / delivery',
      'style.detailed': 'Detailed',
      'style.detailed.desc': 'Up to 1500 chars: full spec with assumptions and open questions',
      'confirm.title': 'Confirm the refined prompt',
      'confirm.desc': 'DSH has not run this message yet. Edit the prompt below; it is sent only after you confirm.',
      'confirm.originalToggle': 'Show original message',
      'confirm.originalHide': 'Hide original message',
      'confirm.send': 'Send refined prompt',
      'confirm.useOriginal': 'Send original',
      'confirm.cancel': 'Cancel',
      'confirm.waiting': 'Submitted. Waiting for DSH…',
      'confirm.empty': 'The prompt cannot be empty. Edit it before sending.',
      'confirm.style': 'Style',
      'confirm.hint': 'Ctrl+Enter to send',
    };

    const store = {
      raw: { sessionStates: {}, pending: {}, decisions: {}, style: 'concise', provider: '', model: '' },
      snapshot: {
        open: false,
        sessionId: null,
        enabled: false,
        style: 'concise',
        pending: null,
        loading: true,
        saving: false,
        error: null,
        revision: undefined,
        decisionBusy: false,
        decisionError: null,
        provider: '',
        model: '',
      },
      listeners: new Set(),
    };

    function setStore(patch) {
      store.snapshot = { ...store.snapshot, ...patch };
      for (const listener of [...store.listeners]) {
        try {
          listener();
        } catch {
          /* a broken listener must not break the others */
        }
      }
    }

    function useStore() {
      const [, force] = React.useState(0);
      React.useEffect(() => {
        const listener = () => force((value) => value + 1);
        store.listeners.add(listener);
        return () => {
          store.listeners.delete(listener);
        };
      }, []);
      return store.snapshot;
    }

    function messageOf(error) {
      if (error instanceof Error) return error.message;
      if (error !== null && typeof error === 'object' && typeof error.message === 'string') return error.message;
      return String(error);
    }

    function parseMap(raw) {
      if (typeof raw !== 'string' || raw.trim().length === 0) return {};
      try {
        const parsed = JSON.parse(raw);
        return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    }

    function styleLabel(t, style) {
      return t(`style.${STYLE_IDS.includes(style) ? style : 'concise'}`);
    }

    function recomputeSession() {
      const sessionId = store.snapshot.sessionId;
      const enabled = typeof sessionId === 'string' && store.raw.sessionStates[sessionId] === true;
      const pending = typeof sessionId === 'string' ? store.raw.pending[sessionId] ?? null : null;
      setStore({ enabled, pending });
    }

    function createController(ctx) {
      let disposed = false;
      let offUpdate;

      function applyNamespace(row) {
        if (row === null || typeof row !== 'object') return;
        const value = row.value !== null && typeof row.value === 'object' ? row.value : {};
        store.raw.sessionStates = parseMap(value.sessionStates);
        store.raw.pending = parseMap(value.uiPending);
        store.raw.decisions = parseMap(value.uiDecision);
        store.raw.style = STYLE_IDS.includes(value.style) ? value.style : 'concise';
        store.raw.provider = typeof value.provider === 'string' ? value.provider : '';
        store.raw.model = typeof value.model === 'string' ? value.model : '';
        setStore({
          loading: false,
          error: null,
          revision: row.revision,
          style: store.raw.style,
          provider: store.raw.provider,
          model: store.raw.model,
          decisionError: null,
        });
        recomputeSession();
      }

      async function refresh() {
        if (disposed) return;
        try {
          const response = await ctx.remote.settings.describe();
          if (response === undefined || response === null || response.ok !== true) {
            throw new Error(response?.error?.message ?? 'settings describe failed');
          }
          const rows = response.value?.namespaces;
          if (!Array.isArray(rows)) throw new Error('settings describe returned no namespaces');
          const row = rows.find((candidate) => candidate?.ns === ENTRY_ID);
          if (row === undefined) {
            setStore({ loading: false, error: t('dialog.unavailable') });
            return;
          }
          applyNamespace(row);
        } catch (error) {
          if (disposed) return;
          setStore({ loading: false, error: messageOf(error) });
        }
      }

      /** Apply one settings mutation, retrying once after a conflict refresh. */
      async function mutate(fields) {
        const ops = Object.entries(fields).map(([path, value]) => ({ op: 'set', path: [path], value }));
        let lastError;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const response = await ctx.remote.settings.mutate(ENTRY_ID, ops, store.snapshot.revision);
            if (response === undefined || response === null || response.ok !== true) {
              throw new Error(response?.error?.message ?? 'settings update failed');
            }
            if (response.value !== null && typeof response.value === 'object') applyNamespace(response.value);
            return;
          } catch (error) {
            lastError = error;
            await refresh();
          }
        }
        throw lastError ?? new Error('settings update failed');
      }

      async function setSessionEnabled(sessionId, next) {
        if (typeof sessionId !== 'string' || sessionId.length === 0) return;
        const previous = store.raw.sessionStates[sessionId] === true;
        store.raw.sessionStates = { ...store.raw.sessionStates, [sessionId]: next === true };
        if (next !== true) delete store.raw.sessionStates[sessionId];
        recomputeSession();
        setStore({ saving: true, error: null });
        try {
          await mutate({ sessionStates: JSON.stringify(store.raw.sessionStates) });
          setStore({ saving: false });
        } catch (error) {
          store.raw.sessionStates = { ...store.raw.sessionStates };
          if (previous) store.raw.sessionStates[sessionId] = true;
          else delete store.raw.sessionStates[sessionId];
          recomputeSession();
          setStore({ saving: false, error: messageOf(error) });
        }
      }

      async function setStyle(style) {
        if (!STYLE_IDS.includes(style) || style === store.raw.style) return;
        const previous = store.raw.style;
        store.raw.style = style;
        setStore({ style, saving: true, error: null });
        try {
          await mutate({ style });
          setStore({ saving: false });
        } catch (error) {
          store.raw.style = previous;
          setStore({ style: previous, saving: false, error: messageOf(error) });
        }
      }

      async function decide(promptId, action, text) {
        if (typeof promptId !== 'string' || promptId.length === 0) return;
        setStore({ decisionBusy: true, decisionError: null });
        try {
          store.raw.decisions = {
            ...store.raw.decisions,
            [promptId]: { action, text: typeof text === 'string' ? text : '', at: Date.now() },
          };
          await mutate({ uiDecision: JSON.stringify(store.raw.decisions) });
          setStore({ decisionBusy: false });
        } catch (error) {
          setStore({ decisionBusy: false, decisionError: messageOf(error) });
        }
      }

      try {
        offUpdate = ctx.remote.$on?.('settings/document-updated', () => {
          void refresh();
        });
      } catch {
        offUpdate = undefined;
      }

      return {
        refresh,
        setSessionEnabled,
        setStyle,
        decide,
        setCurrentSession(sessionId) {
          if (typeof sessionId !== 'string' || sessionId.length === 0) return;
          if (store.snapshot.sessionId === sessionId) return;
          setStore({ sessionId });
          recomputeSession();
        },
        open() {
          setStore({ open: true });
          void refresh();
        },
        close() {
          setStore({ open: false });
        },
        dispose() {
          disposed = true;
          try {
            offUpdate?.();
          } catch {
            /* ignore */
          }
        },
      };
    }

    let controller;
    let fallbackT = (key) => zh[key] ?? key;

    function makeT(props) {
      const t = props?.t;
      if (typeof t !== 'function') return fallbackT;
      return (key) => {
        try {
          const value = t(key);
          return typeof value === 'string' ? value : fallbackT(key);
        } catch {
          return fallbackT(key);
        }
      };
    }

    function SparkleIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          style: { display: 'block' },
        },
        h('path', { d: 'M11 3.5l1.85 4.65L17.5 10l-4.65 1.85L11 16.5 9.15 11.85 4.5 10l4.65-1.85L11 3.5z' }),
        h('path', { d: 'M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z' }),
      );
    }

    function RefinerButton(props) {
      const t = makeT(props);
      const state = useStore();
      const [hover, setHover] = React.useState(false);
      const sessionId = typeof props?.sessionId === 'string' ? props.sessionId : undefined;

      React.useEffect(() => {
        if (sessionId !== undefined) controller?.setCurrentSession(sessionId);
      }, [sessionId]);

      const title = state.enabled ? t('button.on') : t('button.off');
      return h(
        'button',
        {
          type: 'button',
          title,
          'aria-label': t('button.title'),
          'aria-pressed': state.enabled ? 'true' : 'false',
          onClick: () => controller?.open(),
          onMouseEnter: () => setHover(true),
          onMouseLeave: () => setHover(false),
          style: {
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            padding: 0,
            border: '1px solid transparent',
            borderRadius: 8,
            background: hover ? LAYER_2 : 'transparent',
            color: state.enabled ? BRAND : LABEL_2,
            cursor: 'pointer',
            flex: 'none',
            transition: 'background 120ms ease, color 120ms ease',
            fontFamily: 'inherit',
          },
        },
        h(SparkleIcon, { size: 16 }),
        state.enabled
          ? h('span', {
              style: {
                position: 'absolute',
                right: 3,
                top: 3,
                width: 5,
                height: 5,
                borderRadius: '50%',
                background: BRAND,
              },
            })
          : null,
      );
    }

    function switchButton(checked, disabled, onToggle, label) {
      return h(
        'button',
        {
          type: 'button',
          role: 'switch',
          'aria-checked': checked ? 'true' : 'false',
          'aria-label': label,
          disabled,
          onClick: () => onToggle(!checked),
          style: {
            position: 'relative',
            width: 42,
            height: 24,
            padding: 0,
            flex: 'none',
            borderRadius: 12,
            border: `1px solid ${checked ? BRAND : BORDER_2}`,
            background: checked ? BRAND : LAYER_2,
            cursor: disabled ? 'default' : 'pointer',
            opacity: disabled ? 0.55 : 1,
            transition: 'background 140ms ease, border-color 140ms ease',
          },
        },
        h('span', {
          style: {
            position: 'absolute',
            top: 3,
            left: checked ? 21 : 3,
            width: 16,
            height: 16,
            borderRadius: '50%',
            background: '#ffffff',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.28)',
            transition: 'left 140ms ease',
          },
        }),
      );
    }

    function closeIcon() {
      return h(
        'svg',
        {
          width: 16,
          height: 16,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          'aria-hidden': 'true',
          style: { display: 'block' },
        },
        h('path', { d: 'M6 6l12 12M18 6L6 18' }),
      );
    }

    function modalCard(children, extra) {
      return h(
        'div',
        {
          style: {
            position: 'fixed',
            inset: 0,
            zIndex: extra?.zIndex ?? 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0, 0, 0, 0.45)',
            pointerEvents: 'auto',
            padding: 16,
          },
          onMouseDown: (event) => {
            if (event.target === event.currentTarget && extra?.onBackdrop) extra.onBackdrop();
          },
        },
        h(
          'div',
          {
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': extra?.titleId,
            onMouseDown: (event) => event.stopPropagation(),
            style: {
              width: extra?.width ?? 380,
              maxWidth: 'calc(100vw - 32px)',
              boxSizing: 'border-box',
              padding: '18px 18px 16px',
              borderRadius: 16,
              border: `1px solid ${BORDER}`,
              background: OVERLAY,
              color: LABEL,
              boxShadow: '0 24px 70px rgba(0, 0, 0, 0.45)',
              fontFamily: 'inherit',
              fontSize: 14,
              lineHeight: 1.55,
            },
          },
          children,
        ),
      );
    }

    function dialogHeader(t, titleId, title, onClose) {
      return h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 } },
        h(
          'span',
          {
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 26,
              height: 26,
              borderRadius: 8,
              background: LAYER_2,
              color: BRAND,
            },
          },
          h(SparkleIcon, { size: 15 }),
        ),
        h('span', { id: titleId, style: { flex: 1, fontWeight: 600, fontSize: 15 } }, title),
        onClose === undefined
          ? null
          : h(
              'button',
              {
                type: 'button',
                'aria-label': t('dialog.close'),
                title: t('dialog.close'),
                onClick: onClose,
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26,
                  height: 26,
                  padding: 0,
                  border: 'none',
                  borderRadius: 7,
                  background: 'transparent',
                  color: LABEL_2,
                  cursor: 'pointer',
                },
              },
              closeIcon(),
            ),
      );
    }

    function primaryButton(label, onClick, disabled) {
      return h(
        'button',
        {
          type: 'button',
          disabled,
          onClick,
          style: {
            padding: '7px 14px',
            border: 'none',
            borderRadius: 9,
            background: BRAND,
            color: 'var(--dsw-alias-bg-base)',
            fontSize: 13,
            fontWeight: 600,
            cursor: disabled ? 'default' : 'pointer',
            opacity: disabled ? 0.55 : 1,
            fontFamily: 'inherit',
          },
        },
        label,
      );
    }

    function secondaryButton(label, onClick, disabled) {
      return h(
        'button',
        {
          type: 'button',
          disabled,
          onClick,
          style: {
            padding: '7px 12px',
            border: `1px solid ${BORDER_2}`,
            borderRadius: 9,
            background: 'transparent',
            color: LABEL,
            fontSize: 13,
            cursor: disabled ? 'default' : 'pointer',
            opacity: disabled ? 0.55 : 1,
            fontFamily: 'inherit',
          },
        },
        label,
      );
    }

    function RefinerSettingsDialog(props) {
      const t = makeT(props);
      const state = useStore();
      const [hoverClose, setHoverClose] = React.useState(false);

      React.useEffect(() => {
        if (!state.open) return undefined;
        const onKeyDown = (event) => {
          if (event.key === 'Escape') controller?.close();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
      }, [state.open]);

      if (!state.open) return null;

      const busy = state.loading || state.saving;
      const hint = state.enabled ? t('dialog.switchHintOn') : t('dialog.switchHintOff');
      const modelText =
        state.model.length > 0
          ? `${t('dialog.model')}：${state.provider.length > 0 ? `${state.provider} / ` : ''}${state.model}`
          : '';

      return modalCard(
        [
          h(
            'div',
            { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 } },
            h(
              'span',
              {
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: LAYER_2,
                  color: state.enabled ? BRAND : LABEL_2,
                },
              },
              h(SparkleIcon, { size: 15 }),
            ),
            h('span', { id: 'prompt-refiner-title', style: { flex: 1, fontWeight: 600, fontSize: 15 } }, t('dialog.title')),
            h(
              'button',
              {
                type: 'button',
                'aria-label': t('dialog.close'),
                title: t('dialog.close'),
                onClick: () => controller?.close(),
                onMouseEnter: () => setHoverClose(true),
                onMouseLeave: () => setHoverClose(false),
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26,
                  height: 26,
                  padding: 0,
                  border: 'none',
                  borderRadius: 7,
                  background: hoverClose ? LAYER_2 : 'transparent',
                  color: LABEL_2,
                  cursor: 'pointer',
                },
              },
              closeIcon(),
            ),
          ),
          h('p', { key: 'desc', style: { margin: '0 0 14px', color: LABEL_2, fontSize: 12.5 } }, t('dialog.desc')),
          h(
            'div',
            {
              key: 'switch',
              style: {
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 10,
                background: LAYER_2,
              },
            },
            h('span', { style: { flex: 1, fontSize: 13.5 } }, t('dialog.switch')),
            switchButton(
              state.enabled,
              busy,
              (next) => {
                if (state.sessionId !== null) void controller?.setSessionEnabled(state.sessionId, next);
              },
              t('dialog.switch'),
            ),
          ),
          h('p', { key: 'hint', style: { margin: '10px 0 0', color: LABEL_2, fontSize: 12 } }, hint),
          h(
            'div',
            { key: 'style', style: { marginTop: 14 } },
            h('div', { style: { color: LABEL_2, fontSize: 12, marginBottom: 6 } }, t('dialog.styleLabel')),
            h(
              'div',
              { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              STYLE_IDS.map((style) =>
                h(
                  'button',
                  {
                    key: style,
                    type: 'button',
                    disabled: busy,
                    onClick: () => void controller?.setStyle(style),
                    'aria-pressed': state.style === style ? 'true' : 'false',
                    style: {
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 2,
                      padding: '8px 10px',
                      borderRadius: 9,
                      border: `1px solid ${state.style === style ? BRAND : BORDER_2}`,
                      background: state.style === style ? 'rgba(255,255,255,0.06)' : 'transparent',
                      color: LABEL,
                      cursor: busy ? 'default' : 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      opacity: busy ? 0.6 : 1,
                    },
                  },
                  h(
                    'span',
                    { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 } },
                    state.style === style
                      ? h('span', { style: { width: 6, height: 6, borderRadius: '50%', background: BRAND } })
                      : h('span', { style: { width: 6, height: 6, borderRadius: '50%', border: `1px solid ${BORDER_2}` } }),
                    t(`style.${style}`),
                  ),
                  h('span', { style: { fontSize: 11.5, color: LABEL_2 } }, t(`style.${style}.desc`)),
                ),
              ),
            ),
          ),
          modelText.length > 0
            ? h('p', { key: 'model', style: { margin: '10px 0 0', color: LABEL_2, fontSize: 12 } }, modelText)
            : null,
          state.error !== null && state.error !== undefined
            ? h(
                'p',
                {
                  key: 'error',
                  role: 'status',
                  style: {
                    margin: '10px 0 0',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(232, 88, 88, 0.12)',
                    color: ERROR,
                    fontSize: 12,
                    wordBreak: 'break-word',
                  },
                },
                `${t('dialog.failed')}${state.error}`,
              )
            : null,
          state.loading
            ? h('p', { key: 'loading', style: { margin: '10px 0 0', color: LABEL_2, fontSize: 12 } }, t('dialog.loading'))
            : null,
        ],
        { titleId: 'prompt-refiner-title', width: 380, onBackdrop: () => controller?.close() },
      );
    }

    function RefinerConfirmDialog(props) {
      const t = makeT(props);
      const state = useStore();
      const pending = state.pending;
      const [draft, setDraft] = React.useState(() => (store.snapshot.pending?.refined ?? ''));
      const [showOriginal, setShowOriginal] = React.useState(false);
      const [hoverClose, setHoverClose] = React.useState(false);

      React.useEffect(() => {
        if (pending !== null && pending !== undefined) {
          setDraft(typeof pending.refined === 'string' ? pending.refined : '');
          setShowOriginal(false);
        }
      }, [pending?.id]);

      if (pending === null || pending === undefined) return null;

      const busy = state.decisionBusy;
      const empty = typeof draft !== 'string' || draft.trim().length === 0;
      const send = () => {
        if (empty) return;
        void controller?.decide(pending.id, 'confirm', draft);
      };
      const sendOriginal = () => {
        void controller?.decide(pending.id, 'original', '');
      };
      const cancel = () => {
        void controller?.decide(pending.id, 'cancel', '');
      };
      const onTextKeyDown = (event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          send();
        }
      };

      return modalCard(
        [
          h(
            'div',
            { key: 'head', style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 } },
            h(
              'span',
              {
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: LAYER_2,
                  color: BRAND,
                },
              },
              h(SparkleIcon, { size: 15 }),
            ),
            h(
              'span',
              { id: 'prompt-refiner-confirm-title', style: { flex: 1, fontWeight: 600, fontSize: 15 } },
              t('confirm.title'),
            ),
            h(
              'span',
              { style: { color: LABEL_2, fontSize: 11.5 } },
              `${t('confirm.style')}：${styleLabel(t, pending.style ?? state.style)}`,
            ),
          ),
          h('p', { key: 'desc', style: { margin: '0 0 10px', color: LABEL_2, fontSize: 12.5 } }, t('confirm.desc')),
          h(
            'button',
            {
              key: 'original',
              type: 'button',
              onClick: () => setShowOriginal((value) => !value),
              style: {
                alignSelf: 'flex-start',
                padding: 0,
                margin: '0 0 6px',
                border: 'none',
                background: 'transparent',
                color: LABEL_2,
                fontSize: 12,
                cursor: 'pointer',
                textAlign: 'left',
                fontFamily: 'inherit',
              },
            },
            showOriginal ? t('confirm.originalHide') : t('confirm.originalToggle'),
          ),
          showOriginal
            ? h(
                'pre',
                {
                  key: 'originalBody',
                  style: {
                    margin: '0 0 8px',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: LAYER_2,
                    color: LABEL_2,
                    fontSize: 12,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    maxHeight: 120,
                    overflow: 'auto',
                    fontFamily: 'inherit',
                  },
                },
                typeof pending.original === 'string' ? pending.original : '',
              )
            : null,
          h('textarea', {
            key: 'editor',
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onKeyDown: onTextKeyDown,
            autoFocus: true,
            rows: 9,
            spellCheck: false,
            style: {
              width: '100%',
              boxSizing: 'border-box',
              resize: 'vertical',
              minHeight: 160,
              maxHeight: '45vh',
              padding: '10px 12px',
              borderRadius: 10,
              border: `1px solid ${BORDER_2}`,
              background: LAYER_2,
              color: LABEL,
              fontSize: 13,
              lineHeight: 1.55,
              fontFamily: 'inherit',
              outline: 'none',
            },
          }),
          h(
            'div',
            { key: 'hint', style: { margin: '6px 0 10px', color: LABEL_2, fontSize: 11.5 } },
            t('confirm.hint'),
          ),
          empty
            ? h('p', { key: 'empty', style: { margin: '0 0 8px', color: ERROR, fontSize: 12 } }, t('confirm.empty'))
            : null,
          state.decisionError !== null && state.decisionError !== undefined
            ? h(
                'p',
                {
                  key: 'decisionError',
                  role: 'status',
                  style: {
                    margin: '0 0 8px',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(232, 88, 88, 0.12)',
                    color: ERROR,
                    fontSize: 12,
                    wordBreak: 'break-word',
                  },
                },
                `${t('dialog.failed')}${state.decisionError}`,
              )
            : null,
          busy
            ? h('p', { key: 'waiting', style: { margin: '0 0 8px', color: LABEL_2, fontSize: 12 } }, t('confirm.waiting'))
            : null,
          h(
            'div',
            {
              key: 'actions',
              style: { display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' },
            },
            h(
              'button',
              {
                type: 'button',
                disabled: busy,
                onClick: cancel,
                style: {
                  marginRight: 'auto',
                  padding: '7px 10px',
                  border: 'none',
                  background: 'transparent',
                  color: LABEL_2,
                  fontSize: 12.5,
                  cursor: busy ? 'default' : 'pointer',
                  fontFamily: 'inherit',
                },
              },
              t('confirm.cancel'),
            ),
            secondaryButton(t('confirm.useOriginal'), sendOriginal, busy),
            primaryButton(t('confirm.send'), send, busy || empty),
          ),
        ],
        { titleId: 'prompt-refiner-confirm-title', width: 520, zIndex: 1100 },
      );
    }

    function apply(ctx) {
      fallbackT = (key) => zh[key] ?? key;
      try {
        const dicts = { zh, en };
        const locale = ctx.locale;
        if (locale !== undefined) {
          ctx.effect(() => locale.register(NS, dicts), 'prompt-refiner: locale');
        }
      } catch {
        /* locale is optional for rendering; the dictionary fallback stays */
      }

      controller = createController(ctx);
      ctx.effect(() => {
        void controller.refresh();
        return () => controller.dispose();
      }, 'prompt-refiner: settings state');

      ctx.slots.inject('conversation.input.right', () =>
        ctx.slots.register(
          {
            name: 'conversation.input.right',
            id: 'prompt-refiner',
            order: 60,
            label: () => fallbackT('button.title'),
            locale: NS,
          },
          RefinerButton,
        ),
      );
      ctx.slots.inject('shell.overlay', () =>
        ctx.slots.register(
          {
            name: 'shell.overlay',
            id: 'prompt-refiner.confirm',
            order: 40,
            locale: NS,
          },
          RefinerConfirmDialog,
        ),
      );
      ctx.slots.inject('shell.overlay', () =>
        ctx.slots.register(
          {
            name: 'shell.overlay',
            id: 'prompt-refiner.dialog',
            order: 50,
            locale: NS,
          },
          RefinerSettingsDialog,
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.settings'],
      apply,
    };
  },
});
