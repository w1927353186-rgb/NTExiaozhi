"""Geometry of the desktop avatar surface. Never read chat contents or send input."""
import ctypes as c
from ctypes import wintypes as w
from pathlib import Path
import sqlite3
import json
import time

u=c.WinDLL('user32',use_last_error=True)
k=c.WinDLL('kernel32',use_last_error=True)
d=c.WinDLL('dwmapi',use_last_error=True)
ptr=c.c_void_p
def api(dll,name,result,*args):
    f=getattr(dll,name)
    f.restype,f.argtypes=result,args
    return f

callback=c.WINFUNCTYPE(w.BOOL,ptr,c.c_ssize_t)
enum=api(u,'EnumWindows',w.BOOL,callback,c.c_ssize_t)
visible=api(u,'IsWindowVisible',w.BOOL,ptr)
rect=api(u,'GetWindowRect',w.BOOL,ptr,ptr)
style=api(u,'GetWindowLongW',w.DWORD,ptr,c.c_int)
get_pid=api(u,'GetWindowThreadProcessId',w.DWORD,ptr,ptr)
get_class=api(u,'GetClassNameW',c.c_int,ptr,w.LPWSTR,c.c_int)
dpi=api(u,'GetDpiForWindow',c.c_uint,ptr)
aware=api(u,'SetProcessDpiAwarenessContext',w.BOOL,ptr)
openprocess=api(k,'OpenProcess',ptr,w.DWORD,w.BOOL,w.DWORD)
getpath=api(k,'QueryFullProcessImageNameW',w.BOOL,ptr,w.DWORD,w.LPWSTR,ptr)
close=api(k,'CloseHandle',w.BOOL,ptr)
get_attr=api(d,'DwmGetWindowAttribute',c.c_long,ptr,w.DWORD,ptr,w.DWORD)
layer=api(u,'GetLayeredWindowAttributes',w.BOOL,ptr,ptr,ptr,ptr)
region_box=api(u,'GetWindowRgnBox',c.c_int,ptr,ptr)
gdi=c.WinDLL('gdi32',use_last_error=True)
rect_region=api(gdi,'CreateRectRgn',ptr,c.c_int,c.c_int,c.c_int,c.c_int)
subtract=api(gdi,'CombineRgn',c.c_int,ptr,ptr,ptr,c.c_int)
equal=api(gdi,'EqualRgn',w.BOOL,ptr,ptr)
free=api(gdi,'DeleteObject',w.BOOL,ptr)
get_region=api(u,'GetWindowRgn',c.c_int,ptr,ptr)
set_region=api(u,'SetWindowRgn',c.c_int,ptr,ptr,w.BOOL)

def layer_state(h):
    key,opacity,flags=w.DWORD(),c.c_ubyte(),w.DWORD()
    if layer(h,c.byref(key),c.byref(opacity),c.byref(flags)):
        return key.value,opacity.value,flags.value

def shape(h):
    r=w.RECT()
    kind=region_box(h,c.byref(r))
    return kind,(r.left,r.top,r.right,r.bottom)

def desktop_host(pid):
    handle=openprocess(0x1000,False,pid)
    if not handle:
        return False
    try:
        path=c.create_unicode_buffer(1024)
        size=w.DWORD(1024)
        if not getpath(handle,0,path,c.byref(size)):
            return False
        p=Path(path.value)
        return (p.name.lower()=='chatgpt.exe' and p.parent.name.lower()=='app'
                and p.parents[1].name.lower().startswith('openai.codex_')
                and p.parents[1].name.lower().endswith('__2p2nqsd0c76g0')
                and p.parents[2].name.lower()=='windowsapps')
    finally:
        close(handle)

def widget_bounds():
    path=Path.home()/'.codex'/'.codex-global-state.sqlite'
    try:
        db=sqlite3.connect(path.as_uri()+'?mode=ro',uri=True,timeout=.02)
        try:
            row=db.execute("SELECT value FROM settings WHERE scope='global' AND key='electron-avatar-overlay-bounds'").fetchone()
            if not row: return None
            data=json.loads(row[0])
            return data['x'],data['y']
        finally: db.close()
    except (sqlite3.Error,ValueError,KeyError,TypeError):
        return None

