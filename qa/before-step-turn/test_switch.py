"""All writes go to a temporary test database. Only offscreen test windows are created."""
import mmap
from pathlib import Path
import runpy
import sqlite3
import tempfile
import time

ROOT = Path(__file__).resolve().parent.parent
api = runpy.run_path(str(ROOT/'src'/'companion.pyw'))
Player, Switch = api['Player'], api['PartnerSwitch']
interval = api['HOST_INTERVAL']
api['set_dpi'](-4)

class TestWindow(Player):
    def exercise(self):
        self.center = (self.height//2<<16) | (self.width//2)
        self.begin = time.perf_counter()
        self.stage = 0
        api['required'](api['start_timer'](self.window,2,35,None))

    def probe(self):
        elapsed = (time.perf_counter()-self.begin)*1000
        if elapsed > 3500:
            raise AssertionError('Switch did not terminate window')
        if self.stage == 0 and elapsed > interval*1.35:
            if self.initial == 'false':
                assert self.host.previous is False
                self.write_value('true')
            self.stage = 1
        elif self.stage == 1 and elapsed>interval*2.8:
            assert self.host.previous is True
            self.write_value('unknown')
            self.stage = 2
        elif self.stage == 2 and elapsed>interval*4.1:
            assert self.host.previous is True
            if self.action == 'spin':
                self.test_choice = 1
                self.click_test(api['DOWN'],api['UP'])
                assert self.active
            elif self.action == 'fall':
                self.click_test(api['LEFT_DOWN'],api['LEFT_UP'],api['LEFT_DOUBLE'],api['LEFT_UP'])
                assert self.active and self.clip.name=='fall'
            elif self.action == 'drag':
                self.click_test(api['LEFT_DOWN'])
                self.move_drag(self.grab_origin[0]+18,self.grab_origin[1]-3)
                assert self.lift_frame is not None
            self.stage = 3
            self.changed = time.perf_counter()
            self.write_value('false')

    def write_value(self, value):
        self.fixture.execute("UPDATE settings SET value=? WHERE scope='global'",(value,))
        self.fixture.commit()

def run():
    with tempfile.TemporaryDirectory(prefix='switch-',dir=ROOT/'qa') as sandbox:
        testdb=Path(sandbox)/'settings.sqlite'
        assert not testdb.exists()
        db=sqlite3.connect(testdb)
        try:
            db.execute('CREATE TABLE settings(scope TEXT,key TEXT,value TEXT,PRIMARY KEY(scope,key)) WITHOUT ROWID')
            db.execute("INSERT INTO settings VALUES ('global','electron-avatar-overlay-open','true')")
            db.execute("INSERT INTO settings VALUES ('other','electron-avatar-overlay-open','false')")
            db.commit()
            watcher=Switch(testdb)
            assert watcher.previous is True
            db.execute('BEGIN EXCLUSIVE')
            assert watcher.read() is None and not watcher.closed() and watcher.previous is True
            db.rollback()
            assert Switch(Path(sandbox)/'missing.sqlite').read() is None
            assert not (Path(sandbox)/'missing.sqlite').exists()
            report=['PASS','Read-only connection, isolated scope, unknown values and locked database OK']
            with (ROOT/'assets'/'desktop.xzm').open('rb') as fp:
                with mmap.mmap(fp.fileno(),0,access=mmap.ACCESS_READ) as data:
                    for initial,action in [('true','idle'),('false','spin'),('true','drag'),('true','fall')]:
                        p=TestWindow(data,True)
                        p.fixture,p.initial,p.action=db,initial,action
                        p.write_value(initial)
                        p.host=Switch(testdb)
                        p.run()
                        latency=(time.perf_counter()-p.changed)*1000
                        assert p.stage==3 and p.window is None and p.anchor is None
                        assert not api['find'](p.name,api['TITLE'])
                        assert latency<1000
                        report.append(f'Initial {initial}, on -> off while {action}: closed and released resources in {latency:.0f} ms')
        finally:
            db.close()
    text='\n'.join(report)+'\n'
    (ROOT/'qa'/'switch.txt').write_text(text,encoding='utf8')
    print(text)

if __name__=='__main__':
    run()
