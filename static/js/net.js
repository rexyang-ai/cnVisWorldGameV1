const Net = (()=>{
  let ws = null
  let selfId = null
  const handlers = {}
  const on = (t, fn)=>{ (handlers[t]||(handlers[t]=[])).push(fn) }
  const emitLocal = (t, d)=>{ (handlers[t]||[]).forEach(f=>f(d)) }
  const connect = (profile)=>{
    ws = new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
    ws.onopen = ()=>{
      ws.send(JSON.stringify({type:'login', data:profile}))
    }
    ws.onmessage = (e)=>{
      let msg
      try{ msg = JSON.parse(e.data) }catch{ return }
      if(msg.type==='state'){
        selfId = msg.data.selfId
      }
      emitLocal(msg.type, msg.data)
    }
    ws.onclose = ()=>{}
  }
  const send = (type, data)=>{ if(ws&&ws.readyState===1){ ws.send(JSON.stringify({type, data})) } }
  const api = { on, connect, send, getSelfId:()=>selfId }
  return api
})()
window.Net = Net