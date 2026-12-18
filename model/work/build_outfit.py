"""Regenerate the blue-grey suit from the torso, paws and tail meshes."""
import mouse
import shape as sh

groups = {'Root', 'Belly', 'Limb.L', 'Limb.R', 'Tail'}
sh.parts[:] = [part for part in sh.parts if part[0] in groups]
sh.pivots = {g: p for g, p in sh.pivots.items() if g in groups}
sh.parents = {g: p for g, p in sh.parents.items() if g in groups}
sh.bake()
sh.savefile(sh.out / "小吱-鼠装.glb")
