# Sculpted sections with narrow tips and a cool shadow under each lock.
def tint(v):
    x,y,t=v
    # Use a shared ramp at the roots, including the rear where the sections intersect.
    return mix('FCFBFF','D6E4FF',.12+.76*smooth((t-164)/233))
p=Part('Crown',hair,'head',2.3)
loft(p,[(0,21,103,5,5),(0,20,105,34,36),(0,20,116,68,74),(0,19,141,103,110),
 (0,25,187,135,136),(0,40,239,147,142),(0,48,285,144,134),(0,54,328,131,116),(0,54,361,107,89),(0,54,383,56,45),(0,56,388,7,7)],tint,n=64,d=4)
p.end()
p=Part('Crescent',hair,lambda v:blend('head','ahoge',(111-v[2])/43),2.35)
strand(p,[(-10,-36,124,1,1),(-10,-40,99,6,6),(-17,-41,73,12,11),(-38,-56,52,16.8,13.5),
    (-69,-77,45.5,17.7,15),(-99,-94,54,17,16),(-114,-100,73,14.8,13),(-112,-97,92,10.6,8.4),(-102,-89,102,5,5),(-94,-85,105,.32,.3)],
    lambda v:mix(silver,shade,.9*smooth((v[2]-54)/32)*smooth((-v[0]-55)/39)),n=22)
p.end()
for k,sd in sides:
    p=Part('Bun_'+sd,hair,'head',2.35)
    C=(144*k,31,190)
    orb(p,C,(47,48,49),lambda v:mix('FCFBFF','BFD6FC',smooth((v[2]-186)/57)),n=36,h=24)
    p.end()
    p=Part('Coil_'+sd,hair)
    # Wind the parting around the upper outer quadrant instead of a flat decal.
    up=Vector((.54*k,-.48,-.69)).normalized()
    u=Vector((0,0,-1)).cross(up).normalized()
    vv=u.cross(up).normalized()
    curve=[]
    for q in steps(30):
        a=2*pi*(q*1.30-.06)
        radius=.18+.65*q
        vec=up*cos(radius)+(u*cos(a)+vv*sin(a))*sin(radius)
        curve.append((*[b+r*x for b,r,x in zip(C,[47,48,49],vec)],(.16+1.27*sin(pi*q)**.65)))
    strand(p,curve,'698CCA',n=8,d=2,axis=up)
    p.end()
# Flowing underlayer. Keep the middle uninterrupted from crown to the back tips.
def back(v):return chain(['head','hairBack','hairBackEnd'],[(244,347),(354,466)],v[2])
def side_lock(sd):
    return lambda v:chain(['head',sd+'Lock',sd+'LockEnd'],[(324,380),(387,436)],v[2])
def fan(k,sd):
    def bind(v):
        return chain(['head',sd+'Fan',sd+'FanEnd'],[(270,360),(361,459)],v[2])
    return bind
