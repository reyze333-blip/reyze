// Bake the white cosmos at several opening angles. Only the atlas ships to the browser.
// Run with Node and sharp from the project directory.
const sharp = require('sharp')
const {PI, sin, cos, sqrt, abs, pow, max, min, exp, hypot} = Math
const size = 384, columns = 8, count = 16, stages = 5
const width = size * columns, height = size * count * stages / columns
const pixels = Buffer.alloc(width * height * 4)
const zbuf = new Float32Array(size * size)
const clamp = x => Math.max(0, Math.min(1, x))
let seed = 4
const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296

// Each mesh vertex has camera space coordinates and a surface colour.
function raster(a,b,c,origin) {
  const dx=b[0]-a[0], dy=b[1]-a[1], ex=c[0]-a[0], ey=c[1]-a[1]
  const det=dx*ey-dy*ex
  if (abs(det)<1e-6) return
  const x0=max(0,Math.floor(min(a[0],b[0],c[0]))), x1=min(size-1,max(a[0],b[0],c[0]))
  const y0=max(0,Math.floor(min(a[1],b[1],c[1]))), y1=min(size-1,max(a[1],b[1],c[1]))
  for(let y=y0; y<=y1; y++) for(let x=x0; x<=x1; x++) {
    const u=((x-a[0])*ey-(y-a[1])*ex)/det, v=(dx*(y-a[1])-dy*(x-a[0]))/det, w=1-u-v
    if(u<0 || v<0 || w<0) continue
    const d=y*size+x, z=a[2]*w+b[2]*u+c[2]*v
    if(z<zbuf[d]) continue
    zbuf[d]=z
    const idx=origin+4*(y*width+x)
    for(let k=0;k<3;k++) pixels[idx+k]=min(255,max(0,a[k+3]*w+b[k+3]*u+c[k+3]*v))
    pixels[idx+3]=255
  }
}

function flower(id,stage) {
  seed=7401+id*173
  zbuf.fill(-10)
  const origin=4*size*((id%columns)+width*(Math.floor(id/columns)+stage*2))
  const open=[0,.24,.52,.79,1][stage]
  const tilt=[.31,1.14,.55,.88,.12,1.30,.72,1.04,.62,.91,1.45,.42,1.07,.23,.69,1.28][id]
  const roll=(rand()-.5)*1.12, base=rand()*6.28
  const ca=cos(tilt),sa=sin(tilt),cr=cos(roll),sr=sin(roll)
  function project(x,y,z) {
    const yy=y*ca+z*sa
    return [x*cr-yy*sr, yy*cr+x*sr, z*ca-y*sa]
  }
  const screen=([x,y,z],col)=>[size*(.5+.424*x),size*(.5-.424*y),z,...col]
  function mesh(U,V,fn,shade) {
    let prev=[]
    for(let j=0;j<=V;j++) {
      const row=[],v=j/V
      for(let i=0;i<=U;i++) {
        const u=i/U, p=fn(u,v), a=fn(u+.0002,v), b=fn(u,v+.0002)
        const rx=a[0]-p[0],ry=a[1]-p[1],rz=a[2]-p[2], sx=b[0]-p[0],sy=b[1]-p[1],sz=b[2]-p[2]
        const nx=ry*sz-rz*sy, ny=rz*sx-rx*sz, nz=rx*sy-ry*sx
        const n=hypot(nx,ny,nz)||1
        row.push(screen(p,shade(u,v,nx/n,ny/n,nz/n,p)))
        if(i&&j) {
          raster(prev[i-1],prev[i],row[i],origin)
          raster(prev[i-1],row[i],row[i-1],origin)
        }
      }
      prev=row
    }
  }
  const petals=[8,9,8,7,9,8,10,8,9,8,8,10,8,7,8,9][id]
  const cup=.06+rand()*.21
  for(let i=0;i<petals;i++) {
    const angle=base+(i+rand()*.11)*2*PI/petals, cx=cos(angle),cy=sin(angle)
    const len=.82+rand()*.14, spread=(2.65+rand()*.61)/petals
    const pitch=(cup+rand()*.24-.11+(i%2)*.08)*open+(1-open)*1.53
    const twist=(rand()-.5)*.49, wave=rand()*6.28, droop=rand()*.3
    const profile=(u,v)=>{
      const q=2*v-1, s=u*(1-.18*pow(q,6)-.027*(1+cos(10*q+wave))-.015*sin(22*q+wave))
      const f=sin(PI*s*.74)
      const fold=.017*sin(q*9+wave+s*2)+.006*sin(q*24+wave+s)+.002*sin(q*52+s)
      const w=q*spread*(.1+f)*(.34+.66*open)
      const z=f*(q*q*.1+q*twist*.6+fold)+(.053*sin(PI*s)-droop*s*s*s)*open
      const l=len*s*(.61+.39*open)
      const r=.055+l*cos(pitch)-z*sin(pitch)
      return project(r*cx-w*cy,r*cy+w*cx,z*cos(pitch)+l*sin(pitch)+.015*(i%2))
    }
    mesh(48,88,profile,(u,v,x,y,z,p)=>{
      const q=2*v-1, grain=sin(q*71+2*u+wave)*3+sin(q*119+u*5)*2.8+rand()*5
      const vein=pow(.5+.5*cos(q*35+sin(q*9+wave+u)),8)*10
      const light=-x*.48+y*.78+z*.37
      const edge=pow(abs(q),5), shadow=exp(-u*6)
      const val=193+52*light+24*abs(z)+12*u+grain-vein-56*shadow-17*edge+8*sin(p[1]*3+1)
      const hue=clamp(1.13-val/260)
      return [val+15*shadow-31*hue,val+11*shadow-11*hue,val+27*hue-26*shadow]
    })
  }
  function orb(x,y,z,r,h,col,precision=6) {
    mesh(precision*2,precision,(u,v)=>{
      const a=2*PI*u,b=(v-.5)*PI
      return project(x+r*cos(a)*cos(b),y+r*sin(a)*cos(b),z+h*sin(b))
    },(u,v,nx,ny,nz)=>{
      const light=.71+.31*max(-.47*nx+.78*ny+.38*nz,-.3)+.19*pow(max(0,nz),8)
      return col.map(c=>c*light)
    })
  }
  orb(0,0,-.045,.133,.086,[78,96,60],12)
  orb(0,0,.068,.168,.093,[135,89,29],14)
  for(let i=0;i<222;i++) {
    const radius=sqrt(i/222)*.165, a=i*2.39996
    const z=.167-.044*(i/222)+rand()*.025
    const tone=rand()*.34+.71
    orb(cos(a)*radius,sin(a)*radius,z,.013+rand()*.005,.024,
      (radius<.066?[167,120,54]:[269,200+rand()*34,78+rand()*51]).map(c=>c*tone),4)
  }
}
for(let s=0;s<stages;s++) for(let i=0;i<count;i++) flower(i,s)
sharp(pixels,{raw:{width,height,channels:4}}).resize(width/2).webp({quality:95,alphaQuality:96}).toFile('site/art/cosmos.webp')
