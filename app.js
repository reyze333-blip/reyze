import { makeMeadow } from './meadow.js'
import { makeMetal } from './metal.js'
import { random,range } from './gl.js'
import './works.js?v=3'

const el = selector => document.querySelector(selector)
const header = el('header'), menu = el('.menu')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const fine = matchMedia('(hover:hover) and (pointer:fine)')
const title = el('h1'), hit = el('.title-area'), down = el('.down'), night = el('.night')
const pos = { x:innerWidth/2, y:innerHeight*.9 }
let w,h,box,meadow,metal,raf=0,scroll=0,start=0,last=0,sceneTime=0,distance=0
let over = false, lift = false, touching = false, needsPaint = true

function showNav(active) {
  header.classList.toggle('expanded',active)
  menu.setAttribute('aria-expanded',String(active))
  if(active) el('nav a').focus({preventScroll:true})
}
menu.addEventListener('click',()=>showNav(!header.classList.contains('expanded')))
document.addEventListener('click',e=>{ if (!menu.contains(e.target) && !e.target.closest('.language')) showNav(false) })
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && header.classList.contains('expanded')) {
    showNav(false)
    menu.focus()
  }
})
const reveal = new IntersectionObserver(entries=>{
  for(const entry of entries) {
    const node=entry.target
    if(entry.isIntersecting) node.classList.add('visible')
    else if(entry.boundingClientRect.top>innerHeight) node.classList.remove('visible')
  }
},{threshold:0})
for(const group of ['.display','.card','.price-heading','.rates a','#process h2','.steps li','.terms','#contacts h2,#contacts p,.links']) {
  document.querySelectorAll(group).forEach((node,i)=>{
    node.classList.add('reveal')
    node.style.setProperty('--delay',(i*65)+'ms')
    reveal.observe(node)
  })
}

function drawStars() {
  const canvas=el('#stars'), ctx=canvas.getContext('2d')
  const dpi=Math.min(devicePixelRatio,2), rand=random(7201)
  canvas.width=w*dpi
  canvas.height=h*dpi
  ctx.scale(dpi,dpi)
  for(let i=0;i<Math.max(44,w*.095);i++) {
    const x=rand()*w, y=rand()*h*.46, r=(.24+rand()**3*.93)*Math.min(1.35,w/1000+.2)
    ctx.fillStyle='rgba(227,232,255,'+(.09+rand()**2*.59)+')'
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fill()
  }
}

// Smaller gusts at the margins keep the scrolling text clear.
const rand=random(377)
const petals=Array.from({length:16},(_,i)=>{
  const node=document.createElement('span')
  node.className='airborne'
  const cell=Math.floor(rand()*16)
  node.style.backgroundPosition=(cell%8)*100/7+'% '+(8+Math.floor(cell/8))*100/9+'%'
  const size=1.6+rand()*4.1
  node.style.width=size+'rem'
  node.style.left=i%2 ? 'auto' : '0'
  node.style.right=i%2 ? '0' : 'auto'
  if(size>4) node.style.filter='blur(1.6px)'
  night.append(node)
  return {node,phase:i/16,drift:rand(),speed:.56+rand()*.41,side:i%2?-1:1}
})
function scatter(progress) {
  const opacity=reduced.matches ? 0 : range((progress-.65)*2.5)
  for (const {node,phase,drift,speed,side} of petals) {
    const t=(progress*speed+phase)%1
    const x=side*(.015+drift*.096+.056*Math.sin(5*t+phase*7)-.09*t)
    node.style.opacity=opacity*Math.sin(Math.PI*t)*(.12+drift*.24)
    node.style.transform='translate3d('+x*w+'px,'+(1.15-1.42*t)*h+'px,0) rotate('+(side*270*t)+'deg)'
  }
}

function syncScroll() {
  scroll = range(scrollY/h)
  scatter(scrollY/h)
  header.classList.toggle('pinned',scrollY>35)
  night.classList.toggle('dim',scroll>.85)
  const t = range((scroll-.10)/.80)
  night.style.setProperty('--veil', .948*t*t*(3-2*t))
  if (scroll>.13) { over=false; lift=false }
  needsPaint=true
  requestDraw()
}
function resize() {
  w=night.offsetWidth
  h=night.offsetHeight
  box=hit.getBoundingClientRect()
  drawStars()
  meadow?.resize(w,h)
  syncScroll()
  if(innerWidth>680) showNav(false)
}

