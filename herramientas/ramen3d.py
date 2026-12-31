"""Plato de ramen que se arma, para img/ramen3d. No forma parte de la web.

  pip install bpy==5.2.6 numpy          (Python 3.13)
  python ramen3d.py p=1 res=560         una imagen de prueba del plato completo
  mkdir f; python ramen3d.py res=720 spp=24 n=80 part=0/1 out=f     las 80 imágenes

Después se recortan y se guardan como WebP 000.webp a 079.webp.
"""
import bpy, bmesh, sys, math, os, time
import numpy as np
from mathutils import Vector, Euler
A=dict(a.split('=') for a in sys.argv[1:])
RES=int(A.get('res',640)); SPP=int(A.get('spp',48)); PS=[float(x) for x in A.get('p','1').split(',')]
OUT=A.get('out','t'); PART=A.get('part'); NF=int(A.get('n',0))
rng=np.random.default_rng(12)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; C=S.collection
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.03
S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'
S.cycles.max_bounces=7; S.cycles.transmission_bounces=5; S.cycles.diffuse_bounces=3; S.cycles.glossy_bounces=3
S.cycles.caustics_reflective=False; S.cycles.caustics_refractive=False; S.cycles.sample_clamp_indirect=4
S.render.film_transparent=True; S.render.use_persistent_data=True
S.render.resolution_x=RES; S.render.resolution_y=int(RES*1.25)
S.view_settings.view_transform='Khronos PBR Neutral'; S.view_settings.exposure=float(A.get('ev',-.1))
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'

def mat(name,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m,b,m.node_tree
def col(r,g,b): return (r,g,b,1)
def noise(nt,scale,detail=4,coord='Object',rough=.55):
    t=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough
    nt.links.new(t.outputs[coord],n.inputs['Vector']); return n
def ramp(nt,fac,stops):
    r=nt.nodes.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for x,(p,c) in zip(e,stops): x.position=p; x.color=c
    nt.links.new(fac,r.inputs['Fac']); return r
def bump(nt,b,fac,strength,dist=.01):
    n=nt.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value=strength; n.inputs['Distance'].default_value=dist
    nt.links.new(fac,n.inputs['Height']); nt.links.new(n.outputs['Normal'],b.inputs['Normal'])
def mesh(name,v,f,m,smooth=True,coll=True):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    for x in (m if isinstance(m,list) else [m]): me.materials.append(x)
    o=bpy.data.objects.new(name,me)
    if coll: C.objects.link(o)
    return o
root=bpy.data.objects.new('plato',None); C.objects.link(root)

# ---------- bol
def spline(ps,n):
    from numpy import interp
    ps=np.array(ps,float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(ps,axis=0).T))]
    # catmull
    out=[]
    for t in np.linspace(0,d[-1],n):
        i=min(np.searchsorted(d,t,side='right')-1,len(ps)-2); u=(t-d[i])/(d[i+1]-d[i])
        p0,p1,p2,p3=ps[max(i-1,0)],ps[i],ps[i+1],ps[min(i+2,len(ps)-1)]
        out.append(.5*((2*p1)+(-p0+p2)*u+(2*p0-5*p1+4*p2-p3)*u*u+(-p0+3*p1-3*p2+p3)*u**3))
    return np.array(out)
ext=[[0,-.70],[.40,-.70],[.43,-.685],[.43,-.60],[.47,-.575],[.70,-.46],[.89,-.24],[.985,.02],[1.02,.20]]
inn=[[1.02,.20],[1.012,.222],[.995,.226],[.975,.21],[.935,.02],[.835,-.24],[.65,-.43],[.40,-.53],[0,-.55]]
E=spline(ext,60); I=spline(inn,60)
def lathe(P,seg=160,flip=False):
    v=[];f=[]
    for r,z in P:
        for k in range(seg):
            a=2*math.pi*k/seg; w=1+.0025*math.sin(3*a+z*4)
            v.append((max(r,1e-4)*w*math.cos(a),max(r,1e-4)*w*math.sin(a),z))
    for i in range(len(P)-1):
        for k in range(seg):
            a,b=i*seg+k,i*seg+(k+1)%seg; f.append((a,b,b+seg,a+seg))
    return v,f
