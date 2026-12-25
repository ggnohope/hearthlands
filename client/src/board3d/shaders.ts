/** GLSL for the 3D board: soft-shadowed painted solids, stylised water, evening sky, and the post effects. */

const HEAD = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(11.3,-7.1);a*=.5;}return s/.9375;}
`;

/** Sun shadow with a rotated disc of samples: PCF taps come from the quality setting. */
const SHADOW = `
uniform highp sampler2DShadow uSM;uniform mat4 uLVP;uniform float uSoft;
const vec2 PD[16]=vec2[16](vec2(-.94,-.40),vec2(.95,-.77),vec2(-.09,-.93),vec2(.34,.29),vec2(-.92,.46),vec2(-.82,-.88),vec2(-.38,.28),
  vec2(.97,.76),vec2(.44,-.97),vec2(.54,-.47),vec2(-.26,-.42),vec2(.79,.19),vec2(-.24,.99),vec2(-.81,.91),vec2(.2,.79),vec2(.14,-.14));
float shadow(vec3 P,vec3 N){
  vec4 q=uLVP*vec4(P+N*.012,1.);vec3 s=q.xyz*.5+.5;
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;
  float a=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));float r=0.;
  for(int i=0;i<TAPS;i++)r+=texture(uSM,vec3(s.xy+R*PD[i]*uSoft,s.z-.0006));
  return r/float(TAPS);}
`;

export const VS_SOLID = `${HEAD}
layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec4 aM;
uniform mat4 uVP,uModel;out vec3 vP,vN,vC;out vec4 vM;
void main(){vec4 w=uModel*vec4(aP,1.);vP=w.xyz;vN=mat3(uModel)*aN;vC=aC;vM=aM;gl_Position=uVP*w;}`;

export const VS_DEPTH = `${HEAD}layout(location=0)in vec3 aP;uniform mat4 uVP,uModel;void main(){gl_Position=uVP*uModel*vec4(aP,1.);}`;
export const FS_DEPTH = `${HEAD}void main(){}`;

/** Normals and view depth, for the ambient occlusion and the depth of field. */
export const FS_GBUF = `${HEAD}in vec3 vP,vN;uniform vec3 uCam,uFwd;out vec4 o;void main(){o=vec4(normalize(vN),dot(vP-uCam,uFwd));}`;

/** One triangle over the whole target. */
export const VS_FULL = `${HEAD}out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

export const FS_AO = `${HEAD}
in vec2 uv;uniform sampler2D uG;uniform mat4 uVP;uniform vec3 uCam,uFwd,uRt,uUp;uniform vec2 uTan,uShift;uniform float uRad;out vec4 o;
vec3 pos(vec2 u,float d){vec2 n=(u*2.-1.+uShift)*uTan;return uCam+(uFwd+uRt*n.x+uUp*n.y)*d;}
void main(){
  vec4 g=texture(uG,uv);if(g.w<=0.){o=vec4(1);return;}
  vec3 P=pos(uv,g.w),N=g.xyz;float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;float occ=0.;
  vec3 t=normalize(abs(N.y)<.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))),b=cross(N,t);
  for(int i=0;i<AOS;i++){
    float f=(float(i)+.5)/float(AOS),r=uRad*mix(.12,1.,f*f),an=a0+float(i)*2.399963,z=1.-f*.95,s=sqrt(1.-z*z);
    vec3 d=(t*cos(an)+b*sin(an))*s+N*z*.9,q=P+N*.01+d*r;
    vec4 c=uVP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;float dq=dot(q-uCam,uFwd),ds=texture(uG,u).w;
    if(ds>0.&&ds<dq-.006)occ+=smoothstep(0.,1.,uRad/abs(g.w-ds+1e-4));}
  o=vec4(clamp(1.-occ/float(AOS)*1.35,0.,1.));}`;

