"""小吱. Left drag, double-click to fall, right-click for five actions. Model: 异环/矩阵映画.
Only presents ready-to-display local buffers. No network or global hooks.
"""
from contextlib import ExitStack
import ctypes as c
from ctypes import wintypes as w
import math
import mmap
from pathlib import Path
import random
import sqlite3
import struct
import sys
import time
import traceback
import zlib

ROOT = Path(__file__).resolve().parent.parent
CLASS = 'XiaozhiMouse_Local_59f4db39'
TITLE = '小吱 · 鼠装'
FRAMES = 246
DURATION = FRAMES*1000//60
MENU = (('旋转','spin'),('扭腰','waist'),('无奈','shrug'),('跳舞','dance'),('吃薯条','snack'))
ACTION_FRAMES = dict(spin=FRAMES, waist=192, shrug=150, dance=192, snack=276, fall=168)
CS_DBLCLKS = 0x0008
USER = c.WinDLL('user32', use_last_error=True)
GDI = c.WinDLL('gdi32', use_last_error=True)
KRNL = c.WinDLL('kernel32', use_last_error=True)
ptr, uint, sint = c.c_void_p, c.c_uint, c.c_int
longptr, uptr = c.c_ssize_t, c.c_size_t
proc_t = c.WINFUNCTYPE(longptr, ptr, uint, uptr, longptr)

def api(dll, name, result, *types):
    fn = getattr(dll, name)
    fn.restype, fn.argtypes = result, types
    return fn

class ClassInfo(c.Structure):
    _fields_ = [('style',uint), ('callback',proc_t), ('extra',sint), ('winextra',sint),
                ('instance',ptr), ('icon',ptr), ('cursor',ptr), ('background',ptr),
                ('menu',w.LPCWSTR), ('name',w.LPCWSTR)]

class Blend(c.Structure):
    _fields_ = [('op',c.c_byte), ('flags',c.c_byte), ('opacity',c.c_ubyte), ('perpixel',c.c_byte)]

class MonitorInfo(c.Structure):
    _fields_ = [('size',uint),('screen',w.RECT),('work',w.RECT),('flags',uint)]

monitor_at = api(USER,'MonitorFromPoint',ptr,w.POINT,uint)
monitor_info = api(USER,'GetMonitorInfoW',sint,ptr,ptr)
module = api(KRNL,'GetModuleHandleW',ptr,w.LPCWSTR)
mutex = api(KRNL,'CreateMutexW',ptr,ptr,sint,w.LPCWSTR)
close_handle = api(KRNL,'CloseHandle',sint,ptr)
register = api(USER,'RegisterClassW',w.ATOM,c.POINTER(ClassInfo))
unregister = api(USER,'UnregisterClassW',sint,w.LPCWSTR,ptr)
load_cursor = api(USER,'LoadCursorW',ptr,ptr,ptr)
create = api(USER,'CreateWindowExW',ptr,uint,w.LPCWSTR,w.LPCWSTR,uint,sint,sint,sint,sint,ptr,ptr,ptr,ptr)
default = api(USER,'DefWindowProcW',longptr,ptr,uint,uptr,longptr)
position = api(USER,'SetWindowPos',sint,ptr,ptr,sint,sint,sint,sint,uint)
destroy = api(USER,'DestroyWindow',sint,ptr)
quit_loop = api(USER,'PostQuitMessage',None,sint)
read_msg = api(USER,'GetMessageW',sint,c.POINTER(w.MSG),ptr,uint,uint)
dispatch = api(USER,'DispatchMessageW',longptr,c.POINTER(w.MSG))
send = api(USER,'SendMessageW',longptr,ptr,uint,uptr,longptr)
post = api(USER,'PostMessageW',sint,ptr,uint,uptr,longptr)
find = api(USER,'FindWindowW',ptr,w.LPCWSTR,w.LPCWSTR)
capture = api(USER,'SetCapture',ptr,ptr)
captured = api(USER,'GetCapture',ptr)
release = api(USER,'ReleaseCapture',sint)
popup_create = api(USER,'CreatePopupMenu',ptr)
popup_append = api(USER,'AppendMenuW',sint,ptr,uint,uptr,w.LPCWSTR)
popup_destroy = api(USER,'DestroyMenu',sint,ptr)
popup_track = api(USER,'TrackPopupMenuEx',uint,ptr,uint,sint,sint,ptr,ptr)
popup_end = api(USER,'EndMenu',sint)
foreground = api(USER,'GetForegroundWindow',ptr)
activate = api(USER,'SetForegroundWindow',sint,ptr)
to_screen = api(USER,'ClientToScreen',sint,ptr,ptr)
cursor_position = api(USER,'GetCursorPos',sint,ptr)
button_state = api(USER,'GetAsyncKeyState',c.c_short,sint)
system_metric = api(USER,'GetSystemMetrics',sint,sint)
window_rect = api(USER,'GetWindowRect',sint,ptr,ptr)
start_timer = api(USER,'SetTimer',uptr,ptr,uptr,uint,ptr)
stop_timer = api(USER,'KillTimer',sint,ptr,uptr)
sys_param = api(USER,'SystemParametersInfoW',sint,uint,uint,ptr,uint)
set_dpi = api(USER,'SetProcessDpiAwarenessContext',sint,ptr)
get_dpi = api(USER,'GetDpiForSystem',uint)
update = api(USER,'UpdateLayeredWindow',sint,ptr,ptr,ptr,ptr,ptr,ptr,uint,ptr,uint)
new_dc = api(GDI,'CreateCompatibleDC',ptr,ptr)
new_dib = api(GDI,'CreateDIBSection',ptr,ptr,ptr,uint,c.POINTER(ptr),ptr,uint)
select = api(GDI,'SelectObject',ptr,ptr,ptr)
delete = api(GDI,'DeleteObject',sint,ptr)
delete_dc = api(GDI,'DeleteDC',sint,ptr)
flush = api(GDI,'GdiFlush',sint)
CLOSE, TIMER, DOWN, UP, DOUBLE = 0x10, 0x113, 0x204, 0x205, 0x206
MOVE, LEFT_DOWN, LEFT_UP, LEFT_DOUBLE = 0x200, 0x201, 0x202, 0x203
DRAG_TIMER = 3
HOST_TIMER = 4
IDLE_TIMER = 5
IDLE_INTERVAL = 40
HOST_INTERVAL = 200
LIFT_MID = 48
HOLD_SECONDS = .16

