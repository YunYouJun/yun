def torso(v):
    return chain(['upperChest','chest','spine','hips'],[(433,460),(465,491),(496,528)],v[2])
p=Part('Neck',body,lambda v:chain(['head','neck','upperChest'],[(365,386),(398,420)],v[2]),1.75)
loft(p,[(0,0,353,18,23),(0,0,378,17,20),(0,0,397,19,22),(0,1,410,33,26),(0,0,426,40,25)],
     lambda v:mix('FFBAA4',skin,smooth((v[2]-380)/31)))
p.end()
p=Part('Blouse',dress,torso,1.85)
loft(p,[(0,0,404,30,29),(0,0,412,51,34),(0,0,430,63,41),(0,-1,451,59,43),(0,0,478,55,42),(0,0,503,53,40),(0,0,523,57,44)],white,n=40)
p.end()
p=Part('Bloomers',dress,'hips',.9,softink)
loft(p,[(0,1,508,49,36),(0,1,542,62,42),(0,0,565,65,47),(0,0,583,66,44),(0,0,596,64,38)],'C1D9FB')
p.end()
def skirt(v):
    x,y,t=v
    a=smooth((t-508)/123)*.78
    f=smooth((x+34)/68)
    return {'hips':1-a,'leftHem':a*f,'rightHem':a*(1-f)}
def folds(x,y,t,w,r,a):
    q=smooth((t-500)/143)
    scale=1+q*(.032*cos(10*(a+pi/2))-.006*cos(20*(a+pi/2)))
    return (w*cos(a)*scale,r*sin(a)*scale,t-q*(27*cos(a)**2+.6*cos(10*a)))
p=Part('Skirt',dress,skirt,2.25)
loft(p,[(0,0,498,51,39),(0,0,505,55,43),(0,0,534,71,55),(0,0,575,93,76),
   (0,0,609,111,91),(0,0,619,116,95),(0,0,622,117,96),(0,0,630,121,99),(0,0,634,123,100),
   (0,0,644,128,104),(0,0,650,130,107),(0,0,655,128,106),(0,0,650,122,100),(0,0,604,102,84),(0,0,553,78,63),(0,0,518,55,43)],
   white,n=100,d=2,fx=folds)
for i in range(len(p.v)):
    row=i//samples(100)
    p.clr[i]=col(sky if 11<=row<=14 else 'B6D3FA' if row>=23 else 'E2EEFF' if row>=21 else white)
p.end()
p=Part('Waist',dress,torso)
loft(p,[(0,0,498,54,41),(0,0,500,54.5,42),(0,0,502,54.6,42)],'8AABDA',d=1)
p.end()
p=Part('Sailor',dress,'upperChest',1.95)
# Curved inset under the V. The blue seam stays visible under the chin.
loft(p,[(0,-36,418,5,2),(0,-37,421,15,3),(0,-41,431,22,4),(0,-45,443,13,4),(0,-47,450,4,2)],'FFFAFA',n=24,d=2)

for k,sd in sides:
    # Collar follows the shoulders in a V with a raised blue piping band.
    def ribbonpatch(rows,colors):
        loops=[]
        for x,y,t,w in spline(rows,4):
            loops.append([(k*(x+dw*w),y+dy,t+dt*w) for dw,dy,dt in
                [(-.52,0,-.59),(-.52,-2,-.59),(-.14,-2.4,-.15),(.16,-2.5,.19),(.48,-2,.55),(.48,1,.55),(.21,1.3,.2),(-.35,1.2,-.4)]])
        start=len(p.v)
        p.rings(loops,white)
        for i in range(start,len(p.v)):
            p.clr[i]=col(colors[(i-start)%8])
    ribbonpatch([(25,16,398,13),(38,3,405,26),(48,-21,412,33),(42,-43,424,32),(23,-53,439,26),(4,-56,450,10)],
        [ocean,ocean,white,white,white,white,white,white])
    piping=Part('Piping_'+sd,dress,'upperChest')
    strand(piping,mirror(k,[(56,-29,418,3.3,1.65),(47,-51,430,3.5,1.7),(29,-62,443,3.4,1.7),(7,-62,451,1.6,1.2)]),sky,n=12)
    piping.end()
p.end()
p=Part('Bow',dress,'upperChest',1.8)
for k,sd in sides:
    rings=[]
    for u in steps(12):
        rings.append([(k*(6+u*34-sin(a)*u*7),-66-(5+6*sin(pi*u))*(1-.44*math.exp(-((sin(a)-.16)/.23)**2)*(1-u))*sp(cos(a),.7),
            456+12*u+(8+8*u)*sp(sin(a),.68)) for a in angles(24)])
    p.rings(rings,lambda v:mix('075AAD','36ABFF',smooth((abs(v[0])-6)/31)*(.65+.35*smooth((-v[1]-66)/8))))
    rings=[]
    for u in steps(18):
        rings.append([(k*(6+16*u+(4+8*u)*sp(cos(a),.64)),-61-11*u*u-4*sp(sin(a),.7),
            458+64*u-10*u**3*sp(cos(a),.64)) for a in angles(20)])
    p.rings(rings,lambda v:mix('1567BA',ocean,smooth((v[2]-463)/44)),sd+'Ribbon')
