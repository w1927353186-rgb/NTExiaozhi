"""Watch the local ChatGPT desktop companion switch. No UI automation or network."""
import ctypes as c
from ctypes import wintypes as w
from pathlib import Path
import runpy
import subprocess
import sys
import time
import traceback

ROOT = Path(__file__).resolve().parents[1]
PLAYER = ROOT/'src'/'companion.pyw'
pet = runpy.run_path(str(PLAYER))
api = pet['api']
kernel = pet['KRNL']
close = pet['close_handle']
required = pet['required']
ptr = c.c_void_p
STOP_NAME = 'Local\\'+pet['CLASS']+'_Link_Stop'
create_event = api(kernel,'CreateEventW',ptr,ptr,w.BOOL,w.BOOL,w.LPCWSTR)
open_event = api(kernel,'OpenEventW',ptr,w.DWORD,w.BOOL,w.LPCWSTR)
signal = api(kernel,'SetEvent',w.BOOL,ptr)
wait = api(kernel,'WaitForSingleObject',w.DWORD,ptr,w.DWORD)
snapshot = api(kernel,'CreateToolhelp32Snapshot',ptr,w.DWORD,w.DWORD)
first = api(kernel,'Process32FirstW',w.BOOL,ptr,ptr)
next_process = api(kernel,'Process32NextW',w.BOOL,ptr,ptr)
process = api(kernel,'OpenProcess',ptr,w.DWORD,w.BOOL,w.DWORD)
image_path = api(kernel,'QueryFullProcessImageNameW',w.BOOL,ptr,w.DWORD,w.LPWSTR,ptr)

class Entry(c.Structure):
    _fields_=[('size',w.DWORD),('usage',w.DWORD),('pid',w.DWORD),('heap',c.c_size_t),
              ('module',w.DWORD),('threads',w.DWORD),('parent',w.DWORD),('priority',w.LONG),
              ('flags',w.DWORD),('name',w.WCHAR*260)]

def app_running():
    """Match only the installed desktop application. No window titles or messages."""
    handle = snapshot(2,0)
    if handle in (None,ptr(-1).value):
        return None
    try:
        info = Entry()
        info.size=c.sizeof(info)
        ok=first(handle,c.byref(info))
        if not ok:
            return None
        while ok:
            if info.name.casefold()=='chatgpt.exe':
                app=process(0x1000,False,info.pid)
                if app:
                    try:
                        size=w.DWORD(1024)
                        path=c.create_unicode_buffer(size.value)
                        if image_path(app,0,path,c.byref(size)):
                            full=path.value.casefold()
                            if '\\openai.codex_' in full and full.endswith('\\app\\chatgpt.exe'):
                                return True
                    finally:
                        close(app)
            ok=next_process(handle,c.byref(info))
        return False
    finally:
        close(handle)

def window():
    return pet['find'](pet['CLASS'],pet['TITLE'])

def launch_player():
    if not window():
        return subprocess.Popen([sys.executable,str(PLAYER),'--linked'],cwd=str(ROOT),
                                creationflags=subprocess.CREATE_NO_WINDOW)
    return None

def stop_player():
    hwnd=window()
    if hwnd:
        pet['post'](hwnd,pet['CLOSE'],0,0)

class Link:
    """Act on edges so the user's manual close remains effective until the next 'on'."""
    def __init__(self, launch=launch_player, stop=stop_player):
        self.enabled=False
        self.launch,self.stop=launch,stop
        self.child=None
        self.pending=False
        self.ready_at=0.

    def update(self, running, state):
        if running is None or (running and state is None):
            return
        active=running and state
        if active!=self.enabled:
            self.enabled=active
            if active:
                self.pending=True
            else:
                self.pending=False
                self.stop()
                self.child=None
                self.ready_at=time.monotonic()+.11
        if self.pending and active and time.monotonic()>=self.ready_at:
            self.child=self.launch()
            self.pending=False

def run():
    event=create_event(None,True,False,STOP_NAME)
    exists=c.get_last_error()==183
    required(event)
    surface=None
    try:
        if exists:
            return
        pet['set_dpi'](-4)
        surface=runpy.run_path(str(ROOT/'src'/'surface.py'))['AvatarSurface']()
        switch=pet['PartnerSwitch']()
        link=Link()
        app=None
        poll_at=0
        while True:
            if time.monotonic()>=poll_at:
                app=app_running()
                poll_at=time.monotonic()+1.0
            state=switch.read() if app else None
            if app is not None and (not app or state is not None):
                try:
                    surface.sync(bool(app and state))
                except (OSError,ValueError,TypeError):
                    pass
            link.update(app,state)
            outcome=wait(event,100 if app else 1000)
            if outcome==0:
                break
            if outcome!=258:
                raise c.WinError(c.get_last_error())
        if link.enabled:
            link.stop()
    finally:
        if surface is not None:
            surface.restore()
        close(event)

def main():
    if '--stop' in sys.argv or '--status' in sys.argv:
        handle=open_event(2,False,STOP_NAME)
        if handle:
            try:
                if '--stop' in sys.argv:
                    required(signal(handle))
            finally:
                close(handle)
        if '--status' in sys.argv:
            print('LINKED' if handle else 'STOPPED',
                  'APP',app_running(),'SWITCH',pet['PartnerSwitch']().previous,
                  'PLAYER',bool(window()))
        return
    run()

if __name__=='__main__':
    try:
        main()
    except Exception:
        (ROOT/'qa'/'link-error.txt').write_text(traceback.format_exc(),encoding='utf-8')
        raise
