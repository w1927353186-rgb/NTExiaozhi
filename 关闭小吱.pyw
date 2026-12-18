from pathlib import Path
import runpy
import sys

if __name__ == "__main__":
    target = Path(__file__).resolve().parent / "src" / "companion.pyw"
    sys.argv = [str(target), "--exit"]
    runpy.run_path(str(target), run_name="__main__")
