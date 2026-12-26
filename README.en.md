# Model request parameters · dsh-model-body

[中文](README.md) | English

Add per-model JSON parameters to DeepSeek Harness requests without changing providers, endpoints or credentials. No proxy is needed. **No requests are modified by default.**

## Supported versions

| DSH version | Status |
|---|---|
| 0.4.x (verified on 0.4.0-rc.1) | ✅ Verified |
| 0.3.x (verified on 0.3.0-rc.1) | ✅ Verified |
| Below 0.3.0-rc.1 | ❌ Not supported |
| 0.5.0 and later | ❌ Not verified |

This unofficial plugin wraps internal methods of the built-in pi-ai adapter (`llm.adapters`, `streamWithSnapshot`, `profileOf`). These are not part of the public contract and may change between DSH releases. The plugin is verified on 0.3.0-rc.1 and 0.4.0-rc.1; after a DSH upgrade, if the plugin fails to load, check whether the `engines.dsh` range still covers the new version.

## Install

In **Plugins → Add plugin → Install a third-party plugin**, enter:

```text
github:scutellraia/dsh-model-body#v1.1.0
```

Alternatively, download the ZIP from [Releases](https://github.com/scutellraia/dsh-model-body/releases), extract it to a permanent directory and enter the absolute path of the folder containing `package.json`. Keep that directory in place because DSH links local installs. Choose one installation method.

If DSH reports "cannot resolve profile bundle" or `incompatible-version`, the `engines.dsh` range does not cover your running DSH version. Make sure you installed the plugin version that matches your DSH release.

## Use

1. Open **Plugins → Model request parameters**. Choose **Add model** or edit the disabled XeStrata IQ4 example.
2. Select a model or enter both IDs manually. Changing the target switches the rule off to prevent accidental reuse.
3. Enter a JSON object, turn on the rule and click **Save rules**. The next request uses the new settings.
4. To undo the change, switch off the rule and save. Disabling the plugin removes all overrides.

### XeStrata: disable MTP prediction per request

With the engine running in `--draft auto`, add this top-level parameter:

```json
{ "xestrata_draft": "off" }
```

This does not unload MTP weights, disable reasoning or turn off suffix drafting. Select your actual provider and model before enabling the example.

### Sampling and template settings

```json
{
  "temperature": 0.6,
  "top_p": 0.9,
  "chat_template_kwargs": { "enable_thinking": false }
}
```

## Scope and limits

- One rule per exact, case-sensitive provider and model ID pair. Matching calls across all sessions and background tasks in the current profile are affected.
- Only built-in pi-ai routes whose protocol calls `onPayload` are supported. The primary target is OpenAI-compatible APIs. Direct account integrations and separate adapters are out of scope. The server decides which fields it accepts.
- Objects merge recursively. Arrays and scalars replace existing values. `null` is sent literally, not treated as deletion. Avoid duplicate JSON keys. JavaScript number precision applies. Prototype-related keys and nesting beyond 48 levels are rejected.
- Overriding `messages`, `tools`, `model` or `stream` may break conversations, tool calling or streaming. **Settings are stored as plain text; never enter secrets.**
- The plugin merges JSON just before dispatch. It does not replace global `fetch` or send conversations to a separate service. Disabling it removes the wrapper.

Run `node --test test.mjs` in the plugin directory for offline tests. No live model requests are made.