/** Blur that stops at edges. */
export const FS_AOBLUR = `${HEAD}
in vec2 uv;uniform sampler2D uA,uG;uniform vec2 uDir;out vec4 o;
void main(){vec4 g0=texture(uG,uv);float s=0.,w=0.;
  for(int i=-4;i<=4;i++){vec2 u=uv+uDir*float(i);vec4 g=texture(uG,u);
    float k=exp(-float(i*i)*.1)*exp(-abs(g.w-g0.w)*22.)*max(0.,dot(g.xyz,g0.xyz));s+=texture(uA,u).r*k;w+=k;}
  o=vec4(w>0.?s/w:texture(uA,uv).r);}`;

/**
 * Painted toys: wrapped diffuse, a clear coat, rim light. uHot lights: w > 0 tints a disc on the ground (a tile
 * that just paid out), w < 0 is a small lamp above the ground (windows and the camp fire on the title screen).
 */
export const FS_SOLID = `${HEAD}
in vec3 vP,vN,vC;in vec4 vM;
uniform vec3 uCam,uSun,uSunC,uSky,uGnd,uFogC,uTintC;uniform float uFog,uTint,uGlow,uAlpha,uEm;uniform sampler2D uAO;uniform vec2 uRes;
uniform vec4 uHot[24];uniform int uHotN;out vec4 o;${NOISE}${SHADOW}
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-vP),L=uSun,base=pow(vC,vec3(2.2)),alb=base;
  alb*=.86+.28*(fbm(vP.xz*5.+vP.y*4.)*.6+fbm(vP.xz*21.+vP.y*17.)*.4);
  float ao=texture(uAO,gl_FragCoord.xy/uRes).r,sh=shadow(vP,N),nl=dot(N,L),w=vM.z,df=clamp((nl+w)/(1.+w),0.,1.);
  vec3 amb=mix(uGnd,uSky,N.y*.5+.5)*mix(vec3(ao),vec3(ao*ao*.55+.45*ao,ao*.92,ao),.35);
  vec3 c=alb*(uSunC*df*sh+amb)+alb*uSunC*w*.35*pow(max(dot(-V,L),0.),2.)*sh;
  vec3 H=normalize(L+V);float a=vM.x*vM.x,a2=a*a,nh=max(dot(N,H),0.),dd=nh*nh*(a2-1.)+1.,D=a2/(3.1416*dd*dd),F=.04+.96*pow(1.-max(dot(V,H),0.),5.);
  c+=uSunC*sh*max(nl,0.)*D*F*.25*(.35+vM.w);
  float fr=pow(1.-max(dot(N,V),0.),4.);vec3 R=reflect(-V,N),env=mix(uGnd,uSky*1.25,smoothstep(-.2,.7,R.y));
  c+=env*(fr*.32+vM.w*.05)*(.3+vM.w)*ao;
  c+=base*vM.y*uEm*mix(vec3(1.),vec3(1.25,.74,.42),step(3.3,uEm));
  for(int i=0;i<uHotN;i++){vec4 h=uHot[i];
    if(h.w>0.){float g=smoothstep(h.z,h.z*.55,distance(vP.xz,h.xy));c+=alb*vec3(1.6,1.05,.35)*g*h.w;}
    else{vec3 q=vec3(h.x,.16,h.y)-vP;float d=length(q),g=1./(1.+22.*d*d)*smoothstep(h.z,h.z*.3,d);
      c+=alb*vec3(2.6,1.25,.38)*g*(.35+.65*max(dot(N,q/d),0.))*ao*-h.w;}}
  c=mix(c,uTintC*(dot(c,vec3(.35))+.25),uTint);c+=uTintC*uGlow*(.25+fr);
  c=mix(c,uFogC,1.-exp(-max(length(vP-uCam)-uFog,0.)*.035));o=vec4(c*uAlpha,uAlpha);}`;

export const VS_WATER = `${HEAD}layout(location=0)in vec2 aP;uniform mat4 uVP;uniform float uY;uniform vec2 uCtr;out vec3 vP;
void main(){vP=vec3(aP.x+uCtr.x,uY,aP.y+uCtr.y);gl_Position=uVP*vec4(vP,1.);}`;

/**
 * Open sea fills most of the picture, so this shader decides the frame rate. The waves give height and slope in one go
 * (slopes finer than about .03 fade out, or the light would sparkle), and foam is worked out only near a shore.
 * uSDF: r = distance to the shore, g = distance to the edge of the board (for the faint sea grid of island maps).
 */
