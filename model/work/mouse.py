import shape as sh
from shape import *
rose='C6537B';fur='80A4C1'; skin='FFE4CF'; lightpink='FFC7D9'
def group(s):sh.parent=s
group('Belly')
def body(x,y,z):
    # Flatten the upper pole of the belly into one continuous shoulder arc.
    h=y+.267*smooth((y-1.20)/.54)
    a=(np.sqrt((x/(.625-.125*(h-1.)))**2+((h-1.04)/.887)**2+((z-.018)/(.59-.087*(h-1)))**2)-1)*.65
    # Compact haunches with a round lower edge and a shallow transition to the belly.
    b=(np.sqrt(((abs(x)-.336)/.332)**2+((y-.466)/.418)**2+((z-.054)/.468)**2)-1)*.388
    c=(np.sqrt((x/.547)**2+((y-1.357)/.356)**2+((z-.047)/.452)**2)-1)*.44
    # Let the suit meet the underside of the jaw without lifting the outer shoulders.
    collar=(np.sqrt((x/.372)**2+((y-1.535)/.272)**2+((z-.085)/.349)**2)-1)*.309
    torso=smin(smin(a,b,.103),smin(c,collar,.097),.074)
    shoulder=(np.sqrt(((abs(x)-.388)/.164)**2+((y-1.412)/.145)**2+((z-.211)/.156)**2)-1)*.15
    return smin(torso,shoulder,.012+.111*smooth((y-1.275)/.224))
def coat(q):
    x,y,z=q.T
    c=mix('6C8EAF','8AAEC9',smooth((y+.1)*.99))
    c=mix(c,'7092B1',smooth((y-1.15)*1.5))
    return c
implicit('Blue-grey mouse • seamless torso',body,[-.87,-.05,-.76],[.87,2.09,.8],.023,coat,'Coat')
for sign,side in [(-1,'L'),(1,'R')]:
    def mirror(a):return V(a)*[sign,1,1]
    group('Belly')
    ball('Hind paw '+side,mirror([.407,.08,.239]),[.108,.080,.136],rose,'Rose',rot(0,sign*15),n=24,m=14)
    for i in range(3):
        ball('Toe '+side+str(i),mirror([.370+.055*i,.063,.346+.022*(i==1)-.014*i]),[.037,.047,.067],'D66B8E','Rose',rot(0,sign*(i*14-4)),n=16,m=12)
    group('Limb.'+side)
    arm=mirror([[.289,1.458,.093],[.412,1.430,.213],[.474,1.312,.311],[.478,1.164,.41],[.446,1.05,.486],[.43,1.006,.498]])
    sweep('Foreleg '+side,arm,[.072,.130,.127,.108,.084,.062],['799ABB','83A7C5','87A9C6','779CBA'],'Coat',m=32,n=22)
    ball('Palm '+side,mirror([.425,.978,.512]),[.081,.088,.071],rose,'Rose',rot(12,0,-sign*10),n=22,m=14)
    for i in range(3):
        ball('Finger '+side+str(i),mirror([.367+.050*i,.942+.005*i,.548-.011*i]),[.030,.065-.004*i,.037],'D76788','Rose',rot(-12,0,sign*(-29+i*21)),n=16,m=10)
    ball('Thumb '+side,mirror([.353,.992,.546]),[.031,.049,.034],'D9688A','Rose',rot(17,0,-sign*44),n=16,m=10)
group('Tail')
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
# fitted cheek and jaw surface
group('Head')

# y, half-width, front and back limits. Closely spaced lower rings
# round off the chin in both directions, then blend into the cheeks.
profile=V([[1.76200,.006,.542, .532],
           [1.76296,.029,.561, .506],
           [1.7661, .060,.586, .470],
           [1.779,  .119,.630, .391],
           [1.809,  .193,.674, .274],
           [1.851,  .271,.698, .126],
           [1.892,  .341,.707,-.033],
           [1.934,  .409,.721,-.182],
           [1.981,  .480,.738,-.325],
           [2.040,  .555,.748,-.456],
           [2.110,  .626,.758,-.552],
           [2.198,  .700,.765,-.627],
           [2.300,  .756,.777,-.669],
           [2.455,  .803,.791,-.719],
           [2.72,   .799,.805,-.731],
           [2.973,  .72, .690,-.636],
           [3.21,   .538,.513,-.477],
           [3.38,   .23, .220,-.200],
           [3.42,   .004,.014, .006]])