def coords(point):
    return c.c_short(point).value, c.c_short(point>>16).value

def required(value):
    if not value:
        raise c.WinError(c.get_last_error())
    return value

def check(value, label):
    if not value:
        raise RuntimeError(label)

class PartnerSwitch:
    """Read one local preference, never change the app's state or selection."""
    def __init__(self, path=None):
        self.path = path or Path.home()/'.codex'/'.codex-global-state.sqlite'
        self.uri = self.path.as_uri()+'?mode=ro'
        self.previous = self.read()

    def read(self):
        # Short, read-only connections tolerate file replacement. Do not hold
        # a transaction or wait on the UI thread if the desktop app is writing.
        try:
            db = sqlite3.connect(self.uri, uri=True, timeout=0, isolation_level=None)
            try:
                row = db.execute("SELECT value FROM settings WHERE scope='global' "
                                 "AND key='electron-avatar-overlay-open'").fetchone()
            finally:
                db.close()
        except sqlite3.Error:
            return None
        if row is None:
            return None
        return {'true': True, 'false': False, '1': True, '0': False}.get(str(row[0]).strip().lower())

    def closed(self):
        # The user can still explicitly start the local player while the native
        # overlay is off. A later on -> off must always terminate that player.
        current = self.read()
        if current is None:
            return False
        close = self.previous is True and current is False
        self.previous = current
        return close

class Clip:
    def __init__(self, name, data, width, height):
        self.name, self.data = name, data
        tag, cw, ch, n = struct.unpack_from('<4sIII',data)
        check((tag,cw,ch,n)==(b'XZM1',width,height,ACTION_FRAMES[name]), 'Wrong clip: '+name)
        self.count, self.duration = n, n*1000/60
        self.offset = struct.unpack_from('<%dI'%(n+1),data,16)
        check(self.offset[0]==16+4*(n+1) and self.offset[-1]==len(data)
              and all(x<y for x,y in zip(self.offset,self.offset[1:])), 'Corrupt index: '+name)

    def decode(self, index):
        lo,hi = self.offset[index:index+2]
        return zlib.decompress(self.data[lo:hi])

