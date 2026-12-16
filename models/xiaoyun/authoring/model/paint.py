"""Small in-surface painting strokes. Each follows the same joints as its lock."""
from mathutils.bvhtree import BVHTree
def paint_lock(tag,hostnames,strokes,weight='head',view=-1):
    pts,tris=[],[]
    for host in hostnames:
        data=bpy.data.objects[host].data
        n=len(pts)
        pts.extend(v.co.copy() for v in data.vertices)
        tris.extend(tuple(n+j for j in f.vertices) for f in data.polygons)
    tree=BVHTree.FromPolygons(pts,tris)
    strip=Part(tag,hair,weight)
    # At each point sample the full transverse curve with 5 surface hits.
    # Break at a steep change in depth, so strokes never bridge different locks.
    for path,pigment in strokes:
        points=list(spline(path,intervals(7)))
        last=None
        for i,(x,t,r) in enumerate(points):
            a,b=points[max(i-1,0)],points[min(len(points)-1,i+1)]
            dx,dt=b[0]-a[0],b[1]-a[1]
            length=max(.001,math.hypot(dx,dt))
            row=[]
            for j in range(5):
                f=max(.01,r)*(j*.5-1)
                pos=xyz((x+f*dt/length,view*400,t-f*dx/length))
                hit,normal,idx,dist=tree.ray_cast(pos,(0,-view,0))
                if hit is None or abs(normal.y)<.13:break
                row.append((hit.x/S,hit.y/S+view*.44,822-hit.z/S))
            if len(row)!=5 or max(x[1] for x in row)-min(x[1] for x in row)>12:
                last=None
                continue
            line=[strip.point(q,pigment) for q in row]
            if last and max(abs(strip.v[j].y-strip.v[k].y) for j,k in zip(line,last))<S*8:
                for j in range(4):
                    f=(last[j],line[j],line[j+1],last[j+1])
                    strip.f.append(f if view<0 else f[::-1])
            last=line
    if strip.f:strip.end()
top=['Crown','Parting','Forelock','Petals','Feather','Fringe_left','Fringe_right']
paint_lock('Silvery_tips',top,[
    ([(-7,126,.03),(-23,149,.7),(-31,178,.76),(-33,213,.05)],'B4C7E9'),
    ([(-5,124,.08),(10,146,.76),(24,178,1.05),(30,210,.18)],'9EB8EA'),
    ([(-22,150,.03),(-36,173,.73),(-44,203,1.06),(-48,225,.26)],'8FA9DD'),
    ([(-28,194,.12),(-32,222,.99),(-32,251,1.35),(-29,263,.17)],'D6E3FF'),
    ([(-23,237,.14),(-26,255,1.35),(-23,274,1.30),(-12,293,.18)],'9BB2E5'),
    ([(8,182,.01),(17,211,.81),(21,241,.64),(22,264,.04)],'B2C5EE'),
    ([(27,204,.16),(34,229,.9),(35,252,.1)],'829ED6'),
    ([(-39,172,.1),(-44,179,1.3),(-45,193,.01)],'FFFFFF'),
    ([(-18,181,.05),(-20,193,4),(-19,202,3.33),(-18,213,.17)],'FFFFFF'),
    ([(-13,196,.01),(-11,202,1.7),(-10,207,.15)],'FFFFFF'),
    ([(1,193,.06),(4,205,2.4),(5,210,.06)],'FFFFFF'),
    ([(42,171,.1),(52,189,4.6),(59,206,3.1),(66,219,.04)],'FFFFFF'),
    ([(56,175,.1),(64,189,1.62),(68,197,.15)],'FFFFFF'),
    ([(-79,184,.1),(-85,195,3.5),(-88,212,.1)],'FFFFFF')
])
for k,sd in sides:
    def strokes(items):return [(mirror(k,pts),c) for pts,c in items]
    paint_lock('Sweep_'+sd,top,strokes([
        ([(12,123,.12),(35,131,1.45),(69,159,1.16),(90,199,1.05),(99,240,.75),(102,272,.05)],'92ADE1'),
        ([(112,186,.05),(128,222,1.03),(136,264,.98),(135,301,.06)],'89A7E3'),
        ([(139,232,.05),(144,259,1.1),(144,274,.04)],'C8D6F3'),
        ([(115,267,.05),(114,297,.81),(107,320,.93),(96,334,.06)],'95AFE5'),
        ([(105,186,.03),(114,199,2.7),(120,211,.03)],'FFFFFF'),
        ([(111,201,.06),(115,209,1.56),(118,216,.08)],'FFFFFF'),
        ([(117,309,.08),(111,324,.91),(105,331,.07)],'FFFFFF')
    ]))
    paint_lock('Spiral_'+sd,['Bun_'+sd],strokes([
        ([(124,174,.08),(136,193,1.21),(155,201,1.12),(177,198,.08)],'ACC6F4'),
        ([(130,182,.1),(132,193,1.25),(149,207,.1)],'FFFFFF'),
        ([(127,203,.06),(143,215,2.14),(165,217,2.35),(180,209,.04)],'EAF5FF')
    ]))
    paint_lock('Shell_'+sd,['Bun_'+sd],strokes([
        ([(120,168,.05),(118,186,1.19),(129,195,1.13),(148,193,1.14),(166,179,1.43),(168,158,.05)],'849DD6'),
        ([(162,192,.1),(150,200,1.9),(139,202,.08)],'CDDBF4')
    ]),'head',1)
    paint_lock('Air_'+sd,['Silk_'+sd,'Breeze_'+sd],strokes([
        ([(127,347,.08),(145,395,1.55),(169,445,2.47),(177,477,.12)],'F8FAFF'),
        ([(126,412,.08),(139,451,1.15),(149,495,1.47),(150,512,.09)],'B0CAF9'),
        ([(169,418,.04),(185,448,1.4),(199,484,.1)],'96B5EB'),
        ([(154,451,.03),(171,481,2.17),(177,508,.1)],'FFFFFF')
    ]),fan(k,sd))
    paint_lock('Wave_'+sd,['Crown','Tail_center','Cascade_'+sd,'Waterfall'],strokes([
        ([(10,117,.17),(40,128,1.16),(66,162,1.45),(83,211,1.32),(87,271,.11)],'ACC4F0'),
        ([(25,295,.1),(32,350,1.06),(50,426,1.26),(54,479,.91),(53,528,.08)],'99B8F1'),
        ([(62,233,.05),(67,267,2.2),(68,315,1.4),(74,342,.07)],'FFFFFF'),
        ([(90,289,.04),(89,349,1.1),(101,408,1.13),(117,458,.08)],'A7BEF0'),
        ([(36,168,.08),(46,189,3.8),(48,206,.04)],'FFFFFF'),
        ([(29,185,.06),(35,201,1.87),(37,210,.08)],'FFFFFF')
    ]),back,1)