loft(p,[(0,-74,448,6,5),(0,-74,450,8,7),(0,-75,458,8,7),(0,-74,466,7,6),(0,-74,468,5,4)],ocean,pow=.56,n=20)
p.end()
for k,sd in sides:
    def arms(v):
        u=(abs(v[0])-94)*.55+(v[2]-501)*.84
        return chain(['upperChest',sd+'UpperArm',sd+'LowerArm',sd+'Hand'],[(-99,-70),(-28,28),(70,90)],u)
    p=Part(sd+'Sleeve',dress,arms,1.95)
    strand(p,mirror(k,[(44,0,418,13,14),(53,0,427,23,21),(67,-2,452,24,24),(82,-3,477,23,25),
        (88,-4,488,23,24),(94,-5,501,24,25),(101,-7,512,26,27),(113,-11,528,30,29),(120,-13,538,31,30),
        (123,-14,542,29,28),(128,-15,549,28,27),(132,-16,554,28,27),(136,-18,560,28,26),(139,-18,564,28,26),(140,-19,566,25,23)]),
        white,n=32,d=3)
    for j,v in enumerate(p.v):
        row=j//samples(32)
        if row>22:p.clr[j]=col(sky if 26<=row<=29 or 35<=row<=39 else 'B4D6FC' if row>39 else white)
    p.end()
    # Rounded heel narrowing into the wrist and a curved row of knuckles.
    p=Part(sd+'Palm',body,sd+'Hand',1.21,'674659')
    rows=[]
    for v,u,r,d,s in spline([(-12,0,9,6,0),(-3,0,12,8,0),(5,-.4,15.5,9.5,0),
           (12,-.2,18.7,9.7,.1),(19,.2,18.7,8,.1),(23,.2,17.7,6,.1),
           (25.5,.05,14.5,3.75,0),(26.7,0,6,1.4,0)],4):
        rows.append([hand_xyz(k,u+r*sp(cos(a),.87),v-(2.4*cos(a)**2+.8*cos(a))*smooth((v-15)/10),s+d*sp(sin(a),.88)) for a in angles(30)])
    p.rings(rows,skin)
    p.end()
    for side,i,pts,names in handparts:
        if side!=sd: continue
        p=Part(names[0]+'Skin',body,sd+'Hand',.86,'9E5A55')
        def fingerweight(v):
            a,b=Vector(pts[0]),Vector(pts[-1])
            u=(Vector(v)-a).dot(b-a)/(b-a).length_squared
            return chain([sd+'Hand',*names],[(-.23,.21),(.31,.60),(.64,.88)],u)
        a,b,c,e=map(Vector,pts)
        radius=[6.04,4.65,4.87,4.61,4.21][i]
        tip=(e-c).normalized()
        rounds=[(*a.lerp(b,-.44),radius*.86),(*a,radius*(1.23 if i==0 else 1.13)),
                (*b,radius*.97),(*c,radius*.91),(*e.lerp(c,.59),radius*.885)]
        for angle in [.27,.59,.94,1.27,1.526]:
            rounds.append((*(e-tip*(radius*.88*(1-sin(angle)))),radius*.88*cos(angle)))
        strand(p,rounds,skin,fingerweight,n=16,d=3,axis=(0,0,1))
        p.end()
    def leg(v):
        return chain(['hips',sd+'UpperLeg',sd+'LowerLeg',sd+'Foot'],[(532,575),(655,707),(772,811)],v[2])
    p=Part(sd+'Leg',body,leg,1.94)
    loft(p,mirror(k,[(32,0,556,26,27),(32,0,574,32,33),(33,-1,607,33,35),(34,-3,645,31,33),
          (35,-5,668,29,31),(35,-6,679,28.5,30),(35,-6,686,28,30),(36,-5,697,28.4,29),(37,-4,713,30,31),
          (38,-1,739,28,31),(39,1,764,25,28),(39,1,784,24,25),(39,1,807,23,23)]),
        lambda v:mix('FFCCB5',skin,smooth((v[2]-642)/37)),n=30)
    p.end()
    p=Part(sd+'Socks',dress,leg,1.6)
    loft(p,mirror(k,[(37,-4,709,30,32),(37,-4,711,31,33),(37,-4,717,31.5,34),(37,-4,719,31.5,34),
       (38,-1,735,31,34),(38,0,758,28,31),(39,1,784,25,27),(39,1,806,25,26)]),
       lambda v:mix(sky,white,smooth((v[2]-716)/2)),n=32)
    p.end()
    def foot(v):return blend(sd+'Foot',sd+'Toes',(-v[1]-34)/26)
    p=Part(sd+'MaryJane',dress,foot,2.05)
    loft(p,mirror(k,[(39,-7,798,26,32),(39,-15,807,32,45),(39,-20,819,35,55),(39,-20,835,36,56),
        (39,-20,842,34,54),(39,-20,847,28,49),(39,-20,848,19,36)]),lambda v:mix(ocean,dark,smooth((v[2]-838)/7)),n=36,pow=.8)
    orb(p,(39*k,-26,803),(27,35,17),white)
    strap=[]
    for u in steps(16):
        a=pi*(.008+.984*u)
        strap.append((39*k+30*cos(a),-27-13*sin(a),811-28*sin(a),4.8,5.3))
    strand(p,strap,ocean,n=12,d=2)
    p.end()
