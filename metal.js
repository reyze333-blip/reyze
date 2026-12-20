import { shaderProgram, texture } from './gl.js'

const vertex = `
out vec2 uv;
void main(){
  vec2 p=vec2(gl_VertexID == 1 ? 2. : 0.,gl_VertexID == 2 ? 2. : 0.);
  uv=p;
  gl_Position=vec4((p*2.-1.)*vec2(1.,-1.),0.,1.);
}`

// Reflect bands of light in the rounded face and rim of each glyph.
const fragment = `
in vec2 uv;
out vec4 outColor;
uniform vec2 mouse;
uniform float time;
uniform float liquid;
uniform sampler2D letters;
float heightAt(vec2 p) {
  vec3 data=texture(letters,p).rgb;
  return dot(data,vec3(.024,.27,.706));
}
void main() {
  vec2 texel=1./vec2(textureSize(letters,0));
  vec2 p=uv*vec2(7.5,1.);
  vec2 away=(uv-mouse)*vec2(7.5,1.);
  float d=length(away);
  float mask=texture(letters,uv,-.38).r;
  float side = texture(letters,uv-vec2(0.,texel.y*8.),-.38).r;
  if(max(mask,side)<.003) discard;
  vec2 dx=vec2(texel.x*1.65,0.);
  vec2 dy=vec2(0.,texel.y*1.65);
  vec2 slope=vec2(heightAt(uv+dx)-heightAt(uv-dx),heightAt(uv+dy)-heightAt(uv-dy));
  float wave=sin(p.x*3.1+time+sin(p.y*6.-time)*.56);
  float ripple=sin(d*8.-time*2.35)*exp(-d*.93);
  vec2 flow=vec2(.17*wave+.2*ripple,.13*sin(5.*p.x-time*1.21+wave)+.23*ripple+.61*(p.y-.50));
  vec3 normal=normalize(vec3(flow-slope*4.8,1.));
  vec3 R=reflect(vec3(0.,0.,-1.),normal);
  float v=R.y*.79+R.x*.26+.12*sin(R.x*4.+wave+time*.42);
  float y=.52+v*.54;
  float shine=.68+.16*sin(7.*y+wave);
  shine+=.39*exp(-pow(abs(y-.27)*7.,2.));
  shine-=.57*exp(-pow(abs(y-.535)*15.,2.));
  shine+=.47*exp(-pow(abs(y-.628)*20.,2.));
  shine-=.32*exp(-pow(abs(y-.79)*11.,2.));
  shine+=.31*exp(-pow(abs(y-.958)*14.,2.));
  shine+=.26*pow(1.-normal.z,1.6)+.27*exp(-d*d*3.);
  shine+=.42*exp(-pow(abs(away.x+.38*away.y+.12*wave)*5.,2.));
  vec3 silver=mix(vec3(.026,.041,.07),vec3(.99,1.,1.04),clamp(shine,.0,1.));
  silver+=vec3(.016,.03,.046)*sin(v*10.);
  vec3 enamel=vec3(.995,.994,1.)-.047*smoothstep(.57,.84,uv.y)-max(0.,-slope.y)*.71;
  vec3 edge=mix(vec3(.50,.50,.53),vec3(.22,.24,.28),liquid);
  outColor=vec4(mix(enamel,silver,liquid)*mask+edge*side*(1.-mask),mask+side*(1.-mask));
}`

export async function makeMetal(canvas, text) {
  await document.fonts.ready
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false})
  if(!gl) return
  const loc=shaderProgram(gl,vertex,fragment)
  const time=loc('time'), mouse=loc('mouse'), liquid=loc('liquid')
  const mask=document.createElement('canvas'), ctx=mask.getContext('2d')
  // Store three bevel radii in RGB. The shader takes the spatial derivative.
  const h=mask.height=348
  ctx.font='800 270px Unbounded'
  ctx.letterSpacing='-10px'
  const metrics=ctx.measureText(text)
  const w=mask.width=Math.ceil(metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight)+60
  const x=30+metrics.actualBoundingBoxLeft
  const y=(h+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)*.5
  ctx.font='800 270px Unbounded'
  ctx.letterSpacing='-10px'
  ctx.fillStyle='black'
  ctx.fillRect(0,0,w,h)
  ctx.globalCompositeOperation='lighter'
  for(const [color,radius] of [['blue',24],['lime',6],['red',0]]) {
    ctx.fillStyle=color
    ctx.filter=radius ? 'blur('+radius+'px)' : 'none'
    ctx.fillText(text,x,y)
  }
  texture(gl,mask,true)
  canvas.parentElement.classList.add('polished')
  let outputWidth=0
  return (t,mx,my,amount)=>{
    const target=Math.min(w,Math.round(canvas.clientWidth*devicePixelRatio*2))
    if(outputWidth!==target) {
      canvas.width=outputWidth=target
      canvas.height=Math.round(target/6.85)
      gl.viewport(0,0,canvas.width,canvas.height)
    }
    gl.uniform1f(liquid,amount)
    gl.uniform1f(time,t)
    gl.uniform2f(mouse,mx,my)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}