class Rest:
    """Independent timing of the original mesh, eye morph and tail. No window movement."""
    def __init__(self, data, width, height):
        tag,cw,ch,self.nb,self.nt,self.nk,y0,y1,yt = struct.unpack_from('<4s8I',data)
        check((tag,cw,ch)==(b'XZI1',width,height) and (self.nb,self.nt,self.nk)==(33,49,6)
              and 0<y0<y1<yt<ch, 'Incompatible idle data')
        n=(self.nk+2)*self.nb+self.nt
        self.offset=struct.unpack_from('<%dI'%(n+1),data,36)
        check(self.offset[0]==36+4*(n+1) and self.offset[-1]==len(data)
              and all(x<y for x,y in zip(self.offset,self.offset[1:])), 'Corrupt idle index')
        self.data=data
        self.edges=[y*width*4 for y in (0,y0,y1,yt,ch)]
        self.previous=(None,)*4
        self.ready=0.
        self.blink=0.

    def begin(self, now):
        self.ready=now+.55
        self.blink=self.ready+random.uniform(2.65,4.35)
        self.previous=(None,)*4

    def pose(self, now):
        t=max(0.,now-self.ready)
        # A slightly shorter inhale, longer exhale, and a separate slow tail arc.
        phase=math.tau*t/4.48+.12*math.sin(math.tau*t/15.3)
        breath=.5-.5*math.cos(phase+.24*(1.-math.cos(phase)))
        tail=math.sin(math.tau*t/5.87+.24*math.sin(math.tau*t/12.1))
        tail*=min(1.,t/.92)*(.87+.13*math.cos(math.tau*t/17.6))
        dt=now-self.blink
        lid=0
        if dt>=.251:
            self.blink=now+random.uniform(4.5,8.5)
        elif dt>=0:
            # Quick close, brief contact, gentler reopen.
            for end,shape in ((.037,2),(.069,4),(.135,5),(.169,3),(.205,2),(.251,1)):
                if dt<end:
                    lid=shape
                    break
        return round((self.nb-1)*breath),lid,round((self.nt-1)*(.5+.5*tail))

    def bands(self, pose):
        b,k,t=pose
        return (b,(k+1)*self.nb+b,(self.nk+1)*self.nb+b,(self.nk+2)*self.nb+t)

    def draw(self, bits, pose):
        ids=self.bands(pose)
        if ids==self.previous:
            return False
        flush()
        for j,idx in enumerate(ids):
            if idx==self.previous[j]:
                continue
            lo,hi=self.offset[idx:idx+2]
            pixels=zlib.decompress(self.data[lo:hi])
            start,end=self.edges[j:j+2]
            check(len(pixels)==end-start,'Invalid idle frame')
            c.memmove(bits.value+start,pixels,end-start)
        self.previous=ids
        return True