dense=spline(profile,np.linspace(0,1,1801))
def dims(y):
    a,f,b=[np.interp(y,dense[:,0],c) for c in dense[:,1:].T]
    return a,.5*(f-b),.5*(f+b)
def nose(x,y):
    # Soft ridge, a small turned-up tip and a shorter plane underneath.
    h=y-2.124
    roll=.058+.042*smooth((h+.024)/.055)
    tip=.0425*np.exp(-((x/.096)**2+(h/roll)**2))
    ridge=.012*np.exp(-((x/.117)**2+((y-2.164)/.123)**2))
    wings=.003*np.exp(-(((abs(x)-.057)/.048)**2+((y-2.091)/.042)**2))
    lips=np.exp(-(x/.136)**2)*(.0045*np.exp(-((y-1.970)/.038)**2)+.0035*np.exp(-((y-1.905)/.029)**2))
    return tip+ridge+wings+lips
def frontZ(x,y):
    a,d,k=dims(y)
    return k+d*np.maximum(0,1-(x/a)**2)**.39+nose(x,y)
rings=np.r_[spline(profile,np.linspace(0,6/(len(profile)-1),28))[:,0], np.linspace(1.899,2.329,62),np.linspace(2.34,3.42,80)]
angles=np.arange(176)*2*pi/176
# Concentrate a few more vertices around the centerline of the face.
angles=angles-.235*sin(angles)-.066*sin(2*angles)
y,ang=np.meshgrid(rings,angles,indexing='ij')
a,d,k=dims(y);x=a*sin(ang);z=k+d*np.sign(cos(ang))*np.abs(cos(ang))**.78+nose(x,y)*clip(2*cos(ang))
jaw=.134*smooth((.55-z)/.62)*smooth((2.13-y)/.31)
face=V([x,y+jaw,z]).transpose(1,2,0)
def blush(X,Y,W,H):return np.exp(-(((abs(x)-X)/W)**2+((y-Y)/H)**2))*clip(2*cos(ang))
cream=mix('FFE8D5','F59B9E',.32*blush(.451,2.158,.168,.067)+.11*blush(.413,2.169,.29,.141)+.048*blush(0,2.116,.062,.039))
cream=mix(cream,'E7989B',blush(.37,2.44,.22,.1)*.17+smooth((y-2.49)*2)*.44)
cream=mix(cream,'CD7865',blush(.005,2.090,.039,.015)*.068)
cream=mix(cream,'FFF8E5',blush(0,2.136,.024,.016)*.50)
grid('Face • chin and blush',face,cream,'Porcelain',face-[0,2.52,0],caps=True)
group('Face')
def projected(name,curve,width,c,offset=.004,mat='Ink',depth=None,m=28,n=9):
    def path(t):
        x,y=spline(curve,t).T
        return np.stack([x,y,frontZ(x,y)+offset],1)
    sweep(name,path,width,c,mat,depth=.002 if depth is None else depth,front=[0,0,1],n=n,m=m)
# Surface-following iris inlays. The upper and lower arcs share the eyelid profile.
def eyePatch(name,x,y,o,c,mat):
    loc=np.stack([x,y,frontZ(x,y)+o],-1)
    grid(name,loc,c,mat,[0,0,1],closed=False)