def surfaces():
    hits=[]
    @callback
    def visit(h,_):
        if not visible(h):return True
        r=w.RECT()
        if not rect(h,c.byref(r)):return True
        ratio=(dpi(h) or 96)/96
        width,height=(r.right-r.left)/ratio,(r.bottom-r.top)/ratio
        if not (5<width and 5<height and style(h,-20)&8):return True
        cls=c.create_unicode_buffer(72)
        get_class(h,cls,72)
        pid=w.DWORD()
        get_pid(h,c.byref(pid))
        if not desktop_host(pid.value):return True
        cloak=w.DWORD()
        get_attr(h,14,c.byref(cloak),4)
        hits.append(dict(hwnd=h,kind=cls.value,pid=pid.value,x=round(r.left/ratio,2),y=round(r.top/ratio,2),
                         width=round(width,2),height=round(height,2),scale=ratio,
                         style=hex(style(h,-16)),extra=hex(style(h,-20)),cloaked=cloak.value,
                         layer=layer_state(h),shape=shape(h)))
        return True
    enum(visit,0)
    return hits

def handle_matches(h,pid):
    """Only this packaged host's non-activating overlay class, never normal app windows."""
    owner=w.DWORD()
    name=c.create_unicode_buffer(72)
    get_pid(h,c.byref(owner))
    get_class(h,name,72)
    return (owner.value==pid and name.value=='Chrome_WidgetWin_1' and
            desktop_host(pid) and style(h,-16) & 0xefffffff == 0x04000000 and
            style(h,-20) in (0x280088,0x2800a8))

def cutout(item,point):
    if point is None or item['cloaked'] or item['kind']!='Chrome_WidgetWin_1':
        return None
    if item['style']!='0x14000000' or item['extra'] not in ('0x280088','0x2800a8'):
        return None
    w0,h0=item['width'],item['height']
    x,y=point[0]-item['x'],point[1]-item['y']
    # Only the bounded area around the saved avatar anchor. Reject ambiguous,
    # ordinary, small, or off-monitor windows. Leave all other pixels alone.
    if not (460<=w0<=1024 and 440<=h0<=3000 and 0<=x<w0 and 0<=y<h0):
        return None
    x0,y0=max(0,x-87),max(0,y-118)
    x1,y1=min(w0,x+215),min(h0,y+205)
    if (x1-x0)*(y1-y0)>.25*w0*h0:
        return None
    return tuple(round(t*item['scale']) for t in (w0,h0,x0,y0,x1,y1))

def make_region(spec):
    width,height,*box=spec
    full=rect_region(0,0,width,height)
    part=rect_region(*box)
    try:
        if not full or not part or subtract(full,full,part,4)<2:
            if full:free(full)
            return None
        return full
    finally:
        if part:free(part)

def same(h,spec):
    current=rect_region(0,0,0,0)
    desired=make_region(spec)
    try:
        return bool(current and desired and get_region(h,current)>1 and equal(current,desired))
    finally:
        if current:free(current)
        if desired:free(desired)

class AvatarSurface:
    """Transient Windows clipping for the standalone companion layer only."""
    def __init__(self):
        self.active=None
        self.last=''
        self.next_check=0

    def restore(self):
        if not self.active:return
        h,pid,spec=self.active
        if handle_matches(h,pid) and same(h,spec):
            if not set_region(h,None,True):
                return
        self.active=None

    def sync(self,enabled):
        if not enabled:
            self.restore()
            self.next_check=0
            self.last='OFF'
            return
        if time.monotonic()<self.next_check:return
        self.next_check=time.monotonic()+(.45 if self.active else .1)
        point=widget_bounds()
        if point is None:return
        candidates=[(i['hwnd'],i['pid'],cutout(i,point)) for i in surfaces()]
        candidates=[hit for hit in candidates if hit[2] is not None]
        if len(candidates)!=1:
            if self.active:self.restore()
            self.last='NO_UNIQUE_SURFACE'
            return
        h,pid,spec=candidates[0]
        if not handle_matches(h,pid):return
        if self.active and self.active[:2]!=(h,pid):
            self.restore()
            if self.active:return
        if same(h,spec):
            self.active=(h,pid,spec)
            self.last='MASKED'
            return
        if shape(h)[0]!=0 and not (self.active and same(h,self.active[2])):
            self.last='EXISTING_REGION'
            return
        region=make_region(spec)
        if region:
            if set_region(h,region,True):
                self.active=(h,pid,spec)
                self.last='MASKED' if same(h,spec) else 'UNVERIFIED'
            else:
                free(region)
                self.last='FAILED'

if __name__=='__main__':
    aware(-4)
    point=widget_bounds()
    for item in surfaces():
        spec=cutout(item,point)
        if spec:
            print('Matched avatar layer',spec,'confirmed',handle_matches(item['hwnd'],item['pid']),
                  'masked',same(item['hwnd'],spec))