mR,b,nt=mat('rojo',Roughness=.13,Coat_Weight=.6,Coat_Roughness=.04)
n=noise(nt,3.2,8); g=nt.nodes.new('ShaderNodeSeparateXYZ'); tc=nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'],g.inputs[0])
base=ramp(nt,n.outputs['Fac'],[(.3,col(.20,.008,.014)),(.55,col(.36,.018,.03)),(.75,col(.46,.035,.045))])
rz=ramp(nt,g.outputs['Z'],[(0,col(0,0,0)),(.165,col(0,0,0)),(.215,col(1,1,1))])
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'
nt.links.new(rz.outputs['Color'],mx.inputs[0]); nt.links.new(base.outputs['Color'],mx.inputs[6]); mx.inputs[7].default_value=col(.16,.055,.025)
nt.links.new(mx.outputs[2],b.inputs['Base Color']); bump(nt,b,noise(nt,9,3).outputs['Fac'],.12)
mI,b,nt=mat('crema',Roughness=.16,Coat_Weight=.5,Coat_Roughness=.05)
n=noise(nt,70,2); sp=ramp(nt,n.outputs['Fac'],[(.27,col(.22,.10,.04)),(.31,col(.80,.69,.53)),(1,col(.86,.77,.62))]); nt.links.new(sp.outputs['Color'],b.inputs['Base Color'])
bol=[mesh('ext',*lathe(E),mR),mesh('int',*lathe(I),mI)]
for o in bol: o.parent=root

# ---------- caldo
NIV=-.02
def rint(z):
    P=I[::-1]; return float(np.interp(z,P[:,1],P[:,0]))
seg,an=180,40; v=[(0,0,0)];f=[]
for i in range(1,an+1):
    r=(i/an)**.8; z=.012*max(0,(r-.96)/.04)**2
    for k in range(seg): a=2*math.pi*k/seg; v.append((r*math.cos(a),r*math.sin(a),z))
for k in range(seg): f.append((0,1+k,1+(k+1)%seg))
for i in range(an-1):
    for k in range(seg): a=1+i*seg+k;b_=1+i*seg+(k+1)%seg; f.append((a,a+seg,b_+seg,b_))
mC,b,nt=mat('caldo',Roughness=.07,Subsurface_Weight=.35,Subsurface_Scale=.08,Coat_Weight=.5,Coat_Roughness=.02,IOR=1.38)
b.inputs['Subsurface Radius'].default_value=(1,.35,.1)
n=noise(nt,2.6,7,rough=.62); n.inputs['Distortion'].default_value=1.2
cr=ramp(nt,n.outputs['Fac'],[(.30,col(.27,.055,.008)),(.47,col(.46,.13,.02)),(.60,col(.58,.215,.045)),(.72,col(.68,.32,.095))]); nt.links.new(cr.outputs['Color'],b.inputs['Base Color'])
bump(nt,b,noise(nt,7,2).outputs['Fac'],.06,.02)
caldo=mesh('caldo',v,f,mC); caldo.parent=root
# gotas de aceite
mO,b,nt=mat('aceite',Base_Color=col(.86,.30,.04),Roughness=.03,Subsurface_Weight=.3,Subsurface_Scale=.02,Coat_Weight=1.0,Coat_Roughness=.01,Alpha=.62)
import itertools
def lente(name,m,seg=28):
    v=[(0,0,1)];f=[];R=8
    for i in range(1,R+1):
        q=i/R*math.pi/2
        for k in range(seg): a=2*math.pi*k/seg; v.append((math.sin(q)*math.cos(a),math.sin(q)*math.sin(a),math.cos(q)))
    for k in range(seg): f.append((0,1+k,1+(k+1)%seg))
    for i in range(R-1):
        for k in range(seg): a=1+i*seg+k;c=1+i*seg+(k+1)%seg; f.append((a,a+seg,c+seg,c))
    return mesh(name,v,f,m,coll=False).data
