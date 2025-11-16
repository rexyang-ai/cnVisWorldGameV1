const state = {
  logged:false,
  players:new Map(),
  obstacles:[],
  input:{w:false,a:false,s:false,d:false,attack:false},
  velocity:new THREE.Vector3(),
  cameraYaw:0,
  cameraPitch:0,
  weapon:'sword'
}

const canvas = document.getElementById('game')
const renderer = new THREE.WebGLRenderer({canvas, antialias:true})
renderer.setPixelRatio(window.devicePixelRatio||1)
renderer.setSize(window.innerWidth, window.innerHeight)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x101018)
const camera = new THREE.PerspectiveCamera(70, window.innerWidth/window.innerHeight, 0.1, 1000)
camera.position.set(0, 2, 5)
const clock = new THREE.Clock()

const hemi = new THREE.HemisphereLight(0xffffff, 0x303040, 1)
scene.add(hemi)
const dir = new THREE.DirectionalLight(0xffffff, .8)
dir.position.set(10,20,10)
scene.add(dir)

function makeBox(w,h,d,color){
  const g = new THREE.BoxGeometry(w,h,d)
  const m = new THREE.MeshLambertMaterial({color})
  const mesh = new THREE.Mesh(g,m)
  mesh.castShadow=true; mesh.receiveShadow=true
  return mesh
}

function makePlayer(style){
  const group = new THREE.Group()
  const bodyColor = new THREE.Color(style.color||'#00aaff')
  const head = makeBox(.8,.8,.8,0xffe0bd)
  head.position.y = 1.6
  const torso = makeBox(1,1.2,.6,bodyColor)
  torso.position.y = 0.8
  const armL = makeBox(.3,1,.3,0xffe0bd); armL.position.set(-0.75,0.9,0)
  const armR = makeBox(.3,1,.3,0xffe0bd); armR.position.set(0.75,0.9,0)
  const legL = makeBox(.4,1,.4,0x333399); legL.position.set(-0.25,0.0,0)
  const legR = makeBox(.4,1,.4,0x333399); legR.position.set(0.25,0.0,0)
  const hair = new THREE.Mesh(new THREE.BoxGeometry(.85,.4,.85), new THREE.MeshLambertMaterial({color: style.gender==='female'?0x442211:0x222222}))
  hair.position.set(0,1.9,0)
  group.add(torso, head, hair, armL, armR, legL, legR)
  const weapon = makeWeapon('sword')
  weapon.position.set(0.9,0.9,0)
  group.add(weapon)
  group.userData = {head, torso, armL, armR, legL, legR, hair, weapon, nickname:style.nickname||'玩家', health:100, bubble:null, style}
  return group
}

function makeWeapon(type){
  if(type==='axe'){
    const axe = new THREE.Group()
    const h = makeBox(.1,1.1,.1,0x8b5a2b)
    const b = makeBox(.6,.3,.1,0xaaaaaa)
    b.position.set(0.2,0.4,0)
    axe.add(h,b)
    axe.userData.type='axe'
    return axe
  }
  const sword = new THREE.Group()
  const handle = makeBox(.1,.5,.1,0x8b5a2b)
  const blade = makeBox(.1,1,.2,0xcccccc)
  blade.position.y = 0.7
  sword.add(handle, blade)
  sword.userData.type='sword'
  return sword
}

function makeLabel(text){
  const size = 96
  const cvs = document.createElement('canvas')
  cvs.width=size; cvs.height=size
  const ctx = cvs.getContext('2d')
  ctx.clearRect(0,0,size,size)
  ctx.fillStyle='rgba(0,0,0,0.6)'
  ctx.strokeStyle='rgba(255,255,255,0.8)'
  ctx.lineWidth=2
  ctx.beginPath(); ctx.roundRect(4,4,size-8,size-8,12); ctx.fill(); ctx.stroke()
  ctx.fillStyle='#fff'
  ctx.font='12px sans-serif'
  ctx.textAlign='center'; ctx.textBaseline='middle'
  ctx.fillText(text, size/2, size/2)
  const tex = new THREE.CanvasTexture(cvs)
  const mat = new THREE.SpriteMaterial({map:tex, depthTest:false})
  const sp = new THREE.Sprite(mat)
  sp.scale.set(0.8,0.8,0.8)
  sp.visible = false
  return sp
}

function makeHealthBar(){
  const g = new THREE.PlaneGeometry(1.2, .12)
  const tex = new THREE.DataTexture(new Uint8Array([255,0,0,255]),1,1,THREE.RGBAFormat)
  tex.needsUpdate=true
  const m = new THREE.MeshBasicMaterial({map:tex})
  const mesh = new THREE.Mesh(g,m)
  mesh.userData.tex = tex
  return mesh
}