export const FS_WATER = `${HEAD}
in vec3 vP;uniform vec3 uCam,uSun,uSunC,uSky,uFogC,uDeep,uMid,uShal;uniform sampler2D uSDF;uniform vec4 uBox;uniform float uT,uFog,uGrid;out vec4 o;${NOISE}${SHADOW}
vec3 vnd(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);float a=h21(i),b=h21(i+vec2(1,0))-a,c=h21(i+vec2(0,1))-a,k=h21(i+vec2(1,1))-a-b-c;
  return vec3(a+b*u.x+c*u.y+k*u.x*u.y,6.*f*(1.-f)*vec2(b+k*u.y,c+k*u.x));}
vec3 fbmd(vec2 p,float q){vec3 s=vec3(0);float a=.5;for(int i=0;i<4;i++){float r=q*.03;s+=a*vnd(p)*vec3(1.,vec2(q/sqrt(1.+r*r*1.1)));p=p*2.03+vec2(11.3,-7.1);q*=2.03;a*=.5;}return s/.9375;}
vec3 wave(vec2 p){float t=uT;return fbmd(p*1.25+vec2(t*.10,t*.05),1.25)*.62+fbmd(p*2.9+vec2(-t*.12,t*.09),2.9)*.26+fbmd(p*7.+vec2(t*.2,-t*.16),7.)*.10;}
float hexLine(vec2 p){vec2 s=vec2(1.7320508,3.),a=mod(p+s*.5,s)-s*.5,b=mod(p,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b;
  g=abs(g);return .8660254-max(g.x,dot(g,vec2(.5,.8660254)));}
void main(){
  vec2 p=vP.xz,u=(p-uBox.xy)/uBox.zw;bool in0=u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.;vec2 sd=in0?texture(uSDF,u).rg:vec2(4.);float d=min(sd.r,4.);
  vec3 wv=wave(p);float h=wv.x,dist=length(vP-uCam);
  float am=.20*smoothstep(60.,8.,dist)*mix(.45,1.,smoothstep(0.,.8,d));
  vec3 N=normalize(vec3(-wv.y*am,1.,-wv.z*am)),V=normalize(uCam-vP);float sh=shadow(vP,vec3(0,1,0));
  float dn=d<3.2?d+(fbm(p*2.2)-.5)*.35:d;
  vec3 c=mix(uDeep,uMid,smoothstep(2.6,.35,dn));c=mix(c,uShal,smoothstep(.75,.05,dn)*.92);c=mix(c,vec3(.93,.83,.60),smoothstep(.17,.02,d)*.62);
  c*=.80+.42*h;if(dn<1.1){float ca=pow(1.-abs(fbm(p*5.+uT*.15)*2.-1.),7.);c+=vec3(.55,.75,.62)*ca*.34*smoothstep(1.1,.15,dn);}
  vec3 lit=c*(uSunC*(.36+.64*max(dot(N,uSun),0.))*mix(.42,1.,sh)*.62+uSky*.50);
  float f=pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);
  lit=mix(lit,mix(uSky*1.05,vec3(1.25,1.12,.92),pow(max(R.y<0.?0.:1.-R.y,0.),3.)),.04+.62*f);
  vec3 H=normalize(uSun+V);float gv=1.-smoothstep(.80,.93,V.y);lit+=uSunC*pow(max(dot(N,H),0.),420.)*2.6*sh*gv;
  vec2 ce=floor(p*46.);float s2=pow(max(dot(normalize(N+vec3((h21(ce)-.5)*.13,0.,(h21(ce+7.)-.5)*.13)),H),0.),900.);lit+=uSunC*s2*3.*sh*gv;
  if(d<.5){float nz=fbm(p*6.+uT*.12),edge=smoothstep(.075+.055*nz,.015,d),b=0.;
  for(int k=1;k<=3;k++){float q=float(k),r=.12*q+.05*sin(uT*.7+q*1.7)+.05*(fbm(p*2.5+q*9.)-.5),wd=.020/q+.006;
    b+=smoothstep(wd,wd*.3,abs(d-r))*smoothstep(.40,.62,fbm(p*3.4+q*5.3))*(1.05-.28*q);}
  lit=mix(lit,vec3(1.,.985,.94)*(uSunC*.5*mix(.5,1.,sh)+uSky*.46),clamp(edge+b,0.,1.)*.92);}
  if(d>.9){float st=smoothstep(.70,.78,fbm(vec2(p.x*.85+p.y*.25,p.y*4.6-p.x*.4)+uT*.05))*smoothstep(.9,1.7,d);lit+=vec3(.75,.95,.92)*st*.10*sh;}
  if(uGrid>0.&&in0)lit+=vec3(.62,.86,.86)*smoothstep(.028,.010,hexLine(p))*uGrid*smoothstep(.04,-.02,sd.g)*smoothstep(.10,.30,d);
  lit*=mix(.80,1.,smoothstep(0.,.32,d));lit=mix(lit,uFogC,1.-exp(-max(dist-uFog,0.)*.035));o=vec4(lit,1.);}`;

