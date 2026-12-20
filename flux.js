import {shaderProgram} from './gl.js'

// Sweep a fluted tube along a closed curve. A varying cross section and a slow
// twist catch the reflections as the viewer turns the sculpture.
const vertex=`
uniform vec2 rotation;
uniform float time;
uniform float shape;
out vec3 normal;
out vec3 surface;
const float tau=6.283185307;
vec3 curve(float a) {
  if(shape<.5) return vec3(sin(a)+2.*sin(2.*a),cos(a)-2.*cos(2.*a),-sin(3.*a))*.239;
  if(shape<1.5) return vec3(.65*cos(a),.58*sin(a),.37*cos(a*3.));
  return vec3(.64*cos(a),.46*sin(2.*a),.34*sin(a));
}
vec3 tube(float a,float b) {
  vec3 t=normalize(curve(a+.001)-curve(a-.001));
  vec3 u=normalize(cross(t,vec3(0.,0.,1.)));
  vec3 v=cross(u,t);
  float flute=sin(a*5.+b*7.-time*1.35);
  float radius=.186+.028*cos(a*3.+time)+.012*flute;
  if(shape>.5) radius+=.048*sin(5.*a+time)+.041;
  return curve(a)+radius*(cos(b)*u+sin(b)*v);
}
mat2 spin(float a){ return mat2(cos(a),sin(a),-sin(a),cos(a)); }
vec3 rotate(vec3 p) {
  p.xy=spin(.32+time*.15)*p.xy;
  p.yz=spin(rotation.y+.3*sin(time*.45))*p.yz;
  p.xz=spin(rotation.x+.38*cos(time*.48))*p.xz;
  return p;
}
void main() {
  float a=tau*float(gl_VertexID/65)/288.;
  float b=tau*float(gl_VertexID%65)/64.;
  vec3 p=tube(a,b);
  vec3 along=tube(a+.001,b)-tube(a-.001,b);
  vec3 across=tube(a,b+.001)-tube(a,b-.001);
  normal=rotate(normalize(cross(along,across)));
  surface=rotate(p);
  gl_Position=vec4(surface.xy,-surface.z*.6,1.-surface.z*.18);
}`

const fragment=`
in vec3 normal;
in vec3 surface;
uniform float shape;
uniform float time;
out vec4 pixel;
void main(){
  vec3 eye=normalize(vec3(0.,0.,4.)-surface);
  vec3 n=normalize(normal);
  vec3 r=reflect(-eye,n);
  float rim=1.-abs(dot(eye,n));
  float uv=r.y+.14*sin(4.*r.x+time*.62)+.19*r.z;
  float bands=.52+.34*cos(uv*6.)+.26*sin(uv*14.5);
  vec3 spectrum=.53+.47*cos(vec3(.35,2.4,4.2)+shape*2.2+uv*2.+rim*3.+r.x*1.3);
  vec3 color=mix(vec3(.035,.024,.10),spectrum,bands*.88);
  color+=vec3(.18,.16,.36)*pow(rim,2.);
  color+=vec3(.64,.85,1.)*pow(max(0.,1.-abs(uv-.42)),18.);
  color+=vec3(.75,.9,1.)*pow(max(0.,1.-abs(r.x+.46)),25.);
  color+=vec3(.35,.25,.49)*pow(max(0.,r.z),8.);
  color*=.9+.38*surface.z;
  pixel=vec4(color,1.);
}`

let render
function sculpture() {
  const mesh=document.createElement('canvas')
  const gl=mesh.getContext('webgl2',{alpha:true,antialias:true})
  if(!gl) return drawRibbon
  const uniform=shaderProgram(gl,vertex,fragment)
  const time=uniform('time'), rotation=uniform('rotation'), shape=uniform('shape')
  const triangles=[]
  for(let i=0;i<288;i++) for(let j=0;j<64;j++){
    const a=65*i+j
    triangles.push(a,a+65,a+1,a+1,a+65,a+66)
  }
  gl.enable(gl.DEPTH_TEST)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW)
  return (ctx,size,index,t,x,y)=>{
    if(mesh.width!==size) {
      mesh.width=mesh.height=size
      gl.viewport(0,0,size,size)
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(time,t)
    gl.uniform1f(shape,index)
    gl.uniform2f(rotation,x,y)
    gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0)
    ctx.clearRect(0,0,size,size)
    ctx.drawImage(mesh,0,0)
  }
}

function drawRibbon(ctx,size,index,t,x,y) {
  ctx.clearRect(0,0,size,size)
  ctx.save()
  ctx.translate(size/2,size/2)
  ctx.rotate(x+t*.15)
  for(let i=0;i<360;i++) {
    const a=i/180*Math.PI, r=size*(.28+Math.sin((index+2)*a+t)*.094)
    ctx.fillStyle='hsl('+(225+index*120+Math.sin(a*4+y)*56)+' 92% '+(68+Math.sin(a*6+t)*21)+'%)'
    ctx.beginPath()
    ctx.arc(r*Math.cos(a),r*Math.sin(a),size*.083,0,Math.PI*2)
    ctx.fill()
  }
  ctx.restore()
}

export function paintFlux(canvas,index,live=false) {
  render??=sculpture()
  const ctx=canvas.getContext('2d')
  const size=canvas.width=canvas.height=live ? 864 : 360
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  let x=0,y=0,tx=0,ty=0,frame=0,last=0,paused=false
  const start=performance.now()
  function draw(now) {
    if(!canvas.isConnected && live) return
    if(now-last>1000/60-1 || !last) {
      last=now
      x+=.095*(tx-x)
      y+=.095*(ty-y)
      render(ctx,size,index,reduce?0:(now-start)/1000,x,y)
    }
    if(live&&!reduce&&!paused) frame=requestAnimationFrame(draw)
  }
  draw(start)
  if(!live) return
  const stage=canvas.parentElement
  function rotate(event) {
    const rect=stage.getBoundingClientRect()
    tx=4*((event.clientX-rect.left)/rect.width-.5)
    ty=3*((event.clientY-rect.top)/rect.height-.5)
    if(reduce) {
      x=tx
      y=ty
      render(ctx,size,index,0,x,y)
    }
  }
  stage.addEventListener('pointermove',rotate)
  return ()=>{
    paused=true
    cancelAnimationFrame(frame)
    stage.removeEventListener('pointermove',rotate)
  }
}
