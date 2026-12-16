import test from 'node:test'
import assert from 'node:assert/strict'
import { attach, compile, parseBody } from './rules.js'

const route = { provider:'xestrata', model:'qwen4-35b-a3b-unsloth-ud-iq4_xs' }
const rule = { ...route, enabled:true, json:'{"xestrata_draft":"off","temperature":0,"ext":{"b":false},"stop":["new"],"nullValue":null}' }
const payload = Object.freeze({ stream:true, messages:[{role:'user',content:'offline'}], tools:[{type:'function'}], temperature:1, ext:{a:1,b:true}, stop:['old'] })
const incoming = { ...payload, previous:true }
const snapshot = Object.freeze({models:Object.freeze({
  getModel(provider, id){return {provider,id}},
  async streamSimple(model, context, opts){
    assert.equal(this,snapshot.models)
    assert.equal(opts.signal,context.signal)
    const result=await opts.onPayload(payload,model)
    return JSON.parse(JSON.stringify(result ?? payload))
  },
})})
class Adapter {
  profileOf(){}
  modelOf(s,r){return s.models.getModel(r.provider,r.model)}
  prepareCall(r){return {stream:()=>this.streamWithSnapshot(r,snapshot)}}
  async streamWithSnapshot(r,s){
    const model=this.modelOf(s,r), signal=new AbortController().signal
    await Promise.resolve()
    return s.models.streamSimple(model,{signal},{signal,onPayload:async()=>incoming})
  }
}
test('exact match, concurrent providers and models, saved options and unmount',async()=>{
  const a = new Adapter(), initial=a.streamWithSnapshot
  let settings=compile([{...rule,enabled:false}])
  const prepared=a.prepareCall(route)
  const undo=attach(a,(...args)=>settings(...args))
  assert.deepEqual(await prepared.stream(),incoming)
  settings=compile([rule,{...rule,model:'iq2',json:'{"temperature":0.25}'}])
  const pending=Promise.all([prepared.stream(),a.prepareCall({...route,model:'iq2'}).stream(),a.prepareCall({...route,provider:'other'}).stream()])
  settings=compile([])
  const [one,two,three]=await pending
  assert.deepEqual(one,{...incoming,xestrata_draft:'off',temperature:0,ext:{a:1,b:false},stop:['new'],nullValue:null})
  assert.deepEqual(two,{...incoming,temperature:0.25})
  assert.deepEqual(three,incoming)
  assert.deepEqual(incoming.ext,{a:1,b:true})
  assert.deepEqual(await prepared.stream(),incoming)
  undo(); assert.equal(a.streamWithSnapshot,initial)
  assert.equal(Object.hasOwn(a,'streamWithSnapshot'),false)
})
test('invalid input, unsafe keys, duplicate targets',()=>{
  for(const v of ['{','null','[]','{"__proto__":1}','{"a":[{"constructor":{}}]}','{"a":1e400}']) assert.throws(()=>parseBody(v))
  assert.throws(()=>compile([rule,rule]))
  assert.throws(()=>compile([{...rule,model:'  '}]))
})
test('async original handler returning undefined, exact pass-through and disposal',async()=>{
  const a=new Adapter()
  const sdk={getModel(){},async streamSimple(m,c,o){const body={model:'a'};return (await o.onPayload?.(body,m)) ?? body}}
  a.streamWithSnapshot=(_r,s)=>s.models.streamSimple({},null,{onPayload:async b=>{b.kept=true}})
  const original=a.streamWithSnapshot,undo=attach(a,compile([rule]))
  assert.equal((await a.streamWithSnapshot(route,{models:sdk})).kept,true)
  assert.equal((await a.streamWithSnapshot(route,{models:sdk})).xestrata_draft,'off')
  undo();assert.equal(a.streamWithSnapshot,original)
})
