import numpy as np, math, struct, json, os, sys
from pathlib import Path
from math import pi
base=Path(__file__).resolve().parent
out=base.parent/'outputs'
V=np.array
sin=np.sin; cos=np.cos
norm=lambda q:np.maximum(1e-12,np.linalg.norm(q,axis=-1,keepdims=True))
unit=lambda q:q/norm(q)
clip=lambda x:np.clip(x,0.,1.)
def smooth(x):
    a=clip(x);return a*a*(3-2*a)
def col(c):
    return np.array(bytes2(c),float) if type(c)==str else np.array(c,float)
def bytes2(s):return list(bytes.fromhex(s.lstrip('#')))
def mix(a,b,v):
    v=clip(np.asarray(v))[...,None]
    return col(a)*(1-v)+col(b)*v
def spline(a,t):
    a=V(a,float); s=clip(t)*(len(a)-1);i=np.minimum(s.astype(int),len(a)-2);w=s-i
    if a.ndim>1:w=w[...,None]
    q,r=a[i],a[i+1];p=a[np.maximum(i-1,0)];b=a[np.minimum(len(a)-1,i+2)]
    return q+0.5*w*(r-p+w*(2*p-5*q+4*r-b+w*(3*q-p-3*r+b)))
def rot(ax=0,ay=0,az=0):
    a,b,c=V([ax,ay,az])*pi/180
    return V([[cos(c),-sin(c),0],[sin(c),cos(c),0],[0,0,1]])@V([[cos(b),0,sin(b)],[0,1,0],[-sin(b),0,cos(b)]])@V([[1,0,0],[0,cos(a),-sin(a)],[0,sin(a),cos(a)]])
# Each leaf node has its own editing pivot in the GLB.
parts=[]; parent='Root'
mats={'Porcelain':.67, 'Sakura':.48,'Coat':.87,'Rose':.69,'Ink':.76,'Glass':.26,'Enamel':.42,'Nickel':.36,'Catchlight':.45}
pivots={'Root':(0,0,0),'Belly':(0,1.05,0),'Tail':(0,.46,-.43),'Head':(0,1.77,.03),'Face':(0,2.45,.69),'Fringe':(0,3.30,.46),'Bob':(0,2.85,-.18),'Ears':(0,3.06,0),'Hat':(0,3.14,-.64),'Halo':(0,3.68,0),'Limb.L':(-.43,1.5,.1),'Limb.R':(.43,1.5,.1)}
parents={k:'Head' if k in ('Face','Fringe','Bob','Ears','Hat','Halo') else 'Root' for k in pivots if k!='Root'}
def add(name,vs,fs,colors,mat,pivot=None):
    vs=V(vs).reshape(-1,3); fs=V(fs,np.int32).reshape(-1,3);c=col(colors)
    if c.ndim>1:c=c.reshape(-1,3)
    c=np.broadcast_to(c,vs.shape).copy()
    a,b,d=vs[fs[:,0]],vs[fs[:,1]],vs[fs[:,2]]
    normals=np.cross(b-a,d-a);valid=norm(normals)[:,0]>1e-11
    fs=fs[valid]; normals=normals[valid]
    nv=np.zeros_like(vs)
    for j in range(3):np.add.at(nv,fs[:,j],normals)
    nv=unit(nv)
    assert np.isfinite(vs).all(), name
    parts.append([parent,name,mat,vs.astype('f'),nv.astype('f'),fs,c.astype('f'),pivot])
def grid(name,vs,c,mat,ref,closed=True,caps=False,pivot=None,loop=False):
    m,n,_=vs.shape
    idx=np.arange(m*n).reshape(m,n)
    a=idx if loop else idx[:-1]; b=np.roll(idx,-1,axis=0) if loop else idx[1:]
    f=np.stack((a,b,np.roll(b,-1,1),np.roll(a,-1,1)),-1)
    if not closed:f=f[:,:-1]
    f=f.reshape(-1,4)
    f=np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]])
    if caps:
        ends=np.arange(1,n-1)
        cap=np.stack([ends*0,ends,ends+1],1)
        f=np.concatenate([f,cap,cap[:,::-1]+(m-1)*n])
    flat=vs.reshape(-1,3);aa,bb,cc=flat[f[:,0]],flat[f[:,1]],flat[f[:,2]]
    if np.sum(np.cross(bb-aa,cc-aa)*np.broadcast_to(ref,vs.shape).reshape(-1,3)[f[:,0]])<0:f=f[:,::-1]
    add(name,vs,f,c,mat,pivot)
