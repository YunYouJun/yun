# Independent clip meshes share one mount; local +Z points up in Blender.
scene.frame_set(1)
bpy.context.view_layer.update()
clips=[]
for idx,name in enumerate(['Original','Star','Home'],1):
    p=Part('Clip_'+name,pins,'head')
    def pinline(pts,wide=3):
        strand(p,[(x,0,t,wide+1.55) for x,t in pts],dark,n=12,d=1)
        strand(p,[(x,-1.85,t,wide) for x,t in pts],'71D9FF',n=12,d=1)
        for x,t in pts:
            orb(p,(x,0,t),(wide+1.55,)*3,dark,n=12,h=8)
            orb(p,(x,-1.85,t),(wide,)*3,'71D9FF',n=12,h=8)
    def star(x,t,r):
        path=[(x+r*u,t+r*v) for u,v in [(0,-1),(.23,-.29),(.87,0),(.24,.25),(0,1),(-.24,.25),(-.87,0),(-.23,-.29),(0,-1)]]
        path=[path[0],*path[1:-1]]
        for w,y,c in [(1.05,0,dark),(.85,-2,sky),(.55,-3.5,'F8FEFF')]:
            p.rings([[(x+(a-x)*w*q,y+z,t+(b-t)*w*q) for a,b in path] for q,z in [(.15,2.6),(1,0),(.85,-1),(.1,-2)]],c)
    if idx==1:
        pinline([(3,-2),(17,-10),(0,-20),(-18,-10),(-18,10),(0,20),(17,10),(17,-1),(4,6)],2.5)
        star(20,-23,7)
    elif idx==2:
        star(0,0,27)
        star(19,-17,8)
    else:
        pinline([(-21,-1),(0,-18),(21,-1)],3.4)
        pinline([(-16,0),(-16,16),(16,16),(16,0)],2.7)
        cloud(p,0,-3.6,3,10,'E8FBFF','head')
    ob=p.end()
    for v in ob.data.vertices:v.co.z-=822*S
    ob.parent=rig
    ob.parent_type='BONE'
    ob.parent_bone='clipSocket'
    # Bone local Y is up. Preserve the artist-facing local frame for replacements.
    anchor=Matrix.Translation(xyz((-113,-120,232)))@Matrix.Rotation(radians(-34),4,'Z')@Matrix.Rotation(radians(-12),4,'Y')
    ob.matrix_world=anchor
    clips.append(ob)
    bpy.context.view_layer.update()
# Pose in rest-parent coordinate systems, without scaling deform bones.
def rotate(j,x=0,y=0,z=0):
    pb=rig.pose.bones[j]
    R=ad.bones[j].matrix_local.to_quaternion()
    q=Quaternion((0,0,1),radians(z))@Quaternion((0,1,0),radians(y))@Quaternion((1,0,0),radians(x))
    pb.rotation_mode='QUATERNION'
    pb.rotation_quaternion=R.inverted()@q@R
    pb.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=j)
# Anatomical right palm. Match both the axis and the normal, so elbow flexion
# does not leave the back of the hand facing the person being greeted.
def hand_frame(direction,front):
    d=Vector(direction).normalized()
    u=Vector(front).cross(d).normalized()
    return Matrix((u,d.cross(u),d)).transposed().to_quaternion()
# Match quaternion hemispheres *before* interpolating Blender F-curves.
last_q={}
def rot_key(name,delta):
    pb=rig.pose.bones[name]
    R=ad.bones[name].matrix_local.to_quaternion()
    pb.rotation_mode='QUATERNION'
    local=(R.inverted() @ delta @ R).normalized()
    if local.dot(last_q.get(name,Quaternion()))<0: local.negate()
    last_q[name]=local.copy()
    pb.rotation_quaternion=local
    pb.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=name)
