window.__ModuleLoader__.load({
  id: '@local/dsh-model-body',
  factory(require) {
    const R = require('react'), h = R.createElement
    const css = `
      .mbx {--accent:var(--dsw-alias-state-business-primary);--line:color-mix(in srgb,currentColor 16%,transparent);--soft:var(--dsw-alias-card-fill,color-mix(in srgb,currentColor 5%,transparent));font:inherit;font-size:14px;line-height:1.55;min-width:0;container-type:inline-size;padding:8px 0 14px;overflow-wrap:anywhere}
      .mbx * {box-sizing:border-box;min-width:0}
      .mbx .bar {display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .mbx .spread {justify-content:space-between}
      .mbx .sub {font-size:12px;color:var(--dsw-alias-label-secondary,currentColor);font-weight:400}
      .mbx .card {border:1px solid var(--line);border-radius:14px;padding:15px;display:grid;gap:12px;margin:12px 0}
      .mbx .fields {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:10px}
      .mbx label {display:grid;gap:5px;font-size:13px;font-weight:500}
      .mbx :is(input,select,textarea,button) {appearance:auto;max-width:100%;font:inherit;color:inherit;background:var(--soft);border:1px solid transparent;border-radius:9px;padding:7px 10px;line-height:1.5}
      .mbx :is(input,select,textarea) {width:100%;border-color:var(--line)}
      .mbx option {background:Canvas;color:CanvasText}
      .mbx textarea {display:block;font:13px/1.6 ui-monospace,Consolas,monospace;min-height:100px;resize:vertical;tab-size:2;padding:11px 13px;white-space:pre-wrap;overflow-wrap:anywhere}
      .mbx button {cursor:pointer;font-size:13px;font-weight:500;min-height:34px;appearance:none}
      .mbx button:enabled:hover {border-color:var(--line);filter:brightness(.94)}
      .mbx :disabled {cursor:default;opacity:.56}
      .mbx .primary {background:var(--accent);color:var(--dsw-alias-label-on-color);padding-inline:16px}
      .mbx .plain {background:transparent;color:var(--accent);padding:3px 6px}
      .mbx .warn {font-size:13px;color:var(--dsw-alias-state-error-primary,currentColor);font-weight:500}
      .mbx .notice {padding:9px 12px;border-radius:9px;background:var(--soft);font-size:13px}
      .mbx :focus-visible {outline:2px solid var(--accent);outline-offset:2px}
      .mbx .toggle {background:transparent;padding:3px 2px;display:flex;align-items:center;gap:7px;white-space:nowrap}
      .mbx .toggle i {width:32px;height:19px;padding:3px;background:color-mix(in srgb,currentColor 32%,transparent);display:block;border-radius:15px}
      .mbx .toggle i:before {content:'';display:block;width:13px;height:13px;background:var(--dsw-alias-switch-thumb);border-radius:50%}
      .mbx .toggle[aria-checked=true] i {background:var(--accent)}
      .mbx .toggle[aria-checked=true] i:before {transform:translateX(13px)}
      .mbx .title {font-size:15px;font-weight:600;flex:1;min-width:115px}
      .mbx .footer {padding-top:10px;border-top:1px solid var(--line);margin-top:14px}
      .mbx .tip {margin:6px 0 10px;font-size:13px}
      @container (max-width:480px){.mbx .fields{grid-template-columns:1fr}.mbx .card{padding:12px}.mbx :is(input,textarea,select){font-size:16px}.mbx button{min-height:38px}}
    `
    const route = r => JSON.stringify([r.provider.trim(), r.model.trim()])
    const pretty = text => { try { return JSON.stringify(JSON.parse(text), null, 2) } catch { return text } }
    const dangerous = new Set(['__proto__', 'prototype', 'constructor'])
    const sensitive = ['model','messages','input','system','tools','stream','instructions','contents']
    function validate(r, rows, t) {
      if (!r.provider.trim() || !r.model.trim()) return t('请选择模型，或填写两个 ID。','Select a model or enter both IDs.')
      if (rows.filter(x => route(r) === route(x)).length > 1) return t('此模型已有规则，请合并到同一个 JSON。','Duplicate model. Combine its parameters in one rule.')
      let body
      try { body = JSON.parse(r.json) } catch (e) { return t('JSON 语法错误：','Invalid JSON: ') + e.message }
      if (!body || Array.isArray(body) || typeof body !== 'object') return t('请填写一个 JSON 对象，例如 {"temperature":0.7}。','Enter a JSON object such as {"temperature":0.7}.')
      function valid(v,d) {
        if (d>48 || (typeof v==='number' && !Number.isFinite(v))) return false
        return !v || typeof v!=='object' || Object.entries(v).every(([k,x])=>!dangerous.has(k) && valid(x,d+1))
      }
      if (!valid(body,0)) return t('存在不安全的键、非有限数值或嵌套超过 48 层。','Unsafe key, non-finite number or more than 48 nested levels.')
      if (r.enabled && !Object.keys(body).length) return t('启用前请至少填写一个参数。','Enter at least one parameter before enabling.')
      return ''
    }
    return {
      inject: ['slots','configForms','locale','remote','remote.models'],
      apply(ctx) {
        const t = (zh, en) => ctx.locale.resolveText({zh,en})
        const form = ctx.configForms.get('model-body')
        const pi = ctx.configForms.get('llm-pi-ai')
        const useForm = controller => R.useSyncExternalStore(cb=>controller.subscribe(cb),()=>controller.getSnapshot())
        function Editor() {
          const state = useForm(form), providers = useForm(pi).value?.providers ?? {}
          const [draft,setDraft] = R.useState(null), [busy,setBusy] = R.useState(false)
          const [result,setResult] = R.useState(null), [catalog,setCatalog] = R.useState(null)
          const [epoch,refresh] = R.useReducer(n=>n+1,0)
          const [ack,setAck] = R.useState(false)
          const serial = R.useRef(0)
          const lastCard = R.useRef(null), adding = R.useRef(false)
          R.useEffect(()=>{
            let active=true
            setCatalog(null)
            Promise.resolve().then(()=>ctx.remote.models.catalog()).then(data=>{
              if(active) setCatalog(data)
            },()=>{if(active) setCatalog({groups:[],failed:true})})
            return ()=>{active=false}
          },[epoch])
          const saved = R.useMemo(()=> (state.value?.rules ?? []).map((r,i)=>({...r, json:pretty(r.json), key:'r'+i})),[state.value])
          const rows = draft?.rows ?? saved
          R.useEffect(()=>{if(adding.current){adding.current=false;lastCard.current?.querySelector('select')?.focus()}},[rows.length])
          if(state.status!=='ready') return h('div',{role:'status'},state.status==='loading'?t('正在读取配置…','Loading settings…'):t('配置不可用，请确认插件已启用。','Settings unavailable. Check that the plugin is enabled.'))
          const named = new Map()
          for(const g of catalog?.groups ?? []) if(Object.hasOwn(providers,g.id)) {
            for(const m of g.models) named.set(JSON.stringify([g.id,m.id]), {p:g.id,id:m.id,name:m.name})
          }
          for(const [p,profile] of Object.entries(providers)) for(const m of profile?.models ?? []) {
            if(m.id) named.set(JSON.stringify([p,m.id]),{p,id:m.id,name:m.name || m.id})
          }
          const frozen=busy || !state.writable, conflict=draft && state.revision!==draft.rev && !busy
          const issues=rows.map(row=>validate(row,rows,t))
          const critical=rows.map((row,i)=>issues[i] || !row.enabled ? [] : sensitive.filter(k=>Object.hasOwn(JSON.parse(row.json),k)))
          const risky=critical.some(keys=>keys.length)
          function change(next){setDraft({rev:draft?.rev ?? state.revision,rows:next});setResult(null);setAck(false)}
          function edit(i,values){change(rows.map((row,n)=>n===i?{...row,...values}:row))}
          function add(){adding.current=true; change([...rows,{provider:'',model:'',json:'{\n  \n}',enabled:false,key:'new'+(++serial.current)}])}
          async function save(){
            if(!draft || frozen || conflict || issues.some(Boolean) || (risky&&!ack))return
            setBusy(true);setResult(null)
            try {
              const value=rows.map(r=>({provider:r.provider.trim(),model:r.model.trim(),json:JSON.stringify(JSON.parse(r.json)),enabled:r.enabled===true}))
              const ok=await form.mutate([{op:'set',path:['rules'],value}],draft.rev)
              if(!ok) throw Error(t('保存被拒绝，请检查配置是否已在其他窗口更改。','Save refused. Check for changes in another window.'))
              setDraft(null);setAck(false);setResult({text:t('已保存，从下一次请求生效。','Saved. Applies to the next request.')})
            } catch(e) {setResult({error:true,text:String(e.message ?? e)})} finally {setBusy(false)}
          }
          const button=(title,onClick,cls='',disabled=false)=>h('button',{type:'button',className:cls,onClick,disabled:busy||disabled},title)
          function card(r,i){
            const known=named.get(route(r)), warning=critical[i], title=known?.name || r.model || t('新规则','New rule')
            const field=(name,label)=>h('label',null,label,h('input',{value:r[name],autoComplete:'off',spellCheck:false,disabled:frozen,onChange:e=>edit(i,{[name]:e.target.value,enabled:false})}))
            return h('section',{key:r.key,className:'card',ref:i===rows.length-1?lastCard:undefined,'aria-label':title},
              h('div',{className:'bar spread'},h('div',{className:'title'},title,h('div',{className:'sub'},r.provider || t('请选择提供方','Choose a provider'))),
                h('button',{type:'button',role:'switch','aria-label':t('启用规则：','Enable rule: ')+title,'aria-checked':r.enabled,className:'toggle',disabled:frozen,onClick:()=>edit(i,{enabled:!r.enabled})},h('i',{'aria-hidden':true}),r.enabled?t('已启用','On'):t('已停用','Off'))),
              h('label',null,t('现有模型','Existing model'),h('select',{disabled:frozen,value:known?route(r):'',onChange:e=>{const m=named.get(e.target.value);edit(i,{provider:m?.p??'',model:m?.id??'',enabled:false})}},
                h('option',{value:''},t('手动填写 ID','Enter IDs manually')),
                ...Array.from(named,([k,m])=>h('option',{key:k,value:k},`${m.p}  ·  ${m.name}  ${m.name===m.id?'':'('+m.id+')'}`)))),
              h('div',{className:'fields'},field('provider',t('提供方 ID','Provider ID')),field('model',t('模型 ID','Model ID'))),
              catalog && !catalog.failed && !catalog.failures?.some(f=>f.id===r.provider) && !known && r.model && h('div',{className:'sub'},t('列表未匹配，只有该 ID 由 pi-ai 处理时才生效。','Not listed. Only applies if this ID is routed through pi-ai.')),
              h('div',null,h('div',{className:'bar spread'},h('strong',null,t('请求体参数','Request body'),' · JSON'),button(t('格式化','Format'),()=>edit(i,{json:pretty(r.json)}),'plain',frozen)),
                h('textarea',{'aria-label':title+' JSON','aria-invalid':!!issues[i],spellCheck:false,autoCapitalize:'none',disabled:frozen,value:r.json,rows:Math.min(14,Math.max(4,r.json.split('\n').length)),onChange:e=>edit(i,{json:e.target.value})})),
              issues[i]&&h('div',{role:'alert',className:'warn'},issues[i]),
              warning.length>0 && h('div',{className:'notice'},t('可能改变路由、对话或工具行为：','May alter routing, messages or tools: ')+warning.join(', ')),
              h('div',{className:'bar spread'},h('span',{className:'sub'},r.enabled?t('保存后应用到此模型的所有会话','Applies across sessions after saving'):t('停用时保留参数，不修改请求','Off keeps parameters without changing requests')),
                button(t('移除规则','Remove rule'),()=>change(rows.filter((_,n)=>n!==i)),'warn',frozen)))
          }
          return h('div',{className:'mbx'},h('style',null,css),
            h('div',{className:'bar spread'},h('strong',null,t('模型规则','Model rules'),` · ${rows.filter(x=>x.enabled).length}/${rows.length}`),
              h('div',{className:'bar'},button(catalog===null?t('读取中…','Loading…'):t('刷新模型','Refresh models'),refresh,'plain',catalog===null),button(t('＋ 添加模型','+ Add model'),add,'',frozen))),
            h('div',{className:'tip'},t('仅作用于 pi-ai 请求。对象逐层合并，数组和同名值整体替换；null 按原值发送。请勿填入密钥。','Pi-ai only. Objects merge recursively; arrays and other values replace. Null is sent literally. Do not enter secrets.')),
            (catalog?.failed || !!catalog?.failures?.length) && h('div',{className:'notice',role:'status'},t('部分模型目录读取失败，可刷新模型或手填 ID。','Some model lists could not be loaded. Refresh or enter IDs manually.')),
            !state.writable && h('div',{className:'notice'},t('配置当前只读。','Settings are read-only.')),
            !rows.length && h('div',{className:'notice'},t('没有规则，所有请求保持原样。','No rules. All requests pass through unchanged.')),
            rows.map(card),
            risky&&draft&&h('div',{className:'bar'},h('input',{type:'checkbox',style:{width:'auto'},id:'mbx-ack',disabled:busy,checked:ack,onChange:e=>setAck(e.target.checked)}),h('label',{htmlFor:'mbx-ack'},t('确认覆盖上方标出的核心字段','Allow overrides of the core fields listed above'))),
            h('div',{className:'footer bar spread'},h('span',{role:'status',className:result?.error||conflict?'warn':'sub'},
              conflict?t('配置已在其他窗口更改，先复制草稿，再放弃修改重新加载。','Settings changed elsewhere. Copy your draft before discarding to reload.'):result?.text ?? (draft?t('有未保存的修改，离开此页将丢失。','Unsaved changes will be lost on leaving.'):t('无待保存的修改','No pending changes'))),
              h('div',{className:'bar'},button(t('放弃修改','Discard'),()=>{setDraft(null);setResult(null);setAck(false)},'',!draft),button(busy?t('保存中…','Saving…'):t('保存规则','Save rules'),save,'primary',frozen||!draft||!!conflict||issues.some(Boolean)||(risky&&!ack)))))
        }
        ctx.slots.inject('plugins.bundle.config',()=>ctx.slots.register({name:'plugins.bundle.config',key:'@local/dsh-model-body'},Editor))
      },
    }
  },
})