def ball(name,o,r,c,mat='Sakura',R=np.eye(3),n=28,m=18,paint=None):
    ph,th=np.meshgrid(np.linspace(-pi/2+.0005,pi/2-.0005,m),np.arange(n)*2*pi/n,indexing='ij')
    q=np.stack([np.sin(th)*np.cos(ph),np.sin(ph),np.cos(th)*np.cos(ph)],2)
    d=(q*r)@R.T
    grid(name,d+o,c if paint==None else paint(q),mat,d,caps=True,pivot=o)
def sweep(name,points,w,c,mat='Sakura',depth=None,front=None,n=12,m=24,paint=None,loop=False,linear=False):
    t=np.linspace(0,1,m,endpoint=not loop)
    if callable(points):p=points(t)
    elif linear:p=np.stack([np.interp(t,np.linspace(0,1,len(points)),l) for l in V(points).T],1)
    else:p=spline(points,t)
    tangent=unit(np.roll(p,-1,axis=0)-np.roll(p,1,axis=0)) if loop else unit(np.gradient(p,axis=0))
    if front is None:
        tmp=V([0.,0.,1.])
        if np.abs(tangent[0]@tmp)>.9:tmp=V([1.,0.,0.])
        fronts=[]
        for d in tangent:
            tmp=unit(tmp-d*(tmp@d));fronts.append(tmp)
        front=V(fronts)
    elif callable(front):front=front(t)
    side=unit(np.cross(tangent,front))
    front=unit(np.cross(side,tangent))
    def radius(x):
        if callable(x): a=x(t)
        elif np.ndim(x)>0:a=spline(x,t)
        else:a=t*0+x
        return np.maximum(.00028,a)[:,None,None]
    a=np.arange(n)[None,:,None]*2*pi/n
    q=side[:,None]*radius(w)*np.sin(a)+front[:,None]*radius(w if depth is None else depth)*np.cos(a)
    if paint!=None:c=paint(t[:,None],a[:,:,0],p[:,None]+q)
    elif isinstance(c,list) and isinstance(c[0],str):c=np.broadcast_to(spline([col(i) for i in c],t)[:,None,:],q.shape)
    grid(name,p[:,None]+q,c,mat,q,caps=not loop,pivot=p[0],loop=loop)
def ring(name,O,X,Y,r,c,mat='Enamel',n=64):
    def path(t):return O+cos(2*pi*t)[:,None]*V(X)+sin(2*pi*t)[:,None]*V(Y)
    sweep(name,path,r,c,mat,front=np.cross(X,Y),m=n,n=10,loop=True)
def implicit(name,func,lo,hi,h,color,mat):
    # Surface nets on a signed distance field, averaged edge crossings
    lines=[np.arange(x,b+h,h) for x,b in zip(lo,hi)]
    f=func(*np.ix_(*lines));S=V(f.shape)-1
    corners=V([[a,b,c] for a in (0,1) for b in (0,1) for c in (0,1)])
    fs=[f[a:a+S[0],b:b+S[1],c:c+S[2]] for a,b,c in corners]
    cells=np.argwhere((np.minimum.reduce(fs)<0)&(np.maximum.reduce(fs)>=0))
    ids=np.zeros(tuple(S),int)-1; ids[tuple(cells.T)]=np.arange(len(cells))
    pos=np.zeros_like(cells,float);ct=np.zeros(len(cells))
    quads=[]
    for ax in range(3):
        inc=1<<(2-ax)
        for k in range(8):
            if k&inc:continue
            a,b=fs[k][tuple(cells.T)],fs[k|inc][tuple(cells.T)]
            mask=(a<0)!=(b<0)
            pos[mask]+=corners[k]; pos[mask,ax]+=a[mask]/(a[mask]-b[mask]);ct[mask]+=1
            if k==0:
                q=cells[mask]; u=np.eye(3,dtype=int)[(ax+1)%3];v=np.eye(3,dtype=int)[(ax+2)%3]
                idx=np.stack([ids[tuple(coords.T)] for coords in [q,q-u,q-u-v,q-v]],axis=1)
                idx[a[mask]>0]=idx[a[mask]>0,::-1]
                quads.append(idx)
    q=np.concatenate(quads)
    vs=V(lo)+(cells+pos/ct[:,None])*h
    assert np.min(q)>=0
    for j in range(3):
        sums=np.zeros_like(vs);count=np.zeros(len(vs))
        for i in range(4):
            np.add.at(sums,q[:,i],vs[q[:,(i+1)%4]]+vs[q[:,(i+3)%4]])
            np.add.at(count,q[:,i],2)
        vs=.45*vs+.55*sums/count[:,None]
    add(name,vs,np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]),color(vs),mat)
def smin(a,b,k):
    return np.minimum(a,b)-np.maximum(k-np.abs(a-b),0)**2/(4*k)
