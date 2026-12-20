import { random, range, shaderProgram, texture } from './gl.js'

// Move a camera through a continuous strip of meadow. Plants have fixed world
// coordinates. Only flowers that have already passed the camera wrap around.
function makeValley(aspect) {
  const rand = random(82011)
  const length = 17
  const fov = range(aspect/1.82,.42,1.36)
  const count = Math.ceil(length*length*76*1.22*fov)
  const world = new Float32Array(count*8)
  const screen = new Float32Array(world.length)
  const scale = range(aspect,1.18,1.85)
  for(let i=0;i<count;i++) {
    const j=i*8
    const x=(rand()-.5)*length*1.22*fov
    const z=(i+rand())/count*length
    world[j]=x
    world[j+1]=.614+.31*(rand()+rand()-1)+.055*Math.sin(x*5+z*2.4)
    world[j+2]=(.029+.027*rand())*scale
    world[j+3]=z
    world[j+4]=Math.floor(rand()*16)
    world[j+5]=rand()
    world[j+6]=(.70+rand()*.38)*(rand()>.13 ? 1 : .56)
    world[j+7]=rand()
  }
  function project(distance) {
    const camera=distance%length
    const lateral=.075*Math.sin(distance*.85)+.055*Math.sin(distance*.45)
    const rise=.016*Math.cos(distance*1.4)
    const center=.5+.023*Math.sin(distance*.56)
    let split=Math.floor(camera/length*count)
    if(world[8*split+3]<camera) split++
    let used=0, far=0
    // Start just behind the camera (one strip away), draw back to front.
    for(let i=split+count-1;i>=split;i--) {
      const j=(i%count)*8
      const z=world[j+3]-camera+(i>=count ? length : 0)
      if(z<.46) continue
      const d=1/z
      const x=center+(world[j]-lateral)*d/fov
      if(x<-.03-.18*d || x>1.03+.18*d) continue
      const u=range(x,-.06,1.06)
      const hill=.364+.053*Math.cos(u*6.4-2.55)-.073*u**4+.009*Math.sin(u*11+1)
      const y=hill+(1-fov)*.035+(world[j+1]+rise)*d+.029*(world[j+7]-.5)+.011*Math.sin(world[j]*9)
      const fade=range((length-z)/2.75)*range((z-.46)/.34)
      screen[used++]=x
      screen[used++]=y
      screen[used++]=world[j+2]*d*(.66+.34*range(d*5))
      screen[used++]=d
      screen[used++]=world[j+4]
      screen[used++]=world[j+5]
      screen[used++]=world[j+6]*(.88+.12*range(d*6))*fade
      screen[used++]=world[j+7]
      if(z>6) far=used
    }
    return {far,used}
  }
  return {screen,project}
}

const vertex = `
layout(location=0) in vec4 plant;
layout(location=1) in vec4 variation;
uniform vec2 viewport;
uniform vec2 mouse;
uniform float time;
uniform float growth;
uniform float lift;
uniform float scroll;
out vec2 uv;
flat out float pose;
flat out float bloom;
flat out float bright;
flat out float part;
flat out float depth;
flat out float seed;

const vec2 corners[6] = vec2[6](vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1));
mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
void main() {
  // A flower consists of a curved stalk, two folded leaves, and the flower head.
  int idx = gl_VertexID;
  uv = corners[idx % 6];
  pose = variation.x;
  seed = variation.y;
  float r = variation.w;
  float size = plant.z * viewport.y;
  depth = plant.w;
  vec2 head = plant.xy * viewport;
  float delay = min(depth,1.)*.37 + r*.40 + .12*sin(plant.x*8.);
  float grow = smoothstep(delay, delay+.83, growth);
  bloom = smoothstep(delay+.28, delay+1.12, growth);
  float phase = 12.*plant.x + depth*13. + time*1.14;
  float wind = .23*sin(phase) + .10*sin(time*2.15 + r*6. + plant.x*9.) + .09*cos(phase*1.7);
  vec2 away = head - mouse;
  float bend = exp(-dot(away,away)*30./(viewport.y*viewport.y));
  vec2 shift = away*bend*vec2(.65,.39);
  shift += (mouse/viewport-.5)*size*vec2(-.36,-.14);
  float stalk = size*(2.85+1.8*r);
  float lean = (seed-.5)*size*1.55;
  vec2 base = head + vec2(lean,stalk);
  head += vec2(wind*size, size*abs(wind)*.18) + shift*(.24+.76*depth);
  head = mix(base,head,.24+grow*.76);
  float air = smoothstep(.0,.83, lift * (1.35-abs(plant.x-.5)*.8) - .17*r);
  float flight = air*(.08+1.34*depth) * (.60+seed*.79);
  head += vec2((seed-.5)*.38*flight, -flight)*viewport.y;
  head.y -= scroll * viewport.y * (.04+.23*depth);
  base.y -= scroll * viewport.y * (.04+.23*depth);
  bright = variation.z * (.48+.52*grow);
  vec2 point;
  if(idx<6) {
    part = 0.;
    float tilt = (r-.5)*.78 + wind*.38 + (seed-.5)*air*6. - shift.x*.0015;
    vec2 local = (uv-.5)*vec2(seed<.5?-1.:1.,1.);
    point = head+turn(tilt)*local*size*(.56+.44*grow)*(1.+air*.27);
  } else {
    bright *= 1.-smoothstep(.0,.62,air);
    float t;
    if (idx<30) {
      part=1.;
      t=(float((idx-6)/6)+uv.y)*.25;
      point = vec2((uv.x-.5)*max(1.0,size*(.022+.02*t)),0);
    } else {
      part=2.;
      float side = idx<36?-1.:1.;
      t=(idx<36?.28:.49)+.13*r;
      float theta=side*(.56+seed*.95+wind*.35);
      point=turn(theta)*vec2((uv.x-.5)*.24,-uv.y*.88)*size*grow*(.72+seed*.56);
    }
    point+=mix(head,base,t)+vec2(sin(t*3.14159)*size*(.33-r*.66),0.);
  }
  gl_Position=vec4((point/viewport*2.-1.)*vec2(1,-1),0.,1.);
}`

