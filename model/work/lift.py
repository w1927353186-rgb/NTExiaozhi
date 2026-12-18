"""Hanging costume and raised forelock. The real desktop cursor holds the tip."""
from shape import *
import shape as sh

# One smooth, asymmetric suit. The near knee is flexed and lifted toward the camera.
def suit(x,y,z):
    chest=(np.sqrt((x/.599)**2+((y-1.065)/.734)**2+((z-.045)/.536)**2)-1)*.60
    belly=(np.sqrt(((x+.027)/.642)**2+((y-.681)/.561)**2+((z-.028)/.573)**2)-1)*.57
    left=(np.sqrt(((x+.359)/.352)**2+((y-.398)/.460)**2+((z-.053)/.416)**2)-1)*.40
    hip=(np.sqrt(((x-.39)/.367)**2+((y-.58)/.378)**2+((z-.207)/.455)**2)-1)*.4
    knee=(np.sqrt(((x-.475)/.323)**2+((y-.616)/.385)**2+((z-.482)/.369)**2)-1)*.35
    upper=smin(chest,belly,.147)
    for sign in [-1,1]:
        shoulder=(np.sqrt(((x-.438*sign)/.237)**2+((y-1.437-.093*sign)/.157)**2+((z-.143)/.2)**2)-1)*.2
        upper=smin(upper,shoulder,.119)
    return smin(smin(upper,left,.155),smin(hip,knee,.081),.115)
def paint(pos):
    x,y,z=pos.T
    c=mix('7195B3','88ACC7',smooth((y+.19)/1.18))
    return mix(c,'688CA6',.45*smooth((y-1.14)/.55))

sh.parent='Belly'
implicit('Hanging suit',suit,[-.93,-.21,-.73],[.985,2.,1.06],.020,paint,'Coat')
pink='CF5B7E'
for side,sign in [('L',-1),('R',1)]:
    right=sign>0
    R=rot(-17,12, -23) if right else rot(31,-13,-19)
    pos=V([.535,.437,.788]) if right else V([-.403,-.062,.16])
    ball('Foot '+side,pos,[.105,.094,.094],pink,'Rose',R)
    for j in (-1,0,1):
        o=pos+R@V([.061*j,.068-.021*abs(j),.043])
        ball('Toe '+side+str(j),o,[.037,.070-.009*abs(j),.040],'DE7596','Rose',R@rot(0,0,-j*17))
    sh.parent='Limb.'+side
    if right:
        path=[[.29,1.445,.088],[.480,1.526,.195],[.646,1.686,.34],[.843,1.903,.442],[.957,2.031,.54]]
    else:
        path=[[-.312,1.356,.111],[-.564,1.363,.159],[-.763,1.333,.224],[-.988,1.313,.254],[-1.133,1.32,.269]]
    sweep('Outstretched sleeve '+side,path,[.134,.145,.123,.093,.063],['7EA1BC','88AAC5','7B9FBF'],'Coat',m=36,n=32)
    pos=V(path[-1])
    R=rot(0,0,-38 if right else 86)
    ball('Palm '+side,pos+R@V([0.,.037,.002]),[.071,.082,.058],pink,'Rose',R)
    for j in (-1,0,1):
        o=pos+R@V([j*.041,.104-.013*abs(j),.018])
        ball('Fingertip '+side+str(j),o,[.023,.057-.014*abs(j),.026],'DF7393','Rose',R@rot(0,0,-j*13))
    ball('Thumb '+side,pos+R@V([-sign*.059,.048,.022]),[.025,.047,.033],'D7678D','Rose',R@rot(0,0,sign*29))
    sh.parent='Belly'

sh.parent='Tail'
tail=V([[0,.42,-.38],[.019,.19,-.56],[.01,-.088,-.595],[-.048,-.32,-.553],[-.142,-.564,-.437],[-.253,-.752,-.308]])
def tail_at(t):return spline(tail,t)
def rad(t):return .081-.042*t-.034*smooth((t-.947)/.055)
sweep('Drooping tail',tail_at,lambda t:.912*rad(t),'A54168','Rose',m=106,n=22)
for i in range(13):
    def band(t):return (i+.022+.955*t)/13
    sweep('Tail band '+str(i),lambda t:tail_at(band(t)),lambda t:rad(band(t))*(.906+.114*np.sin(t*pi)**.49),
          'E681A1','Rose',paint=lambda t,a,q:mix('B4496F','E97D9C',.28+.72*np.sin(t*pi)**.42+a*0),n=20,m=11)
ball('Tail tip',tail_at(.997),[.014,.012,.013],'CC5174','Rose')

sh.parent='Root'
# End the tapered lock exactly on the pivot used by the pendulum renderer.
sweep('Taut tuft',[[0.,3.195,.638],[-.009,3.4,.796],[-.013,3.71,.95],
                   [-.012,4.025,.99],[-.004,4.305,.998],[0.,4.455,1.],[0.,4.49,1.]],
      [.009,.041,.039,.033,.026,.017,.006],['EC96AD','FFBED2','FFCCDC','FFA7C3'],'Sakura',n=26,m=58)
# Center the model for the ambient occlusion bake.
for a in parts:a[3][:,1]-=2.
bake()
for a in parts:a[3][:,1]+=2.
savefile(out/'小吱-拎起鼠装.glb')
