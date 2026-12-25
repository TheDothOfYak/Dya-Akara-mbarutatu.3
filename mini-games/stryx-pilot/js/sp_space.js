// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   STRYX PILOT — js/sp_space.js
   The deep sky and the worlds, painted by the graphics chip on a
   canvas behind the flight. Each Tatu and Kalo is grown once from
   noise (continents, seas, rivers, mountains, ice, craters, clouds)
   into two pictures, and every frame is lit fresh from Pia'don's
   star: mountains throw light and shade, the sea glints, clouds
   cast shadows on the ground, the air glows along the rim and turns
   to ember where day meets night. Close to a world its horizon
   stands up in ranges, one behind another, with mist between.

   If a browser has no WebGL2 the older 2D painting in sp_art.js
   stands in, so nothing here is needed to play.
   ============================================================ */
(function () {
  'use strict';
  const SP = window.SP;
  const Q = SP.space = { ok: false, scale: 1, lite: false };
  const TAU = Math.PI * 2;
  let cv = null, gl = null, W = 1, H = 1, DPR = 1, vao = null;
  let P = {}, noiseTex = null;
  const worlds = {};        // look -> { a, b (textures), ready, size, step, fb }
  const queue = [];
  const v3 = h => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

  /* the light: Pia'don's star, up and to the left, a little toward us */
  const LIGHT = (() => { const l = Math.hypot(-0.62, -0.55, 0.5); return [-0.62 / l, -0.55 / l, 0.5 / l]; })();
  Q.LIGHT = LIGHT;

  /* how each world is grown. kind: 0 a living world, 1 a Kalo of rock, 2 the crystal Kalo */
  const G = Q.LOOKS = {
    velki:  { kind: 0, seed: 11.3, sea: -0.015, deep: '#06223f', shal: '#2c86a0', sand: '#c9b685', low: '#3f7434', wood: '#1f4a24', high: '#8a7f55', rock: '#6f675e', snow: 0.62, ice: 1, mist: 1, lava: 0, clouds: 0.56, air: '#6fb0ff', size: 2048 },
    xikia:  { kind: 0, seed: 47.9, sea: -0.055, deep: '#0a2f45', shal: '#3a93a0', sand: '#b9ad7c', low: '#3c7a3a', wood: '#17452a', high: '#66724a', rock: '#75726c', snow: 0.5, ice: 0.6, mist: 0, lava: 0, clouds: 0.5, air: '#86e0d0', size: 1024 },
    leotik: { kind: 0, seed: 83.1, sea: -0.03, deep: '#07231d', shal: '#2a6a50', sand: '#6d6a3c', low: '#2f6a24', wood: '#123a18', high: '#4a4424', rock: '#38302a', snow: 9, ice: 0, mist: 0, lava: 1, clouds: 0.5, air: '#b4e070', size: 1024 },
    karn:   { kind: 0, seed: 129.7, sea: -0.04, deep: '#1b2c44', shal: '#4a8f93', sand: '#ecd09a', low: '#c39a4c', wood: '#8a6a30', high: '#a58358', rock: '#77604c', snow: 0.75, ice: 0.3, mist: 0, lava: 0, clouds: 0.42, air: '#ffd29a', size: 1024 },
    kalo:   { kind: 1, seed: 21.7, sea: -9, deep: '#4c4c56', shal: '#8d8d97', sand: '#b8b8c0', low: '#8a8a92', wood: '#5b5b66', high: '#a5a5ae', rock: '#6e6e78', snow: 9, ice: 0, mist: 0, lava: 0, clouds: 0, air: '#c8ccff', size: 1024 },
    dancer: { kind: 2, seed: 65.3, sea: -9, deep: '#57466f', shal: '#b09bd0', sand: '#e4d4f6', low: '#9a86b8', wood: '#6b5a8c', high: '#c9b4e4', rock: '#7d6a9c', snow: 9, ice: 0, mist: 0, lava: 0, clouds: 0, air: '#ecc8ff', size: 512 },
  };

  /* ---------------- shaders ---------------- */
  const VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;
  const HEAD = `#version 300 es
  precision highp float; precision highp int;
  `;
  const HASH = `
  uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
  vec3 h3(ivec3 p){ return vec3(pcg(uvec3(p+4096)))*(1.0/4294967295.0); }
  vec3 h2(vec2 p){ return h3(ivec3(ivec2(floor(p)),7)); }
  `;
  const N3 = HASH + `
  float gn(vec3 p){ vec3 i=floor(p), f=p-i; vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0); ivec3 q=ivec3(i); float r=0.0;
    float c[8]; for(int k=0;k<8;k++){ ivec3 o=ivec3(k&1,(k>>1)&1,(k>>2)&1); vec3 g=h3(q+o)*2.0-1.0; c[k]=dot(g,f-vec3(o)); }
    return mix(mix(mix(c[0],c[1],u.x),mix(c[2],c[3],u.x),u.y),mix(mix(c[4],c[5],u.x),mix(c[6],c[7],u.x),u.y),u.z); }
  float fbm(vec3 p,int n){ float s=0.0,a=0.5; for(int i=0;i<n;i++){ s+=gn(p)*a; p=p*2.03+vec3(3.1,1.7,5.3); a*=0.5; } return s; }
  float rid(vec3 p,int n){ float s=0.0,a=0.5,w=1.0; for(int i=0;i<n;i++){ float v=1.0-abs(gn(p))*2.2; v=max(v,0.0); v*=v; s+=v*a*w; w=clamp(v*1.6,0.0,1.0); p=p*2.07+vec3(7.7,2.9,1.3); a*=0.5; } return s; }
  `;
  /* a tile of soft noise the other shaders read: r soft, g soft (another), b ridged, a fine grain */
  const FS_NOISE = HEAD + HASH + `
  out vec4 o; uniform float uN;
  float vn(vec2 p,float per,int s){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.0-15.0)+10.0); 
    #define L(a,b) h3(ivec3(int(mod(i.x+a,per)),int(mod(i.y+b,per)),s)).x
    return mix(mix(L(0.0,0.0),L(1.0,0.0),f.x),mix(L(0.0,1.0),L(1.0,1.0),f.x),f.y); }
  float fb(vec2 u,float per,int s,int n){ float r=0.0,a=0.5,t=0.0; for(int i=0;i<n;i++){ r+=vn(u*per,per,s+i)*a; t+=a; a*=0.52; per*=2.0; } return r/t; }
  void main(){ vec2 u=gl_FragCoord.xy/uN; float a=fb(u,6.0,10,6), b=fb(u,8.0,30,6);
    float r=0.0,am=0.5,t=0.0,per=6.0; for(int i=0;i<5;i++){ float v=1.0-abs(vn(u*per,per,50+i)*2.0-1.0); r+=v*v*am; t+=am; am*=0.5; per*=2.0; }
    float g=vn(u*128.0,128.0,70)*0.6+vn(u*256.0,256.0,71)*0.4;
    o=vec4(smoothstep(0.18,0.82,a),smoothstep(0.18,0.82,b),r/t,g); }`;

  /* growing a world: a flat picture of the half of it that faces us, seen from over its middle.
     A: colour, and how wet it is. B: height, cloud, fire, woods */
  const FS_GROW = HEAD + N3 + `
  layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
  uniform float uN,uSeed,uSea,uKind,uSnow,uIce,uMist,uLava; uniform vec3 cDeep,cShal,cSand,cLow,cWood,cHigh,cRock; uniform vec4 uPads[6];
  float crater(vec3 p,float f,float salt,out float ray){ ivec3 b=ivec3(floor(p*f)); vec3 q=p*f; float h=0.0; ray=0.0;
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ ivec3 c=b+ivec3(x,y,z); vec3 r=h3(c+int(salt)); vec3 ce=(vec3(c)+0.2+r*0.6); ce=normalize(ce)*f; float rad=0.16+0.34*fract(r.x*17.3)*fract(r.y*9.1+0.3); float d=length(q-ce)/rad; if(d<2.2){ float bowl=d<1.0? (d*d-1.0)*0.75 : 0.0; float rim=exp(-pow((d-1.0)*4.5,2.0))*0.55; float pk=exp(-d*d*28.0)*0.3; h+=(bowl+rim+pk)*rad; if(r.z>0.7) ray+=smoothstep(2.2,0.9,d)*0.5; } }
    return h; }
  void main(){
    vec2 c=gl_FragCoord.xy/uN*2.0-1.0; float r=length(c); float th=r*1.6022; vec2 d=r>1e-5?c/r:vec2(1.0,0.0);
    vec3 p=vec3(d*sin(th),cos(th)); vec3 s=vec3(uSeed,uSeed*0.37,-uSeed*0.71);
    vec3 col; float wet=0.0,hgt=0.0,cl=0.0,fire=0.0,wood=0.0;
    if(uKind>0.5){
      float m=fbm(p*1.6+s,5), ry1,ry2,ry3; float cr=crater(p,2.6,3.0,ry1)+crater(p,6.0,11.0,ry2)*0.55+crater(p,14.0,23.0,ry3)*0.3; 
      float n=fbm(p*9.0+s,5);
      hgt=0.5+cr*0.75+n*0.16+m*0.12;
      col=mix(cWood,cLow,smoothstep(-0.12,0.1,m)); col=mix(col,cHigh,smoothstep(0.02,0.22,m+n*0.4)); col*=0.86+cr*0.7+n*0.5; col=mix(col,cSand,clamp(ry1*0.35+ry2*0.3,0.0,0.6));
      if(uKind>1.5){ float cry=rid(p*5.0+s,4); float k=smoothstep(0.42,0.75,cry); col=mix(col,cSand*1.08,k*0.75); hgt+=k*0.22; wet=k*0.55; fire=smoothstep(0.62,0.9,cry)*0.35; }
      oA=vec4(clamp(col,0.0,1.0),wet); oB=vec4(clamp(hgt,0.0,1.0),0.0,fire,0.0); return;
    }
    vec3 w=vec3(fbm(p*1.25+s,4),fbm(p*1.25+s.yzx+9.0,4),fbm(p*1.25+s.zxy+19.0,4));
    float h=fbm(p*1.55+w*1.5+s,7)+fbm(p*5.0+w*2.0+s,4)*0.16;
    /* a harbour is always on land */
    float pad=0.0; for(int i=0;i<6;i++){ if(uPads[i].w>0.5){ float q=length(p-uPads[i].xyz); pad=max(pad,smoothstep(0.34,0.06,q)); } }
    h=mix(h,max(h,uSea+0.055+0.05*fbm(p*6.0+s,3)),pad);
    float e=h-uSea; float cold=smoothstep(0.80,1.0,abs(p.y)+fbm(p*4.0+s,3)*0.22)*uIce;
    float land=smoothstep(-0.002,0.004,e);
    float mt=rid(p*3.4+w*1.8+s*1.3,6); float belt=smoothstep(-0.06,0.16,fbm(p*1.9+s.zyx,3)); float peak=mt*belt*smoothstep(0.01,0.11,e);
    float el=clamp(e*1.7+peak*0.62,0.0,1.0);
    float moist=fbm(p*2.6+s.yxz+3.0,5)+0.05; float fine=fbm(p*22.0+s,4), fine2=fbm(p*60.0+s,3);
    /* the sea: deep water, shelves and shoals */
    float dep=clamp(-e/0.2,0.0,1.0); vec3 sea=mix(cShal,cDeep,smoothstep(0.0,0.55,dep+fine*0.12)); sea=mix(mix(cSand,cShal,0.55),sea,smoothstep(0.0,0.06,-e+fine*0.02)); sea*=0.95+fbm(p*8.0+s,3)*0.35;
    /* the land: shore, grass, woods, high ground, bare rock, snow */
    wood=smoothstep(-0.02,0.1,moist+fine*0.35)*smoothstep(0.42,0.2,el);
    vec3 g=mix(mix(cLow,cSand,smoothstep(0.02,-0.16,moist)*0.6),cWood,wood*0.85); g*=0.88+fine*0.9+fine2*0.35;
    vec3 l=mix(cSand,g,smoothstep(0.004,0.028,e+fine*0.01)); l=mix(l,cHigh*(0.9+fine*0.8),smoothstep(0.24,0.42,el+fine*0.12)); l=mix(l,cRock*(0.85+fine*1.0+fine2*0.5),smoothstep(0.38,0.58,el+fine*0.12));
    float snow=smoothstep(uSnow,uSnow+0.12,el+fine*0.15+cold*0.6); l=mix(l,vec3(0.90,0.94,0.98),snow);
    /* rivers find their way down */
    float rv=abs(fbm(p*5.5+w*2.4+s.zxy,4)); float riv=smoothstep(0.0075,0.002,rv)*smoothstep(0.012,0.05,e)*smoothstep(0.5,0.25,el); l=mix(l,cShal*0.75,riv*0.85);
    /* fire under the ground */
    if(uLava>0.5){ float cr=abs(fbm(p*7.0+w*3.0,5)); float vol=smoothstep(0.02,0.16,fbm(p*2.2+s+31.0,3)); fire=smoothstep(0.016,0.003,cr)*vol*land; l=mix(l,vec3(0.10,0.07,0.06),smoothstep(0.06,0.012,cr)*vol); }
    col=mix(sea,l,land); wet=(1.0-land)+riv*0.8*land;
    float ice=smoothstep(0.35,0.75,cold+fine*0.25); col=mix(col,vec3(0.84,0.90,0.95)*(0.95+fine*0.4),ice); wet*=1.0-ice*0.8;
    hgt=mix(0.18,0.24+el*0.76+fine*0.03*land,land)+ice*0.03;
    /* the weather: long bands, curls and scattered puffs */
    vec3 cp=p; for(int i=0;i<4;i++){ vec3 rc=h3(ivec3(int(uSeed*10.0),i,5)); vec3 ce=normalize(vec3(rc.xy*2.0-1.0,0.35+rc.z*0.6)); float q=length(p-ce); float tw=exp(-q*q*16.0)*(rc.x>0.5?5.0:-5.0); float cs=cos(tw),sn=sin(tw); vec2 o=cp.xy-ce.xy; cp.xy=ce.xy+vec2(o.x*cs-o.y*sn,o.x*sn+o.y*cs); }
    vec3 cw=vec3(fbm(cp*2.2+s*2.0,4),fbm(cp*2.2+s.yzx*2.0,4),0.0); float cb=fbm(cp*vec3(2.0,3.0,2.0)+cw*2.2+s*3.0,6); float cd=fbm(cp*11.0+cw*4.0+s,4);
    cl=smoothstep(-0.03,0.30,cb+cd*0.22); cl=max(cl,smoothstep(0.08,0.28,cd+cb*0.6)*0.55);
    cl=max(cl,uMist*smoothstep(-0.62,-0.95,p.y+fbm(p*3.0+s,4)*0.5)*0.85);
    oA=vec4(clamp(col,0.0,1.0),clamp(wet,0.0,1.0)); oB=vec4(clamp(hgt,0.0,1.0),clamp(cl,0.0,1.0),fire,wood*land*(1.0-snow));
  }`;

  /* the deep sky */
  const FS_SKY = HEAD + HASH + `
  out vec4 o; uniform vec2 uRes,uCam; uniform float uS,uT,uZ,uMap; uniform sampler2D uNoise; uniform vec4 uRing; uniform vec4 uVel; uniform vec3 uL; uniform vec2 uStar;
  vec3 stars(vec2 p,float cs,float dens,float big,float tw){ vec2 id=floor(p/cs); vec3 r=h2(id); vec2 c=(id+0.15+0.7*r.xy)*cs; vec2 d=p-c; float q=fract(r.z*7.13+r.x*3.7); if(r.z>dens) return vec3(0.0);
    float mag=pow(q,6.0)*big+0.16*big; float s=0.55+mag*0.75; float l=dot(d,d); float a=exp(-l/(s*s))*(0.35+mag); a+=mag*mag*0.030*exp(-l/(s*s*40.0)); if(mag>0.9){ a+=mag*0.16*(exp(-abs(d.x)*1.6)*exp(-abs(d.y)*0.20/s*2.0)+exp(-abs(d.y)*1.6)*exp(-abs(d.x)*0.20/s*2.0)); }
    a*=1.0-tw*0.35*(0.5+0.5*sin(uT*(1.0+r.y*3.0)+r.x*40.0)); vec3 k=mix(vec3(1.0,0.72,0.48),vec3(0.62,0.78,1.0),fract(r.x*13.7)); k=mix(vec3(1.0),k,0.55); return k*a; }
  void main(){
    vec2 px=vec2(gl_FragCoord.x,uRes.y*uS-gl_FragCoord.y)/uS; float k=max(uRes.x,uRes.y); vec2 c=px-uRes*0.5;
    vec2 q=c+clamp(uCam*0.010,vec2(-9000.0),vec2(9000.0)); vec2 u=q/1500.0;
    vec4 n1=texture(uNoise,u*0.21+vec2(0.13,0.41)); vec2 wv=(n1.rg-0.5); vec4 n2=texture(uNoise,u*0.47+wv*0.20); vec4 n3=texture(uNoise,u*1.55+wv*0.22+(n2.rg-0.5)*0.10+0.3); vec4 n4=texture(uNoise,u*5.7+(n3.rg-0.5)*0.12);
    vec3 col=mix(vec3(0.0035,0.0055,0.018),vec3(0.011,0.009,0.028),n1.r);
    /* clouds of far-off gas, wine and teal, lit from within, thick in some places and gone in others */
    float ga=n1.r*0.62+n2.r*0.40+n3.r*0.16+n4.r*0.05, gb=n1.g*0.60+n2.g*0.42+n3.g*0.16+n4.g*0.05; float a=smoothstep(0.62,1.02,ga), b=smoothstep(0.66,1.04,gb); float fil=mix(0.55,1.0,n3.b)*mix(0.7,1.1,n4.b);
    col+=vec3(0.200,0.045,0.125)*a*fil; col+=vec3(0.020,0.090,0.155)*b*fil; col+=vec3(0.34,0.17,0.085)*smoothstep(0.80,1.10,ga)*fil*(0.4+b); col+=vec3(0.10,0.05,0.17)*a*b;
    /* the great band of stars, with dark lanes through it */
    vec2 bn=normalize(vec2(0.42,1.0)); vec2 bq=c+clamp(uCam*0.006,vec2(-700.0),vec2(700.0)); float s=dot(bq,bn)/(uRes.y*0.5+260.0)-0.10+wv.x*0.22; float band=exp(-s*s*7.5); float core=exp(-s*s*34.0);
    float lane=smoothstep(0.42,0.78,n3.r*0.55+n2.g*0.35+n4.r*0.18)*exp(-pow(s*3.4+wv.y*1.3,2.0)); float dust=n3.r*0.6+n4.r*0.4;
    vec3 bc=mix(vec3(0.075,0.090,0.185),vec3(0.42,0.30,0.23),core)*band*(0.18+dust*0.85); bc*=1.0-lane*0.88; col*=1.0-lane*band*0.55; col+=bc*0.55;
    vec4 gr=texture(uNoise,q/210.0); float grain=pow(gr.a,9.0)*band*band*(1.0-lane*0.8); col+=vec3(0.95,0.9,1.0)*grain*0.55;
    /* Pia'don's outer cloud: a pale ring right across the sky */
    vec2 rc=c-vec2(-uRes.x*0.62,uRes.y*1.35); float rr=length(rc)/k; float ra=atan(rc.y,rc.x); vec4 rn=texture(uNoise,vec2(ra*2.2,rr*3.0)); vec4 rn2=texture(uNoise,vec2(ra*3.1+0.4,rr*8.0)); float ring=exp(-pow((rr-1.16)*17.0,2.0))*0.7+exp(-pow((rr-1.235)*42.0,2.0))*0.5; col+=vec3(0.62,0.62,0.86)*ring*(0.05+0.15*smoothstep(0.25,0.85,rn.r)*(0.6+0.4*rn2.b));
    /* stars, near and far */
    vec2 m=uCam*uMap; col+=stars(q+vec2(311.0),21.0,0.16+band*0.42,0.36,0.0)*0.85*(1.0-lane*band*0.7); col+=stars(c+m*0.022+900.0,61.0,0.45,0.95,1.0); col+=stars(c+m*0.050+4000.0,187.0,0.42,1.75,1.0);
    /* the ring of sky rock along Bolo Kalo's path, seen from above, dark where Velki's shadow falls */
    if(uRing.w>0.0){ vec2 d=px-uRing.xy; float r=length(d); float e=(r-uRing.z)/uRing.w; if(abs(e)<1.6){ float an=atan(d.y,d.x)+uVel.w; vec4 g1=texture(uNoise,vec2(an*5.0,e*0.42)); vec4 g2=texture(uNoise,vec2(an*31.0,e*1.1+0.4)); vec4 g3=texture(uNoise,vec2(an*95.5,e*3.3)); float f=exp(-e*e*2.6)*(0.35+0.65*smoothstep(0.25,0.8,g1.r)); f*=0.55+0.45*sin(e*19.0+g1.g*3.0)*0.6+0.2; float grit=smoothstep(0.55,0.85,g3.a*0.7+g2.b*0.4);
        vec2 sd=normalize(uL.xy); float al=dot(d,-sd); float ac=abs(d.x*sd.y-d.y*sd.x); float sh=al>0.0?smoothstep(uVel.z*1.04,uVel.z*0.86,ac):0.0; vec3 dc=mix(vec3(0.30,0.27,0.29),vec3(0.80,0.70,0.58),g2.r)*(0.22+grit*0.75); float al2=f*(0.20+grit*0.42); al2*=1.0-sh*0.86; col=mix(col,dc*(1.0-sh*0.8),clamp(al2,0.0,0.7)); } }
    /* the star itself, just past the corner */
    vec2 sp=px-uStar; float sd=length(sp)/k; float sa=atan(sp.y,sp.x); float ray=0.72+0.28*texture(uNoise,vec2(sa*0.7,uT*0.004)).r; col+=vec3(1.0,0.72,0.42)*(0.030/(sd*sd*10.0+0.055))*ray*0.62; col+=vec3(1.0,0.93,0.80)*exp(-sd*sd*900.0)*1.6; col+=vec3(0.95,0.55,0.30)*exp(-sd*3.4)*0.085;
    col=col*(1.0+col*0.25)/(1.0+col*0.55); float dt=h3(ivec3(ivec2(gl_FragCoord.xy),3)).x; o=vec4(pow(clamp(col,0.0,1.0),vec3(0.86))+(dt-0.5)/200.0,1.0);
  }`;

  /* one world */
  const FS_BODY = HEAD + HASH + `
  out vec4 o; uniform vec2 uRes,uC; uniform float uS,uR,uRw,uRot,uCrot,uT,uReady,uNear,uCloud,uAirK,uKind,uSnowy,uLite; uniform vec3 uL,uAir,uFlat,cRock,cWood; uniform sampler2D uA,uB,uNoise; uniform float uPads[6];
  vec2 rotv(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(v.x*c-v.y*s,v.x*s+v.y*c); }
  vec2 toMap(vec2 q){ float r=min(length(q),0.99999); float th=asin(r); return (r>1e-5? q/r : vec2(0.0))*(th/1.6022)*0.5+0.5; }
  /* the ranges along the horizon: how high the land stands at u (world px along the ground), for range k */
  float ridge(float u,float k){ float f=k<0.5?1.0/2600.0:k<1.5?1.0/1500.0:1.0/760.0; float a=texture(uNoise,vec2(u*f*0.5,0.137+k*0.291)).b; float b=texture(uNoise,vec2(u*f*1.9,0.61+k*0.17)).r; float c=texture(uNoise,vec2(u*f*7.3,0.33+k*0.23)).b; return pow(max(0.0,a-0.28),1.25)*1.05+(b-0.4)*0.20+(c-0.4)*0.085; }
  vec3 sunTint(float x){ return mix(vec3(1.0,0.36,0.14),vec3(1.0,0.965,0.90),smoothstep(-0.05,0.42,x)); }
  void main(){
    vec2 px=vec2(gl_FragCoord.x,uRes.y*uS-gl_FragCoord.y)/uS; vec2 p=(px-uC)/uR; float d=length(p); float aa=1.2/(uR*uS); vec2 dir=p/max(d,1e-5);
    float rimDay=dot(vec3(dir,0.0),uL); float dayA=smoothstep(-0.42,0.55,rimDay); vec3 airC=mix(vec3(1.0,0.42,0.18)*0.9,uAir,smoothstep(-0.12,0.42,rimDay));
    float alt=(d-1.0)*uRw; vec4 res=vec4(0.0);
    /* the glow of its air, thin and bright at the ground, fading upward */
    if(d>1.0-aa*2.0){ float h1=exp(-alt/34.0),h2=exp(-alt/120.0),h3=exp(-alt/300.0); float g=(h1*0.55+h2*0.36+h3*0.16)*uAirK; float g2=g*(0.045+dayA*0.98); vec3 gc=mix(uAir,vec3(1.0),h1*0.25*dayA); gc=mix(gc,airC,0.55); res=vec4(gc*g2,clamp(g2*0.72,0.0,1.0)); }
    if(d<1.0+aa){
      vec2 dc=min(d,1.0-1e-4)*dir; float nz=sqrt(max(0.0,1.0-dot(dc,dc))); vec3 n=vec3(dc,nz); vec2 q=rotv(dc,-uRot); vec3 col; float ndl=dot(n,uL);
      if(uReady<0.5){ col=uFlat*(0.05+max(0.0,ndl)); }
      else{
        vec2 m=toMap(q); vec4 A=texture(uA,m),B=texture(uB,m); float th=asin(min(d,0.9999)); float r=max(length(q),1e-4); vec2 qd=q/r;
        /* height into slope: which way the ground faces */
        float ep=uNear>0.5?0.0011:0.0022; float hx=texture(uB,m+vec2(ep,0.0)).r-texture(uB,m-vec2(ep,0.0)).r, hy=texture(uB,m+vec2(0.0,ep)).r-texture(uB,m-vec2(0.0,ep)).r; vec2 g=vec2(hx,hy)/ep*0.046; float land=1.0-A.a;
        vec3 det=vec3(0.5); if(uLite<0.5){ vec2 mw=m*uRw/900.0; vec4 t1=texture(uNoise,mw*2.6),t1x=texture(uNoise,mw*2.6+vec2(0.004,0.0)),t1y=texture(uNoise,mw*2.6+vec2(0.0,0.004)); vec4 t2=texture(uNoise,mw*9.7+0.3); g+=vec2(t1x.b-t1.b,t1y.b-t1.b)*(uNear>0.5?5.5:2.4)*land*(0.35+B.r)*0.42; if(uNear>0.5){ vec4 t3=texture(uNoise,mw*23.0),t3x=texture(uNoise,mw*23.0+vec2(0.004,0.0)),t3y=texture(uNoise,mw*23.0+vec2(0.0,0.004)); g+=vec2(t3x.r-t3.r,t3y.r-t3.r)*2.2*land*(0.3+B.a); det=vec3(t1.b,t2.a,t3.r); } else det=vec3(t1.b,t2.a,0.5); }
        float gr=dot(g,qd); vec2 gp=g-qd*gr; vec2 qs=rotv(qd,uRot); vec2 gs=rotv(gp,uRot); vec3 tr=vec3(qs*nz,-d); vec3 nn=normalize(n-(tr*gr+vec3(gs,0.0)*(th/max(0.05,sin(th)))));
        vec3 alb=A.rgb; alb*=alb; alb*=0.80+det.x*0.42; if(uNear>0.5){ float tuft=smoothstep(0.35,0.75,det.y*0.5+det.z*0.6); alb*=mix(1.0,0.62+tuft*0.75,B.a*0.9); alb*=0.90+det.z*0.2; }
        float nl=dot(nn,uL); float dayS=smoothstep(-0.10,0.22,ndl); float lam=max(0.0,nl)*dayS;
        /* clouds: their own light, and their shadow on the ground */
        vec2 cq=rotv(dc,-uCrot); vec2 cm=toMap(cq); float cl=0.0,cs=0.0,cu=0.0,w=0.0; if(uCloud>0.0){ vec2 lo=rotv(uL.xy,-uCrot)*0.0075; vec4 cn=texture(uNoise,cm*uRw/250.0); vec4 cn2=texture(uNoise,cm*uRw/70.0+(cn.rg-0.5)*0.12); w=(cn.r-0.5)*0.44+(cn.b-0.42)*0.20+(cn2.r-0.5)*(uNear>0.5?0.34:0.14); cl=texture(uB,cm).g; cs=texture(uB,cm+lo*1.25).g; cu=texture(uB,cm+lo).g; float k=1.12-uCloud; cl=smoothstep(k-0.22,k+0.36,cl+w*smoothstep(0.02,0.3,cl)); cs=smoothstep(k-0.42,k+0.34,cs); cu=smoothstep(k-0.22,k+0.36,cu+w*0.7); }
        float shade=1.0-cs*0.62; vec3 sun=sunTint(ndl)*3.0; vec3 sky=uAir*uAir*(0.05+0.26*smoothstep(-0.15,0.5,ndl))+vec3(0.018,0.026,0.055);
        col=alb*(sun*lam*shade+sky);
        /* the sea: the star's glint, broad and soft, broken by waves, and the sky in it */
        float wv=(texture(uNoise,m*uRw/120.0+uT*0.004).r-0.5); vec3 wn=normalize(n+vec3(wv*0.10,(det.y-0.5)*0.06,0.0)); vec3 hv=normalize(uL+vec3(0.0,0.0,1.0)); float sp=pow(max(0.0,dot(wn,hv)),70.0)*0.85+pow(max(0.0,dot(wn,hv)),14.0)*0.12; float fr=pow(1.0-nz,4.0); col+=A.a*(sunTint(ndl)*sp*dayS*(1.0-cl)*(uKind>1.5?0.8:1.5)+uAir*uAir*fr*0.30*dayS);
        /* fire in the ground */
        float pul=0.75+0.25*sin(uT*1.3+m.x*60.0+m.y*41.0); col+=vec3(1.0,0.30,0.05)*B.b*pul*(uKind>1.5?0.0:2.6)+vec3(0.75,0.45,1.0)*B.b*(uKind>1.5?0.35*pul:0.0);
        /* clouds over it all: bright where they face the light, blue-grey beneath */
        if(uCloud>0.0){ float edge=clamp(0.52+(cl-cu)*1.9+(w)*0.35,0.0,1.0); vec3 cc=sunTint(ndl)*(0.20+0.92*edge)*max(0.0,ndl*1.15+0.10)*smoothstep(-0.14,0.18,ndl)*1.25+sky*0.95; col=mix(col,cc,clamp(cl*0.95,0.0,0.96)); }
        /* looking through more air toward the rim */
        float am=pow(1.0-nz,3.2)*uAirK; float da=smoothstep(-0.20,0.45,ndl); vec3 hz=mix(vec3(0.95,0.34,0.12),uAir*uAir*1.35+0.03,smoothstep(-0.05,0.35,ndl)); col=mix(col,hz*(0.03+da*1.0),clamp(am*0.80,0.0,0.85)); col+=uAir*pow(1.0-nz,8.0)*0.26*da*uAirK;
      }
      col=col*(1.0+col*0.12)/(1.0+col*0.62); col=pow(max(col,0.0),vec3(0.4545)); float cov=smoothstep(1.0+aa,1.0-aa,d); res=vec4(mix(res.rgb,col,cov),max(res.a,cov));
    }
    /* close by: the land along the horizon stands up in ranges, one behind another */
    if(uNear>0.5&&uReady>0.5&&alt>-26.0&&alt<620.0){
      float ph=atan(p.y,p.x)-uRot; ph=mod(ph+3.14159265,6.2831853)-3.14159265; float u=ph*uRw; float flat1=1.0; for(int i=0;i<6;i++){ if(uPads[i]>-90.0){ float dd=abs(mod(ph-uPads[i]+3.14159265,6.2831853)-3.14159265)*uRw; flat1=min(flat1,smoothstep(230.0,640.0,dd)); } }
      vec2 rm=toMap(vec2(cos(ph),sin(ph))*0.992); vec4 RA=textureLod(uA,rm,3.0),RB=textureLod(uB,rm,3.0); float land=smoothstep(0.75,0.25,RA.a)+(uKind>0.5?1.0:0.0); land=min(1.0,land); vec2 up=dir,tg=vec2(-dir.y,dir.x); vec2 ll=vec2(dot(uL.xy,tg),dot(uL.xy,up)); float dl=smoothstep(-0.36,0.30,rimDay); vec3 st=sunTint(rimDay+0.12); vec3 am=(uAir*uAir*(0.10+0.55*dl)+vec3(0.020,0.028,0.055));
      vec3 hzc=mix(mix(vec3(1.0,0.46,0.22),uAir,smoothstep(-0.1,0.4,rimDay)),vec3(1.0),0.18)*(0.05+dl*0.72);
      for(int k=0;k<3;k++){ float fk=float(k); float amp=(uKind>0.5?0.34:1.0)*min(1.0,0.35+uRw/2600.0)*(k==0?430.0:k==1?250.0:105.0); float hh=ridge(u,fk)*amp*land*mix(1.0,flat1,k==0?0.75:k==1?0.92:1.0)*(0.55+RB.r*0.9)-4.0; float tree=0.0;
        if(k==2&&uKind<0.5){ float w0=15.0; for(int j=0;j<2;j++){ float ww=w0*(j==0?1.0:0.62); float id=floor(u/ww); float lx=fract(u/ww)-0.5; vec3 rr=h3(ivec3(int(id),j,91)); float th2=(16.0+rr.x*26.0)*step(0.28,rr.y)*(j==0?1.0:0.7); float sh=max(0.0,1.0-abs(lx+(rr.z-0.5)*0.3)*2.5); float t=th2*(sh*0.85+0.15*step(0.02,sh))*step(0.01,sh); t-=abs(fract(alt/5.0)-0.5)*3.0*step(0.01,t); tree=max(tree,t); } tree*=land*smoothstep(0.25,0.7,flat1)*step(0.3,RB.a+0.25); }
        float top=hh+tree; float cov=smoothstep(top+1.2/uS*(uRw/uR),top-1.2/uS*(uRw/uR),alt); if(cov>0.0&&land>0.02){
          float h2=ridge(u+22.0,fk)*amp*land,h0=ridge(u-22.0,fk)*amp*land; float slope=(h2-h0)/44.0; vec4 t=texture(uNoise,vec2(u/520.0,(alt+fk*90.0)/300.0)); vec4 t2=texture(uNoise,vec2(u/150.0+fk*0.3,alt/110.0)); slope+=(t.b-0.45)*1.5+(t2.r-0.5)*0.9; vec2 nr=normalize(vec2(-slope,1.0)); float li=max(0.0,dot(nr,normalize(ll+vec2(0.0,0.10)))*0.95+0.16)*dl;
          vec3 base=mix(RA.rgb*RA.rgb,cRock*cRock,smoothstep(0.30,0.85,(alt/max(hh,40.0))*(k==2?0.35:0.95)+(t.g-0.5)*0.5)); if(k==2) base=mix(base,cWood*cWood*0.9,0.55*(1.0-uKind*0.5)); base*=0.72+t2.b*0.7; float sn=smoothstep(uSnowy*290.0-30.0,uSnowy*290.0+60.0,alt+(t.r-0.5)*130.0)*step(uSnowy,5.0); sn=max(sn,smoothstep(0.80,0.95,abs(sin(ph)))*0.9*step(0.5,uSnowy)*step(uSnowy,0.7)*step(0.0,uKind-0.5<0.0?1.0:-1.0)); base=mix(base,vec3(0.72,0.78,0.86),sn*(k==2?0.35:0.92)); if(tree>0.0&&alt>hh) base=cWood*cWood*(0.55+0.7*t2.r);
          vec3 c=base*(st*li*2.7+am*1.25); c=c*(1.0+c*0.12)/(1.0+c*0.62); c=pow(max(c,0.0),vec3(0.4545)); float mist=exp(-max(0.0,alt)/(k==0?170.0:k==1?90.0:26.0))*(k==0?0.50:k==1?0.36:0.20)+(k==0?0.30:k==1?0.10:0.0); mist*=0.75+0.5*t.r; c=mix(c,hzc,clamp(mist,0.0,0.92)*uAirK); float below=smoothstep(-26.0,2.0,alt); res=mix(res,vec4(c,1.0),cov*below); } } }
    float dt=h3(ivec3(ivec2(gl_FragCoord.xy),5)).x; res.rgb+=(dt-0.5)/220.0*res.a; o=res;
  }`;

  /* the Waves of Memory: curtains of light rolling across the sky */
  const FS_WAVE = HEAD + `
  out vec4 o; uniform vec2 uRes,uO,uN,uF; uniform float uS,uZ,uT,uOff,uWid,uIn; uniform sampler2D uNoise;
  void main(){ vec2 px=vec2(gl_FragCoord.x,uRes.y*uS-gl_FragCoord.y)/uS; vec2 w=(px-uO)/uZ; float al=dot(w,uF); float ac=(dot(w,uN)-uOff)/uWid; vec4 b=texture(uNoise,vec2(al/9000.0+uT*0.006,0.2)); vec4 b2=texture(uNoise,vec2(al/2600.0-uT*0.012,0.7)); ac+=(b.r-0.5)*0.55+(b2.r-0.5)*0.20; if(abs(ac)>1.2) discard; vec3 c=vec3(0.0);
    for(int i=0;i<5;i++){ float fi=float(i); float cy=(fi-2.0)*0.19+sin(al*0.0011+uT*(0.35+fi*0.09)+fi*2.1)*0.10+sin(al*0.0031-uT*0.6+fi)*0.035; float e=ac-cy; float side=i==1||i==4?-1.0:1.0; float t=e*side; vec4 n=texture(uNoise,vec2(al/640.0+uT*0.05+fi*0.37,fi*0.21+0.1)); vec4 n2=texture(uNoise,vec2(al/170.0+uT*0.10,fi*0.31+0.55)); float sheet=smoothstep(-0.012,0.010,t)*exp(-max(t,0.0)*(5.0+n.g*7.0)); float ray=0.35+0.9*n.b*n2.r+0.35*n2.b; float edge=exp(-abs(t)*70.0)*0.65; vec3 k=i==0?vec3(0.42,0.30,1.0):i==1?vec3(0.20,0.75,1.0):i==2?vec3(0.95,0.42,0.95):i==3?vec3(0.35,0.95,0.80):vec3(0.62,0.40,1.0); c+=k*(sheet*ray*0.42+edge*(0.3+n.r*0.6)); }
    vec4 mo=texture(uNoise,vec2(al/260.0-uT*0.55,ac*2.6)); c+=vec3(1.0,0.86,1.0)*pow(mo.a,16.0)*2.4*smoothstep(0.62,0.1,abs(ac)); float hz=exp(-ac*ac*5.0); c+=vec3(0.30,0.16,0.50)*hz*(0.16+uIn*0.12); c*=smoothstep(0.95,0.45,abs(ac)); c*=0.85+uIn*0.35; c=1.0-exp(-c*1.05); o=vec4(c,max(c.r,max(c.g,c.b))*0.55); }`;

  function prog(fs) {
    const mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(h)); return h; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm.replace('[0]', '')] = gl.getUniformLocation(p, nm); }
    return { p, u };
  }
  function tex(size, mips) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(size)) + 1 : 1, gl.RGBA8, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  const f1 = (p, k, v) => { if (p.u[k]) gl.uniform1f(p.u[k], v); }, f2 = (p, k, a, b) => { if (p.u[k]) gl.uniform2f(p.u[k], a, b); };
  const f3 = (p, k, v) => { if (p.u[k]) gl.uniform3f(p.u[k], v[0], v[1], v[2]); }, f4 = (p, k, a, b, c, d) => { if (p.u[k]) gl.uniform4f(p.u[k], a, b, c, d); };
  const bind = (p, k, unit, t) => { if (!p.u[k]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[k], unit); };

  function build() {
    P = { noise: prog(FS_NOISE), grow: prog(FS_GROW), sky: prog(FS_SKY), body: prog(FS_BODY), wave: prog(FS_WAVE) };
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.disable(gl.DEPTH_TEST);
    const N = 512; noiseTex = tex(N, true);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, noiseTex, 0);
    gl.viewport(0, 0, N, N); gl.useProgram(P.noise.p); f1(P.noise, 'uN', N); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
    gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.generateMipmap(gl.TEXTURE_2D);
    Object.keys(worlds).forEach(k => delete worlds[k]); queue.length = 0;
  }

  /* o.canvas: the canvas behind the flight */
  Q.init = function (canvas) {
    cv = canvas;
    try {
      if (/[?&]nogl\b/.test(location.search)) return false;
      gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      if (!gl) return false;
      let soft = false;
      try { const x = gl.getExtension('WEBGL_debug_renderer_info'); soft = !!x && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL))); } catch (e) { /* not told */ }
      Q.full = /[?&]full\b/.test(location.search);
      if (soft && !Q.full) { Q.scale = 0.5; Q.lite = true; }
      Q.small = Math.min(screen.width, screen.height) < 700;
      build(); Q.ok = true;
    } catch (e) { console.warn('sp_space', e.message); Q.ok = false; gl = null; return false; }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); Q.ok = false; });
    cv.addEventListener('webglcontextrestored', () => { if (Q.dead) return; try { build(); Q.ok = true; } catch (e) { Q.ok = false; } });
    return true;
  };
  Q.resize = function (w, h, dpr) {
    W = w; H = h; DPR = dpr;
    if (!cv) return;
    const s = Math.min(dpr, 1.5) * Q.scale; cv.width = Math.max(2, Math.round(w * s)); cv.height = Math.max(2, Math.round(h * s)); cv.style.width = w + 'px'; cv.style.height = h + 'px';
  };
  /* a slow machine paints the sky at fewer dots */
  Q.stop = function () { Q.dead = true; Q.ok = false; if (cv) cv.style.display = 'none'; };
  Q.easier = function () {
    if (Q.full) return false;
    if (Q.scale > 0.76) Q.scale = 0.75; else if (Q.scale > 0.51) { Q.scale = 0.5; Q.lite = true; } else if (Q.scale > 0.36) Q.scale = 0.35; else return false;
    Q.resize(W, H, DPR); return true;
  };

  /* ---------------- growing the worlds, a strip at a time ---------------- */
  const padsOf = look => { const b = look === 'karn' ? 'karn' : (SP.BODIES.find(x => x.look === look) || {}).id; return SP.PORTS.filter(p => p.body === b).map(p => p.ang); };
  function want(look) {
    if (worlds[look]) return worlds[look];
    const L = G[look] || G.kalo; let size = L.size; if (Q.small || Q.lite) size = Math.min(size, 1024);
    const o = worlds[look] = { a: tex(size, true), b: tex(size, true), ready: false, size, step: 0, look, pads: padsOf(look) };
    [o.a, o.b].forEach(t => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); });
    o.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.a, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, o.b, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    queue.push(o); return o;
  }
  Q.want = look => { if (Q.ok) want(look); };
  const STRIPS = 16;
  Q.grow = function (all) {
    if (!Q.ok || !queue.length) return false;
    const o = queue[0], L = G[o.look] || G.kalo, p = P.grow;
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb); gl.viewport(0, 0, o.size, o.size); gl.disable(gl.BLEND); gl.useProgram(p.p); gl.bindVertexArray(vao);
    f1(p, 'uN', o.size); f1(p, 'uSeed', L.seed); f1(p, 'uSea', L.sea); f1(p, 'uKind', L.kind); f1(p, 'uSnow', L.snow); f1(p, 'uIce', L.ice); f1(p, 'uMist', L.mist); f1(p, 'uLava', L.lava);
    [['cDeep', 'deep'], ['cShal', 'shal'], ['cSand', 'sand'], ['cLow', 'low'], ['cWood', 'wood'], ['cHigh', 'high'], ['cRock', 'rock']].forEach(k => f3(p, k[0], v3(L[k[1]])));
    const pd = new Float32Array(24); o.pads.forEach((a, i) => { if (i < 6) { pd[i * 4] = Math.cos(a); pd[i * 4 + 1] = Math.sin(a); pd[i * 4 + 3] = 1; } }); if (p.u.uPads) gl.uniform4fv(p.u.uPads, pd);
    gl.enable(gl.SCISSOR_TEST);
    do { const y0 = Math.floor(o.size * o.step / STRIPS), y1 = Math.floor(o.size * (o.step + 1) / STRIPS); gl.scissor(0, y0, o.size, y1 - y0); gl.drawArrays(gl.TRIANGLES, 0, 3); o.step++; } while (all && o.step < STRIPS);
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (o.step >= STRIPS) { [o.a, o.b].forEach(t => { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }); gl.deleteFramebuffer(o.fb); o.fb = null; o.ready = true; queue.shift(); }
    return true;
  };
  Q.ready = look => !!(worlds[look] && worlds[look].ready);
  Q.growing = () => queue.length;

  /* ---------------- drawing ---------------- */
  function body(look, cx, cy, R, Rw, rot, now, near, s, w, h) {
    const o = want(look), L = G[look] || G.kalo, p = P.body;
    const reach = R * (1 + Math.min(1.2, 620 / Rw)) + 4;
    const x0 = Math.max(0, Math.floor((cx - reach) * s)), x1 = Math.min(Math.round(w * s), Math.ceil((cx + reach) * s)), y0 = Math.max(0, Math.floor((h - cy - reach) * s)), y1 = Math.min(Math.round(h * s), Math.ceil((h - cy + reach) * s));
    if (x1 <= x0 || y1 <= y0) return;
    gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0);
    f2(p, 'uRes', w, h); f1(p, 'uS', s); f2(p, 'uC', cx, cy); f1(p, 'uR', R); f1(p, 'uRw', Rw); f1(p, 'uRot', rot); f1(p, 'uCrot', rot * 1.12 + now * 0.004); f1(p, 'uT', now % 1000);
    f1(p, 'uReady', o.ready ? 1 : 0); f1(p, 'uNear', near ? 1 : 0); f1(p, 'uCloud', L.clouds); f1(p, 'uAirK', L.kind ? 0.22 : 1); f1(p, 'uKind', L.kind); f1(p, 'uSnowy', L.snow); f1(p, 'uLite', Q.lite ? 1 : 0);
    f3(p, 'uL', LIGHT); f3(p, 'uAir', v3(L.air)); f3(p, 'uFlat', v3(L.kind ? L.low : L.shal)); f3(p, 'cRock', v3(L.rock)); f3(p, 'cWood', v3(L.wood));
    bind(p, 'uA', 0, o.a); bind(p, 'uB', 1, o.b); bind(p, 'uNoise', 2, noiseTex);
    const pd = new Float32Array(6).fill(-99); o.pads.forEach((a, i) => { if (i < 6) pd[i] = a; }); if (p.u.uPads) gl.uniform1fv(p.u.uPads, pd);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
  }
  function sky(o, s, w, h) {
    const p = P.sky; gl.useProgram(p.p); gl.disable(gl.BLEND);
    f2(p, 'uRes', w, h); f1(p, 'uS', s); f2(p, 'uCam', o.camx, o.camy); f1(p, 'uT', o.now % 1000); f1(p, 'uZ', o.z); f1(p, 'uMap', 1); f3(p, 'uL', LIGHT); f2(p, 'uStar', -w * 0.035, -h * 0.07);
    if (o.ring) { f4(p, 'uRing', o.ring.x, o.ring.y, o.ring.r, o.ring.w); f4(p, 'uVel', 0, 0, o.ring.shade, -o.ring.rot); } else f4(p, 'uRing', 0, 0, 0, 0);
    bind(p, 'uNoise', 0, noiseTex); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /* the whole view. o: { ox, oy (where the world's 0,0 is on the screen), z, camx, camy, now, bodies: [{look, x, y, r, rot, near}], ring, wave } */
  Q.frame = function (o) {
    if (pend && Q.ok) { const p = pend; pend = null; Q.drawn = 0; Q.stamp = -1; Q.globe(p.look, p.rot, o.now); }
    Q.drawn = performance.now();
    if (!Q.ok) return false;
    Q.grow();
    const s = cv.width / W; gl.bindVertexArray(vao); gl.viewport(0, 0, cv.width, cv.height);
    sky(o, s, W, H);
    if (o.wave) {
      const w = o.wave, p = P.wave; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      f2(p, 'uRes', W, H); f1(p, 'uS', s); f2(p, 'uO', o.ox, o.oy); f2(p, 'uN', w.nx, w.ny); f2(p, 'uF', w.flow[0], w.flow[1]); f1(p, 'uZ', o.z); f1(p, 'uT', o.now % 1000); f1(p, 'uOff', w.off); f1(p, 'uWid', w.w); f1(p, 'uIn', o.inWave ? 1 : 0); bind(p, 'uNoise', 0, noiseTex);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    }
    o.bodies.forEach(b => body(b.look, b.x * o.z + o.ox, b.y * o.z + o.oy, b.r * o.z, b.r, b.rot || 0, o.now, b.near, s, W, H));
    return true;
  };

  /* small pictures of the worlds for the charts and the map: lit, turned, kept until the world has turned some more */
  const globes = {};
  let pend = null;
  Q.globe = function (look, rot, now) {
    if (!Q.ok) return null;
    const o = want(look); if (!o.ready) return globes[look] ? globes[look].c : null;
    let g = globes[look]; const S = 360;
    if (g && Math.abs(SP.angDiff(g.rot, rot)) < 0.05) return g.c;
    if (performance.now() - (Q.drawn || 0) < 60) { pend = { look, rot }; return g ? g.c : null; }      /* the big picture is on the canvas: paint this one just before the next */
    if (!g) { g = globes[look] = { c: document.createElement('canvas'), rot: 0 }; g.c.width = g.c.height = S; }
    else if (Q.stamp === now) return g.c;                     /* one a frame is plenty */
    Q.stamp = now; g.rot = rot;
    if (cv.width < S || cv.height < S) { const w0 = cv.width, h0 = cv.height; cv.width = S; cv.height = S; paint(); cv.width = w0; cv.height = h0; } else paint();
    function paint() {
      gl.bindVertexArray(vao); gl.viewport(0, 0, S, S); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, S, S); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      body(look, S / 2, S / 2, S * 0.41, 900, rot, now, false, 1, S, S);
      const x = g.c.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, S, S); x.drawImage(cv, 0, cv.height - S, S, S, 0, 0, S, S);
      /* cut the black sky away round it: a clean disc and its halo of air */
      x.globalCompositeOperation = 'destination-in'; const k = x.createRadialGradient(S / 2, S / 2, S * 0.408, S / 2, S / 2, S * 0.5); k.addColorStop(0, '#000'); k.addColorStop(0.05, 'rgba(0,0,0,.45)'); k.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = k; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'source-over';
    }
    return g.c;
  };
  Q.GLOBE = 0.41;        // a globe's radius, as a share of its picture
  /* the deep sky as a plain picture (for the map and charts) */
  let skyPic = null;
  Q.sky = function (now) {
    if (skyPic || !Q.ok) return skyPic;
    const w0 = cv.width, h0 = cv.height; cv.width = 1600; cv.height = 1000; gl.bindVertexArray(vao); gl.viewport(0, 0, 1600, 1000);
    sky({ camx: 26000, camy: 9000, now, z: 1 }, 1, 1600, 1000);
    skyPic = document.createElement('canvas'); skyPic.width = 1600; skyPic.height = 1000; skyPic.getContext('2d').drawImage(cv, 0, 0); cv.width = w0; cv.height = h0;
    return skyPic;
  };
  void TAU;
})();