function updateHealthBar(mesh, percent){
  const w = Math.max(0, Math.min(1, percent/100))
  const size = 64
  const cvs = document.createElement('canvas')
  cvs.width=size; cvs.height=8
  const ctx = cvs.getContext('2d')
  ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillRect(0,0,size,8)
  ctx.fillStyle='#0f0'; ctx.fillRect(0,0,Math.floor(size*w),8)
  const tex = new THREE.CanvasTexture(cvs)
  mesh.material.map = tex
  mesh.material.needsUpdate=true
}

function addPlayer(p){
  const obj = makePlayer(p)
  obj.position.fromArray(p.position||[0,0,0])
  obj.rotation.y = (p.rotation||[0,0,0])[1]||0
  const bubble = makeLabel('')
  bubble.position.set(0,2.2,0)
  obj.add(bubble)
  const hb = makeHealthBar(); hb.position.set(0,2.5,0)
  obj.add(hb)
  obj.userData.bubble = bubble
  obj.userData.healthBar = hb
  scene.add(obj)
  state.players.set(p.id, obj)
}

function removePlayer(id){
  const obj = state.players.get(id)
  if(!obj) return
  scene.remove(obj)
  state.players.delete(id)
}

function switchWeapon(id, type){
  const obj = state.players.get(id)
  if(!obj) return
  obj.remove(obj.userData.weapon)
  const w = makeWeapon(type)
  w.position.set(0.9,0.9,0)
  obj.add(w)
  obj.userData.weapon = w
}

function setStyle(id, style){
  const obj = state.players.get(id)
  if(!obj) return
  obj.userData.torso.material.color = new THREE.Color(style.color||obj.userData.style.color)
  obj.userData.hair.material.color = new THREE.Color(style.gender==='female'?0x442211:0x222222)
  obj.userData.style = {...obj.userData.style, ...style}
}

function playAttackAnim(obj){
  if(!obj) return
  obj.userData.armR.rotation.x = -Math.PI/3
  if(obj.userData.weapon) obj.userData.weapon.rotation.x = -Math.PI/6
  if(obj.userData.attackTimer) clearTimeout(obj.userData.attackTimer)
  obj.userData.attackTimer = setTimeout(()=>{
    obj.userData.armR.rotation.x = 0
    if(obj.userData.weapon) obj.userData.weapon.rotation.x = 0
  }, 200)
}

function flashHit(obj){
  if(!obj) return
  const prev = obj.userData.torso.material.color.clone()
  obj.userData.torso.material.color = new THREE.Color(0xff4444)
  if(obj.userData.hitTimer) clearTimeout(obj.userData.hitTimer)
  obj.userData.hitTimer = setTimeout(()=>{
    obj.userData.torso.material.color = prev
  }, 150)
}

function randomWorld(){
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500,500), new THREE.MeshLambertMaterial({color:0x228833}))
  ground.rotation.x = -Math.PI/2
  ground.receiveShadow=true
  scene.add(ground)
  for(let i=0;i<80;i++){
    const type = Math.random()
    let obj
    if(type<0.33){
      obj = makeBox(2,2,2,0x8b8b8b)
    }else if(type<0.66){
      const trunk = makeBox(1,3,1,0x8b5a2b)
      const leaf = makeBox(3,2,3,0x0a7a1a); leaf.position.y=2.5
      obj = new THREE.Group(); obj.add(trunk, leaf)
    }else{
      const house = new THREE.Group()
      const base = makeBox(4,2.5,4,0xa0703a)
      const roof = makeBox(4.5,1.5,4.5,0x7a1a1a); roof.position.y=2.2
      house.add(base, roof)
      obj = house
    }
    obj.position.set((Math.random()-0.5)*400,0,(Math.random()-0.5)*400)
    scene.add(obj)
    const box = new THREE.Box3().setFromObject(obj)
    state.obstacles.push(box)
  }
}

function canMove(nextPos){
  const size = new THREE.Vector3(0.6,1.8,0.6)
  const min = new THREE.Vector3().copy(nextPos).add(new THREE.Vector3(-size.x/2,0,-size.z/2))
  const max = new THREE.Vector3().copy(nextPos).add(new THREE.Vector3(size.x/2,1.8,size.z/2))
  const box = new THREE.Box3(min,max)
  for(const ob of state.obstacles){
    if(ob.intersectsBox(box)) return false
  }
  return true
}

function onResize(){
  const w = window.innerWidth, h = window.innerHeight
  renderer.setSize(w,h)
  camera.aspect = w/h
  camera.updateProjectionMatrix()
}
window.addEventListener('resize', onResize)

