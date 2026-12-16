"""Posed triangle contacts for the mapped side locks, rear sheets, sleeves and palms."""
import bpy, sys, json
from mathutils import Quaternion
from mathutils.bvhtree import BVHTree
from pathlib import Path
scene=bpy.context.scene
rig=bpy.data.objects['Xiaoyun']
target,offsets=sys.argv[sys.argv.index('--')+1:]
deltas=json.loads(Path(offsets).read_text())
report={}
for action,end in [('Hello',121),('Backflip',97)]:
    if action=='Backflip':rig.animation_data.action=bpy.data.actions[action]
    assert len(deltas[action])==end
    for dynamic in [False,True]:
        hits={}
        for f in range(1,end+1):
            scene.frame_set(f)
            if dynamic:
                for n,(x,y,z,w) in deltas[action][f-1].items():
                    bone=rig.pose.bones[n]
                    bone.rotation_quaternion=bone.rotation_quaternion@Quaternion((w,x,y,z))
            graph=bpy.context.evaluated_depsgraph_get()
            def tree(name):
                obj=bpy.data.objects[name]
                assert obj.matrix_world.is_identity
                return BVHTree.FromObject(obj,graph)
            rear={n:tree(n) for n in ['Waterfall','Tail_center','Spindrift']}
            for side in ['left','right']:
                arms={n:tree(side+n) for n in ['Sleeve','Palm']}
                locks={part:tree(part+'_'+side) for part in ['Silk','Breeze','Whisper','Tendril','Wisp','Cloud','Cascade','Mist']}
                for part,mesh in (locks|rear).items():
                    for n,arm in arms.items():
                        if mesh.overlap(arm):hits.setdefault(side+n+'-'+part,[]).append(f)
        report[action+('Spring' if dynamic else 'Baked')]=hits
print('CONTACT',report)
Path(target).write_text(json.dumps(report,indent=2))
assert not any(report.values()), 'Resolve sleeve/hair contacts before packaging'
