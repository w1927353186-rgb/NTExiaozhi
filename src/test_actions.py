"""Exercise only Xiaozhi's isolated, offscreen HWND and the actual HMENU it builds."""
import ctypes as c
from ctypes import wintypes as w
import mmap
from pathlib import Path
import runpy
import time

root = Path(__file__).resolve().parents[1]
app = runpy.run_path(str(root/'src'/'companion.pyw'))
Player, api, USER, ptr = (app[k] for k in ('Player','api','USER','ptr'))
DOWN, UP, LEFT_DOWN, LEFT_UP, LEFT_DOUBLE, MOVE = (app[k] for k in
    ('DOWN','UP','LEFT_DOWN','LEFT_UP','LEFT_DOUBLE','MOVE'))
class_style = api(USER,'GetClassLongW',w.DWORD,ptr,c.c_int)
item_count = api(USER,'GetMenuItemCount',c.c_int,ptr)
item_text = api(USER,'GetMenuStringW',c.c_int,ptr,w.UINT,w.LPWSTR,c.c_int,w.UINT)
item_id = api(USER,'GetMenuItemID',w.UINT,ptr,c.c_int)
menu_valid = api(USER,'IsMenu',w.BOOL,ptr)
report = []

class ActionTest(Player):
    def choose_action(self, menu, pt):
        assert self.in_menu and item_count(menu)==5
        assert (pt.x,pt.y)==(self.dest.x+self.width//2,self.dest.y+self.height//2)
        names=[]
        for j in range(5):
            value=c.create_unicode_buffer(80)
            assert item_text(menu,j,value,len(value),0x400)>0
            assert item_id(menu,j)==j+1
            names.append(value.value)
        assert names==['旋转','扭腰','无奈','跳舞','吃薯条'], names
        self.labels=names
        self.checked_menu=menu
        return super().choose_action(menu,pt)

    def choose(self,number):
        self.test_choice=number
        self.click_test(DOWN,UP)
        assert not self.in_menu and not menu_valid(self.checked_menu)
        assert self.test_choice==0 and self.error is None,self.error

    def idle(self):
        assert not self.active and not self.armed and self.anchor is None and not self.in_menu
        assert self.frame==0 and self.clip.name=='spin' and self.displayed is self.clip
        assert c.string_at(self.bits,self.byte_count)==self.initial
        self.check_position()

    def finish(self):
        name=self.clip.name
        assert self.active
        count=self.clip.count
        for j in range(1,count):
            self.start=time.perf_counter()-(j+.15)/60
            self.tick()
            assert self.active and self.frame==j and self.clip.name==name
        self.start=time.perf_counter()-(count+.5)/60
        self.tick()
        self.idle()
        report.append(f'{name} ({count} frames) complete, front and original position restored')

    def exercise(self):
        self.center=(self.height//2<<16)|(self.width//2)
        self.expected=self.dest.x,self.dest.y
        self.initial=c.string_at(self.bits,self.byte_count)
        assert class_style(self.window,-26)&app['CS_DBLCLKS']
        for key,clip in self.clips.items():
            size=clip.count
            assert clip.decode(0)==self.initial
            if key!='spin':
                assert clip.decode(size-1)==self.initial
            assert clip.decode(size//2)!=self.initial
        self.choose(0)
        self.idle()
        report.append('Verified native menu labels in order: '+' / '.join(self.labels))
        self.click_test(LEFT_DOWN,LEFT_UP)
        self.idle()
        # A held / moved second tap stays a drag, including movement before release.
        self.click_test(LEFT_DOUBLE)
        assert self.pending_double
        self.pressed_at-=.25
        self.move_drag(*self.grab_origin)
        assert self.lift_frame is not None and not self.pending_double
        self.expect_pointer(*self.grab_origin)
        self.end_drag(True)
        self.idle()
        self.click_test(LEFT_DOWN,LEFT_UP,LEFT_DOUBLE,0x1f,LEFT_UP)
        self.idle()
        self.click_test(LEFT_DOWN,LEFT_UP,LEFT_DOUBLE,LEFT_UP)
        assert self.clip.name=='fall' and not self.lift_draws>1
        self.finish()
        report.append('Single, double, second press held and cancellation passed')
        for i,key in enumerate(['spin','waist','shrug','dance','snack'],1):
            self.choose(i)
            assert self.active and self.clip.name==key
            if key=='snack':
                assert self.clip.count==276 and self.clip.duration==4600
            self.finish()
        self.choose(5)
        # The desktop player advances at most one frame per timer callback.
        for j in range(1,115):
            self.start=time.perf_counter()-(j+.15)/60
            self.tick()
        assert self.clip.name=='snack' and self.frame==114
        # Exercise the same full reversal used by the dance test.
        self.exercise_drag(-80,27)
        assert self.active and self.clip.name=='snack'
        self.start=time.perf_counter()-115.15/60
        self.tick()
        assert self.frame==115
        self.choose(3)
        assert self.active and self.clip.name=='shrug'
        report.append('Snack paused for dragging, resumed and switched to another action')
        self.choose(2)
        self.choose(4)
        assert self.clip.name=='dance'
        self.choose(0)
        assert self.clip.name=='dance'
        self.exercise_drag(-80,27)
        assert self.active and self.clip.name=='dance'
        self.click_test(LEFT_DOWN,LEFT_UP,LEFT_DOUBLE,LEFT_UP)
        assert self.clip.name=='fall'
        self.finish()
        report.append('Menu changes, dismissal, dragging while dancing and double-click interruption passed')
        app['post'](self.window,app['CLOSE'],0,0)

if __name__=='__main__':
    app['set_dpi'](-4)
    with (root/'assets'/'spin.xzm').open('rb') as f:
        with mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ) as data:
            case=ActionTest(data,True)
            case.run()
            assert not case.window and not case.error
    text='PASS\n'+'\n'.join(report)+'\n'
    (root/'qa'/'actions-test.txt').write_text(text,encoding='utf-8')
    print(text)
