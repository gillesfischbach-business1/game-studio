// Kleiner echter Pathtracer (WebGL2): Lichtstrahlen werden zufällig verfolgt und über viele Bilder gemittelt.
const FS = `#version 300 es
precision highp float; out vec4 o; uniform vec2 res; uniform float frame; uniform sampler2D prev; uniform float ang;
uint s; float rnd(){ s=s*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return float((w>>22u)^w)/4294967295.0; }
struct H{float t;vec3 n;vec3 col;vec3 emit;float metal;};
void sph(vec3 ro,vec3 rd,vec3 c,float r,vec3 col,vec3 em,float m,inout H h){vec3 oc=ro-c;float b=dot(oc,rd),d=b*b-dot(oc,oc)+r*r;if(d<0.)return;float t=-b-sqrt(d);if(t>.001&&t<h.t){h.t=t;h.n=normalize(ro+rd*t-c);h.col=col;h.emit=em;h.metal=m;}}
H scene(vec3 ro,vec3 rd){H h=H(1e9,vec3(0),vec3(0),vec3(0),0.);
 float t=-ro.y/rd.y; if(t>.001){vec3 p=ro+rd*t; if(length(p.xz)<8.){h.t=t;h.n=vec3(0,1,0);float c=mod(floor(p.x*1.6)+floor(p.z*1.6),2.);h.col=mix(vec3(.55,.08,.12),vec3(.85,.8,.7),c);h.metal=.12;}}
 sph(ro,rd,vec3(0,.9,0),.9,vec3(.95),vec3(0),1.,h);
 sph(ro,rd,vec3(-1.75,.55,.4),.55,vec3(.1,.55,.9),vec3(0),0.,h);
 sph(ro,rd,vec3(1.7,.6,.3),.6,vec3(1.,.72,.25),vec3(0),.85,h);
 sph(ro,rd,vec3(.7,.3,1.4),.3,vec3(.2,.9,.4),vec3(0),0.,h);
 for(int i=0;i<5;i++){float f=float(i);vec3 c=vec3(-2.4+f*1.2,2.5+.25*sin(f*2.),-.6);vec3 e=i%2==0?vec3(9.,5.,2.):vec3(2.,5.,9.);sph(ro,rd,c,.16,vec3(0),e,0.,h);}
 return h;}
void main(){
 s=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(frame)*26699u;
 vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-res*.5)/res.y;
 vec3 ro=vec3(sin(ang)*5.2,2.1,cos(ang)*5.2), f=normalize(vec3(0,.8,0)-ro), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f);
 vec3 rd=normalize(f+uv.x*r*.95+uv.y*u*.95), thr=vec3(1), L=vec3(0);
 for(int b=0;b<5;b++){H h=scene(ro,rd);
  if(h.t>1e8){L+=thr*mix(vec3(.05,.02,.09),vec3(.01,.01,.04),max(rd.y,0.));break;}
  L+=thr*h.emit; ro+=rd*h.t+h.n*.002; thr*=h.col;
  float a=rnd()*6.2832,z=rnd()*2.-1.; vec3 rv=vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z);
  rd= rnd()<h.metal ? normalize(reflect(rd,h.n)+rv*.03) : normalize(h.n+rv); }
 vec3 old=texelFetch(prev,ivec2(gl_FragCoord.xy),0).rgb;
 o=vec4(mix(old,L,1./(frame+1.)),1);
}`;
const VS = `#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1);}`;
const SHOW = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D prev;
void main(){vec3 c=texelFetch(prev,ivec2(gl_FragCoord.xy),0).rgb;c=c/(1.+c);o=vec4(pow(c,vec3(1./2.2)),1);}`;

export function pathtracer(canvas, onFrame) {
  const gl = canvas.getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  const prog = fs => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const trace = prog(FS), show = prog(SHOW), w = canvas.width, h = canvas.height;
  const make = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
  let a = make(), b = make(), frame = 0, ang = .25, raf = 0;
  const step = () => {
    if (!canvas.isConnected || canvas.closest('[hidden]')) return;
    if (frame < 400) {
      gl.viewport(0, 0, w, h); gl.useProgram(trace); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.bindTexture(gl.TEXTURE_2D, a.t);
      gl.uniform2f(gl.getUniformLocation(trace, 'res'), w, h); gl.uniform1f(gl.getUniformLocation(trace, 'frame'), frame); gl.uniform1f(gl.getUniformLocation(trace, 'ang'), ang);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(show); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, b.t); gl.drawArrays(gl.TRIANGLES, 0, 3);
      [a, b] = [b, a]; frame++; onFrame?.(frame);
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return { rotate(x) { ang = x; frame = 0; } };
}