# Locks are Lofts, with a separate thin accent strip painted IN each section.
# Per-lock light, penumbra and lining in the cross section keep the shape
# readable under rotations without reflections that slide over the fringe.
def tress(p,rows,k=1,style='silk',n=32,d=4,seed=0):
    n=samples(n)
    path=list(spline(mirror(k,rows),intervals(d)))
    start=len(p.v)
    loops=[]
    colors=[]
    for i,(x,y,t,w,r) in enumerate(path):
        u=i/(len(path)-1)
        ring=[]
        for a in angles(n):
            X=cos(a)*k
            Y=sin(a)
            ring.append((x+max(w,.12)*cos(a),y+max(r,.14)*Y,t))
            if style in ('silk','back','thread'):
                base=mix('F7F8FF','E1EBFF',smooth((t-305)/288))
                # Exposure on the broad outer edge, icy blue on the underside
                shadow=-.24+.22*sin(4.6*u+seed)+.64*smooth((u-.67)/.34)
                if style=='back':
                    base=mix('F1F3FF',base,smooth((t-250)/112))
                    shadow=-.43+.24*sin(u*7+seed)+.43*smooth((u-.55)/.42)
                deep=mix('D4E1FF','9CBDFA',smooth((t-288)/303))
                cold=max(smooth((shadow-X+.075)/.15),smooth((.23-Y)/.55) if style=='back' else 0)
                c=mix(base,deep,cold*.79)
                c=mix(c,'A1BAF5',.63*smooth((.09-X)/.24)*smooth((u-.65)/.29))
                c=mix(c,'F9FBFF',.84*smooth((X-.34)/.25)*smooth((u-.44)/.25))
                if style=='thread':c=mix(c,'F9FCFF',.5)
            else:
                base=mix('FBF9FF','E9EDFF',.23+.6*smooth((t-136)/173))
                border=-.73+.18*sin(u*6+seed)+.43*smooth((u-.80)/.17)
                c=mix(base,'BDD4FF',.83*smooth((border+.04-X)/.145))
                ridge=.70+.20*cos(3.8*u+seed)
                c=mix(c,'CCDCFA',.69*smooth((X-ridge)/.15))
                if style=='side':
                    c=mix(c,'AAC7FA',.61*smooth((375-t)/38))
                c=mix(c,'B8CDF9',.59*smooth((Y+.27)/.63))
            if style in ('back','silk','thread'):
                c=mix(tint((x,y,t)),c,smooth((t-309)/108))
                # Tapered bounce light following the curvature of each lock.
                band=.44+.17*sin(5*u+seed)
                glint=(1-smooth(abs(X-band)/.25))*smooth((t-362)/88)*smooth((564-t)/94)
                # Narrow cool streak beside the glint; taper both before the tip.
                across=Y+.19*sin(5*u+seed)
                stripe=smooth(X*2)*smooth((u-.23)*4)*smooth((.98-u)*5)
                c=mix(c,'91AFE4',.43*stripe*(1-smooth(abs(across+.34)/.19)))
                c=mix(c,'FFFFFF',.78*stripe*(1-smooth(abs(across-.25)/.24)))
                c=mix(c,'FFFFFF',.89*glint)
            else:
                c=mix(tint((x,y,t)),c,smooth((t-128)/52))
                c=mix(c,'D6E5FF',.56*smooth((t-202)/52)*smooth((304-t)/43))
            colors.append(c)
        loops.append(ring)
    p.rings(loops,silver)
    p.clr[start:]=colors
# Short core hides the scalp and leaves air and gaps below the shoulders.
p=Part('Waterfall',hair,back,1.6,'536FA4')
loft(p,[(0,79,206,80,28),(0,96,265,124,68),(0,101,316,139,71),(0,98,365,142,69),
    (0,132,416,129,46),(0,140,444,111,34),(0,154,490,85,23),(0,156,523,44,11),(0,147,542,.4,.4)],
    lambda v:mix(tint(v),'BDD3FA',smooth((v[2]-286)/144)),n=54)