class Player:
    def __init__(self, data, test):
        self.data, self.test = data, test
        self.host = None if test else PartnerSwitch()
        magic, self.width, self.height, n = struct.unpack_from('<4sIII',data)
        check(magic == b'XZM1' and n == FRAMES and 96 <= self.width <= 768
              and self.height <= 864, 'Invalid playback data')
        self.clips = {'spin': Clip('spin',data,self.width,self.height)}
        self.clip = self.clips['spin']
        self.displayed = None
        self.resting = None
        self.rest_draws = 0
        self.resources = ExitStack()
        self.in_menu = self.closing = False
        self.test_choice = 0
        self.pending_double = self.clean_click = False
        self.byte_count = self.width*self.height*4
        self.lift = (ROOT/'assets'/'lift.xzm').read_bytes()
        tag,lw,lh,lcount,hx,hy = struct.unpack_from('<4s5I',self.lift)
        check(tag==b'XZM2' and lcount==2*LIFT_MID+1 and (lw,lh)==(342,414),'Lift asset mismatch')
        self.hook = hx,hy
        self.lift_size = w.SIZE(lw,lh)
        self.lift_offsets = struct.unpack_from('<%dI'%(lcount+1),self.lift,24)
        check(self.lift_offsets[-1]==len(self.lift),'Truncated lift data')
        self.lift_bmp,self.lift_bits = None,ptr()
        self.lift_frame = None
        # Match the face centers across the hanging and standing canvases.
        self.shift = ((self.width-lw)//2,(self.height-lh)//2-4)
        self.lift_draws = 0
        self.instance = required(module(None))
        self.name = CLASS + ('_Test' if test else '')
        self.classinfo = ClassInfo(CS_DBLCLKS, proc_t(self.messages), 0, 0, self.instance,
                                   None, load_cursor(None,32512), None, None, self.name)
        self.active = self.armed = False
        self.anchor = None
        self.window = self.dc = self.bmp = self.old = None
        self.bits = ptr()
        self.frame = -1
        self.error = None
        self.draws = self.turns = self.skips = self.biggest_step = 0
        self.idle_checks = 0
        self.repeated = False

    def open(self):
        # Only page in the poses used. All 3-D rendering has already been done.
        with (ROOT/'assets'/'idle.xzi').open('rb') as fp:
            idle_data=self.resources.enter_context(mmap.mmap(fp.fileno(),0,access=mmap.ACCESS_READ))
        self.resting=Rest(idle_data,self.width,self.height)
        for name in ACTION_FRAMES:
            if name=='spin':
                continue
            with (ROOT/'assets'/(name+'.xzm')).open('rb') as fp:
                pixels = self.resources.enter_context(mmap.mmap(fp.fileno(),0,access=mmap.ACCESS_READ))
            self.clips[name] = Clip(name,pixels,self.width,self.height)
        work = w.RECT()
        required(sys_param(0x30,0,c.byref(work),0))  # primary work area, excluding taskbar
        dpi = get_dpi()
        x = work.right-self.width-round(24*dpi/96)
        y = work.bottom-self.height-round(14*dpi/96)
        if self.test:
            x = y = -24000
        elif '--at' in sys.argv:
            i = sys.argv.index('--at')
            x,y = map(int,sys.argv[i+1:i+3])
        self.dest = w.POINT(x,y)
        self.size = w.SIZE(self.width,self.height)
        self.origin = w.POINT(0,0)
        self.blend = Blend(0,0,255,1)
        self.dc = required(new_dc(None))
        hdr = c.create_string_buffer(struct.pack('<IiiHHIIiiII',40,self.width,-self.height,
                                                 1,32,0,self.byte_count,0,0,0,0))
        self.bmp = required(new_dib(self.dc,hdr,0,c.byref(self.bits),None,0))
        lw,lh = self.lift_size.cx,self.lift_size.cy
        hdr = c.create_string_buffer(struct.pack('<IiiHHIIiiII',40,lw,-lh,1,32,0,lw*lh*4,0,0,0,0))
        self.lift_bmp = required(new_dib(self.dc,hdr,0,c.byref(self.lift_bits),None,0))
        self.old = required(select(self.dc,self.bmp))
        # Per-pixel alpha, no activation, no taskbar button. Never take keyboard focus.
        self.window = required(create(0x08080080 if self.test else 0x08080088, self.name,TITLE,0x80000000,x,y,
                                      self.width,self.height,None,None,self.instance,None))
        self.present(0)
        required(position(self.window,0 if self.test else -1,x,y,self.width,self.height,0x50))
        if not self.test:
            required(position(self.window,-1,0,0,0,0,0x13))
        if self.host is not None:
            required(start_timer(self.window,HOST_TIMER,HOST_INTERVAL,None))
        self.begin_idle()
        if self.test:
            self.exercise()

    def begin_idle(self):
        if self.closing:
            return
        self.resting.begin(time.perf_counter())
        required(start_timer(self.window,IDLE_TIMER,IDLE_INTERVAL,None))

    def idle_tick(self):
        if self.active or self.closing or self.anchor is not None or self.lift_frame is not None:
            return
        now=time.perf_counter()
        if now<self.resting.ready:
            return
        if self.resting.draw(self.bits,self.resting.pose(now)):
            self.displayed=self.resting
            required(update(self.window,None,c.byref(self.dest),c.byref(self.size),self.dc,
                            c.byref(self.origin),0,c.byref(self.blend),2))
            self.rest_draws+=1

    def present(self, index):
        if index == self.frame and self.displayed is self.clip:
            return
        buf = self.clip.decode(index)
        check(len(buf)==self.byte_count, 'Frame length error')
        flush()
        c.memmove(self.bits, buf, self.byte_count)
        required(update(self.window,None,c.byref(self.dest),c.byref(self.size),self.dc,
                        c.byref(self.origin),0,c.byref(self.blend),2))
        if self.test and self.active and self.clip.name=='spin' and self.displayed is self.clip:
            step = (index or FRAMES)-self.frame
            check(step>0,'Reverse motion')
            self.biggest_step = max(self.biggest_step,step)
            self.skips += step-1
        self.frame = index
        self.displayed = self.clip
        self.draws += 1

    def play(self, name):
        if self.closing or not self.window or self.anchor is not None:
            return
        if self.active and self.clip.name==name:
            return
        stop_timer(self.window,IDLE_TIMER)
        self.active = False
        self.clip = self.clips[name]
        self.present(0)
        self.start = time.perf_counter()
        self.active = True
        self.turns += int(name=='spin')
        required(start_timer(self.window,1,10,None))

    def choose_action(self, menu, pt):
        if self.test:
            selected, self.test_choice = self.test_choice, 0
            return selected
        # A native popup needs a foreground owner for outside-click dismissal.
        # Give focus back only if the user did not choose a different window.
        previous = foreground()
        if previous!=self.window:
            activate(self.window)
        try:
            # TPM_RETURNCMD | TPM_NONOTIFY | TPM_RIGHTBUTTON
            return popup_track(menu,0x182,pt.x,pt.y,self.window,None)
        finally:
            if self.window:
                post(self.window,0,0,0)
                if previous and previous!=self.window and foreground()==self.window:
                    activate(previous)

    def show_menu(self, point):
        if self.in_menu or self.closing:
            return
        pt = w.POINT(*coords(point))
        required(to_screen(self.window,c.byref(pt)))
        menu = required(popup_create())
        self.in_menu = True
        try:
            for command,(label,_) in enumerate(MENU,1):
                required(popup_append(menu,0,command,label))
            command = self.choose_action(menu,pt)
        finally:
            self.in_menu = False
            popup_destroy(menu)
            if self.closing and self.window:
                post(self.window,CLOSE,0,0)
        if 1<=command<=len(MENU) and not self.closing:
            self.play(MENU[command-1][1])

    def hit(self, point):
        x, y = coords(point)
        if self.frame<0 or not (0<=x<self.width and 0<=y<self.height):
            return False
        return c.c_ubyte.from_address(self.bits.value+4*(self.width*y+x)+3).value >= 8

    def start_drag(self, point, double=False):
        if self.anchor is not None or not self.hit(point):
            self.clean_click = False
            return
        self.pending_double = double and self.clean_click
        self.clean_click = False
        self.armed = False
        self.dragged = False
        self.anchor = coords(point)
        self.pressed_at = time.perf_counter()
        self.grab_origin = self.dest.x+self.anchor[0],self.dest.y+self.anchor[1]
        self.last_cursor = self.grab_origin
        capture(self.window)
        # A non-activating window can lose mouse messages outside its visible
        # pixels. Check only the held button for the duration of this drag.
        self.primary_button = 2 if system_metric(23) else 1  # SM_SWAPBUTTON
        required(start_timer(self.window,DRAG_TIMER,10,None))

    def lift_pose(self, now, dx, dy=0):
        if self.lift_frame is None:
            required(select(self.dc,self.lift_bmp))
            self.lift_started = self.updated_at = now
            self.angle,self.speed = 0.,-24.
        # The pointer is the pivot. Travel drives sway, then gravity and damping settle it.
        dt = min(.04, max(0., now-self.updated_at))
        self.updated_at = now
        self.speed += (-76.*self.angle - 8.8*self.speed)*dt
        self.angle = min(12.,max(-12.,self.angle+self.speed*dt-dx*.214+dy*.016))
        index = LIFT_MID + round(self.angle*LIFT_MID/12.)
        at = w.POINT(self.last_cursor[0]-self.hook[0],self.last_cursor[1]-self.hook[1])
        if index==self.lift_frame:
            required(position(self.window,None,at.x,at.y,0,0,0x15))
            return
        lo,hi = self.lift_offsets[index:index+2]
        buf = zlib.decompress(self.lift[lo:hi])
        check(len(buf)==self.lift_size.cx*self.lift_size.cy*4, 'Lift frame length error')
        flush()
        c.memmove(self.lift_bits,buf,len(buf))
        required(update(self.window,None,c.byref(at),c.byref(self.lift_size),self.dc,
                        c.byref(self.origin),0,c.byref(self.blend),2))
        self.lift_frame = index
        self.lift_draws += 1

    def move_drag(self, screen_x, screen_y, releasing=False):
        now = time.perf_counter()
        if self.lift_frame is None:
            distance = max(abs(screen_x-self.grab_origin[0]),abs(screen_y-self.grab_origin[1]))
            if distance<max(3,system_metric(68)) and (releasing or now-self.pressed_at<HOLD_SECONDS):
                return
            self.pending_double = False
            self.dragged = True
        dx,dy = screen_x-self.last_cursor[0],screen_y-self.last_cursor[1]
        moved = dx!=0 or dy!=0
        self.last_cursor = screen_x,screen_y
        # Only the initial click test uses the body hit location. Every subsequent
        # position uses the exact projected tip, regardless of where she was grabbed.
        x = screen_x-self.hook[0]-self.shift[0]
        y = screen_y-self.hook[1]-self.shift[1]
        self.dest.x,self.dest.y = x,y
        if releasing:
            if self.lift_frame is None and moved:
                self.keep_on_screen()
                required(position(self.window,None,self.dest.x,self.dest.y,0,0,0x15))
            return
        if self.lift_frame is not None and not moved:
            if now-self.updated_at < .009 or (abs(self.angle)<.1 and abs(self.speed)<.5):
                return
        self.lift_pose(now,dx,dy)

    def keep_on_screen(self):
        # Never constrain the actual cursor or lifted sprite. On drop, prevent
        # the standing pose being stranded below the taskbar or outside the screen.
        if self.test:
            return
        info = MonitorInfo()
        info.size = c.sizeof(info)
        monitor = monitor_at(w.POINT(*self.last_cursor),2)
        if monitor and monitor_info(monitor,c.byref(info)):
            self.dest.x = max(info.work.left,min(info.work.right-self.width,self.dest.x))
            self.dest.y = max(info.work.top,min(info.work.bottom-self.height,self.dest.y))

    def end_drag(self, clicked=False):
        if self.anchor is None:
            return
        self.clean_click = clicked and not self.dragged
        fall = self.clean_click and self.pending_double
        self.pending_double = False
        self.anchor = None
        stop_timer(self.window,DRAG_TIMER)
        if self.lift_frame is not None:
            if self.active:
                self.start += time.perf_counter()-self.lift_started
            self.keep_on_screen()
            self.lift_frame = None
            required(select(self.dc,self.bmp))
            if not self.active and not self.closing:
                self.begin_idle()
                if self.displayed is self.resting:
                    self.present(0)
            required(update(self.window,None,c.byref(self.dest),c.byref(self.size),self.dc,
                            c.byref(self.origin),0,c.byref(self.blend),2))
        if captured()==self.window:
            release()
        if fall:
            self.clean_click = False
            self.play('fall')

    def track_drag(self):
        if self.anchor is None or self.test:
            return
        point = w.POINT()
        if not cursor_position(c.byref(point)):
            self.end_drag()
            return
        if not (button_state(self.primary_button) & 0x8000):
            self.move_drag(point.x,point.y,True)
            self.end_drag(True)
            return
        self.move_drag(point.x,point.y)

    def tick(self):
        if not self.active or self.lift_frame is not None:
            return
        ms = (time.perf_counter()-self.start)*1000
        # On a late Windows timer tick, catch up without skipping a viewing angle.
        # If the PC was suspended, restore idle immediately on resume.
        n, duration = self.clip.count, self.clip.duration
        if (ms>=duration and self.frame==n-1) or ms>duration+500:
            stop_timer(self.window,1)
            if self.clip.name!='spin':
                self.active = False
            self.clip = self.clips['spin']
            self.present(0)
            self.active = False
            self.elapsed = ms
            self.begin_idle()
        else:
            self.present(min(self.frame+1,n-1,int(ms*n/duration)))

    def messages(self, hwnd, msg, wp, lp):
        try:
            if msg==0x21:
                return 3  # MA_NOACTIVATE
            if msg==0x7b:
                return 0
            if msg in (LEFT_DOWN,LEFT_DOUBLE):
                if not self.in_menu:
                    self.start_drag(lp,msg==LEFT_DOUBLE)
                return 0
            if msg in (MOVE,LEFT_UP) and self.anchor is not None:
                if msg==LEFT_UP or wp & 1:
                    # Query screen coordinates to avoid feedback from the window
                    # moving or changing size underneath a held pointer.
                    pt = w.POINT()
                    if self.test or not cursor_position(c.byref(pt)):
                        x,y = coords(lp)
                        ox,oy = self.shift if self.lift_frame is not None else (0,0)
                        pt = w.POINT(self.dest.x+ox+x,self.dest.y+oy+y)
                    self.move_drag(pt.x,pt.y,msg==LEFT_UP)
                if msg==LEFT_UP or not (wp & 1):
                    self.end_drag(msg==LEFT_UP)
                return 0
            if msg in (DOWN,DOUBLE):
                if self.anchor is not None or self.in_menu:
                    return 0
                self.clean_click = False
                self.armed = self.hit(lp)
                if self.armed:
                    capture(hwnd)
                return 0
            if msg==UP:
                if self.anchor is not None:
                    return 0
                go = self.armed and self.hit(lp)
                self.armed = False
                if captured()==hwnd:
                    release()
                if go:
                    self.show_menu(lp)
                return 0
            if msg in (0x215,0x1f):
                self.armed = False
                self.end_drag()
            if msg==TIMER:
                if wp==1:
                    self.tick()
                elif wp==2 and self.test:
                    self.probe()
                elif wp==DRAG_TIMER:
                    self.track_drag()
                elif wp==IDLE_TIMER:
                    self.idle_tick()
                elif wp==HOST_TIMER and self.host is not None and self.host.closed():
                    stop_timer(hwnd,HOST_TIMER)
                    required(post(hwnd,CLOSE,0,0))
                return 0
            if msg==CLOSE:
                self.closing = True
                stop_timer(hwnd,IDLE_TIMER)
                if self.in_menu:
                    popup_end()
                    return 0
                stop_timer(hwnd,HOST_TIMER)
                stop_timer(hwnd,1)
                self.end_drag()
                destroy(hwnd)
                return 0
            if msg==2:
                self.window=None
                quit_loop(0)
                return 0
            return default(hwnd,msg,wp,lp)
        except Exception:
            self.error = traceback.format_exc()
            quit_loop(1)
            return 0

    def run(self):
        required(register(c.byref(self.classinfo)))
        try:
            self.open()
            msg = w.MSG()
            while True:
                result = read_msg(c.byref(msg),None,0,0)
                if result<0:
                    raise c.WinError(c.get_last_error())
                if not result:
                    break
                dispatch(c.byref(msg))
            if self.error:
                raise RuntimeError(self.error)
        finally:
            self.resources.close()
            if self.window:
                destroy(self.window)
            if self.old:
                select(self.dc,self.old)
            if self.bmp:
                delete(self.bmp)
            if self.lift_bmp:
                delete(self.lift_bmp)
            if self.dc:
                delete_dc(self.dc)
            unregister(self.name,self.instance)

    # The test sends events to this instance's off-screen HWND only.
    def click_test(self, *events):
        for event in events:
            send(self.window,event,0,self.center)

    def check_position(self):
        bounds = w.RECT()
        required(window_rect(self.window,c.byref(bounds)))
        ox,oy = self.shift if self.lift_frame is not None else (0,0)
        size = self.lift_size if self.lift_frame is not None else self.size
        check((bounds.left-ox,bounds.top-oy)==self.expected and
              (self.dest.x,self.dest.y)==self.expected, 'Unexpected position')
        check((bounds.right-bounds.left,bounds.bottom-bounds.top)==(size.cx,size.cy),
              'Wrong drag canvas')
        if self.lift_frame is not None:
            hx,hy = self.hook
            check((bounds.left+hx,bounds.top+hy)==self.last_cursor,'Pivot left pointer')
            alpha = c.c_ubyte.from_address(self.lift_bits.value+4*(hy*size.cx+hx)+3).value
            check(alpha>128,'Missing forelock at pointer')

    def expect_pointer(self, x, y):
        check(self.last_cursor==(x,y),'Screen pointer drift')
        self.expected = x-self.hook[0]-self.shift[0],y-self.hook[1]-self.shift[1]
        self.check_position()

    def exercise_drag(self, dx, dy):
        # Start off center. Include a release a few pixels beyond the last move.
        ax,ay = self.width//2+7,self.height//2-6
        def packed(x,y):
            return ((y & 0xffff)<<16) | (x & 0xffff)
        send(self.window,LEFT_DOWN,1,packed(ax,ay))
        check(self.anchor==(ax,ay),'Anchor offset')
        self.click_test(DOWN,UP)
        check(self.anchor==(ax,ay) and not self.armed,'Right click disrupted drag')
        sx,sy = self.expected[0]+ax+dx,self.expected[1]+ay+dy
        send(self.window,MOVE,1,packed(ax+dx,ay+dy))
        self.expect_pointer(sx,sy)
        check(self.lift_frame is not None and (self.lift_frame-LIFT_MID)*dx<0,'Swing direction')
        old = self.frame
        self.tick()
        check(self.frame==old,'Turn advanced through grab')
        hx,hy = self.hook
        send(self.window,MOVE,1,packed(hx,hy))
        self.expect_pointer(sx,sy)
        send(self.window,MOVE,1,packed(hx-dx,hy-dy))
        self.expect_pointer(sx-dx,sy-dy)
        check((self.lift_frame-LIFT_MID)*dx>0,'Reverse swing')
        send(self.window,LEFT_UP,0,packed(hx+2,hy-1))
        self.expected = self.expected[0]+2,self.expected[1]-1
        check(self.anchor is None and self.lift_frame is None and captured()!=self.window,'Drag release')
        self.click_test(MOVE)
        self.check_position()

    def exercise(self):
        self.center = ((self.height//2)<<16) | (self.width//2)
        check(self.frame==0 and self.hit(self.center) and not self.hit(0),'Alpha hit regions')
        self.initial = c.string_at(self.bits,self.byte_count)
        self.expected = self.dest.x,self.dest.y
        self.click_test(MOVE,LEFT_DOWN,LEFT_UP,0x7b)
        check(self.lift_draws==0,'Stationary click entered lift')
        send(self.window,LEFT_DOWN,1,0)
        check(self.anchor is None,'Grabbed transparent area')
        self.click_test(LEFT_DOWN)
        self.pressed_at-=.25
        self.move_drag(self.dest.x+self.anchor[0],self.dest.y+self.anchor[1])
        check(self.lift_frame==LIFT_MID,'Held click did not lift')
        self.expect_pointer(*self.grab_origin)
        self.lift_pose(time.perf_counter(),80)
        for i in range(125):
            self.lift_pose(self.updated_at+.016,0)
            self.check_position()
        check(self.lift_frame==LIFT_MID,'Swing did not settle')
        self.click_test(0x1f)
        check(self.anchor is None and self.lift_frame is None,'Drag cancellation')
        self.check_position()
        self.exercise_drag(-420,235)
        send(self.window,DOWN,0,0)
        send(self.window,UP,0,0)
        self.click_test(DOWN)
        send(self.window,UP,0,0)
        check(not self.active and self.turns==0 and self.draws==1,'Unexpected action')
        self.click_test(DOWN,UP)
        check(not self.active and not self.turns,'Cancelled menu triggered action')
        self.test_choice = 1
        self.click_test(DOWN,UP)
        check(self.active and self.turns==1,'Spin menu choice')
        required(start_timer(self.window,2,60,None))

    def probe(self):
        check(time.perf_counter()-self.start < DURATION/1000+2,'Timeout')
        if self.active:
            if self.frame>20 and not self.repeated:
                self.click_test(DOWN,UP,DOUBLE,UP)
                self.check_position()
                self.exercise_drag(204,-350)
                check(self.turns==1,'Busy click restarted the turn')
                self.repeated = True
            return
        if not self.idle_checks:
            self.rest = self.draws
        self.idle_checks+=1
        check(self.rest==self.draws and self.turns==1 and self.frame==0,'Idle state')
        if self.idle_checks<7:
            return
        check(self.initial==c.string_at(self.bits,self.byte_count),'Final pixels differ from idle')
        self.check_position()
        check(self.repeated and DURATION<=self.elapsed<DURATION+350 and self.draws==FRAMES+1 and not self.skips,'Timing')
        report = (f'PASS\nWindow {self.width} x {self.height} physical pixels\n'
                  f'Turns {self.turns}\nDuration {self.elapsed:.1f} ms\nDraws including initial idle {self.draws}\n'
                  f'Skipped {self.skips} of {FRAMES} frames\nLargest step {self.biggest_step}\n'
                  f'Cursor locked to tuft at {self.hook}. Rapid reversals and damping passed.\n'
                  'Left drag, off-center grab, release, cancellation and drag during spin passed\n'
                  f'Lift redraws {self.lift_draws}. Swing direction, damping and paused turn passed.\n'
                  'Standing window size and position restored on release.\n'
                  'Ignored hover, stationary click, transparent area and repeated right clicks\n'
                  'Front restored before the animated idle begins.\n')
        (ROOT/'qa'/'runtime.txt').write_text(report,encoding='utf-8')
        stop_timer(self.window,2)
        post(self.window,CLOSE,0,0)

def main():
    set_dpi(-4)
    if '--host-status' in sys.argv:
        print({True:'ON',False:'OFF',None:'UNKNOWN'}[PartnerSwitch().previous])
        return
    if '--status' in sys.argv:
        target = find(CLASS,TITLE)
        if not target:
            print('CLOSED')
            return
        bounds, pid = w.RECT(), w.DWORD()
        required(window_rect(target,c.byref(bounds)))
        required(api(USER,'GetWindowThreadProcessId',uint,ptr,ptr)(target,c.byref(pid)))
        style = api(USER,'GetWindowLongW',uint,ptr,sint)(target,-20)
        visible = api(USER,'IsWindowVisible',sint,ptr)(target)
        monitor = api(USER,'MonitorFromWindow',ptr,ptr,uint)(target,0)
        check(visible and monitor and (style & 0x08080088)==0x08080088,
              f'Window state {pid.value=} {visible=} {monitor=} style={style:08x} at {bounds.left},{bounds.top},{bounds.right},{bounds.bottom}')
        print('VISIBLE',pid.value,bounds.left,bounds.top,bounds.right,bounds.bottom,'TOPMOST NOACTIVATE')
        if '--actions' in sys.argv:
            flags=api(USER,'GetClassLongW',uint,ptr,sint)(target,-26)
            check(flags & CS_DBLCLKS,'Old desktop instance')
            print('DOUBLE_CLICK_ENABLED')
        return
    if '--exit' in sys.argv:
        target = find(CLASS,TITLE)
        if target:
            required(post(target,CLOSE,0,0))
        return
    test = '--selftest' in sys.argv
    if '--linked' in sys.argv and PartnerSwitch().previous is False:
        return
    lock = required(mutex(None,False,'Local\\'+CLASS+('_Test' if test else '')))
    try:
        if c.get_last_error()==183:
            return
        with (ROOT/'assets'/'spin.xzm').open('rb') as source:
            with mmap.mmap(source.fileno(),0,access=mmap.ACCESS_READ) as data:
                Player(data,test).run()
    finally:
        close_handle(lock)

if __name__=='__main__':
    try:
        main()
    except Exception:
        error='test-error.txt' if '--selftest' in sys.argv else 'startup-error.txt'
        (ROOT/'qa'/error).write_text(traceback.format_exc(),encoding='utf-8')
        raise
