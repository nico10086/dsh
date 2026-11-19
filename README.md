# DSH 插件合集

我的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）自用插件，每个插件都是独立的 bundle，放在 `plugins/<name>/` 下。

| 插件 | 说明 |
| --- | --- |
| [prompt-refiner](plugins/prompt-refiner) | 提示词优化器：发送前把消息改写成更专业、更具体的中文提示词，**确认后**才交给 DSH。支持精简 / 标准 / 详细三种风格，按会话开关。 |

## 目录约定

```
plugins/<name>/
  package.json        # @local/dsh-<name>，含 dsh.bundle / dsh.client 声明
  cordis.patch.yml    # bundle 的加载补丁
  index.js            # Host 半
  client.js           # Client 半（Web UI，可选）
  locale/             # 中英文案
  tests/              # 单元测试（node --test 风格的自检脚本）
  README.md           # 安装、用法、配置说明
```

## 安装

见各插件目录下 README 的「安装」一节：把插件目录 `link:` 进 DSH profile 的 `dependencies`，并把 `@local/dsh-<name>` 加进 `dsh.profile.bundles`，然后重启 DSH。

依赖（如 `@deepseek-ai/schemastery`）由 DSH 宿主提供，仓库里不提交 `node_modules`；只有跑测试时才需要 `npm install`。