p.end()
for k,sd in sides:
    a=fan(k,sd)
    lock=side_lock(sd)
    p=Part('Silk_'+sd,hair,a,1.8,'214071')
    # Outer arc and its reverse curl share the cloud anchor.
    tress(p,[(76,55,208,23,15),(89,65,272,27,28),(108,71,336,36,36),(129,75,396,42,41),
        (151,81,458,41,36),(164,91,511,36,28),(161,94,552,25,19),(143,82,578,11,10),
        (119,63,585,.4,.4)],k,seed=4+.4*k)
    tress(p,[(105,72,279,9,8),(128,89,342,17,21),(152,101,393,23,24),(182,115,436,24,18),
        (208,123,483,19,15),(213,111,524,13,10),(199,92,555,6,5),(180,80,567,.25,.25)],
        k,n=24,seed=6+.5*k)
    p.end()
    # Flyaway and the reverse curve make a window of sky, even from the front.
    p=Part('Breeze_'+sd,hair,a,1.52,'38598A')
    tress(p,[(116,73,324,4,4),(156,69,381,9,9),(190,70,439,9,7),(207,67,480,7,5),
        (223,62,528,4,3),(216,55,558,.2,.2)],k,'thread',n=16,seed=5.8+.44*k)
    tress(p,[(144,91,369,3,3),(171,89,405,7,7),(211,82,450,7,6),(232,75,495,6,5),
        (229,83,528,4,3),(208,98,550,.2,.2)],k,'silk',n=20,seed=8+k)
    strand(p,mirror(k,[(152,71,382,2.2),(181,73,420,2.6),(230,68,461,2.1),
          (253,62,492+k*3,1.42),(252,68,508+k*3,.15)]),'F2F8FF',n=10,d=5)
    p.end()
    p=Part('Cascade_'+sd,hair,back,1.44,'49699F')
    # Flat trailing sheets seen from the back. Separate the tips at unequal heights.
    tress(p,[(57,90,176,23,17),(67,135,247,38,28),(74,158,317,48,29),(87,170,391,50,28),
        (91,184,465,42,23),(78,196,529,30,17),(56,193,570,15,9),(37,173,592,.4,.35)],
        k,'back',n=30,seed=2+k)
    tress(p,[(88,110,232,5,4),(99,135,283,10,9),(110,168,350,11,7),(113,191,419,9,6),
        (105,210,477,7,4),(91,224,530,4,2),(78,215,553,.18,.18)],k,'thread',n=16,seed=2.9+.34*k)
    tress(p,[(71,65,166,11,12),(91,105,216,29,32),(95,126,304,43,34),(102,136,362,39,30),
        (113,145,422,35,32),(128,144,468,32,33),(133,145,506,25,26),(126,143,539,17,22),
        (115,141,558-k*4,10,14),(96,138,573-k*5,.42,.53)],k,'back',n=26,seed=4)
    tress(p,[(70,140,329,8,10),(84,152,396,21,22),(98,162,458,24,26),(107,166,507,18,17),
        (105,170,541,10,15),(96,168,562,6,8),(82,164,578,.36,.3)],k,'back',n=20,seed=6)
    # Slim inner curl, detached from the central fall near the hem.
    tress(p,[(18,120,378,8,11),(22,143,434,17,19),(33,151,488,20,16),(38,148,529,13,16),
        (33,143,558,8,10),(24,134,576,.38,.36)],k,'back',n=18,seed=4)
    p.end()
    # The nose-side and ear-side sections overlap at the temple and diverge
    # below the eye line. Keep a clear sight line around the outer lashes.
    p=Part('Fringe_'+sd,hair,'head',2.0,'1A345B')
    tress(p,[(30,-39,120,7,6),(55,-65,140,24,16),(88,-86,180,32,23),
        (108,-87,231,37,28),(119,-74,278,30,30),(118,-65,309,24,26),
        (109,-70,334,21,20),(95,-76,355,15,15),(73,-81,366,.4,.45)],k,'bang',n=32,seed=1)
    tress(p,[(88,-33,156,4,6),(119,-48,192,16,19),(142,-47,244,14,22),(153,-42,285,10,19),
         (154,-34,309,6,12),(149,-25,329,3,5),(144,-19,335,.26,.4)],k,'bang',n=22)
    tress(p,[(45,-76,149,5,6),(78,-96,182,20,15),(105,-94,239,23.5,21),
        (116,-88,278,19,18),(108,-92,311,15,15),(98,-98,333,11,11),(77,-110,347,.34,.4)],k,'bang',n=24,seed=2)
    p.end()
    p=Part('Tendril_'+sd,hair,lock,1.78,'233C6A')
    tress(p,[(92,-21,310,8,11),(92,-42,341,13,15),(85,-55,371,15,15),(88,-67,398,15,16),
        (100,-78,426,15,14),(103,-84,447,12,12),(97,-85,464,8,9),(81,-86,472,.6,.5)],k,'side',n=24,seed=2)
    strand(p,mirror(k,[(86,-55,383,2.6),(103,-69,412,4.9),(119,-73,439,4.9),(120,-74,456,3.5),(111,-76,472,.25)]),silver,n=12)
    p.end()
p=Part('Spindrift',hair,fan(-1,'right'),1.21,'42639B')
strand(p,[(-138,62,324,.22),(-156,61,387,3.3),(-190,67,449,4.4),(-224,66,495,3.9),(-237,65,524,2.8),(-233,71,542,1.5),(-226,73,553,.2)],'D0E2FF',n=12,d=5)
p.end()
p=Part('Tail_center',hair,back,1.55,'476597')
tress(p,[(0,106,182,13,13),(0,148,237,39,33),(0,161,301,40,35),(0,163,370,36,37),
    (-6,181,428,33,36),(-12,189,485,30,34),(-11,194,526,25,30),(-3,194,563,18,22),(7,196,581,10,13),(19,197,593,.45,.46)],
    1,'back',n=34,seed=3)
p.end()
# Bangs are individually lofted from the part. Rear arcs stop first.
p=Part('Parting',hair,'head',1.47,'345181')
tress(p,[(19,-54,121,7,7),(44,-85,144,25,18),(63,-101,176,30,21),
    (77,-108,215,27,22),(85,-104,252,19,17),(92,-100,278,10,11),(85,-109,299,.35,.6)],-1,'bang',seed=1)
tress(p,[(11,-48,117,6,7),(38,-83,140,22,18),(55,-103,177,31,25),(64,-108,215,28,23),
    (73,-110,245,19,20),(85,-106,265,11,13),(96,-102,281,.38,.45)],1,'bang',seed=3)