function bindUI(){
  const loginPanel = document.getElementById('login-panel')
  const loginBtn = document.getElementById('login')
  const nickname = document.getElementById('nickname')
  const color = document.getElementById('color')
  const chatContainer = document.getElementById('chat-container')
  const chatInput = document.getElementById('chat-input')
  const weaponBar = document.getElementById('weapon-bar')
  let avatar = 'male_1'
  document.querySelectorAll('.avatar').forEach(b=>{
    b.addEventListener('click',()=>{
      document.querySelectorAll('.avatar').forEach(x=>x.classList.remove('selected'))
      b.classList.add('selected'); avatar = b.dataset.avatar
    })
  })
  loginBtn.addEventListener('click',()=>{
    const gender = document.querySelector('input[name="gender"]:checked').value
    const profile = { nickname:nickname.value||'玩家', gender, color:color.value, avatar, position:[0,0,0], rotation:[0,0,0] }
    Net.connect(profile)
    loginPanel.style.display='none'
    state.logged=true
    canvas.requestPointerLock()
  })
  document.addEventListener('keydown',(e)=>{
    if(e.code==='KeyW') state.input.w=true
    if(e.code==='KeyA') state.input.a=true
    if(e.code==='KeyS') state.input.s=true
    if(e.code==='KeyD') state.input.d=true
    if(e.code==='Enter'){
      if(chatContainer.classList.contains('hidden')){
        chatContainer.classList.remove('hidden'); chatInput.focus(); document.exitPointerLock()
      }else{
        const text = chatInput.value.trim()
        if(text.length){
          Net.send('chat', { text })
          chatInput.value=''; chatContainer.classList.add('hidden'); canvas.requestPointerLock()
        }else{
          chatContainer.classList.add('hidden'); canvas.requestPointerLock()
        }
      }
    }
    if(e.code==='Digit1'){ state.weapon='sword'; weaponBar.querySelectorAll('.w').forEach(x=>x.classList.remove('selected')); weaponBar.querySelector('[data-weapon="sword"]').classList.add('selected'); Net.send('switch_weapon',{weapon:'sword'}) }
    if(e.code==='Digit2'){ state.weapon='axe'; weaponBar.querySelectorAll('.w').forEach(x=>x.classList.remove('selected')); weaponBar.querySelector('[data-weapon="axe"]').classList.add('selected'); Net.send('switch_weapon',{weapon:'axe'}) }
  })
  document.addEventListener('keyup',(e)=>{
    if(e.code==='KeyW') state.input.w=false
    if(e.code==='KeyA') state.input.a=false
    if(e.code==='KeyS') state.input.s=false
    if(e.code==='KeyD') state.input.d=false
  })
  canvas.addEventListener('click',()=>{ if(document.pointerLockElement!==canvas) canvas.requestPointerLock() })
  canvas.addEventListener('mousedown',(e)=>{ if(e.button===0){ e.preventDefault(); state.input.attack = true } })
  canvas.addEventListener('mouseup',(e)=>{ if(e.button===0){ state.input.attack = false } })
  document.addEventListener('click',()=>{})
  document.addEventListener('pointerlockchange',()=>{})
  document.addEventListener('mousemove',(e)=>{
    if(document.pointerLockElement!==canvas) return
    const sens = 0.002
    state.cameraYaw += e.movementX * sens
    state.cameraPitch += -e.movementY * sens
    state.cameraPitch = Math.max(-Math.PI/3, Math.min(Math.PI/3, state.cameraPitch))
  })
  canvas.addEventListener('mousedown',(e)=>{ if(e.button===0){ e.preventDefault(); if(document.pointerLockElement===canvas){ state.input.attack = true } } })
  canvas.addEventListener('mouseup',(e)=>{ if(e.button===0){ state.input.attack = false } })
  weaponBar.addEventListener('click',(e)=>{
    const b = e.target.closest('.w'); if(!b) return
    weaponBar.querySelectorAll('.w').forEach(x=>x.classList.remove('selected'))
    b.classList.add('selected')
    const type = b.dataset.weapon
    state.weapon = type
    Net.send('switch_weapon',{weapon:type})
  })
}