L=lente('gota',mO); gotas=[];pts=[]
while len(pts)<230:
    r=.93*math.sqrt(rng.uniform(.18,1)); a=rng.uniform(0,6.283); s=.006+.036*rng.random()**3.2
    x,y=r*math.cos(a),r*math.sin(a)
    if r+s>.915 or any(math.hypot(x-q[0],y-q[1])<s+q[2]+.002 for q in pts): continue
    pts.append((x,y,s)); o=bpy.data.objects.new('g',L); C.objects.link(o); o.parent=root; o.location=(x,y,NIV-.0005); o.scale=(s,s*rng.uniform(.9,1.1),min(s*.16,.004)); o.rotation_euler[2]=a; gotas.append(o)

# ---------- fideos: se apilan de verdad sobre un mapa de alturas
G=.008; NX=int(2/G)+1; gx=np.linspace(-1,1,NX); XX,YY=np.meshgrid(gx,gx,indexing='ij'); RR=np.hypot(XX,YY)
Hm=NIV-.20+.13*np.clip(1-(RR/.80)**2,-1,1)
RF=.0185
def smooth(a,s):
    k=int(3*s); w=np.exp(-.5*(np.arange(-k,k+1)/s)**2); w/=w.sum(); return np.convolve(np.pad(a,k,mode='edge'),w,'valid')
def idx(x): return np.clip(((x+1)/G).round().astype(int),0,NX-1)
off=[(i,j) for i in range(-2,3) for j in range(-2,3) if i*i+j*j<=5]
def asentar(x,y,ends=True,tope=None):
    z=np.full(len(x),-9.)
    for i,j in off:
        z=np.maximum(z,Hm[np.clip(idx(x)+i,0,NX-1),np.clip(idx(y)+j,0,NX-1)]+math.sqrt(max(RF**2-(i*i+j*j)*G*G,0)))
    q=z.copy()
    for _ in range(3): q=np.maximum(z-.004,smooth(q,3))
    if ends:
        n=len(x); t=np.minimum(np.arange(n),np.arange(n)[::-1])/14.; q=q-.035*np.clip(1-t,0,1)**1.5
    if tope is not None and (q-tope).max()>0: return None
    for i,j in off:
        a,b=np.clip(idx(x)+i,0,NX-1),np.clip(idx(y)+j,0,NX-1); np.maximum.at(Hm,(a,b),q+math.sqrt(max(RF**2-(i*i+j*j)*G*G,0)))
    return q
