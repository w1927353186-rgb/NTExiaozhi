"""Exercise the same layered window and timers used by the player, entirely offscreen."""
import ctypes as c
import json
import mmap
from pathlib import Path
import runpy
import time

root=Path(__file__).resolve().parents[1]
app=runpy.run_path(str(root/'src'/'companion.pyw'))
Player=app['Player']
DOWN,UP,LEFT_DOWN,LEFT_UP,LEFT_DOUBLE=[app[k] for k in ('DOWN','UP','LEFT_DOWN','LEFT_UP','LEFT_DOUBLE')]
checks=[]

class RestTest(Player):
    def exercise(self):
        self.center=(self.height//2<<16)|(self.width//2)
        self.expected=self.dest.x,self.dest.y
        self.initial=c.string_at(self.bits,self.byte_count)
        r=self.resting
        r.begin(0)
        r.blink=r.ready+2.8
        samples=[r.pose(r.ready+i/25) for i in range(165)]
        assert [k for b,k,t in samples if k]==[2,4,5,5,3,2,1]
        assert 4.5<=r.blink-(r.ready+3.08)<=8.5
        r.begin(0)
        preview=[]
        for j in range(440):
            if j in (0,160,320):
                r.blink=r.ready+{0:2.8,160:8.32,320:14.88}[j]
            preview.append(r.pose(r.ready+j/25))
        (root/'qa'/'idle-poses.json').write_text(json.dumps(preview),encoding='utf-8')
        def render(pose):
            r.draw(self.bits,pose)
            return c.string_at(self.bits,self.byte_count)
        neutral=render((0,0,24))
        assert max(abs(a-b) for a,b in zip(neutral,self.initial))<=20
        a,b,d,e,f=r.edges
        for i in range(33):
            at=render((i,0,24))
            assert at[e:]==neutral[e:]
            for j in range(1,6):
                v=render((i,j,24))
                assert v[:b]==at[:b] and v[d:]==at[d:] and v[b:d]!=at[b:d]
        for i in range(49):
            v=render((0,0,i))
            assert v[:e]==neutral[:e]
            # Each paw and toe must remain fixed even at the furthest tail angle.
            for y in range(294,self.height):
                # The tail meets the left outline at x=109, with subpixel antialiasing.
                off=(y*self.width+110)*4
                assert max(abs(p-q) for p,q in zip(v[off-4:off],neutral[off-4:off]))<=4
                assert v[off:(y+1)*self.width*4]==neutral[off:(y+1)*self.width*4]
        assert not r.draw(self.bits,(0,0,48))
        checks.append('All 313 compressed bands verified. Breath, eyes and tail independent. Both paws fixed.')
        self.displayed=r
        self.present(0)
        self.begin_idle()
        self.start_test=time.perf_counter()
        self.resting.blink=self.start_test+1.42
        self.stages=set()
        app['required'](app['start_timer'](self.window,2,16,None))

    def probe(self):
        elapsed=time.perf_counter()-self.start_test
        r=self.resting
        if self.displayed is r:
            self.stages.add(r.previous[1]//r.nb-1)
            assert self.hit(self.center) and not self.hit(0)
            self.check_position()
        if elapsed<2.38:
            return
        app['stop_timer'](self.window,2)
        assert 5 in self.stages and 0 in self.stages and self.rest_draws>15,(self.stages,self.rest_draws)
        assert self.displayed is r and c.string_at(self.bits,self.byte_count)!=self.initial
        checks.append(f'Live idle: {self.rest_draws} redraws, lid stages {sorted(self.stages)}, stable hit and window bounds.')
        self.exercise_drag(-68,22)
        assert self.displayed is self.clips['spin'] and c.string_at(self.bits,self.byte_count)==self.initial
        for item in [1,2,3,4,5,0]:
            r.ready=time.perf_counter()-1.15
            self.idle_tick()
            assert self.displayed is r
            if item:
                self.test_choice=item
                self.click_test(DOWN,UP)
            else:
                self.click_test(LEFT_DOWN,LEFT_UP,LEFT_DOUBLE,LEFT_UP)
            assert self.active and self.clip.name==['fall','spin','waist','shrug','dance','snack'][item]
            old=self.rest_draws
            self.idle_tick()
            assert old==self.rest_draws
            self.start=time.perf_counter()-6
            self.tick()
            assert not self.active and self.frame==0
            assert c.string_at(self.bits,self.byte_count)==self.initial
        r.ready=time.perf_counter()-2
        self.idle_tick()
        assert self.displayed is r
        checks.append('Interruption and return to idle passed for drag, all menu selections and double-click fall.')
        app['post'](self.window,app['CLOSE'],0,0)

if __name__=='__main__':
    app['set_dpi'](-4)
    with (root/'assets'/'spin.xzm').open('rb') as f:
        with mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ) as data:
            p=RestTest(data,True)
            p.run()
            assert p.window is None and p.error is None
    text='PASS\n'+'\n'.join(checks)+'\n'
    (root/'qa'/'idle-test.txt').write_text(text,encoding='utf-8')
    print(text)
