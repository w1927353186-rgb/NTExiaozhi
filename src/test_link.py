"""Check the two-way link state machine without reading or changing real settings."""
from pathlib import Path
import runpy
import sqlite3
import tempfile
import time

root=Path(__file__).resolve().parents[1]
bridge=runpy.run_path(str(root/'src'/'link.pyw'))
Link=bridge['Link']
Switch=bridge['pet']['PartnerSwitch']
report=[]

def check(active_on_start):
    with tempfile.TemporaryDirectory(dir=root/'qa') as tmp:
        path=Path(tmp)/'flags.sqlite'
        db=sqlite3.connect(path)
        try:
            db.execute("CREATE TABLE settings (scope TEXT, key TEXT, value TEXT)")
            db.execute("INSERT INTO settings VALUES ('global','electron-avatar-overlay-open','false')")
            def write(value):
                db.execute('UPDATE settings SET value=?',(value,))
                db.commit()
            write('true' if active_on_start else 'false')
            switch=Switch(path)
            events=[]
            link=Link(lambda:events.append('start'),lambda:events.append('stop'))
            def poll(app=True):
                link.update(app,switch.read())
            poll(False)
            assert not events
            poll()
            assert events==(['start'] if active_on_start else [])
            write('true')
            for _ in range(12):poll()
            assert events==['start']
            db.execute('BEGIN EXCLUSIVE')
            poll()
            db.rollback()
            write('missing')
            poll()
            poll(None)
            assert events==['start']
            write('false')
            poll()
            poll()
            assert events==['start','stop']
            write('true')
            poll()
            time.sleep(.17)
            poll()
            assert events==['start','stop','start']
            # No automatic reopening after a manual close until another 'on' edge.
            for _ in range(20):poll()
            assert events==['start','stop','start']
            poll(False)
            poll(False)
            assert events==['start','stop','start','stop']
            time.sleep(.17)
            poll()
            assert events==['start','stop','start','stop','start']
            report.append(f'initial={active_on_start}: host start, on/off/on, duplicate ON, busy/unknown state and app relaunch passed')
        finally:
            db.close()

if __name__=='__main__':
    check(True)
    check(False)
    text='PASS\n'+'\n'.join(report)+'\n'
    (root/'qa'/'link-test.txt').write_text(text,encoding='utf-8')
    print(text)