mF,b,nt=mat('fideo',Roughness=.24,Subsurface_Weight=.55,Subsurface_Scale=.035,Coat_Weight=.55,Coat_Roughness=.08,IOR=1.42)
b.inputs['Subsurface Radius'].default_value=(1,.62,.25)
n=noise(nt,4,4); cr=ramp(nt,n.outputs['Fac'],[(.3,col(.88,.47,.10)),(.6,col(.95,.62,.19)),(.8,col(.97,.71,.28))]); nt.links.new(cr.outputs['Color'],b.inputs['Base Color']); bump(nt,b,noise(nt,45,2).outputs['Fac'],.08,.004)
NG=6; madejas=[]
hay=0
for g_ in range(NG):
    cu=bpy.data.curves.new('m','CURVE'); cu.dimensions='3D'; cu.bevel_depth=RF; cu.bevel_resolution=4; cu.use_fill_caps=True
    for bd in range(9):
        ang=rng.uniform(0,6.283); cx,cy=rng.normal(0,.13,2); aa=rng.uniform(.30,.62); bb=rng.uniform(.16,.44); t0=rng.uniform(0,6.283); T=rng.uniform(3.2,6.4)
        fase=rng.uniform(0,6.283); nst=rng.integers(7,12); lam=rng.uniform(.118,.155); f1,f2=rng.uniform(0,6.28,2)
        order=rng.permutation(nst)
        for s_ in order:
            t=np.linspace(0,T,int(T*42))+t0
            o_=(s_-nst/2)*RF*2.12+rng.normal(0,.006)
            ea=aa+o_+.05*np.sin(t*1.7+f1)+.012*np.sin(t*2.3+s_); eb=bb+o_+.05*np.cos(t*1.3+f2)+.012*np.cos(t*2.9+s_*2)
            x=ea*np.cos(t); y=eb*np.sin(t)
            dx,dy=np.gradient(x),np.gradient(y); L_=np.hypot(dx,dy); sl=np.cumsum(L_)
            w=.0112*np.sin(sl/lam*6.283+fase+s_*.22); x,y=x-dy/L_*w,y+dx/L_*w
            X=cx+x*math.cos(ang)-y*math.sin(ang); Y=cy+x*math.sin(ang)+y*math.cos(ang)
            r=np.hypot(X,Y); k=np.where(r>.62,(.62+.16*np.tanh((r-.62)/.16))/np.maximum(r,1e-6),1); X*=k;Y*=k
            Z=asentar(X,Y,True,NIV-.10+.05*g_+(.02+.04*g_/5)+.10*np.clip(1-(np.hypot(X,Y)/.75)**2,0,1))
            if Z is None: continue
            hay+=1; Z=Z+.004*np.sin(sl/lam*6.283+fase+1)
            sp=cu.splines.new('POLY'); sp.points.add(len(X)-1); sp.points.foreach_set('co',np.c_[X,Y,Z,np.ones(len(X))].ravel()); sp.use_smooth=True
    cu.materials.append(mF); o=bpy.data.objects.new('madeja',cu); C.objects.link(o); o.parent=root; madejas.append(o)
def altura(x,y,r):
    m=np.hypot(XX-x,YY-y)<r; return max(np.percentile(Hm[m],88),NIV)
print('alto fideos',Hm.max(),'hebras',hay)

# ---------- huevo
def huevo(seed):
    r=np.random.default_rng(seed); seg=96; v=[];f=[];att=[]
    def bor(a): c=math.cos(a); return .285*c, .215*math.sin(a)*(1-.11*c)
    ph=r.uniform(0,6.28,4); an=44
    v.append((0,0,.0)); att.append(1)
    yr=.60
    for i in range(1,an+1):
        q=i/an
        for k in range(seg):
            a=2*math.pi*k/seg; X,Y=bor(a)
            irr=1+.035*math.sin(2*a+ph[0])+.025*math.sin(3*a+ph[1])+.012*math.sin(7*a+ph[2])
            cx=-.02
            qy=math.hypot((X*q-cx)/.168,(Y*q)/.150)/irr
            m=min(max((1.0-qy)/.05+.5,0),1); m=m*m*(3-2*m)
            z=.010*m*math.sqrt(max(1-min(qy,1)**2,0))-.003*math.exp(-((qy-1)/.05)**2)-.018*max(0,(q-.93)/.07)**2.2
            v.append((X*q,Y*q,z)); att.append(m)
    for k in range(seg): f.append((0,1+k,1+(k+1)%seg))
    for i in range(an-1):
        for k in range(seg): a=1+i*seg+k;c=1+i*seg+(k+1)%seg; f.append((a,a+seg,c+seg,c))
    base=1+(an-1)*seg; R=22; prev=base
    for j in range(1,R+1):
        q=j/R*math.pi/2; st=len(v)
        for k in range(seg):
            a=2*math.pi*k/seg; X,Y=bor(a); v.append((X*math.cos(q)*1.0,Y*math.cos(q),-.018-.195*math.sin(q))); att.append(0)
        for k in range(seg): a,c=prev+k,prev+(k+1)%seg; f.append((a,st+k,st+(k+1)%seg,c))
        prev=st
    o=mesh('huevo',v,f,mE); at=o.data.attributes.new('yema','FLOAT','POINT'); at.data.foreach_set('value',att); o.parent=root; return o
