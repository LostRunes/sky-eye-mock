/* The splash sky, ported from shaders/sky.frag to WebGL: day (blue, white clouds) or dusk
   (orange-pink, used with the dark Deep Teal theme). Falls back to a CSS gradient without WebGL. */
(function () {
  const FRAG = `
precision highp float;
uniform vec2 uSize;
uniform float uTime;
uniform float uDusk;
uniform float uDrift;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);vec2 u=f*f*(3.0-2.0*f);
 return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x),u.y);}
float fbm(vec2 p){float v=0.0;float a=0.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
 for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=0.5;}return v;}
vec3 daySky(float y){vec3 c=mix(vec3(0.80,0.89,0.97),vec3(0.42,0.66,0.93),smoothstep(0.0,0.45,y));
 return mix(c,vec3(0.13,0.38,0.78),smoothstep(0.4,1.0,y));}
vec3 duskSky(float y){vec3 c=mix(vec3(1.00,0.76,0.42),vec3(0.98,0.50,0.24),smoothstep(0.0,0.18,y));
 c=mix(c,vec3(0.88,0.30,0.34),smoothstep(0.15,0.40,y));c=mix(c,vec3(0.66,0.24,0.45),smoothstep(0.35,0.65,y));
 return mix(c,vec3(0.16,0.12,0.33),smoothstep(0.60,1.0,y));}
vec4 clouds(vec2 p,vec2 toSun,float coverage,vec3 lit,vec3 shade){float d=fbm(p);
 float cover=smoothstep(coverage,coverage+0.16,d);float towardSun=fbm(p+toSun*0.18);
 float light=clamp(0.55+(d-towardSun)*3.5,0.0,1.0);float thick=smoothstep(coverage,coverage+0.45,d);
 return vec4(mix(lit,shade,thick*(1.0-light*0.6)),cover);}
void main(){
 vec2 frag=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y);
 vec2 uv=frag/uSize;float aspect=uSize.x/uSize.y;float y=1.0-uv.y;vec2 pos=vec2(uv.x*aspect,y);
 vec2 sun=mix(vec2(0.85*aspect,0.92),vec2(0.28*aspect,0.10),uDusk);
 vec3 sunColor=mix(vec3(1.0,0.97,0.88),vec3(1.0,0.62,0.32),uDusk);
 vec3 col=mix(daySky(y),duskSky(y),uDusk);
 float ds=distance(pos,sun);
 col+=sunColor*(0.35*exp(-ds*3.0)+0.25*exp(-ds*12.0));
 col=mix(col,vec3(1.0,0.92,0.75),uDusk*smoothstep(0.055,0.045,ds));
 float wind=uTime*0.025+uDrift*0.55;vec2 toSun=normalize(sun-pos);
 vec3 lit=mix(vec3(1.0),vec3(1.0,0.70,0.52),uDusk);vec3 shade=mix(vec3(0.70,0.76,0.86),vec3(0.36,0.18,0.30),uDusk);
 vec2 stretch=mix(vec2(1.0,1.6),vec2(0.55,2.6),uDusk);
 vec2 pFar=pos*stretch*4.5+vec2(wind*0.5,0.0);
 float farCoverage=mix(mix(0.56,0.62,uDusk),mix(0.44,0.50,uDusk),smoothstep(0.7,0.1,y));
 vec4 far=clouds(pFar,toSun,farCoverage,mix(lit,col,0.25),mix(shade,col,0.35));
 col=mix(col,far.rgb,far.a*0.85);
 vec2 pNear=pos*stretch*2.2+vec2(wind+7.3,3.1);
 vec4 near=clouds(pNear,toSun,mix(0.49,0.56,uDusk),lit,shade);
 near.rgb+=sunColor*mix(0.12,0.25,uDusk)*exp(-ds*2.5)*near.a;
 col=mix(col,min(near.rgb,vec3(1.0)),near.a*0.97);
 col=mix(col,mix(vec3(0.86,0.92,0.98),vec3(1.0,0.72,0.48),uDusk),smoothstep(0.25,0.0,y)*0.35);
 col*=1.0-0.12*smoothstep(0.6,1.0,y)*uDusk;
 col+=(hash(frag)-0.5)/255.0;
 gl_FragColor=vec4(col,1.0);}`;

  /** Returns a painter {draw(time, drift, dusk)} for [canvas], or null without WebGL. */
  function create(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: false });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    } catch (e) {
      return null;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(prog, n);
    const uSize = u('uSize'), uTime = u('uTime'), uDusk = u('uDusk'), uDrift = u('uDrift');
    return {
      draw(time, drift, dusk) {
        const r = canvas.getBoundingClientRect();
        // Half resolution: the sky is soft anyway, and it keeps the frame cheap.
        const w = Math.max(1, Math.round(r.width * 0.75)), h = Math.max(1, Math.round(r.height * 0.75));
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uSize, w, h);
        gl.uniform1f(uTime, time);
        gl.uniform1f(uDusk, dusk ? 1 : 0);
        gl.uniform1f(uDrift, drift);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  window.SESky = { create };
})();
