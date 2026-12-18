"""Apply and undo a clip on a new off-screen test window only."""
from pathlib import Path
import runpy
root=Path(__file__).resolve().parents[1]
source=runpy.run_path(str(root/'src'/'surface.py'))
pet=runpy.run_path(str(root/'src'/'companion.pyw'))
source['aware'](-4)
clip=source['AvatarSurface']()
params=clip.sync.__func__.__globals__
cutout=source['cutout']
test=dict(kind='Chrome_WidgetWin_1',style='0x14000000',extra='0x2800a8',
          x=871.33,y=0,width=861.33,height=1068,scale=1.5,cloaked=0)
anchor=(1550,239)
spec=cutout(test,anchor)
assert spec and spec[:2]==(1292,1602)
assert not cutout(dict(test,extra='0x00000000'),anchor)
assert not cutout(dict(test,style='0x94cf0000'),anchor)
assert not cutout(dict(test,kind='other'),anchor)
assert not cutout(dict(test,cloaked=1),anchor)
assert not cutout(test,(20,100))
assert not cutout(dict(test,width=1600),anchor)
h=pet['required'](pet['create'](0,'STATIC','Xiaozhi test',0x80000000,-24000,-24000,
                                spec[0],spec[1],None,None,pet['module'](None),None))
try:
    assert not source['handle_matches'](h,0)
    sample=dict(test,hwnd=h,pid=42)
    params['widget_bounds']=lambda:anchor
    params['surfaces']=lambda:[sample,sample]
    params['handle_matches']=lambda item,pid:item==h and pid==42
    clip.sync(True)
    assert not clip.active and source['shape'](h)[0]==0
    params['surfaces']=lambda:[sample]
    for _ in range(3):
        clip.next_check=0
        clip.sync(True)
        assert clip.last=='MASKED' and source['same'](h,spec)
        clip.sync(False)
        assert source['shape'](h)[0]==0
    clip.sync(True)
    clip.restore()
    assert source['shape'](h)[0]==0
    previous=source['rect_region'](0,0,700,700)
    assert source['set_region'](h,previous,True)
    clip.next_check=0
    clip.sync(True)
    assert clip.last=='EXISTING_REGION'
    clip.restore()
    assert source['shape'](h)[1]==(0,0,700,700)
finally:
    pet['destroy'](h)
message='PASS\nThree on/off cycles and stop restored the test surface. Ambiguous, ordinary, cloaked and pre-clipped windows skipped.\n'
(root/'qa'/'surface-test.txt').write_text(message,encoding='utf-8')
print(message)
