from blender_kit import *
reset(700, frames=24, samples=32)
rig = shape('M2 1A1 1 0 0 1 2.94 1.66L2.47 1.83A.5 .5 0 1 0 2.47 2.17L2.94 2.34A1 1 0 1 1 2 1Z', depth=.62, bevel=.13, mat=glossy('#FF3B1F'), scale=1.15)
studio(); rig.rotation_euler = (.25, 0, -.6); spin(rig, 360); render(only=[0, 4, 20])