rightd=xyz(hand_xyz(-1,0,1))-xyz(hand_xyz(-1,0,0))
rightp=xyz(hand_xyz(-1,0,0,1))-xyz(hand_xyz(-1,0,0))
handbase=hand_frame(rightd,rightp)
for frame,lift,wave,nod,knee,lean in [
 (1,0,0,0,0,0),(12,0,0,-.22,0,.18),(25,.65,-.5,.48,0,.8),(36,1,.86,.9,0,.98),
 (45,1,-.8,1,0,1),(52,1,.96,1,0,1),(61,.94,-.82,.84,0,.9),(71,.53,.05,.28,0,.4),
 (82,0,0,-.12,.22,-.24),(93,0,0,-.42,1,-.82),(101,0,0,-.18,.81,-.64),(114,0,0,.05,0,.1),(121,0,0,0,0,0)]:
    scene.frame_set(frame)
    rotate('chest',2*knee,-2*lean,3*lean)
    rotate('neck',1.2*nod,-1*nod,-3*nod)
    rotate('head',-4*nod+7*knee,-8*nod,-10*nod+14*knee)
    # Forearm turns with the palm. Avoid collapsing the sleeve by
    # sharing twist with the upper arm and keeping the hand swing small.
    I=Quaternion()
    upper=ad.bones['rightUpperArm']
    fore=ad.bones['rightLowerArm']
    up=(upper.tail_local-upper.head_local).normalized()
    fd=(fore.tail_local-fore.head_local).normalized()
    au=Vector((-.892,-.38,-.23)).normalized()
    af=Vector((-.442-wave*.093,-.425,.797)).normalized()
    ah=Vector((-.214-wave*.346,-.14,.983)).normalized()
    q_arm=up.rotation_difference(au)
    q_hand=hand_frame(ah,(.13+wave*.18,-1,-.10)) @ handbase.inverted()
    q_fore=(q_hand @ fd).rotation_difference(af) @ q_hand
    # Minimise roll across the elbow, distributing axial rotation along the sleeve.
    rel=q_arm.inverted() @ q_fore
    rotation=(2*atan2(Vector((rel.x,rel.y,rel.z)).dot(up),rel.w)+pi)%(2*pi)-pi
    q_arm=q_arm @ Quaternion(up,rotation*.47)
    rot_key('rightShoulder',I)
    rot_key('rightUpperArm',I.slerp(q_arm,lift))
    rot_key('rightLowerArm',I.slerp(q_arm.inverted() @ q_fore,lift))
    rot_key('rightHand',I.slerp(q_fore.inverted() @ q_hand,lift))
    # Curl at the middle phalanges in repose. The hand opens before reaching the apex.
    for side,i,pts,names in handparts:
        k=-1 if side=='right' else 1
        axis=xyz(hand_xyz(k,1,0))-xyz(hand_xyz(k,0,0))
        relaxed=max(0,1-1.26*lift) if side=='right' else 1
        for j,amount in enumerate((3,8,5)):
            curl=amount*relaxed*(.2 if i==0 else .6+.19*i)
            rot_key(names[j],Quaternion(axis.normalized(),k*radians(curl)))
    rotate('leftUpperArm',-5*lean,-7*lean-13*knee,-8*knee)
    rotate('leftLowerArm',-8*lean-19*knee,-4*lean,0)
    rotate('leftUpperLeg',-18*knee,-6*knee,0)
    rotate('leftLowerLeg',52*knee,0,0)
    rotate('leftFoot',16*knee,0,0)
    rotate('ahoge',nod*3,wave*8-lean*6,0)
    # Motion lags at the ends. Stagger the two fans and let them settle after the head.
    drift={25:-3.2,36:3.1,45:1.3,52:-1.5,61:1.6,71:3.6,82:-2.6,93:-3.7,101:1.9,114:-1.4}.get(frame,0)
    # Tips follow the turn a few frames late and settle before the loop seam.
    lag={12:.3,25:1.8,36:1,45:-.86,52:.85,61:-.77,71:-2.2,82:-.9,93:-1.75,101:1.2,114:.28}.get(frame,0)
    rotate('hairBack',2*lift+3*knee,5*nod+drift*.4,6*nod)
    rotate('hairBackEnd',1.9*wave+lag,-2*lean-1.35*drift+lag,2*wave+lag)
    for k,sd in sides:
        rotate(sd+'Lock',-15*abs(lean),4*nod-4*k*lift-(24*min(1,lift*1.65) if k<0 else 0),3*wave)
        rotate(sd+'LockEnd',wave*2+lag,3*wave+lag,lag*k)
        rotate(sd+'Fan',2*lift,4*nod,3*lean)
        rotate(sd+'FanEnd',2*knee+k*drift*.78+lag,2.3*wave-2.9*k*lift-drift*(1+.23*k),drift*.7+lag*(1.4+.32*k))
        rotate(sd+'Ribbon',-5*abs(lean),-k*3*wave,0)
        rotate(sd+'Hem',-9*knee if k==1 else 0,-2*lean,0)
for n,track in {
 'lookLeft':[(14,0),(20,.63),(26,.55),(32,0)],'lookRight':[(57,0),(64,.55),(71,0)],
 'lookDown':[(80,0),(86,.52),(92,0)],'lookUp':[(93,0),(97,.65),(103,0)],
 'squint':[(62,0),(67,.85),(72,0)],'worry':[(76,0),(83,.86),(90,0)],
 'browUp':[(19,0),(27,.5),(38,0),(86,0),(93,.98),(107,0)],
 'blinkLeft':[(9,0),(12,1),(16,0),(74,0),(77,1),(81,0)],
 'blinkRight':[(9,0),(12,1),(16,0),(37,0),(41,1),(52,1),(57,0),(74,0),(77,1),(81,0)],
 'close':[(16,0),(22,1),(26,0),(65,0),(71,1),(85,1),(89,0)],
 'aa':[(27,0),(35,.86),(44,0)],'oh':[(89,0),(94,1),(100,1),(108,0)]}.items():
    sk=expression.data.shape_keys.key_blocks[n]
    for t,v in [(1,0),*track,(121,0)]:
        sk.value=v
        sk.keyframe_insert(data_path='value',frame=t)
for f,n in [(1,'A pose'),(12,'Blink'),(45,'Wink & wave'),(77,'Settle'),(93,'Bend'),(121,'Rest')]:
    scene.timeline_markers.new(n,frame=f)
scene.frame_set(1)
bpy.context.view_layer.update()