/** Evening sky for the title screen: horizon, clouds, sun glow and a few stars. */
export const FS_SKY = `${HEAD}
in vec2 uv;uniform vec3 uFwd,uRt,uUp,uSun,uH,uMd,uZ,uGl;uniform vec2 uTan,uShift;uniform float uT;out vec4 o;${NOISE}
void main(){
  vec2 n=(uv*2.-1.+uShift)*uTan;vec3 d=normalize(uFwd+uRt*n.x+uUp*n.y);float y=max(d.y,0.);
  vec3 c=mix(uH,uMd,smoothstep(0.,.052,y));c=mix(c,uZ,smoothstep(.022,.135,y));
  float s=max(dot(normalize(uSun.xz),normalize(d.xz)),0.);c+=uGl*pow(s,10.)*exp(-y*15.)*.9+uGl*pow(s,120.)*exp(-y*16.)*1.1;
  float az=atan(d.x,-d.z),cl=fbm(vec2(az*5.+uT*.01,y*34.+az*1.2)),c2=fbm(vec2(az*11.-3.,y*70.));
  float m=smoothstep(.50,.74,cl*.78+c2*.22)*smoothstep(.008,.04,y)*smoothstep(.19,.05,y);
  c=mix(c,mix(uH*1.25+uGl*.25*s,uMd*1.18,smoothstep(.02,.2,y)),m*.62);
  vec2 q=vec2(az*150.,y*150.),i=floor(q);float r=h21(i);vec2 f=fract(q)-.5-(vec2(h21(i+3.),h21(i+9.))-.5)*.6;
  c+=vec3(1.,.95,.82)*step(.965,r)*smoothstep(.16,.02,length(f))*smoothstep(.055,.12,y)*(.4+.9*fract(r*57.));o=vec4(c,1.);}`;

/** Flat pictures in the world: token faces, harbour signs, markers, smoke. uLit = 0 takes the sun and its shadow. */
export const VS_DECAL = `${HEAD}layout(location=0)in vec3 aP;layout(location=1)in vec2 aU;uniform mat4 uVP,uModel;out vec2 vU;out vec3 vP;
void main(){vec4 w=uModel*vec4(aP,1.);vP=w.xyz;vU=aU;gl_Position=uVP*w;}`;
export const FS_DECAL = `${HEAD}
in vec2 vU;in vec3 vP;uniform sampler2D uTex;uniform float uLit,uOp;uniform vec3 uSunC,uSky;out vec4 o;${SHADOW}
void main(){vec4 t=texture(uTex,vU);float a=t.a*uOp;if(a<.004)discard;vec3 c=pow(t.rgb/max(t.a,.001),vec3(2.2));
  c=uLit>0.?c*uLit:c*(uSunC*.80*shadow(vP,vec3(0,1,0))+uSky*.85);o=vec4(c*a,a);}`;

export const FS_DOWN = `${HEAD}
in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;uniform float uTh;out vec4 o;
void main(){vec4 s=vec4(0);for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++){vec4 c=texture(uA,uv+(vec2(x,y)-.5)*uPx);
  if(uTh>0.)c*=smoothstep(uTh,uTh*2.2,max(c.r,max(c.g,c.b)));s+=min(c,vec4(8.));}o=s/16.;}`;
