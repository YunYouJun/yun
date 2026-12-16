"""Blender 5 / Xiaoyun Q5.2. Coordinates are landmarks on the 887 px model sheet.
Run in background with -- WORK. Authoring data is independent from the preview."""
from pathlib import Path
import sys, bpy, math, json
from math import sin, cos, pi, sqrt, radians, atan2, copysign
from mathutils import Vector, Matrix, Quaternion
base=Path(__file__).resolve().parent
out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=30
scene.frame_start,scene.frame_end=1,121
S=.002
mobile='--mobile' in sys.argv
def samples(n):
    # Reduce the source cross sections, keeping joint blends, facial shapes and tips.
    return min(n,max(6,2*round(n*.30))) if mobile else n
def intervals(d):return max(1,(d+1)//2) if mobile else d
def xyz(a):
    return Vector((a[0]*S,a[1]*S,(850-a[2]-28*max(0,min(1,(797-a[2])/182)))*S))
def clamp(t): return max(0,min(1,t))
def smooth(t):
    t=clamp(t)
    return t*t*(3-2*t)
def col(h):
    if type(h)!=str: return h
    def lin(v): return ((v+.055)/1.055)**2.4 if v>.04045 else v/12.92
    return tuple(lin(int(h[i:i+2],16)/255) for i in (0,2,4))
def mix(a,b,u): return tuple(x+(y-x)*u for x,y in zip(col(a),col(b)))
def sp(a,p):return copysign(abs(a)**p,a)
def steps(n):return [i/n for i in range(n+1)]
def angles(n):return [2*pi*i/n for i in range(n)]
def spline(points,n):
    # Catmull-Rom interpolant. Control rings stay exactly on model-sheet landmarks.
    for i in range(len(points)-1):
        a,b,c,d=points[max(0,i-1)],points[i],points[i+1],points[min(len(points)-1,i+2)]
        for j in range(n):
            t=j/n
            yield tuple(q+.5*t*(r-p+t*((2*p-5*q+4*r-s)+t*(3*q-p-3*r+s))) for p,q,r,s in zip(a,b,c,d))
    yield tuple(points[-1])
def blend(a,b,u):
    u=smooth(u)
    if u<.0001:return {a:1}
    if u>.9999:return {b:1}
    return {a:1-u,b:u}
def chain(names,intervals,v):
    for i,(a,b) in enumerate(intervals):
        if v<=b:return blend(names[i],names[i+1],(v-a)/(b-a))
    return {names[-1]:1}
def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
control,body,head,face,hair,dress,pins,ink,photo=[collection(x) for x in
    ['00 • Rig','01 • Body','02 • Head','03 • Expression','04 • Hair','05 • Wardrobe','06 • Clips','07 • Ink','08 • Portrait']]
ad=bpy.data.armatures.new('Humanoid')
rig=bpy.data.objects.new('Xiaoyun',ad)
control.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
rig.show_in_front=True
ad.display_type='OCTAHEDRAL'
bpy.ops.object.mode_set(mode='EDIT')
humans=[]
def bone(name,a,b,parent=None,hum=True):
    j=ad.edit_bones.new(name)
    j.head,j.tail=xyz(a),xyz(b)
    if parent:
        j.parent=ad.edit_bones[parent]
        if (j.parent.tail-j.head).length<.00001:j.use_connect=True
    if hum:humans.append(name)
    return j
sides=[(-1,'right'),(1,'left')]
bone('root',(0,0,850),(0,0,817),None,False)
parent='root'
for name,a,b in [('hips',578,514),('spine',514,481),('chest',481,448),('upperChest',448,413),('neck',413,369),('head',369,143)]:
    bone(name,(0,0,a),(0,0,b),parent)
    parent=name
bone('ahoge',(-7,-27,118),(-48,-25,49),'head',False)
bone('hairBack',(0,118,239),(0,142,392),'head',False)
bone('hairBackEnd',(0,142,392),(0,183,573),'hairBack',False)
bone('clipSocket',(-112,-104,251),(-112,-104,227),'head',False)
handparts=[]
# Intrinsic coordinates. v runs along the forearm, u runs index to little
# finger and +d is the palm surface on BOTH sides. Mirror around the sternum.
def hand_xyz(k,u,v,d=0):
    a=radians(67)
    out=u*cos(a)-d*sin(a)
    dorsal=u*sin(a)+d*cos(a)
    along=v*.9852+dorsal*.1714
    return (k*(138+.815*out+.58*along),-18-v*.1714+dorsal*.9852,563-.58*out+.815*along)
for k,sd in sides:
    ax=(53*k,0,426)
    ex=(94*k,-5,501)
    wx=(138*k,-18,563)
    bone(sd+'Shoulder',(9*k,0,424),ax,'upperChest')
    bone(sd+'UpperArm',ax,ex,sd+'Shoulder')
    bone(sd+'LowerArm',ex,wx,sd+'UpperArm')
    bone(sd+'Hand',wx,hand_xyz(k,0,23),sd+'LowerArm')
    for i,finger in enumerate(['Thumb','Index','Middle','Ring','Little']):
        if i==0:
            pts=[hand_xyz(k,*p) for p in [(-10.5,7,1.5),(-18,12.5,4.5),(-23.5,19.5,6.4),(-27.2,25.8,7)]]
            suffix=['Metacarpal','Proximal','Distal']
        else:
            u=[0,-13.5,-4.35,4.8,13.35][i]
            spread=[0,-4.6,-1.3,2.05,6.05][i]
            root=[0,21,22,21,19][i]
            length=[0,43.8,47.2,44.1,38.4][i]
            curl=[0,2.25,2.9,3.85,5.15][i]
            pts=[hand_xyz(k,u+spread*q,root+(length-root)*q,-.55+curl*q*q) for q in (0,.46,.76,1)]
            suffix=['Proximal','Intermediate','Distal']
        names=[sd+finger+q for q in suffix]
        for j,n in enumerate(names):bone(n,pts[j],pts[j+1],names[j-1] if j else sd+'Hand')
        handparts.append((sd,i,pts,names))
    knee=(k*35,-6,684)
    ankle=(k*39,1,799)
    ball=(k*40,-42,826)
    bone(sd+'UpperLeg',(k*32,0,566),knee,'hips')
    bone(sd+'LowerLeg',knee,ankle,sd+'UpperLeg')
    bone(sd+'Foot',ankle,ball,sd+'LowerLeg')
    bone(sd+'Toes',ball,(k*40,-72,829),sd+'Foot')
    bone(sd+'Lock',(k*95,-50,323),(k*89,-63,401),'head',False)
    bone(sd+'LockEnd',(k*89,-63,401),(k*104,-76,473),sd+'Lock',False)
    bone(sd+'Fan',(k*110,60,264),(k*152,79,402),'head',False)
    bone(sd+'FanEnd',(k*152,79,402),(k*195,87,566),sd+'Fan',False)
    bone(sd+'Hem',(k*28,0,502),(k*72,0,641),'hips',False)
    bone(sd+'Ribbon',(k*4,-69,456),(k*19,-80,530),'upperChest',False)
bpy.ops.object.mode_set(mode='OBJECT')
for cat,pal,items in [('Humanoid','THEME04',[n for n in humans if not any(f in n for f in ['Index','Little','Middle','Thumb','Ring'])]),
                      ('Digits','THEME03',[n for n in humans if any(f in n for f in ['Index','Little','Middle','Thumb','Ring'])]),
                      ('Secondary','THEME09',[n for n in ad.bones.keys() if n not in humans])]:
    bc=ad.collections.new(cat)
    for n in items:
        bc.assign(ad.bones[n])
        ad.bones[n].color.palette=pal
    if cat=='Digits':bc.is_visible=False
rig['clip']=0
rig.id_properties_ui('clip').update(min=0,max=3,description='0  None    1  Original    2  Star    3  Home')
rig['source']='Ai_Floverse / YunYouJun/yun • flat-v2 • CC BY-NC-SA 4.0 • derived Q5.2'
rig['pose']='A • 30 fps • 1 neutral / 46 wink / 93 knee bend / 121 neutral'
inkhex='10274C'
softink='678CC9'
silver='F6F8FF'
shade='BACFF6'
deep='91B1E7'
skin='FFEADF'
white='FFFCFB'
sky='54B5FD'
ocean='218EE7'
dark='155DAF'
def material(n):
    m=bpy.data.materials.new(n)
    m.use_nodes=True
    m.use_backface_culling=True
    nodes=m.node_tree.nodes
    bs=nodes.get('Principled BSDF')
    c=nodes.new('ShaderNodeVertexColor')
    c.layer_name='Dye'
    c.location=(-460,300)
    m.node_tree.links.new(c.outputs[0],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.93
    bs.inputs['Specular IOR Level'].default_value=0
    return m
paint=material('Cel • Ice & Sky')
line=material('Ink • Backface')
def attach(o,weights):
    byname={}
    for j,w in enumerate(weights):
        for n,f in w.items():
            if f<=0:continue
            if n not in byname: byname[n]=o.vertex_groups.new(name=n)
            byname[n].add([j],f,'REPLACE')
    mod=o.modifiers.new('Humanoid','ARMATURE')
    mod.object=rig
    o.parent=rig
def obj(name,c,V,F,colors,m):
    data=bpy.data.meshes.new(name)
    data.from_pydata(V,[],F)
    data.update()
    ob=bpy.data.objects.new(name,data)
    c.objects.link(ob)
    data.materials.append(m)
    for p in data.polygons:p.use_smooth=True
    att=data.color_attributes.new(name='Dye',type='FLOAT_COLOR',domain='POINT')
    att.data.foreach_set('color',[v for rgb in colors for v in (*rgb,1)])
    data.color_attributes.active_color=att
    # Bake a narrow step on fabric folds and the underside of the buns and curl.
    if c==dress or (c==body and name!='Neck') or name.startswith(('Bun_','Crescent','Cloud_')):
        for i,vertex in enumerate(data.vertices):
            n=vertex.normal
            x,y,t=vertex.co.x/S,vertex.co.y/S,822-vertex.co.z/S
            f=n.z*.82-n.x*.39+abs(n.y)*.42
            level=smooth((.03-f)/.13)
            base=colors[i]
            if c==dress:
                if name=='Skirt':
                    a=atan2(y,x)+pi/2
                    level=max(level,.95*smooth((t-525)/75)*smooth((cos(a*10+2.85)-.7)/.3))
                dest='3975C3' if base[0]<.48 else 'C3D6F7'
                base=mix(base,dest,level*.72)
            elif c==body:
                base=mix(base,'FFBFAC',.55*level)
            else:
                base=mix(base,'A3BFF0',(.38*smooth((.15-f)/.48) if name.startswith('Bun_') else .65*level))
            att.data[i].color=(*base,1)
    return ob
class Part:
    def __init__(self,name,c,b='head',border=0,edge=inkhex):
        self.name,self.c,self.b,self.border,self.edge=name,c,b,border,edge
        self.v,self.f,self.clr,self.w,self.keys=[],[],[],[],{}
    def point(self,v,color,weight=None,morph=None):
        b=weight or self.b
        w=b(v) if callable(b) else {b:1} if type(b)==str else b
        assert abs(sum(w.values())-1)<.0001 and len(w)<=4 and min(w.values())>=0 and all(n in ad.bones for n in w),w
        k=len(self.v)
        self.v.append(xyz(v))
        self.w.append(w)
        self.clr.append(col(color(v) if callable(color) else color))
        for n,q in (morph or {}).items():self.keys.setdefault(n,{})[k]=xyz(q)
        return k
    def rings(self,loops,color,weight=None,close=True):
        n=len(loops[0])
        start=len(self.v)
        for i,loop in enumerate(loops):
            for j,v in enumerate(loop):
                self.point(v,color,weight)
        F=[]
        for i in range(len(loops)-1):
            for j in range(n):
                a=start+i*n+j
                b=start+i*n+(j+1)%n
                F.append((a,b,b+n,a+n))
        last=start+(len(loops)-1)*n
        F+=[tuple(range(start+n-1,start-1,-1)),tuple(range(last,last+n))]
        # Determine winding from oriented volume, including ring caps.
        v=self.v
        pivot=v[start]
        if sum((v[f[0]]-pivot).dot((v[f[j]]-pivot).cross(v[f[j+1]]-pivot)) for f in F for j in range(1,len(f)-1))<0:
            F=[f[::-1] for f in F]
        self.f.extend(F if close else F[:-2])
    def end(self):
        ob=obj(self.name,self.c,self.v,self.f,self.clr,paint)
        if self.c!=pins:attach(ob,self.w)
        if self.keys:
            ob.shape_key_add(name='Basis')
            for n,updates in self.keys.items():
                sk=ob.shape_key_add(name=n,from_mix=False)
                sk.value=0
                for i,v in updates.items(): sk.data[i].co=v
        if self.border:
            # A separate skinned, inverted outline keeps the base surfaces editable.
            V=[v.co+v.normal*self.border*S for v in ob.data.vertices]
            edge=obj('Ink_'+self.name,ink,V,[f[::-1] for f in self.f],[col(self.edge)]*len(V),line)
            attach(edge,self.w)
        return ob
def orb(p,pos,r,c,w=None,n=24,h=14,turn=None):
    ls=[]
    for a in steps(samples(h)):
        lat=pi*(a*.994-.497)
        ring=[]
        for b in angles(samples(n)):
            v=Vector((r[0]*cos(b)*cos(lat),r[1]*sin(b)*cos(lat),r[2]*sin(lat)))
            if turn:v=turn@v
            ring.append(tuple(Vector(pos)+v))
        ls.append(ring)
    p.rings(ls,c,w)
def loft(p,rows,c,wt=None,n=36,d=3,pow=1,fx=None):
    ls=[]
    for x,y,t,w,r in spline(rows,d if fx else intervals(d)):
        ls.append([fx(x,y,t,w,r,a) if fx else (x+w*sp(cos(a),pow),y+r*sp(sin(a),pow),t) for a in angles(samples(n))])
    p.rings(ls,c,wt)
def strand(p,rows,c,wt=None,n=18,d=4,axis=(0,1,0),power=1):
    path=list(spline(rows,d if p.name.endswith('Sleeve') else intervals(d)))
    loops=[]
    for i,(x,y,t,w,*r) in enumerate(path):
        direction=(Vector(path[min(len(path)-1,i+1)][:3])-Vector(path[max(0,i-1)][:3])).normalized()
        u=Vector(axis).cross(direction).normalized()
        v=direction.cross(u)
        loops.append([tuple(Vector((x,y,t))+u*w*sp(cos(a),power)+v*(r[0] if r else w)*sp(sin(a),power)) for a in angles(samples(n))])
    p.rings(loops,c,wt)
def mirror(k,pts):return [(k*a,*q) for a,*q in pts]
def partfile(fname):
    path=base/fname
    exec(compile(path.read_text(),str(path),'exec'),globals())
partfile('face.py')
partfile('hair.py')
partfile('costume.py')
partfile('animate.py')
partfile('export.py')