const fragment = `
uniform sampler2D atlas;
in vec2 uv;
flat in float pose;
flat in float bloom;
flat in float bright;
flat in float part;
flat in float depth;
flat in float seed;
out vec4 outColor;
vec4 petal(float stepIndex) {
  vec2 cell = vec2(mod(pose,8.),floor(pose/8.)+stepIndex*2.);
  float softness=smoothstep(.72,1.,depth);
  return texture(atlas,(cell+uv)/vec2(8.,10.),depth<.13?-.56:(-.13+softness*1.08));
}
void main() {
  if(part<.5) {
    float state=bloom*4.;
    vec4 flower=petal(floor(state));
    if(state<4.) flower=mix(flower,petal(ceil(state)),fract(state));
    vec3 tint=mix(vec3(.86,.95,1.08),vec3(1.,.98,.97),seed);
    flower.rgb *= bright*tint*(1.04-.046*depth);
    flower.rgb=mix(flower.rgb,vec3(.39,.42,.51)*flower.a,.22*(1.-smoothstep(.0,.17,depth)));
    outColor=vec4(flower.rgb,flower.a*min(bright*4.,1.));
  } else {
    vec3 garden=mix(vec3(.08,.205,.189),vec3(.14,.20,.139),seed);
    float u=uv.x*2.-1.;
    if (part<1.5) {
      float light=(.68-.34*u)*(.32+.68*(1.-uv.y*.29));
      outColor=vec4(garden*light,1.)*min(.94,bright*.89);
    } else {
      u+=sin(uv.y*3.14)*.29;
      float width=pow(max(0.,sin(uv.y*3.14)),.88)*.82;
      float alpha=1.-smoothstep(width-.1,width+.08,abs(u));
      float shade=.56-.36*u+.22*sin(uv.y*4.)+.24*exp(-abs(u)*26.);
      outColor=vec4(garden*shade,1.)*min(.98,bright)*alpha;
    }
  }
}`

function drawBatch(gl,offset,count,stems) {
  if(!count) return
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,offset*4)
  gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,offset*4+16)
  if(stems) gl.drawArraysInstanced(gl.TRIANGLES,6,36,count/8)
  gl.drawArraysInstanced(gl.TRIANGLES,0,6,count/8)
}

export async function makeMeadow(canvas) {
  const atlas = new Image()
  atlas.src = 'art/cosmos.webp'
  await atlas.decode()
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true})
  if (!gl) return canvasMeadow(canvas,atlas)
  const uniform = shaderProgram(gl,vertex,fragment)
  const at = ['time','growth','lift','scroll','mouse','viewport'].map(uniform)
  texture(gl,atlas,true)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  for(let i=0;i<2;i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribDivisor(i,1)
  }
  let valley
  return {
    resize(w,h) {
      const pixel = Math.min(1.65,devicePixelRatio,2560/w)
      canvas.width = Math.round(w*pixel)
      canvas.height = Math.round(h*pixel)
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.uniform2f(at[5],w,h)
      valley=makeValley(w/h)
      gl.bufferData(gl.ARRAY_BUFFER,valley.screen.byteLength,gl.DYNAMIC_DRAW)
    },
    draw(time,growth,lift,scroll,x,y,distance) {
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(at[0],time)
      gl.uniform1f(at[1],growth)
      gl.uniform1f(at[2],lift)
      gl.uniform1f(at[3],scroll)
      gl.uniform2f(at[4],x,y)
      const {far,used}=valley.project(distance)
      gl.bufferSubData(gl.ARRAY_BUFFER,0,valley.screen,0,used)
      drawBatch(gl,0,far,false)
      for(let i=far;i<used;i+=8*80) drawBatch(gl,i,Math.min(used-i,8*80),true)
    }
  }
}

function canvasMeadow(canvas,atlas) {
  const ctx=canvas.getContext('2d')
  let valley
  return {
    resize(w,h) {
      canvas.width=w
      canvas.height=h
      valley=makeValley(w/h)
    },
    draw(time,growth,lift,scroll,mx,my,distance) {
      const w=canvas.width,h=canvas.height
      const {far,used}=valley.project(distance)
      const bed=valley.screen
      ctx.clearRect(0,0,w,h)
      ctx.strokeStyle='#233932'
      for(let j=0;j<used;j+=8) {
        const depth=bed[j+3],id=bed[j+4],seed=bed[j+5]
        const r=bed[j+2]*h
        const progress=range(growth-depth*.37-bed[j+7]*.4)
        const flight=lift*(.08+1.34*depth)*(.60+seed*.79)
        const x=bed[j]*w+(seed-.5)*.38*flight*h
        const y=bed[j+1]*h+(1-progress)*r*1.7-(flight+scroll*(.04+.23*depth))*h
        if(y<-r || y>h+r || x<-r || x>w+r) continue
        ctx.globalAlpha=Math.min(bed[j+6],1)
        if(j>=far && lift<.25) {
          ctx.lineWidth=Math.max(.5,r*.021)
          ctx.beginPath()
          ctx.moveTo(x,y)
          ctx.quadraticCurveTo(x+r*.36,y+r,x,y+3*r)
          ctx.stroke()
        }
        ctx.drawImage(atlas,192*(id%8),192*(2*Math.round(progress*4)+Math.floor(id/8)),192,192,x-r/2,y-r/2,r,r)
      }
    },
    software:true
  }
}