p.end()
p=Part('Feather',hair,'head',1.13,'5174AB')
tress(p,[(32,-108,167,3,5),(40,-122,206,10,11),(52,-127,235,9,11),(67,-123,257,6,7),(83,-116,273,.32,.35)],1,'bang',n=20)
tress(p,[(48,-106,159,3,3),(58,-117,194,9,10),(69,-115,220,8,11),(74,-115,252,4,8),(66,-119,265,.3,.44)],-1,'bang',n=20,seed=1)
p.end()
p=Part('Forelock',hair,'head',1.85,'1A355E')
tress(p,[(-10,-48,116,5,7),(-12,-89,145,28,22),(-12,-112,183,39,26),(-10,-128,225,39,26),
    (-6,-136,259,33,22),(1,-140,281,23,18),(12,-141,295,15,13),(28,-138,301,.45,.55)],1,'bang',n=40,seed=3)
p.end()
p=Part('Petals',hair,'head',1.28,'354E7A')
tress(p,[(28,-112,170,3,8),(39,-126,205,10,14),(45,-132,231,11,13),(43,-134,257,9,10),
    (36,-136,276,6,7),(26,-135,288,.32,.4)],-1,'bang',n=22,seed=0)
tress(p,[(-15,-125,207,3,6),(-20,-140,238,11,14),(-20,-150,262,13,13),
    (-14,-152,283,9,9),(-5,-149,296,5,5),(7,-141,304,.4,.5)],1,'bang',n=24,seed=1)
tress(p,[(5,-115,176,3,7),(17,-130,204,10,13),(25,-137,233,9,14),(27,-142,260,6.5,8),(21,-143,280,.33,.35)],1,'bang',n=22,seed=2)
p.end()
# A continuous scalloped profile avoids the look of separate beads.
def cloud(p,x,y,t,r,color,bone,tilt=0):
    path=[(-1,0),(-.94,-.22),(-.81,-.33),(-.58,-.37),(-.46,-.62),(-.23,-.78),(.06,-.81),(.33,-.7),(.52,-.44),(.74,-.38),(.92,-.18),(.96,.08),(.83,.29),(.56,.37),(.36,.41),(.15,.65),(-.16,.69),(-.42,.59),(-.55,.41),(-.82,.34),(-.97,.19)]
    path=list(spline(path[-1:]+path+path[:2],3))[3:-4]
    p.rings([[(x+r*(u*q*cos(tilt)-z*sin(tilt)),y+r*(q*u*sin(tilt)+z*cos(tilt)),t+r*v*q) for u,v in path]
        for q,z in [(.14,-.32),(.67,-.26),(.91,-.16),(1,0),(.91,.16),(.67,.26),(.14,.32)]],color,bone)
for k,sd in sides:
    p=Part('Cloud_'+sd,hair,fan(k,sd),2.05,inkhex)
    cloud(p,k*143,24,379,22.8,'FFFFFF',fan(k,sd),k*.83)
    orb(p,(k*137,39,379),(9,17,7),silver,fan(k,sd),n=12,h=8)
    p.end()
# Filaments trace the outer motion of the large locks. Never join their ends.
for k,sd in sides:
    p=Part('Whisper_'+sd,hair,fan(k,sd),.71,'5076AE')
    for curve in [
        [(149,69,341,.33),(165,64,390,2.2),(198,61,429,3.2),(233,65,452,2.1),(251,61,474,1.36),(259,57,504,.16)],
        [(164,69,442,.28),(177,61,481,3.35),(181,59,525,2.35),(175,62,549,1.34),(158,70,569+k*4,.15)],
        [(211,74,501,.22),(222,74,522,1.65),(226,77,538,1.15),(223,82,551,.19)]]:
        strand(p,mirror(k,curve),'DBE8FF',n=9,d=6)
    p.end()
    p=Part('Mist_'+sd,hair,back,.74,'627CB6')
    for curve in [
        [(78,164,426,.21),(79,185,487,2.57),(89,193,532,2.86),(90,192,550,1.6),(79,189,571+k*4,.2)],
        [(115,155,451,.3),(137,149,492,2.1),(145,148,526,2.3),(143,148,545,1.12),(135,150,556,.21)]]:
        strand(p,mirror(k,curve),'ECF4FF',n=10,d=6)
    p.end()
    p=Part('Wisp_'+sd,hair,side_lock(sd),.63,'5678AA')
    strand(p,mirror(k,[(100,-77,418,.17),(112,-81,443,2.65),(109,-87,465,1.71),(92,-85,478,.16)]),silver,n=10)
    p.end()
partfile('paint.py')
