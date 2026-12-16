"""Append optional, packed viewport guides to a saved working copy, never to the GLB."""
import bpy, math, sys, json
from mathutils import Quaternion
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
scene=bpy.context.scene
pic=bpy.data.images.load(str(Path(args[0]).resolve()))
assert tuple(pic.size)==(1774,887)
pic.name='01 • Xiaoyun Q5.2 • Turnaround'
pic.pack()
pic.filepath='//01-Turnaround.png'
guides=bpy.data.collections.new('09 • Turnaround')
scene.collection.children.link(guides)
guides.hide_render=True
for label,x,angle,pos in [('Front',343,0,(0,.6,0)),('Profile',866,90,(-.6,0,0)),('Back',1434,180,(0,-.6,0))]:
    ob=bpy.data.objects.new('Guide_'+label,None)
    guides.objects.link(ob)
    ob.empty_display_type='IMAGE'
    ob.data=pic
    ob.empty_display_size=3.427
    ob.empty_image_offset=(-x/1774,-37/887)
    ob.empty_image_depth='FRONT'
    ob.color[3]=.34
    ob.use_empty_image_alpha=True
    ob.show_empty_image_perspective=False
    ob.show_empty_image_orthographic=True
    ob.location=pos
    ob.rotation_euler=(math.pi/2,0,math.radians(angle))
    ob.hide_render=True
    ob.hide_select=True
    ob.hide_set(True)
# Convert the web viewer's global Y-up pose deltas to Blender's Z-up armature.
rig=bpy.data.objects['Xiaoyun']
scene.frame_set(1)
bpy.context.view_layer.update()
deltas=json.loads((Path(__file__).parent/'portrait.json').read_text())
wave=rig.animation_data.action
wave.use_fake_user=True
slot=rig.animation_data.action_slot
rest={pb.name:pb.rotation_quaternion.copy() for pb in rig.pose.bones}
for name,*_ in deltas:
    pb=rig.pose.bones[name]
    pb.rotation_mode='QUATERNION'
    pb.keyframe_insert(data_path='rotation_quaternion',frame=1,group=name)
asset=bpy.data.actions.new('Portrait')
asset.use_fake_user=True
rig.animation_data.action=asset
for name,deg,*extra in deltas:
    yaw=extra[0] if extra else 0
    pb=rig.pose.bones[name]
    # Before this bone's own rotation, transform the two global axes into its rest frame.
    parent=pb.parent
    base=(parent.matrix @ parent.bone.matrix_local.inverted() @ pb.bone.matrix_local).to_quaternion()
    delta=Quaternion((0,0,1),math.radians(yaw)) @ Quaternion((0,-1,0),math.radians(deg))
    pb.rotation_quaternion=base.inverted() @ delta @ base @ rest[name]
    bpy.context.view_layer.update()
for pb in rig.pose.bones:
    if pb.rotation_mode=='QUATERNION':
        pb.keyframe_insert(data_path='rotation_quaternion',frame=1,group=pb.name)
asset.asset_mark()
asset.asset_data.description='小云 Q5.2 · 拍摄用的歪头立绘姿势。第 1 帧应用，保留脸部动画。'
rig.animation_data.action=wave
rig.animation_data.action_slot=slot
scene.frame_set(1)
bpy.context.view_layer.update()
for name,*_ in deltas:
    assert rig.pose.bones[name].rotation_quaternion.rotation_difference(rest[name]).angle<.001
note=bpy.data.texts.new('READ ME • 小云')
note.write('''小云 Q5.2 | YunYouJun / yun | Ai_Floverse 原设 | CC BY-NC-SA 4.0
正面基于 flat-v2。侧面与背面沿用 Q2 的推定，并调整了发束。三视图已内嵌在 Images。
第 1 帧为低 A 姿势。第 12 帧闭眼，第 46 帧挥手，第 93 帧屈膝。第 121 帧回到起点。
立绘姿势已单独保存为 Portrait 动作资产。选中骨架，在动作编辑器第 1 帧切换。切回 XiaoyunAction 可播放挥手。
Xiaoyun 骨架对象的 Custom Properties → clip 控制发卡。
0 无发卡　1 原版　2 四角星　3 Home。发卡父骨为 clipSocket。
打开叠加层 Shift Alt Z 后可见骨架。手指骨在 Digits 骨骼集合，默认隐藏。
09 • Turnaround 集合里有三张参考图。切到相应正交视角，再单独打开相应 Guide 的眼睛。
脸部形态键在 Expression 上，新增 lookLeft、lookRight、lookUp、lookDown、squint、browUp、worry。动画中已有关键帧。请先复制动作或静音原动画再试新表情。
07 • Ink 为反面描边网格。编辑原网格时可暂时隐藏，定稿后请同步描边。
''')
bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()),compress=True,relative_remap=False)