function point(e) {
  if(e.pointerType==='touch' && !touching) return
  if(scroll===1 || reduced.matches) return
  pos.x=e.clientX
  pos.y=e.clientY
  const y=pos.y+scrollY
  over=pos.x>box.left&&pos.x<box.right&&y>box.top+scrollAtResize&&y<box.bottom+scrollAtResize
  requestDraw()
}
let scrollAtResize=scrollY
window.addEventListener('resize',()=>{ scrollAtResize=scrollY; resize() })
window.addEventListener('scroll',syncScroll,{passive:true})
window.addEventListener('pointermove',point,{passive:true})
document.addEventListener('pointerleave',()=>{ over=false; lift=false })
hit.addEventListener('pointerdown',e=>{ touching=true; point(e) })
for(const name of ['pointerup','pointercancel']) window.addEventListener(name,e=>{
  touching=false
  if(e.pointerType==='touch') over=false
})
down.addEventListener('pointerenter',()=>{ if(fine.matches) lift=true })
down.addEventListener('pointerleave',()=>{ lift=false })
down.addEventListener('click',()=>{ lift=true; setTimeout(()=>{lift=false},600) })
reduced.addEventListener('change',syncScroll)

// Damped response keeps direction changes continuous, even on quick passes.
function spring(initial=0) {
  let x=initial,v=0
  return (target,dt,k=156,c=19)=>{
    const steps=Math.ceil(dt/.008)
    for(let i=0;i<steps;i++) {
      v+=((target-x)*k-c*v)*dt/steps
      x+=v*dt/steps
    }
    return x
  }
}
const titleMix=spring(), xAxis=spring(), yAxis=spring(), fieldLift=spring()
const cursorX=spring(pos.x), cursorY=spring(pos.y)
let previousAmount=-1

function requestDraw() {
  if(!raf) raf=requestAnimationFrame(draw)
}
function draw(now) {
  raf=0
  const fps=meadow?.software ? 30 : 90
  if(!needsPaint && !reduced.matches && now-last < 1000/fps-.5) {
    requestDraw()
    return
  }
  const dt=range((now-last)/1000,.001,.12)
  last=now
  const still=reduced.matches
  const duration=(now-start)/1000
  if(!still) sceneTime+=dt
  const x=cursorX(pos.x,dt,115,18), y=cursorY(pos.y,dt,115,18)
  const sweep=Math.sin(Math.PI*scroll)
  const rising=range(Math.max(fieldLift(lift?1:0,dt,27,10),sweep))
  // Travel continuously, accelerate through the wave, then drift behind the cards.
  if(!still) distance+=dt*(.69+.41*rising)*(1-.73*scroll)
  const amount=still ? 0 : range(titleMix(over ? 1:0,dt,100,16))
  const ax=xAxis(range((pos.x-box.left)/box.width)*2-1,dt)
  const ay=yAxis(range((pos.y+scrollY-box.top-scrollAtResize)/box.height)*2-1,dt)
  if (scroll<1 || needsPaint) {
    title.style.transform=still ? '' :
      'translate3d('+(-ax*amount*6)+'%,'+(-ay*amount*11)+'%,0) rotateX('+(-ay*amount*18)+'deg) rotateY('+(ax*amount*20)+'deg) rotateZ('+(-ax*amount*2)+'deg) scale('+(1-.285*amount)+')'
    if(!metal) title.classList.toggle('silver-fallback',over&&!still)
    if (metal && (needsPaint || amount>.001 || previousAmount>.001)) {
      metal(sceneTime,(ax+1)/2,(ay+1)/2,amount)
      previousAmount=amount
    }
  }
  if(meadow) meadow.draw(sceneTime,still?3:duration,still?0:rising,still?0:scroll,
    still?w/2:x, still?0:y,distance+(still?0:scroll*1.35))
  needsPaint=false
  if(!still && !document.hidden) {
    if(scroll<1) requestDraw()
    else if (!backgroundTimer) backgroundTimer=setTimeout(()=>{ backgroundTimer=0; requestDraw() },80)
  }
}
let backgroundTimer=0
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) requestDraw() })
resize()
makeMeadow(el('#flowers')).then(field=>{
  meadow=field
  start=performance.now()
  meadow.resize(w,h)
  requestDraw()
})
makeMetal(el('h1 canvas'),el('h1 span').textContent).then(material=>{
  metal=material
  needsPaint=true
  requestDraw()
})
