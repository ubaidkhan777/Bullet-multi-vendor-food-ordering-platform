import { useEffect, useRef } from 'react';
import { reduced } from './motion';

// WebGL2 flame trail: streaming fbm fire in the logo palette (yellow → orange → red), reacts to mouse + scroll progress.
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;uniform vec2 uR,uM;uniform float uT,uS;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){
  vec2 uv=gl_FragCoord.xy/uR;float asp=uR.x/uR.y;
  float cy=.46+(uM.y-.5)*.08;                              // flame band follows the pointer a little
  vec2 q=vec2(uv.x*asp*1.5+uT*(1.1+uS),uv.y*4.2);          // streams to the left = speed
  float w=fbm(q+fbm(q*1.3+uT*.35));
  float band=1.-abs(uv.y-cy)*(2.1-uS*.5);
  float trail=smoothstep(1.05,.05,uv.x+ (uM.x-.5)*.1);     // stronger toward the left
  float f=clamp(band*1.25*(.35+.9*w)*(.25+trail)+ (w-.5)*.35,0.,1.);
  f=pow(f,1.6)*(1.+uS*.7);
  float ember=smoothstep(.22,0.,uv.y)*fbm(vec2(uv.x*6.,uT*.6))*.55; // ground glow
  f+=ember;
  vec3 c=mix(vec3(0.),vec3(.9,.08,.04),smoothstep(.05,.35,f));
  c=mix(c,vec3(1.,.42,0.),smoothstep(.3,.62,f));
  c=mix(c,vec3(1.,.8,.2),smoothstep(.58,.9,f));
  c=mix(c,vec3(1.,.97,.9),smoothstep(.9,1.2,f));
  float a=clamp(f*1.4,0.,1.);o=vec4(c*a,a);
}`;

export default function Flame({ progress }) {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current; const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { cv.classList.add('nogl'); return; }
    const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; };
    const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.classList.add('nogl'); return; }
    gl.useProgram(pr); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(pr, n); const uR = U('uR'), uM = U('uM'), uT = U('uT'), uS = U('uS');
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 }; let raf, vis = true, t0 = performance.now();
    const size = () => { const d = Math.min(window.devicePixelRatio || 1, 1.5) * (window.innerWidth < 700 ? 0.6 : 0.8); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; gl.viewport(0, 0, cv.width, cv.height); };
    const mv = (e) => { const r = cv.getBoundingClientRect(); mouse.tx = (e.clientX - r.left) / r.width; mouse.ty = 1 - (e.clientY - r.top) / r.height; };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { threshold: 0 }); io.observe(cv);
    const draw = (now) => {
      raf = requestAnimationFrame(draw); if (!vis) return;
      mouse.x += (mouse.tx - mouse.x) * 0.06; mouse.y += (mouse.ty - mouse.y) * 0.06;
      gl.uniform2f(uR, cv.width, cv.height); gl.uniform2f(uM, mouse.x, mouse.y); gl.uniform1f(uT, reduced() ? 0 : (now - t0) / 1000); gl.uniform1f(uS, progress?.current || 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    size(); addEventListener('resize', size); addEventListener('pointermove', mv); raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); removeEventListener('pointermove', mv); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, [progress]);
  return <canvas ref={ref} className="flame" aria-hidden="true" />;
}
