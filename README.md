# 模型请求参数 · dsh-model-body

中文 | [English](README.en.md)

在 DeepSeek Harness 中为不同模型设置独立的 JSON 请求参数。沿用现有提供方、模型、API 地址和凭据，不需要本地代理。**安装后默认不改任何请求。**

## 支持的版本

| DSH 版本 | 状态 |
|---|---|
| 0.4.x（在 0.4.0-rc.1 实测） | ✅ 已验证 |
| 0.3.x（在 0.3.0-rc.1 实测） | ✅ 已验证 |
| 低于 0.3.0-rc.1 | ❌ 不支持 |
| 0.5.0 及以上 | ❌ 未验证 |

这是非官方插件，使用 DSH 内置 pi-ai 适配器的内部接口（`llm.adapters`、`streamWithSnapshot`、`profileOf`）。这些接口未写入公开契约，DSH 升级可能改动它们。插件在 0.3.0-rc.1 和 0.4.0-rc.1 上实测可用；升级 DSH 后如果插件无法加载，请先核对 `engines.dsh` 的范围是否仍覆盖新版本。

## 安装

在 **插件 → 添加插件 → 安装第三方插件** 输入：

```text
github:scutellraia/dsh-model-body#v1.1.0
```

也可以从 [Releases](https://github.com/scutellraia/dsh-model-body/releases) 下载 ZIP，解压到固定目录，将包含 `package.json` 的文件夹绝对路径填入安装框。目录安装使用链接，请保留解压目录。两种方式任选其一。

如果 DSH 报「无法读取或解析此插件」或 `incompatible-version`，说明 `engines.dsh` 的范围不覆盖当前 DSH 版本，请确认安装的是与你的 DSH 版本匹配的插件版本。

## 第一次使用

1. 打开 **插件 → 模型请求参数**，点击「添加模型」，或编辑预置的 XeStrata IQ4 示例。
2. 从列表选择现有模型，或手填提供方 ID 和模型 ID。换模型或编辑任一 ID 会先停用这条规则。
3. 填写 JSON 对象，启用规则，点击「保存规则」。下一次请求生效，无需重启引擎。
4. 想恢复原始请求时，停用该规则并保存。停用整个插件可一次撤销全部覆盖。

### 示例：按请求关闭 XeStrata 的 MTP 预测

引擎使用 `--draft auto` 时，向请求体顶层添加：

```json
{ "xestrata_draft": "off" }
```

该参数不卸载 MTP 权重，也不等同于关闭思考或禁用后缀预测。预置示例默认停用，请先选中自己的实际模型。

### 示例：采样参数和聊天模板

```json
{
  "temperature": 0.6,
  "top_p": 0.9,
  "chat_template_kwargs": { "enable_thinking": false }
}
```

## 生效范围和注意事项

- 提供方与模型 ID 区分大小写、精确匹配。每个组合一条规则，影响当前 DSH 配置中匹配的所有会话和后台请求。
- 仅适用于内置 **pi-ai** 且调用 `onPayload` 的协议，主要面向 OpenAI 兼容服务。官方账号直连及其他独立适配器不在范围内。参数是否受支持由服务端决定。
- 嵌套对象逐层合并；数组和标量整体替换。`null` 是一个值，不代表删除。重复键以 JSON 解析结果为准，数字采用 JavaScript 精度。原型相关键与超过 48 层的参数会被拒绝。
- 覆盖 `messages`、`tools`、`model`、`stream` 等核心字段可能破坏对话、工具或流式输出。**规则以明文保存，请勿填写密钥或其他敏感信息。**
- 插件在匹配的请求发送前合并参数，不替换全局 `fetch`，不另行上传对话。停用插件会解除适配器包装。

开发者可在目录中执行 `node --test test.mjs` 运行离线测试，不会调用模型服务。