def bake():
    xyz=np.concatenate([x[3] for x in parts]); nrm=np.concatenate([x[4] for x in parts])
    # Cosine-weighted hemisphere exposure in the rest pose
    occ=np.zeros(len(xyz)); total=occ.copy()
    for i in range(52):
        y=(i+.5)/26-1;r=(1-y*y)**.5; th=2.399963*i
        z=V((cos(th)*r,y,sin(th)*r),np.float32);x=unit(np.cross([0,1,0],z));yd=np.cross(z,x)
        dirs=V([x,yd,z],np.float32)
        v=xyz@dirs.T;dp=nrm@z
        px,py=np.floor(v[:,:2]*68+330).astype(int).T
        off=py*670+px;Z=np.full(670*670,-100,np.float32)
        np.maximum.at(Z,off,v[:,2])
        depth=np.maximum.reduce([Z[off+i] for i in [-670,-1,0,1,670]])-v[:,2]
        a=clip((dp-.04)/.96);total+=a
        occ+=a*clip((depth-.019-.013/(a+.14))*47)*clip(1-depth*.65)
    start=0
    for part in parts:
        en=start+len(part[3]);d=(occ[start:en]/(total[start:en]+.01))[:,None]
        power={'Glass':.07,'Catchlight':.02,'Porcelain':.34,'Ink':.20}.get(part[2],.44)
        tri=part[5]
        ar=tri.ravel();br=np.roll(tri,1,axis=1).ravel()
        count=np.maximum(1,np.bincount(ar,minlength=len(d))*2)
        d=d.flatten()
        for step in range(3 if part[2] in ('Coat','Porcelain') else 1):
            d=.22*d+.78*(np.bincount(ar,d[br],minlength=len(d))+np.bincount(br,d[ar],minlength=len(d)))/count
        part[6]*=1-power*d[:,None]*V([.88,1.,.90]);start=en
def savefile(path):
    blob=bytearray()
    doc=dict(asset=dict(version='2.0',generator='Xiaozhi studio / parametric model 03'),scene=0,scenes=[dict(nodes=[0])],nodes=[],meshes=[],materials=[],bufferViews=[],accessors=[])
    for m,r in mats.items():
        data=dict(name=m,pbrMetallicRoughness=dict(roughnessFactor=r,metallicFactor=.16 if m=='Nickel' else 0))
        if m=='Catchlight':data['emissiveFactor']=[.46,.43,.42]
        doc['materials'].append(data)
    def acc(arr,ctype,ty,tar,mx=False,un=False):
        arr=np.ascontiguousarray(arr)
        while len(blob)%4:blob.append(0)
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=arr.nbytes,target=tar))
        blob.extend(arr.tobytes())
        d=dict(bufferView=len(doc['bufferViews'])-1,componentType=ctype,count=len(arr),type=ty)
        if mx:d.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
        if un:d['normalized']=True
        doc['accessors'].append(d)
        return len(doc['accessors'])-1
    nodes=doc['nodes']; groups=list(pivots); unit_scale=.065
    for g in groups:
        off=V(pivots[g])-V(pivots.get(parents.get(g),(0,0,0)))
        nodes.append(dict(name=g if g!='Root' else 'Xiaozhi | 小吱',translation=(off*unit_scale).tolist(),children=[]))
    for g,p in parents.items():nodes[groups.index(p)]['children'].append(groups.index(g))
    for j,(group,name,mat,vs,no,f,colors,pivot) in enumerate(parts):
        pivot=vs.mean(0) if pivot is None else V(pivot)
        nodes[groups.index(group)]['children'].append(len(nodes))
        nodes.append(dict(name=name,mesh=j,translation=((pivot-V(pivots[group]))*unit_scale).tolist()))
        p=acc(((vs-pivot)*unit_scale).astype('<f4'),5126,'VEC3',34962,True)
        n=acc(no.astype('<f4'),5126,'VEC3',34962)
        col=clip(colors/255.)
        linear=np.where(col<.04045,col/12.92,((col+.055)/1.055)**2.4)
        clr=acc(linear.astype('<f4'),5126,'VEC3',34962)
        big=len(vs)>65535
        ix=acc(f.astype('<u4' if big else '<u2').ravel(),5125 if big else 5123,'SCALAR',34963)
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=dict(POSITION=p,NORMAL=n,COLOR_0=clr),indices=ix,material=list(mats).index(mat))]))
    for nd in nodes:
        if nd.get('children')==[]:del nd['children']
    while len(blob)%4:blob.append(0)
    doc['buffers']=[dict(byteLength=len(blob))]
    j=json.dumps(doc,ensure_ascii=False,separators=(',',':')).encode()
    j+=b' '*(-len(j)%4)
    path.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(j)+len(blob),len(j),0x4e4f534a)+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
    print('parts',len(parts),'tris',sum(len(p[5]) for p in parts),'size',path.stat().st_size)