function listenNet(){
  Net.on('state',(d)=>{
    const selfId = Net.getSelfId()
    d.players.forEach(p=>{ addPlayer(p) })
    camera.position.set(0, 2.8, 6)
  })
  Net.on('join',(p)=>{ addPlayer(p) })
  Net.on('leave',(d)=>{ removePlayer(d.id) })
  Net.on('move',(d)=>{ const obj = state.players.get(d.id||Net.getSelfId()); if(obj){ obj.position.fromArray(d.position) } })
  Net.on('rotate',(d)=>{ const obj = state.players.get(d.id||Net.getSelfId()); if(obj){ obj.rotation.y = d.rotation[1] } })
  Net.on('switch_weapon',(d)=>{ const id = d.id||Net.getSelfId(); switchWeapon(id, d.weapon) })
  Net.on('chat',(d)=>{ const id = d.id||Net.getSelfId(); const obj = state.players.get(id); if(!obj) return; const sp = obj.userData.bubble; const cvs = sp.material.map.image; const size = cvs.width; const ctx = cvs.getContext?cvs.getContext('2d'):null; if(ctx){ ctx.clearRect(0,0,size,size); ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.strokeStyle='rgba(255,255,255,0.8)'; ctx.lineWidth=2; ctx.beginPath(); ctx.roundRect(4,4,size-8,size-8,12); ctx.fill(); ctx.stroke(); ctx.fillStyle='#fff'; ctx.font='12px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(d.text, size/2, size/2); sp.material.map.needsUpdate=true; sp.visible = true; if(obj.userData.bubbleTimer){ clearTimeout(obj.userData.bubbleTimer) } obj.userData.bubbleTimer = setTimeout(()=>{ ctx.clearRect(0,0,size,size); sp.material.map.needsUpdate=true; sp.visible=false }, 3000) } })
  Net.on('attack',(d)=>{ const target = state.players.get(d.targetId); if(!target) return; const h = d.health; updateHealthBar(target.userData.healthBar, h) })
  Net.on('attack',(d)=>{ const atk = state.players.get(d.id); if(atk) playAttackAnim(atk); const target = state.players.get(d.targetId); if(target){ flashHit(target); updateHealthBar(target.userData.healthBar, d.health) } })
  Net.on('set_style',(s)=>{ const id = s.id||Net.getSelfId(); setStyle(id, s) })
}

function stepLocalPlayer(dt){
  const id = Net.getSelfId(); if(!id) return
  const obj = state.players.get(id); if(!obj) return
  const speed = 4
  const dir = new THREE.Vector3(
    (state.input.d?1:0) - (state.input.a?1:0),
    0,
    (state.input.s?1:0) - (state.input.w?1:0)
  )
  if(dir.lengthSq()>0){ dir.normalize() }
  const yaw = state.cameraYaw
  const rot = new THREE.Matrix4().makeRotationY(yaw)
  dir.applyMatrix4(rot)
  const next = obj.position.clone().add(dir.multiplyScalar(speed*dt))
  if(canMove(next)) obj.position.copy(next)
  if(dir.lengthSq()>0){ obj.rotation.y = Math.atan2(dir.x, dir.z) } else { obj.rotation.y = yaw }
  if(dir.lengthSq()>0){
    const t = clock.getElapsedTime()
    const swing = Math.sin(t*8)*0.4
    obj.userData.armL.rotation.x = swing
    obj.userData.armR.rotation.x = -swing
    obj.userData.legL.rotation.x = -swing
    obj.userData.legR.rotation.x = swing
  }else{
    obj.userData.armL.rotation.x = 0
    obj.userData.armR.rotation.x = 0
    obj.userData.legL.rotation.x = 0
    obj.userData.legR.rotation.x = 0
  }
  Net.send('move', { id, position: [obj.position.x, obj.position.y, obj.position.z] })
  Net.send('rotate', { id, rotation: [0, obj.rotation.y, 0] })
  if(state.input.attack){
    playAttackAnim(obj)
    const hit = findHitTarget(obj)
    if(hit){ Net.send('attack', { targetId: hit.id, damage: state.weapon==='axe'?20:10 }) }
    state.input.attack=false
  }
}

function findHitTarget(self){
  const range = 2
  for(const [id,obj] of state.players){
    if(id===Net.getSelfId()) continue
    const d = obj.position.distanceTo(self.position)
    if(d<range) return {id}
  }
  return null
}

function animate(){
  const dt = clock.getDelta()
  if(state.logged) stepLocalPlayer(dt)
  const id = Net.getSelfId(); if(id){ const obj = state.players.get(id); if(obj){ const dist = 5; const off = new THREE.Vector3(); off.x = Math.sin(state.cameraYaw) * dist * Math.cos(state.cameraPitch); off.z = Math.cos(state.cameraYaw) * dist * Math.cos(state.cameraPitch); off.y = 2.2 + Math.sin(state.cameraPitch) * dist * 0.5; camera.position.copy(obj.position.clone().add(off)); camera.lookAt(obj.position.clone().add(new THREE.Vector3(0,1.2,0))) } }
  renderer.render(scene, camera)
  requestAnimationFrame(animate)
}

function init(){
  randomWorld()
  bindUI()
  listenNet()
  animate()
}

init()