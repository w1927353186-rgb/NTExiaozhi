"""Bind-pose mesh for the local motion study. Does not change the outfit or the PMX."""
from pathlib import Path
import sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parents[1]/'model'/'work'))
import shape as sh
from shape import *
rose='C6537B'
def coat(q):
    y=q[:,1]
    return mix(mix('6C8EAF','8AAEC9',smooth((y+.1)*.99)),'7092B1',smooth((y-1.15)*1.5))
def body(x,y,z):
    h=y+.267*smooth((y-1.20)/.54)
    a=(np.sqrt((x/(.624-.108*(h-1.)))**2+((h-1.07)/.846)**2+((z-.018)/(.59-.087*(h-1)))**2)-1)*.65
    c=(np.sqrt((x/.547)**2+((y-1.357)/.356)**2+((z-.047)/.452)**2)-1)*.44
    collar=(np.sqrt((x/.372)**2+((y-1.535)/.272)**2+((z-.085)/.349)**2)-1)*.309
    return smin(a,smin(c,collar,.097),.072)
sh.parent='Belly'
implicit('Trunk',body,[-.87,-.05,-.76],[.87,2.09,.8],.023,coat,'Coat')
for sign,side in [(-1,'L'),(1,'R')]:
    def mir(a):return V(a)*[sign,1,1]
    # A short haunch ending in a paw. The rest-space y coordinate is used for skinning.
    sh.parent='Belly'
    axis=mir([[.312,.989,.043],[.32,.849,.043],[.339,.67,.06],[.353,.442,.079],[.362,.265,.108],[.383,.163,.135],[.39,.108,.144],[.39,.097,.144]])
    sweep('Calf '+side,axis,[.036,.211,.294,.317,.269,.197,.119,.016],['88ACC7','80A6C3','7799BA','6D90B1'],'Coat',depth=[.064,.302,.424,.45,.375,.267,.137,.024],m=40,n=36)
    ball('Hind paw '+side,mir([.404,.081,.239]),[.116,.08,.148],rose,'Rose',rot(0,sign*15),n=24,m=14)
    for i in range(3):
        ball('Toe '+side+str(i),mir([.36+.06*i,.063,.346+.022*(i==1)-.014*i]),[.04,.047,.071],'D66B8E','Rose',rot(0,sign*(i*14-4)),n=16,m=12)
    # Position on the neutral sleeve is encoded by -y. Joint frames bend it in 3D.
    sh.parent='Limb.'+side
    sweep('Arm '+side,[[0.,0.,0.],[0.,-1.,0.]],[.049,.122,.139,.131,.12,.108,.085,.058],['7697B9','83A7C5','87A9C6','779CBA'],'Coat',m=44,n=28,linear=True)
    ball('Palm '+side,[0,0,0],[.088,.099,.074],rose,'Rose',rot(10,0,-sign*9),n=22,m=14)
    for i in range(3):
        ball('Finger '+side+str(i),mir([-.06+.057*i,-.067+.003*i,.029-.013*i]),[.032,.079-.006*i,.04],'D76788','Rose',rot(-12,0,sign*(-21+i*20)),n=16,m=10)
    ball('Thumb '+side,mir([-.081,.001,.04]),[.038,.061,.037],'D9688A','Rose',rot(17,0,-sign*47),n=16,m=10)
sh.parent='Tail'
tailnodes=V([[0,.448,-.429],[-.10,.363,-.738],[-.365,.22,-1.062],[-.79,.119,-1.275],[-1.185,.121,-1.192],[-1.43,.181,-.96],[-1.552,.31,-.686],[-1.527,.426,-.434],[-1.40,.550,-.286],[-1.24,.617,-.249]])
samples=np.linspace(0,1,600)
arc=np.r_[0,np.cumsum(np.linalg.norm(np.diff(spline(tailnodes,samples),axis=0),axis=1))]; arc/=arc[-1]
def tpath(u):return spline(tailnodes,np.interp(u,arc,samples))
def rad(t):return .086-.044*t-.040*smooth((t-.962)/.039)
sweep('Tail • continuous core',tpath,lambda t:rad(t)*.925,'AC4466','Rose',n=16,m=120)
for i in range(26):
    def loc(t):return (i+.017+t*.966)/26
    sweep('Tail • band %02d'%(i+1),lambda t:tpath(loc(t)),lambda t:rad(loc(t))*(.918+.092*np.sin(pi*t)**.4),'EB81A4','Rose',n=16,m=8,paint=lambda t,a,q:mix('BC4C74','E8819E',.35+.65*np.sin(pi*t)**.38+0*a))
ball('Tail tip',tpath(.996),[.015,.012,.012],'D96288','Rose',n=16,m=10)
# A tiny 3D flash with a bevel, seen only on contact.
sh.parent='Root'
def flash(name,reach,r,color):
    a=np.arange(2*r)*np.pi/r
    k=reach*np.where(np.arange(2*r)%2==0,1,.39)
    rim=np.stack([np.sin(a)*k,np.cos(a)*k,np.zeros_like(k)],1)
    v=np.vstack((rim,[0,0,.062],[0,0,-.062]))
    f=[]
    for i in range(2*r):
        j=(i+1)%(2*r)
        f.extend([[2*r,j,i],[2*r+1,i,j]])
    add(name,v,f,color,'Catchlight')
flash('Hit',.285,7,'FFB029')
flash('Glimmer',.181,7,'FFF5B0')
flash('Ray',.098,4,'FFB32F')
flash('Spark',.075,4,'F58265')
savefile(here/'motion-suit.glb')
