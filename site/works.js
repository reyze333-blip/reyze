import {paintFlux} from './flux.js'
import {range} from './gl.js'
import {localize} from './language.js?v=3'

const projects={
  aera:{
    get labels(){ return localize(['Медь','Графит','Кобальт'],['Copper','Graphite','Cobalt']) },
    title:'Aera Audio',
    get caption(){ return localize('Нажмите на наушники для увеличения','Select the headphones to zoom in') }
  },
  forma:{
    labels:['Costa','Nord','Duna'],
    title:'Forma',
    get caption(){ return localize('Листайте дома свайпом или стрелками','Swipe or use the arrows to explore the homes') }
  },
  flux:{
    get labels(){ return localize(['Узел','Орбита','Петля'],['Knot','Orbit','Loop']) },
    title:'Flux',
    get caption(){ return localize('Водите по сцене, чтобы повернуть фигуру','Move across the scene to rotate the sculpture') }
  }
}
const dialog=document.querySelector('dialog')
const slide=dialog.querySelector('.slide')
const variants=dialog.querySelector('.variants')
const counter=dialog.querySelector('.counter')
let current, index, returnTo, stopAnimation

function artwork(key,id,live=false) {
  const visual = document.createElement('span')
  visual.className='art '+key+' option-'+id
  const label=projects[key].labels[id]
  if(key==='aera'){
    visual.innerHTML=`<span class="product-title">Aera<span>®</span></span>
      <span class="mark">SOUND SERIES</span><span class="model">ONE</span>
      <span class="product-photo"><img draggable="false" alt="${localize('Наушники Aera One','Aera One headphones')}, ${label}" src="art/aera.webp"></span>
      <span class="finish">0${id+1} / 03 &nbsp; ${label}</span>`
    if(live) {
      const area=visual.querySelector('.product-photo')
      const zoom=document.createElement('button')
      zoom.className='magnifier'
      zoom.setAttribute('aria-label',localize('Увеличить детали наушников','Magnify headphone details'))
      zoom.setAttribute('aria-pressed','false')
      zoom.innerHTML='<span></span>'
      function position(e) {
        const rect=area.getBoundingClientRect()
        const x=range((e.clientX-rect.x)/rect.width,.04,.96)
        const y=range((e.clientY-rect.y)/rect.height,.04,.96)
        const lens=zoom.firstElementChild
        // Lens diameter = 42% of the square, magnification = 2.25.
        lens.style.left=x*100+'%'
        lens.style.top=y*100+'%'
        lens.style.backgroundPosition=((x*2.25-.21)/1.83)*100+'% '+((y*2.25-.21)/1.83)*100+'%'
      }
      zoom.addEventListener('pointermove',position)
      zoom.addEventListener('pointerdown',position)
      zoom.addEventListener('click',()=>zoom.setAttribute('aria-pressed',String(zoom.getAttribute('aria-pressed')!=='true')))
      area.append(zoom)
    }
  } else if (key==='forma') {
    const location=localize(['Майорка','Тироль','Намиб'],['Mallorca','Tyrol','Namib'])[id]
    visual.innerHTML=`<span class="landscape"></span><span class="studio">FORMA</span><span class="mark">ARCHITECTURE</span>
      <span class="villa">${label}</span><span class="location">${location} &nbsp; / &nbsp; 0${id+1}</span>`
  } else {
    visual.innerHTML=`<span class="flux-sign">FLUX</span><span class="mark">FORM STUDIES</span><canvas aria-hidden="true"></canvas>
      <span class="serial">FIG. 0${id+1}</span><span class="axis">+ &nbsp; + &nbsp; +</span>`
    if(live) {
      slide.replaceChildren(visual)
      stopAnimation=paintFlux(visual.querySelector('canvas'),id,true)
    } else paintFlux(visual.querySelector('canvas'),id)
  }
  return visual
}

function show(next) {
  const project=projects[current]
  index=(next+3)%3
  stopAnimation?.()
  stopAnimation=undefined
  const work=artwork(current,index,true)
  if(current!=='flux') slide.replaceChildren(work)
  counter.textContent=project.labels[index]+' · '+(index+1)+' / 3'
  for(const [i,button] of [...variants.children].entries()) {
    button.setAttribute('aria-pressed',String(i===index))
  }
}

function openDemo(button) {
  returnTo=button
  current=button.dataset.gallery
  const project=projects[current]
  dialog.dataset.project=current
  dialog.querySelector('h3').textContent=project.title
  dialog.querySelector('.hint').textContent=project.caption
  variants.replaceChildren(...project.labels.map((name,i)=>{
    const choice=document.createElement('button')
    choice.textContent=name
    choice.className='choice option-'+i
    choice.addEventListener('click',()=>show(i))
    return choice
  }))
  dialog.showModal()
  show(0)
}

for(const button of document.querySelectorAll('.card')) {
  const fan=button.querySelector('.fan')
  const key=button.dataset.gallery
  const renderFan=()=>fan.replaceChildren(...[0,1,2].map(i=>artwork(key,i)))
  renderFan()
  if(key!=='flux') document.addEventListener('reyze:language',renderFan)
  button.addEventListener('click',()=>openDemo(button))
}
dialog.querySelector('.dismiss').addEventListener('click',()=>dialog.close())
dialog.querySelector('.back').addEventListener('click',()=>show(index-1))
dialog.querySelector('.next').addEventListener('click',()=>show(index+1))
dialog.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight') show(index+1)
  if(e.key==='ArrowLeft') show(index-1)
})
dialog.addEventListener('click',e=>{ if(e.target===dialog) dialog.close() })
dialog.addEventListener('close',()=>{
  stopAnimation?.()
  stopAnimation=undefined
  returnTo?.focus({preventScroll:true})
  slide.replaceChildren()
})
let startX
slide.addEventListener('touchstart',e=>{startX=e.touches[0].clientX},{passive:true})
slide.addEventListener('touchend',e=>{
  if(current!=='forma') return
  const delta=e.changedTouches[0].clientX-startX
  if(Math.abs(delta)>45) show(index+(delta<0?1:-1))
},{passive:true})