mE,b,nt=mat('huevo',Subsurface_Weight=.6,Subsurface_Scale=.05,Coat_Weight=.35,Coat_Roughness=.12)
at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='yema'
n=noise(nt,9,6); ye=ramp(nt,n.outputs['Fac'],[(.3,col(.72,.13,.004)),(.5,col(.88,.27,.012)),(.75,col(.95,.45,.05))])
n2=noise(nt,5,4); cl=ramp(nt,n2.outputs['Fac'],[(.3,col(.84,.76,.62)),(.7,col(.90,.85,.75))])
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(at.outputs['Fac'],mx.inputs[0]); nt.links.new(cl.outputs['Color'],mx.inputs[6]); nt.links.new(ye.outputs['Color'],mx.inputs[7]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
rr=ramp(nt,at.outputs['Fac'],[(0,col(.30,.30,.30)),(1,col(.14,.14,.14))]); nt.links.new(rr.outputs['Color'],b.inputs['Roughness']); b.inputs['Subsurface Radius'].default_value=(1,.55,.3)
bump(nt,b,noise(nt,26,4).outputs['Fac'],.12,.006)
HU=[(huevo(3),(.30,-.36),(.30,-.16,.45),.50),(huevo(8),(.52,-.02),(.10,-.30,-.55),.56)]
HU=[(o,Vector((x,y,altura(x,y,.13)+.075)),r,d) for o,(x,y),r,d in HU]

# ---------- nori
mN,b,nt=mat('nori',Roughness=.38,Specular_IOR_Level=.6,Sheen_Weight=.25)
n=noise(nt,34,9,rough=.72); n.inputs['Distortion'].default_value=1.5
cr=ramp(nt,n.outputs['Fac'],[(.3,col(.004,.009,.005)),(.52,col(.012,.026,.012)),(.68,col(.032,.058,.022)),(.8,col(.075,.105,.04))]); nt.links.new(cr.outputs['Color'],b.inputs['Base Color']); bump(nt,b,n.outputs['Fac'],.7,.012)
def nori(seed):
    r=np.random.default_rng(seed); W,H_=.50,.66; nx,ny=60,80; v=[];f=[]; ph=r.uniform(0,6.28,6)
    for j in range(ny+1):
        for i in range(nx+1):
            x=(i/nx-.5)*W; y=j/ny*H_
            e=.004*math.sin(y*41+ph[3])+.003*math.sin(y*97+ph[4]); x2=x+(e if i in(0,nx) else 0)
            z=-.35*x*x+.02*math.sin(5*x+ph[0]+3*y)+.012*math.sin(11*y+ph[1])*(y/H_)+.006*math.sin(23*x+17*y+ph[2])-.10*(y/H_)**2
            v.append((x2,z,y+(.004*math.sin(x*60+ph[5]) if j==ny else 0)))
    for j in range(ny):
        for i in range(nx): a=j*(nx+1)+i; f.append((a,a+1,a+nx+2,a+nx+1))
    o=mesh('nori',v,f,mN); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.005; o.parent=root; return o
NO=[]
for i,(a,r0,inc,d) in enumerate([(112,.60,-.30,.63),(88,.66,-.24,.67),(136,.62,-.34,.71)]):
    a=math.radians(a); o=nori(20+i); NO.append((o,Vector((r0*math.cos(a),r0*math.sin(a),NIV-.13)),(inc,0,a-math.pi/2),d))

# ---------- cebollín
mV,b,nt=mat('cebollin',Roughness=.28,Subsurface_Weight=.5,Subsurface_Scale=.02,Coat_Weight=.4,Coat_Roughness=.1)
at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='capa'; oi=nt.nodes.new('ShaderNodeObjectInfo')
c1=ramp(nt,at.outputs['Fac'],[(0,col(.62,.78,.28)),(.5,col(.34,.58,.10)),(1,col(.07,.27,.025))])
c2=ramp(nt,at.outputs['Fac'],[(0,col(.80,.86,.55)),(.5,col(.60,.76,.30)),(1,col(.24,.50,.07))])
mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(oi.outputs['Random'],mx.inputs[0]); nt.links.new(c1.outputs['Color'],mx.inputs[6]); nt.links.new(c2.outputs['Color'],mx.inputs[7]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
def rueda(seed):
    r=np.random.default_rng(seed); v=[];f=[];att=[]; R0=r.uniform(.034,.054); alto=r.uniform(.014,.026); sq=r.uniform(.72,1); ph=r.uniform(0,6.28,3)
    capas=[(1,.11,1.0),(.74,.09,.5)]+([(.48,.08,.15)] if r.random()<.75 else [])
    for R,g,c in capas:
        seg=40; prof=[(-.5,-.42),(-.42,-.5),(.42,-.5),(.5,-.42),(.5,.42),(.42,.5),(-.42,.5),(-.5,.42)]; st=len(v); dz=r.normal(0,.003); ox,oy=r.normal(0,.05,2)*(1-R)
        for k in range(seg):
            a=2*math.pi*k/seg; irr=1+.05*math.sin(2*a+ph[0])+.03*math.sin(3*a+ph[1]+R*3)
            for px,pz in prof:
                q=(R+px*g)*irr*R0; v.append((q*math.cos(a)+ox*R0,q*math.sin(a)*sq+oy*R0,pz*alto*(1 if c==1 else 1.1)+dz)); att.append(min(max(c+px*.25,0),1))
        n_=len(prof)
        for k in range(seg):
            for q in range(n_): a=st+k*n_+q; bb=st+k*n_+(q+1)%n_; c_=st+((k+1)%seg)*n_+(q+1)%n_; d=st+((k+1)%seg)*n_+q; f.append((a,d,c_,bb))
    o=mesh('r',v,f,mV,coll=False); o.data.attributes.new('capa','FLOAT','POINT').data.foreach_set('value',att); return o.data
VR=[rueda(100+i) for i in range(10)]; CE=[]
Hc=Hm.copy()
def altc(x,y,r=.045):
    m=np.hypot(XX-x,YY-y)<r; return max(np.percentile(Hc[m],80),NIV)
for i in range(150):
    if i<118:
        a=rng.uniform(0,6.283); d=.27*math.sqrt(rng.random())*rng.uniform(.6,1.1); x,y=-.27+d*math.cos(a)*1.1,-.27+d*math.sin(a)
    else:
        a=rng.uniform(0,6.283); d=.80*math.sqrt(rng.random()); x,y=d*math.cos(a),d*math.sin(a)-.05
        if (math.hypot(x-.30,y+.36)<.3 or math.hypot(x-.52,y+.02)<.28 or y>.45): continue
    z=altc(x,y)+.010; en=z<NIV+.02
    o=bpy.data.objects.new('c',VR[i%10]); C.objects.link(o); o.parent=root
    t=.12 if en else .55
    CE.append((o,Vector((x,y,z)),(rng.normal(0,t),rng.normal(0,t),rng.uniform(0,6.28)),.74+.15*rng.random(),rng.uniform(2,6,2)))
    m=np.hypot(XX-x,YY-y)<.045; Hc[m]=np.maximum(Hc[m],z+.008)

# ---------- luz, suelo, cámara

W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; nt=W.node_tree
en=nt.nodes.new('ShaderNodeTexEnvironment'); en.image=bpy.data.images.load(bpy.utils.resource_path('LOCAL')+'/datafiles/studiolights/world/interior.exr'); nt.links.new(en.outputs[0],nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value=.55
def area(loc,size,power,color,to=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=size; l.energy=power; l.color=color; o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-2.6,2.8,3.2),(2.8,2.0),185,(1,.95,.88)); area((3.2,-1.6,2.6),(2.2,2.2),42,(1,.9,.82)); area((-1.4,-3.4,2.2),(2.4,1.4),34,(1,.97,.95))
ca=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',ca); C.objects.link(cam); S.camera=cam; ca.lens=79; ca.sensor_width=36; ca.sensor_fit='HORIZONTAL'; ca.shift_y=.10
ca.dof.use_dof=True; ca.dof.aperture_fstop=1.6

def tr(p,a,b): return min(max((p-a)/(b-a),0),1)
def su_(t): return t*t*(3-2*t)
def fr(t): return 1-(1-t)**3
def vis(o,v): o.hide_render=not v
def poner(p):
    k=fr(tr(p,0,.12)); root.location.z=-(1-k)*.55; root.rotation_euler=((1-k)*-.25,(1-k)*.12,-.55*(1-su_(p)))
    c=su_(tr(p,.10,.28)); z=-.545+(NIV+.545)*c; r=rint(z)+.004; vis(caldo,c>.001); caldo.location.z=z; caldo.scale=(r,r,1)
    for i,o in enumerate(gotas):
        q=tr(p,.24+.0003*i,.30+.0003*i); vis(o,q>0); o.location.z=NIV-.0005
        s=pts[i][2]*q; o.scale=(max(s,1e-5),max(s,1e-5),max(min(s*.16,.004),1e-6))
    for i,o in enumerate(madejas):
        t=tr(p,.25+i*.036,.37+i*.036); q=fr(t); vis(o,t>0); o.location=(.12*math.sin(i*2.1)*(1-q),0,(1-q)*1.75); o.rotation_euler=(.35*(1-q)*math.cos(i),.3*(1-q)*math.sin(i*1.7),(1-q)*1.1)
    for o,l,r,d in HU:
        t=tr(p,d,d+.12); q=fr(t); vis(o,t>0); o.location=l+Vector(((1-q)*.5,(1-q)*-.25,(1-q)*1.65)); o.rotation_euler=(r[0]+(1-q)*2.2,r[1]-(1-q)*1.1,r[2]+(1-q)*.8)
    for o,l,r,d in NO:
        t=tr(p,d,d+.12); q=fr(t); vis(o,t>0); o.location=l*(1+.25*(1-q))+Vector((0,0,(1-q)*1.6)); o.rotation_euler=(r[0]-(1-q)*.7,(1-q)*.5,r[2]+(1-q)*.6)
    for o,l,r,d,g in CE:
        t=tr(p,d,d+.09); q=1-(1-t)**2; vis(o,t>0); o.location=l+Vector((0,0,(1-q)*1.7)); o.rotation_euler=(r[0]+(1-q)*g[0],r[1]+(1-q)*g[1],r[2])
    e=math.radians(24+24*su_(tr(p,.05,.96))); D=5.6; ta=Vector((0,.02,-.12+.10*(1-su_(p))))
    cam.location=ta+Vector((0,-math.cos(e)*D,math.sin(e)*D)); cam.rotation_euler=(ta-cam.location).to_track_quat('-Z','Y').to_euler()
    ca.dof.focus_distance=D-.35
if NF:
    a,b=map(int,PART.split('/')); idxs=[i for i in range(NF) if i%b==a]; jobs=[(i/(NF-1),f'{OUT}/{i:03d}.png') for i in idxs]
else: jobs=[(p,f'{OUT}_{p:.2f}.png') for p in PS]
for p,fn in jobs:
    if NF and os.path.exists(fn): continue
    t=time.time(); poner(p); S.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True); print('OK',fn,round(time.time()-t,1),flush=True)