for sign,side in [(-1,'L'),(1,'R')]:
    center=.352;ey=2.361;hw=.199; irisX=center-.012
    def eyeform(t):
        arc=np.maximum(0,1-t*t)
        return (ey+.020*t+.100*arc**.94,ey+.020*t-.115*arc**.78)
    def dome(x,y):
        return .006*clip(1-((x-center)/hw)**2)*clip(1-((y-ey)/.145)**2)
    def eyeShape(a,b,offset,name,c,mat,mode='arc'):
        t,v=np.meshgrid(np.linspace(-.999,.999,52),np.linspace(0.,1.,24),indexing='ij')
        if mode=='arc':
            x=center+hw*t;upper,lower=eyeform(t)
        else:
            x=irisX+a*t
            high,low=eyeform((x-center)/hw)
            upper=np.minimum(high,ey+.019+b*np.sqrt(1-t*t))
            lower=np.maximum(low,ey+.019-b*np.maximum(0,1-abs(t)**1.65)**.61)
        y=upper*(1-v)+lower*v
        o=offset+dome(x,y)
        eyePatch(name+' '+side,sign*x,y,o,c(x,y,t,v) if callable(c) else c,mat)
    eyeShape(0,0,.0022,'Sclera',lambda x,y,t,v:mix('D3A9AE','FFFAF3',smooth(v*2.3)),'Porcelain')
    eyeShape(.119,.138,.0042,'Iris rim','78333C','Ink','round')
    def iris(x,y,t,v):
        a=smooth((2.40-y)*7.6)
        rgb=mix('542432','DD506C',a)
        glint=np.exp(-((x-irisX)/.083)**2-((y-2.284-.027*t*t)/.046)**2)
        rgb=mix(rgb,'FFB5B8',glint*.93)
        return mix(rgb,'FFE2C2',.19*a*np.sin(30*np.arctan2(y-ey,x-irisX))**8)
    eyeShape(.108,.124,.0062,'Ruby iris',iris,'Glass','round')
    eyeShape(.055,.072,.0082,'Pupil',lambda x,y,t,v:mix('381D2C','A13F53',smooth((2.367-y)*19)),'Ink','round')
    def pcurve(coords):return V(coords)*[sign,1.]
    # A tapered ribbon sits flush on the face, even at the outside corner.
    def ribbon(name,coords,width,c,offset=.011,m=39):
        u=np.linspace(0,1,m)
        p=spline(pcurve(coords),u)
        d=unit(np.gradient(p,axis=0))
        pts=p[:,None,:]+spline(width,u)[:,None,None]*np.linspace(-1,1,6)[None,:,None]*np.stack([-d[:,1],d[:,0]],1)[:,None,:]
        x,y=pts.transpose(2,0,1)
        eyePatch(name+' '+side,x,y,offset+dome(abs(x),y),c,'Ink')
    ribbon('Eyeliner',[[.142,2.329],[.185,2.388],[.266,2.447],[.36,2.465],[.459,2.454],[.527,2.417],[.553,2.398],[.604,2.422]],[.0004,.009,.016,.023,.031,.029,.020,.0008],'502D30')
    ribbon('Outer lash',[[.429,2.458],[.491,2.437],[.54,2.393],[.529,2.339],[.490,2.292]],[.018,.027,.022,.011,.0007],'502D30',.0115)
    ribbon('Lash flick',[[.365,2.465],[.359,2.486],[.362,2.515]],[.014,.009,.0004],'532E35',.012)
    ribbon('Wing tip',[[.471,2.446],[.523,2.456],[.556,2.478]],[.018,.010,.0006],'532B31',.012)
    ribbon('Lid crease',[[.157,2.396],[.228,2.465],[.317,2.497],[.384,2.502]],[.0005,.005,.005,.0004],'C59281',.003)
    ribbon('Waterline',[[.487,2.295],[.435,2.267],[.37,2.246],[.322,2.242],[.266,2.249]],[.0007,.005,.0045,.003,.0006],'A1645C',.008)
    ribbon('Lower lash',[[.419,2.26],[.447,2.261],[.476,2.242]],[.003,.005,.0004],'8D5554',.009)
    ribbon('Brow',[[.176,2.590],[.263,2.615],[.352,2.617],[.481,2.585]],[.002,.011,.012,.001],'84534D',.004)
    def eyeLight(name,dx,dy,r,shape):
        t,v=np.meshgrid(np.linspace(-.999,.999,26),np.linspace(0.,1.,12),indexing='ij')
        x=sign*irisX+dx+r*t
        if shape=='heart':
            up=np.sqrt(np.maximum(0,1-(abs(t)*2-1)**2))*.41+.36
            lo=.36-1.33*(1-abs(t))**.73
        else:
            up=np.sqrt(1-t*t);lo=-up
        y=ey+dy+r*(up*(1-v)+lo*v)
        eyePatch(name+' '+side,x,y,.0104+dome(abs(x),y),'FFF7EF','Catchlight')
    eyeLight('Heart reflection',.041,.037,.024,'heart')
    eyeLight('Tiny light',-.064,-.05,.009,'dot')
    for j in range(2):
        X=.448+j*.05
        ribbon('Blush '+str(j),[[X-.026,2.151],[X+.018,2.174]],[.001,.005,.0005],'F2B5A7',.002,m=8)
# Short, slightly open mouth, softly rounded at the corners.
t,v=np.meshgrid(np.linspace(-.9999,.9999,48),np.linspace(0,1,13),indexing='ij')
x=.109*t; y=1.937-.003*t*t+.023*np.maximum(0,1-t**6)**.48*(1-2*v)
eyePatch('Small pout',x,y,.0022,mix('995055','DE776A',smooth(v*1.2)),'Ink')
projected('Lip gloss',[[-.042,1.901],[.002,1.899],[.045,1.901]],[.001,.003,.0003],'FFF3DE',.002,m=14,depth=.001)
