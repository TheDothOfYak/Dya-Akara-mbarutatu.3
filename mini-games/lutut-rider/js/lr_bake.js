// © 2026 Isaac Flake. All Rights Reserved.
/* ============================================================
   LÚTUT RIDER: js/lr_bake.js
   The painter's workshop. Skies, clouds, far lands, trees, stones
   and earth are painted once, by the graphics chip, into ordinary
   pictures (canvases). The ride then only has to lay the pictures
   down, so a rich landscape costs hardly anything while you fly.

     LR.bake.sky(w, h, L, o) / cloud / strip / tree / stone / soil → canvas
       L: the light of the hour (js/lr_art_air.js makes it)

   If the graphics chip isn't there, LR.bake.ok is false and the game
   uses the plain painted look (js/lr_art_tw.js) instead.
   ============================================================ */
(function () {
  'use strict';
  const LR = window.LR, B = LR.bake = { ok: false };
  const MAXW = 2048, MAXH = 1024;
  let cv = null, gl = null, vao = null;
  const PROG = {};

  const HEAD = `#version 300 es
precision highp float; precision highp int;
out vec4 o; uniform vec2 uSize; uniform float uSeed, uKind, uNight, uOver, uSunI, uHz, uBase, uAmp, uTree, uSnow, uDense;
uniform vec3 uTop, uMid, uLow, uSunC, uAmb, uHaze, uA, uB, uC, uD; uniform vec2 uSun, uDir;
float h1(float n){ return fract(sin(n*127.1+uSeed*3.17)*43758.5453); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+uSeed*.0171); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ return vec2(h2(p),h2(p+vec2(37.,17.))); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.7; a*=.5; } return s; }
/* the same, joining up with itself every per cells across */
float pn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float x0=mod(i.x,per),x1=mod(i.x+1.,per); return mix(mix(h2(vec2(x0,i.y)),h2(vec2(x1,i.y)),f.x),mix(h2(vec2(x0,i.y+1.)),h2(vec2(x1,i.y+1.)),f.x),f.y); }
float pf(vec2 p,float per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*pn(p,per); p=p*2.+vec2(0.,11.3); per*=2.; a*=.5; } return s; }
float pr(vec2 p,float per){ float a=.5,s=0.,w=1.; for(int i=0;i<6;i++){ float n=1.-abs(pn(p,per)*2.-1.); n*=n; s+=a*n*w; w=clamp(n*1.6,0.,1.); p=p*2.+vec2(0.,5.1); per*=2.; a*=.5; } return s; }
vec3 film(vec3 c){ c=max(c,0.); c=c*(1.+c*.12)/(1.+c*.30)*1.10; float l=dot(c,vec3(.3,.59,.11)); return max(mix(vec3(l),c,1.02),0.); }
float dith(){ return (h2(gl_FragCoord.xy+.5)-.5)/170.; }
`;
  const SRC = {
    sky: `void main(){ vec2 uv=gl_FragCoord.xy/uSize; float asp=uSize.x/uSize.y,h=uv.y;
      vec3 c=mix(uLow,uMid,smoothstep(.20,.56,h)); c=mix(c,uTop,smoothstep(.46,1.08,h));
      vec2 q=(uv-uSun)*vec2(asp,1.); float d=length(q);
      /* stars and the pale river of them */
      if(uNight>.02){ float up=smoothstep(.25,.7,h)*uNight*(1.-uOver);
        vec2 r=mat2(.82,.57,-.57,.82)*(uv*vec2(asp,1.)); float band=exp(-pow((r.y-.18+.10*fb(r*3.))*4.6,2.)); float cl=fb(r*5.+3.);
        c+=up*band*(vec3(.20,.21,.36)*smoothstep(.3,.8,cl)+vec3(.20,.10,.22)*smoothstep(.5,.8,fb(r*4.+9.)))*.9;
        for(int k=0;k<3;k++){ float sc=60.+70.*float(k); vec2 g=uv*vec2(asp,1.)*sc,i=floor(g); vec2 jt=h22(i+float(k)*71.); float s=h2(i+9.+float(k)*13.); float m=step(.86-.10*band,s); vec2 e=fract(g)-.2-.6*jt; float b=pow(h2(i+4.),5.); c+=up*m*exp(-dot(e,e)*mix(110.,26.,b))*(.35+1.5*b)*mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h2(i+2.)); } }
      /* the sun, or the moon, and the light round it */
      float day=1.-uNight; c+=uSunC*uSunI*(exp(-d*d*26.)*.34+exp(-d*3.6)*.34*day+exp(-d*9.)*.40);
      /* high thin cloud, combed by the wind */
      vec2 w=uv*vec2(asp,1.); float wr=fb(w*2.1+3.); float ci=fb(vec2(w.x*1.5+wr*1.4,w.y*7.5-w.x*1.3+wr*2.6)+uSeed); ci=smoothstep(.47,.86,ci)*smoothstep(.26,.55,h);
      vec3 lit=mix(uSunC,vec3(1.),.35)*(.55+.55*exp(-d*1.7)); c=mix(c,lit*mix(.95,.32,uNight),ci*.55*(1.-uOver*.5));
      /* a deck of cloud running to the skyline */
      float pz=1./(max(h-.16,.015)+.10); vec2 dk=vec2((uv.x-.5)*asp*pz*.62+uSeed,pz*1.05); float n0=fb(dk); vec2 e=normalize(vec2(uSun.x-uv.x,.35))*.16; float n1=fb(dk+e*vec2(1.,-1.5));
      float den=smoothstep(mix(.52,.24,uOver),mix(.80,.60,uOver),n0)*smoothstep(.17,.30,h)*mix(.85,1.,uOver); float li=clamp(.52+(n0-n1)*3.2,0.,1.);
      vec3 dark=mix(uAmb*.62,uMid*.7,.45); vec3 cc=mix(dark,mix(lit,uLow,.25)*1.06,li); cc+=uSunC*uSunI*pow(1.-den,3.)*exp(-d*3.)*.5;
      c=mix(c,cc*mix(1.,.42,uNight),den*mix(.62,.94,uOver));
      /* disc */
      if(uNight>.5){ float m=smoothstep(.050,.047,d); vec2 mq=q/.05; float cr=fb(mq*2.2+4.)*.55+.55; float sh=smoothstep(-.9,.7,dot(mq,normalize(vec2(-.6,.5)))+.55); c=mix(c,vec3(.93,.95,1.)*cr*(.25+.95*sh),m*(1.-uOver*.8)*smoothstep(1.1,.2,den)); }
      else c+=uSunC*smoothstep(.040,.028,d)*(1.-uOver)*1.6;
      /* shafts of light */
      float a=atan(q.y,q.x); float ry=ns(vec2(a*5.+uSeed,1.))*.7+.3*ns(vec2(a*13.,4.)); c+=uSunC*uSunI*smoothstep(.42,.85,ry)*exp(-d*2.2)*.15*day;
      c=mix(c,uHaze,smoothstep(.40,.14,h)*.75);
      o=vec4(film(c)+dith(),1.); }`,
    cloud: `float shp(vec2 p){ float m=-1.; for(int i=0;i<9;i++){ float f=float(i); float x=(f/8.*2.-1.)*.70+(h1(f)-.5)*.16; float r=(.17+.27*h1(f+20.))*(1.05-abs(x)*.75); vec2 q=p-vec2(x,-.34+r*.55+h1(f+40.)*.12*(1.-abs(x))); m=max(m,1.-length(q*vec2(1.,1.12))/r); } return m; }
      float den(vec2 p){ float b=0.,a=.5; vec2 q=p*3.1+uSeed; for(int i=0;i<5;i++){ b+=a*(1.-abs(ns(q)*2.-1.)); q=mat2(1.6,1.2,-1.2,1.6)*q+3.; a*=.52; } float s=shp(p+(vec2(ns(p*4.+uSeed),ns(p*4.+9.))-.5)*.14); float d=s*1.35+(b-.60)*1.75; return smoothstep(-.02,.62,d)*smoothstep(-.60,-.30,p.y+(b-.5)*.22); }
      void main(){ vec2 uv=gl_FragCoord.xy/uSize,p=(uv*2.-1.)*vec2(1.,.62); p.y+=.02; float d=den(p); float edge=smoothstep(1.,.90,abs(uv.x*2.-1.))*smoothstep(0.,.08,uv.y)*smoothstep(1.,.92,uv.y); d*=edge;
        if(d<.003){ o=vec4(0.); return; }
        float s=0.; vec2 dir=normalize(uDir); for(int i=1;i<9;i++) s+=den(p+dir*float(i)*.055)*.055; float T=exp(-s*5.2); float pw=1.-exp(-d*3.4);
        vec3 sh=mix(uAmb*.78,uHaze*.86,.42+.35*smoothstep(-.1,-.5,p.y)); vec3 c=mix(sh,mix(uSunC,vec3(1.),.42)*1.12,clamp(T*pw*1.25,0.,1.)); c+=uSunC*(1.-smoothstep(0.,.45,d))*T*.42;
        c=mix(c,c*vec3(.33,.38,.60),uNight*.85); c=mix(c,c*vec3(.60,.63,.70),uOver*.75);
        float al=smoothstep(0.,.42,d)*.97; o=vec4(film(c)*al,al); }`,
    strip: `
      /* x runs 0..4 along the strip and joins up; v runs 0..1 up it */
      float ridge(float x){ if(uKind<.5||uKind>5.5) return uBase+uAmp*(pf(vec2(x*.75,uSeed),3.)*1.9-.95)*.6+uAmp*.35*(pf(vec2(x*3.,uSeed+4.),12.)-.5);
        if(uKind<1.5||(uKind>3.5&&uKind<5.5)){ float r=pr(vec2(x*.75+.2,uSeed),3.); return uBase+uAmp*(pow(r,uKind>3.5&&uKind<4.5?.9:1.1)*1.55-.35); }
        if(uKind<2.5){ float q=pf(vec2(x*1.25,uSeed),5.); return uBase+uAmp*(smoothstep(.40,.47,q)*.55+smoothstep(.55,.60,q)*.45-.3)+uAmp*.10*(pf(vec2(x*8.,2.),32.)-.5); }
        return uBase+uAmp*.4*(pf(vec2(x*1.5,uSeed),6.)-.5); }
      void main(){ vec2 uv=gl_FragCoord.xy/uSize; float x=uv.x*4.,v=uv.y,px=1.4/uSize.y; float r=ridge(x),s=r-v; vec3 c=vec3(0.); float al=0.; float side=sign(uDir.x);
        float dr=(ridge(x+.012)-ridge(x-.012))/.024; float face=clamp(.55-dr*.42*side,0.,1.);
        vec3 key=uSunC*(.55+.6*uSunI),amb=uAmb;
        if((uKind>.5&&uKind<1.5)||(uKind>3.5&&uKind<5.5)){ /* peaks */
          al=smoothstep(-px,px,s); float wx=(pf(vec2(x*3.,v*3.+uSeed),12.)-.5)*.5; vec2 q=vec2(x*5.,s*3.6+wx); float a0=pr(q+vec2(0.,wx),20.),a1=pr(q+vec2(.10*side,-.07)+vec2(0.,wx),20.); float gl=clamp(.5+(a0-a1)*1.9,0.,1.); float f2=pf(vec2(x*24.,v*30.),96.);
          float l=clamp(gl*.75+face*.45-.1,0.,1.); vec3 rock=mix(uA,uB,f2*.7+.2*pn(vec2(1.,v*46.+wx*8.),64.)); c=rock*(amb*.72+key*l*l*1.25);
          float sn=smoothstep(-.02,.05,v-(uSnow+(f2-.5)*.16+(a0-.4)*.18)); c=mix(c,vec3(.94,.97,1.)*(amb*.80+key*(l*.95)),sn*smoothstep(.12,.42,gl+.25));
          if(uKind>4.5){ float ve=pr(vec2(x*6.+wx,s*2.2+wx*2.),24.); float hot=smoothstep(.66,.80,ve)*smoothstep(.34,.04,s)*smoothstep(-.01,.02,s); c+=vec3(1.9,.52,.10)*hot*1.3; c+=vec3(.9,.22,.05)*smoothstep(.12,0.,s)*smoothstep(.62,.80,r)*.6; }
        } else if(uKind>1.5&&uKind<2.5){ /* tablelands */
          al=smoothstep(-px,px,s); float gu=pf(vec2(x*18.,v*2.5+uSeed),72.),g1=pf(vec2(x*18.+.35*side,v*2.5+uSeed),72.); float l=clamp(.42+(gu-g1)*3.4+(face-.5)*.7,0.,1.); float wy=v*34.+(gu-.5)*1.6; float st=pn(vec2(3.,wy),64.); vec3 rk=mix(uA,uB,st); rk=mix(rk,uC,smoothstep(.74,.86,pn(vec2(7.,wy*.55),64.))*.7);
          float shelf=smoothstep(.45,.5,fract(wy*.18)); c=rk*(amb*.62+key*l*1.25)*(.82+.26*shelf); c=mix(c,uD*(amb*.7+key*.8),smoothstep(.012,.0,s)*.6);
        } else { /* wooded hills; for the great trees, trunks stand behind them */
          if(uKind>2.5&&uKind<3.5){ for(int j=0;j<2;j++){ float per=j==0?7.:5.,cx=x*per/4.+float(j)*.37; float id=mod(floor(cx),per); float hh=h2(vec2(id,float(j)+3.)); float u=(fract(cx)-.5-(hh-.5)*.4)*4./per; float w=(j==0?.045:.085)*(.75+.6*hh)*(1.+1.5*exp(-(v-r+.05)*9.)); u+=(pf(vec2(x*2.,v*2.),8.)-.5)*.02; float m=smoothstep(w,w-.006,abs(u)); if(m>.01){ float nx=u/w; float bk=pf(vec2(x*46.,v*5.+hh*9.),184.); float l=clamp(.45+nx*.62*side,0.,1.)*(.6+.8*bk); vec3 t=mix(uC,uD,bk)*(amb*.7+key*l*1.1); float moss=smoothstep(.52,.7,pf(vec2(x*20.,v*14.),80.)); t=mix(t,uB*(amb*.6+key*l),moss*.6); t=mix(t,uHaze,j==0?.62:.34); c=mix(c,t,m); al=max(al,m); } }
            float can=pf(vec2(x*5.,v*9.+uSeed),20.); float cm=smoothstep(.0,.10,v-(.86-(can-.4)*.55)); vec3 lf=mix(uA,uB,clamp(can*1.5-.2,0.,1.))*(amb*.7+key*pf(vec2(x*40.,v*40.),160.)*1.2); c=mix(c,mix(lf,uHaze,.30),cm); al=max(al,cm); }
          float gm=smoothstep(-px,px,s); float g=pf(vec2(x*6.,s*26.+uSeed),24.); vec3 gr=mix(uC,uD,clamp(g*1.4-.25,0.,1.))*(amb*.66+key*(face*.95+.12)*(.7+.5*g)); if(uKind<2.5||uKind>3.5){ c=mix(c,gr,gm); al=max(al,gm);} else { c=mix(c,gr,gm); al=max(al,gm); }
          for(int j=0;j<16;j++){ float fj=float(j)/15.; float sz=mix(.030,.085,fj)*uTree; float per=floor(4./(sz*1.15)); float cx=x*per/4.+h1(float(j))*7.; float id=mod(floor(cx),per); float a=h2(vec2(id,float(j)+20.)),b=h2(vec2(id,float(j)+60.));
            float yj=r-pow(fj,1.25)*(uBase*.95)-.006+(b-.5)*sz*.5; if(v>yj+sz*1.9||v<yj-sz*1.2) continue; float u=fract(cx)-.5-(a-.5)*.22; float pat=pn(vec2(id/per*12.,fj*5.+uSeed),12.); if(pat+a*.22<uDense) continue;
            float hh=sz*(.75+.75*b); float yr=(v-yj)/hh; bool con=uKind>5.5||(a>.72&&uKind<.5); float lf=ns(vec2(cx*13.,v*per*3.2)+float(j)*5.); float w=con?max(0.,.40*(1.05-yr*.72))*(.72+.42*fract(yr*3.2+lf*.35)):sqrt(max(0.,1.-pow(clamp((yr-.32)/.72,-1.,1.),2.)))*.47; w*=.90+.24*lf; float top=con?1.45:1.04; float m=smoothstep(w,w-.09,abs(u))*step(yr,top); if(yr<.32&&!con) m=max(m,smoothstep(.45,.36,abs(u))*step(-.6,yr));
            if(m<.02) continue; float l=clamp(.42+u*1.25*side+(yr-.25)*.42,0.,1.); l*=.55+.75*lf; l*=smoothstep(-.7,.5,yr); vec3 t=mix(uA,uB,clamp(l*1.15+(b-.5)*.35,0.,1.))*(amb*.62+key*l*1.45); t=mix(t,vec3(.93,.96,1.)*(amb*.85+key*l),uSnow*smoothstep(.35,.75,l+lf*.3)); t=mix(t,uHaze,.16*(1.-fj)); c=mix(c,t,m); al=max(al,m); }
        }
        float mist=smoothstep(uBase*.95,0.,v+(pf(vec2(x*3.,v*4.+3.),12.)-.5)*.16); c=mix(c,uHaze,clamp(uHz+mist*.62,0.,1.)); 
        o=vec4((film(c)+dith())*al,al); }`,
    tree: `float seg(vec2 p,vec2 a,vec2 b,out float t){ vec2 d=b-a; t=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*t); }
      void main(){ vec2 uv=gl_FragCoord.xy/uSize; vec2 p=vec2((uv.x-.5)*uSize.x/uSize.y,uv.y*1.04-.02); float side=sign(uDir.x); vec3 L=normalize(vec3(side*.62,.66,.46)),key=uSunC*(.6+.65*uSunI),amb=uAmb; vec4 c=vec4(0.); float k=uKind;
        float bend=(h1(1.)-.5)*.10*p.y*p.y; float bw=uTree; float fl=1.+1.9*exp(-p.y*22.); 
        float tw=bw*fl*(1.-p.y*(k>4.5&&k<5.5?.35:.62)); float tx=p.x-bend; float tm=smoothstep(tw,tw-.0055,abs(tx))*step(p.y,k>1.5&&k<2.5?.72:.80);
        float bk=fb(vec2(tx/bw*3.2,p.y*16.))*.7+.5*ns(vec2(tx/bw*9.,p.y*34.)); 
        if(tm>.01){ float nx=clamp(tx/tw,-1.,1.); float l=clamp(.36+nx*.62*side,0.,1.)*(.45+.95*bk); vec3 t=mix(uC,uD,bk)*(amb*.62+key*l*1.15); t=mix(t,uB*(amb*.5+key*l*.9),smoothstep(.58,.75,fb(p*19.+3.))*smoothstep(.55,.05,p.y)*.55); t*=smoothstep(1.02,.55,p.y+.1); if(k>1.5&&k<2.5) t+=vec3(1.6,.42,.06)*smoothstep(.70,.80,ns(vec2(tx/bw*5.,p.y*26.)))*.7; c=vec4(t*tm,tm); }
        /* branches */
        int nb=k>1.5&&k<2.5?15:9; for(int i=0;i<15;i++){ if(i>=nb||(k>.5&&k<1.5)) break; float f=float(i); float y0=mix(k>4.5&&k<5.5?.58:.30,.70,h1(f+3.)); float sd=mod(f,2.)*2.-1.; vec2 a=vec2((h1(1.)-.5)*.10*y0*y0,y0),b=a+vec2(sd*(.10+.22*h1(f+8.)),.06+.20*h1(f+12.)); if(k>1.5&&k<2.5) b=a+vec2(sd*(.08+.20*h1(f+8.)),.10+.20*h1(f+12.)); float t; vec2 q=p+(vec2(ns(p*22.+f),ns(p*22.+f+9.))-.5)*.022; float d=seg(q,a,b,t); float w=bw*.42*(1.-t*.82); float m=smoothstep(w,w-.005,d); if(m>.01){ float l=.35+.4*(p.y-a.y)*4.; vec3 tc=mix(uC,uD,bk)*(amb*.55+key*clamp(l,0.,1.)*.8); c=mix(c,vec4(tc,1.),m); } }
        /* leaves */
        if(k>.5&&k<1.5){ /* a tall drooping evergreen */
          for(int i=0;i<11;i++){ float f=float(i); float y0=.99-.078*f-.02*h1(f); float hh=.115+.010*f; float yr=(y0-p.y)/hh; if(yr<-.05||yr>1.35) continue; float wmax=(.035+.0275*f)*(1.+.12*(h1(f+5.)-.5)); float lf=ns(vec2(p.x*70.,p.y*40.)+f*7.),l2=ns(vec2(p.x*160.,p.y*120.)+f*3.); float w=wmax*pow(clamp(yr,0.,1.),.75); float low=1.+.30*(lf-.5)-.35*pow(abs(p.x-bend)/max(wmax,.01),2.)*0.; float m=smoothstep(w,w-.012,abs(p.x-bend)+(lf-.5)*.030)*smoothstep(low+.02,low-.10,yr+(l2-.5)*.22); if(m<.02) continue; float nx=(p.x-bend)/max(wmax,.001); float l=clamp(.42+nx*.55*side+(.55-yr)*.55,0.,1.)*(.45+.6*lf+.5*l2); l*=1.-.55*smoothstep(.0,.22,.18-yr); vec3 t=mix(uA,uB,clamp(l,0.,1.))*(amb*.55+key*l*1.25); float sn=uSnow*smoothstep(.42,.72,(1.-yr)*.7+l2*.5); t=mix(t,vec3(.95,.98,1.)*(amb*.85+key*clamp(l+.25,0.,1.)*.95),sn); c=mix(c,vec4(t,1.),m); }
        } else if(k<1.5||k>2.5){
          float bz=-9.; vec3 bn=vec3(0.); float bh=0.,bi=0.; float lf=fb(p*46.+uSeed),l2=ns(p*95.); 
          for(int i=0;i<30;i++){ float f=float(i); float a=h1(f+50.)*6.2832,rr=sqrt(h1(f+80.)); vec2 ct; float r; vec2 sc=vec2(1.);
            if(k>2.5&&k<3.5){ ct=vec2(cos(a)*rr*.40,.80+sin(a)*rr*.075); r=.075+.055*h1(f+110.); sc=vec2(1.,1.5); }
            else if(k>4.5){ if(i<20){ ct=vec2(cos(a)*rr*.30,.83+sin(a)*rr*.12); r=.06+.05*h1(f+110.);} else { float sd=mod(f,2.)*2.-1.; ct=vec2(sd*(.05+.13*h1(f+7.)),.40+.30*h1(f+9.)); r=.028+.03*h1(f+110.); sc=vec2(1.,1.5);} }
            else { ct=vec2(cos(a)*rr*.31,.71+sin(a)*rr*.20); r=.085+.065*h1(f+110.); }
            ct.x+=(h1(1.)-.5)*.05; vec2 e=(p-ct)*sc; float ed=length(e)*(1.+(.60-lf)*.80+(.5-l2)*.42); if(ed<r){ float z=sqrt(r*r-ed*ed)+(h1(f+140.)-.5)*.16; if(z>bz){ bz=z; bn=vec3(e,sqrt(r*r-ed*ed))/r; bh=ct.y; bi=h1(f+170.); } } }
          if(k>3.5&&k<4.5){ float str=ns(vec2(p.x*85.,p.y*3.+uSeed)),len=.16+.34*ns(vec2(p.x*24.,3.)); float roof=.60+.10*sqrt(max(0.,1.-pow(p.x/.40,2.))); if(abs(p.x)<.40&&p.y<roof+.06&&p.y>roof-len){ float m=smoothstep(.34,.62,str)*smoothstep(roof-len,roof-len+.08,p.y)*smoothstep(.40,.34,abs(p.x)); float l=clamp(.32+p.x*1.2*side,0.,1.)*(.4+.9*str); vec3 t=mix(uA,uB,l)*(amb*.6+key*l); c=mix(c,vec4(t,1.),m*.92); } }
          if(bz>-8.){ float l=clamp(dot(normalize(bn),L)*.62+.36,0.,1.); float grand=clamp(.5+(p.x*side)*.95+(p.y-(k>2.5&&k<3.5||k>4.5?.80:.70))*1.7,0.,1.); l*=.45+.75*grand; float l3=ns(p*170.),lv=.30+.75*lf+.50*l2*l2+.35*(l3-.5); lv*=.62+.38*smoothstep(.10,.65,bn.z); float hv=fract(bi*7.); vec3 t=mix(uA,mix(uB,uD,hv*.5),clamp(l*lv*1.05+(bi-.5)*.22,0.,1.))*(amb*.58+key*l*lv*1.22); t*=.62+.5*smoothstep(-.7,.5,bn.y); t+=uB*key*pow(clamp(grand,0.,1.),3.)*pow(1.-clamp(bn.z,0.,1.),2.)*.30*lf; t=mix(t,vec3(.95,.98,1.)*(amb*.8+key*l),uSnow*smoothstep(.55,.8,bn.y+lf*.4)); c=mix(c,vec4(t,1.),1.); }
        }
        c.rgb=mix(c.rgb,uHaze*c.a,uHz); c.a*=smoothstep(0.,.012,uv.x)*smoothstep(1.,.988,uv.x); o=vec4(film(c.rgb),1.)*c.a; }`,
    stone: `void main(){ vec2 uv=gl_FragCoord.xy/uSize; vec2 p=vec2(uv.x*2.-1.,uv.y*1.06-.02); float side=sign(uDir.x); vec3 key=uSunC*(.6+.65*uSunI); p.x-=(h1(2.)-.5)*.16*p.y; float n=fb(uv*vec2(4.,7.)+uSeed); float w=.90-.10*p.y-.30*pow(clamp(p.y,0.,1.),5.)+(n-.5)*.16+(h1(4.)-.5)*.10*sin(p.y*5.); float top=.96+(ns(vec2(uv.x*4.,uSeed))-.5)*.12-pow(abs(p.x),3.)*.12; float m=smoothstep(w,w-.05,abs(p.x))*smoothstep(top,top-.02,p.y); if(m<.01){ o=vec4(0.); return; }
        vec2 q=uv*vec2(5.,9.)+uSeed; float a=fb(q),b=fb(q+vec2(.10*side,.10)); float cr=smoothstep(.035,.0,abs(fb(uv*vec2(3.,4.)+uSeed+4.)-.5)); float nx=p.x/w; float l=clamp(.46+nx*.55*side+(a-b)*2.6,0.,1.); 
        float ch=0.; for(int i=0;i<4;i++){ float y0=.24+.17*float(i); float d=abs((p.y-y0)+abs(p.x)*.17); ch=max(ch,smoothstep(.022,.008,d)*smoothstep(.62,.48,abs(p.x))); }
        vec3 c=mix(uA,uB,a)*(uAmb*.62+key*l*1.15); c*=1.-.45*cr; c*=1.-.50*ch*(.6+.6*n); c+=key*uB*smoothstep(0.,.012,ch)*(1.-ch)*.05; c*=.55+.5*smoothstep(0.,.20,p.y); float ms=smoothstep(.50,.66,fb(uv*8.+9.)+smoothstep(.70,1.,p.y)*.34+smoothstep(.16,.0,p.y)*.3); vec3 mo=mix(uC,uD,fb(uv*30.))*(uAmb*.6+key*(l*.8+.15)); c=mix(c,mo,ms*.85); c=mix(c,vec3(.95,.98,1.)*(uAmb*.8+key*l),uSnow*smoothstep(top-.16,top-.05,p.y+(n-.5)*.14)); o=vec4(film(c),1.)*m; }`,
    soil: `float wv(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,per),b=mod(i+1.,per); return mix(mix(h2(a),h2(vec2(b.x,a.y)),f.x),mix(h2(vec2(a.x,b.y)),h2(b),f.x),f.y); }
      float wf(vec2 p,vec2 per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*wv(p,per); p*=2.; per*=2.; a*=.5; } return s; }
      vec4 peb(vec2 p,vec2 per,float th){ vec2 i=floor(p); vec4 r=vec4(9.,0.,0.,0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y),k=mod(g,per); float a=h2(k+5.); if(a<th) continue; vec2 c=g+.25+.5*h22(k); float R=.16+.26*h2(k+11.); vec2 e=(p-c)*vec2(1.,1.35); float an=atan(e.y,e.x); float d=length(e)/(R*(1.+.16*sin(an*3.+a*30.)+.07*sin(an*7.+a*9.))); if(d<r.x) r=vec4(d,e/R,a); } return r; }
      void main(){ vec2 uv=gl_FragCoord.xy/uSize; float side=sign(uDir.x); vec3 key=uSunC*(.55+.5*uSunI),lt=uAmb*.62+key*.55; vec3 c;
        if(uKind<.5){ float wr=wf(uv*4.,vec2(4.)); float st=wf(vec2(uv.x*3.,uv.y*22.+wr*5.),vec2(3.,22.)); float fi=wf(uv*48.,vec2(48.)); c=mix(uA,uB,clamp(st*1.3-.15,0.,1.))*(.70+.6*fi); c=mix(c,uB*1.15,smoothstep(.62,.72,wf(vec2(uv.x*4.,uv.y*9.+wr*3.),vec2(4.,9.)))*.35); float rt=abs(wf(vec2(uv.x*9.+wr*2.,uv.y*3.),vec2(9.,3.))-.5); c=mix(c,uA*.55,smoothstep(.016,.004,rt)*.7);
          for(int k=0;k<2;k++){ float s=k==0?19.:8.; vec4 e=peb(uv*s,vec2(s),k==0?.76:.80); float m=smoothstep(1.,.86,e.x); float sh=e.x<8.?smoothstep(1.5,.9,length(vec2(e.y,e.z+.25))):0.; c*=1.-.45*sh*(1.-m); if(m>.0){ float l=clamp(.45+(e.y*side*.5+e.z*.55),0.,1.); vec3 t=mix(uC,uB,.30)*mix(.42,1.02,l)*(.55+.9*wf(uv*40.,vec2(40.))); c=mix(c,t,m); } } }
        else { /* bare cliff rock: beds and blocks */ float wr=wf(uv*4.,vec2(4.)); vec2 q=vec2(uv.x*6.+wr*.9,uv.y*13.+wr*1.6); float row=floor(q.y); q.x+=h2(vec2(mod(row,13.),4.))*3.; float col=mod(floor(q.x),6.); vec2 f=fract(q); float a=h2(vec2(col,mod(row,13.))); float e=min(min(f.x,1.-f.x)*2.2,min(f.y,1.-f.y)); float ck=smoothstep(.0,.11,e+(wf(uv*32.,vec2(32.))-.5)*.10); float n=wf(uv*18.,vec2(18.)),n1=wf(uv*18.+vec2(.4*side,.4),vec2(18.)); float l=clamp(.45+(n-n1)*2.6+(f.y-.5)*.34+(a-.5)*.35,0.,1.); c=mix(uA,uB,a*.45+n*.6)*(.42+l*.95)*mix(.42,1.,ck); c=mix(c,uC*(.5+.6*l),smoothstep(.60,.72,wf(uv*vec2(7.,5.)+3.,vec2(7.,5.)))*.55); }
        o=vec4(film(c*lt*1.35),1.); }`,
  };
  const U = ['uSize', 'uSeed', 'uKind', 'uNight', 'uOver', 'uSunI', 'uHz', 'uBase', 'uAmp', 'uTree', 'uSnow', 'uDense', 'uTop', 'uMid', 'uLow', 'uSunC', 'uAmb', 'uHaze', 'uA', 'uB', 'uC', 'uD', 'uSun', 'uDir'];
  function prog(name) {
    if (PROG[name]) return PROG[name];
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + SRC[name])); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {}; for (const n of U) u[n] = gl.getUniformLocation(p, n);
    return (PROG[name] = { p, u });
  }
  B.draw = function (name, w, h, L, o) {
    w = Math.min(MAXW, Math.round(w)); h = Math.min(MAXH, Math.round(h));
    const P = prog(name), u = P.u, f = (n, v) => { if (u[n]) gl.uniform1f(u[n], v || 0); }, v3 = (n, v) => { if (u[n] && v) gl.uniform3f(u[n], v[0], v[1], v[2]); };
    gl.useProgram(P.p); gl.bindVertexArray(vao); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uSize, w, h); if (u.uSun) gl.uniform2f(u.uSun, L.sunX, L.sunY); if (u.uDir) gl.uniform2f(u.uDir, L.dir[0], L.dir[1]);
    f('uSeed', o.seed); f('uKind', o.kind); f('uNight', L.night); f('uOver', L.over); f('uSunI', L.sunI); f('uHz', o.hz); f('uBase', o.base); f('uAmp', o.amp); f('uTree', o.tree); f('uSnow', o.snow); f('uDense', o.dense);
    v3('uTop', L.top); v3('uMid', L.mid); v3('uLow', L.low); v3('uSunC', L.sun); v3('uAmb', L.amb); v3('uHaze', o.haze || L.haze); v3('uA', o.a); v3('uB', o.b); v3('uC', o.c); v3('uD', o.d);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = o.into && o.into.width === w && o.into.height === h ? o.into : document.createElement('canvas');
    if (c !== o.into) { c.width = w; c.height = h; }
    const g = c.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(cv, 0, MAXH - h, w, h, 0, 0, w, h); g.globalCompositeOperation = 'source-over';
    return c;
  };
  /* everything is checked once, small, before the game trusts it */
  B.start = function () {
    if (B.ok || B.tried) return B.ok;
    B.tried = true;
    try {
      cv = document.createElement('canvas'); cv.width = MAXW; cv.height = MAXH;
      gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true });
      if (!gl) return false;
      vao = gl.createVertexArray();
      for (const n in SRC) prog(n);
      cv.addEventListener('webglcontextlost', () => { B.ok = false; });
      B.ok = true;
    } catch (e) { console.warn('lr_bake', e && e.message); B.ok = false; }
    return B.ok;
  };
})();
