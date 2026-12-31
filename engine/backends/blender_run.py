"""python3 blender_run.py scene.py out_folder. Uses the bpy wheel if present, else a blender binary."""
import os, runpy, shutil, subprocess, sys; from pathlib import Path
HERE = Path(__file__).resolve().parent; scene, out = Path(sys.argv[-2]).resolve(), Path(sys.argv[-1]).resolve(); os.environ['DISTILL_OUT'] = str(out); sys.path.insert(0, str(HERE))
try: import bpy
except ImportError: bpy = None
if bpy: runpy.run_path(str(scene), run_name='__main__')
elif shutil.which('blender'): subprocess.run(['blender', '-b', '--factory-startup', '--python-exit-code', '1', '--python-expr', f"import sys,runpy;sys.path.insert(0,{str(HERE)!r});runpy.run_path({str(scene)!r},run_name='__main__')"], check=True)
else: sys.exit('Install Blender: pip install bpy  (or put a blender binary on PATH)')