export const FS_UP = `${HEAD}
in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;out vec4 o;
void main(){vec4 s=vec4(0);float w=0.;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){float k=exp(-float(x*x+y*y)*.35);s+=texture(uA,uv+vec2(x,y)*uPx)*k;w+=k;}o=s/w;}`;

/**
 * Bloom, tilt-shift blur, tone map and vignette. uSpot dims everything but a few discs (what a lesson points at).
 * uKeep = 1 keeps the picture's alpha, for sprites and the dice tray.
 */
export const FS_COMP = `${HEAD}
in vec2 uv;uniform sampler2D uA,uB1,uB2,uB3,uG;uniform vec2 uPx;uniform float uBloom,uDof,uFocus,uExp,uVig,uKeep,uSat,uDim;
uniform vec3 uSpot[16];uniform int uSpotN;out vec4 o;
vec3 neutral(vec3 c){float s=.8-.04,d=.15,x=min(c.r,min(c.g,c.b)),of=x<.08?x-6.25*x*x:.04;c-=of;float p=max(c.r,max(c.g,c.b));if(p<s)return c;
  float q=1.-s,np=1.-q*q/(p+q-s);c*=np/p;return mix(c,vec3(np),1.-1./(d*(p-np)+1.));}
float coc(float z){if(z<=0.)z=uFocus*1.25;return clamp((abs(z-uFocus)-uFocus*.16)/uFocus*1.6,0.,1.);}
void main(){
  vec4 src=texture(uA,uv);vec3 c=src.rgb;float al=src.a;
  if(uDof>0.){float r=coc(texture(uG,uv).w)*uDof;if(r>.4){vec3 s=c;float w=1.;int n=r<3.?12:DOFS;
    for(int i=0;i<n;i++){float f=sqrt((float(i)+.5)/float(n)),a=float(i)*2.399963;vec2 u=uv+vec2(cos(a),sin(a))*f*r*uPx;
      float k=.15+coc(texture(uG,u).w);s+=texture(uA,u).rgb*k;w+=k;}c=s/w;}}
  c+=(texture(uB1,uv).rgb*.5+texture(uB2,uv).rgb*.3+texture(uB3,uv).rgb*.3)*uBloom;c*=uExp;
  if(uDim>0.){float k=1.;for(int i=0;i<uSpotN;i++)k=min(k,smoothstep(uSpot[i].z*.8,uSpot[i].z*1.5,distance(gl_FragCoord.xy,uSpot[i].xy)));c*=1.-uDim*k;}
  float l=dot(c,vec3(.2126,.7152,.0722));c=neutral(max(mix(vec3(l),c,uSat),0.));c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.22);
  vec2 q=uv-.5;c*=1.-uVig*dot(q,q)*1.6;o=uKeep>.5?vec4(c*al,al):vec4(c,1.);}`;

/** Smooths stair-stepped edges (a small FXAA). */
export const FS_AA = `${HEAD}
in vec2 uv;uniform sampler2D uA;uniform vec2 uPx;out vec4 o;float lm(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec3 m=texture(uA,uv).rgb;float M=lm(m),a=lm(texture(uA,uv+vec2(-1,-1)*uPx).rgb),b=lm(texture(uA,uv+vec2(1,-1)*uPx).rgb),
    c=lm(texture(uA,uv+vec2(-1,1)*uPx).rgb),d=lm(texture(uA,uv+vec2(1,1)*uPx).rgb);
  float lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.09)){o=vec4(m,1);return;}
  vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=max((a+b+c+d)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-8.,8.)*uPx;
  vec3 A=.5*(texture(uA,uv+g*(1./3.-.5)).rgb+texture(uA,uv+g*(2./3.-.5)).rgb),B=A*.5+.25*(texture(uA,uv-g*.5).rgb+texture(uA,uv+g*.5).rgb);
  float L=lm(B);o=vec4(L<lo||L>hi?A:B,1);}`;

export const FS_COPY = `${HEAD}in vec2 uv;uniform sampler2D uA;uniform float uOp;out vec4 o;void main(){o=texture(uA,uv)*uOp;}`;
