# Face profile, in the same coordinate system as build.py
# Use identical section samples for the head and curved expression patches.
sections=list(spline([(141,15,21,2),(163,71,75,0),(212,111,105,-8),(251,120,111,-17),
    (284,121,112,-22),(311,119,111,-24),(326,115,108,-29),(335,111,105,-32),
    (343,106,101,-35),(353,98,96,-38),(364,85,89,-40),(375,64,74,-42),(382,40,50,-46),
    (386,15,23,-46),(386.6,4,7,-46)],6))
def front(x,t):
    for j in range(1,len(sections)):
        if sections[j][0]>=t:break
    a,b=sections[j-1],sections[j]
    _,w,r,m=mix(a,b,clamp((t-a[0])/(b[0]-a[0])))
    return m-r*max(0,1-abs(x/w)**2.07)**(1/2.07)
# Tuned shadows stay anchored to the character with no dark band below the nose.
def complexion(v):
    x,y,t=v
    a=abs(x)
    c=mix('FFF1E6','FFEBE2',smooth((t-265)/80))
    c=mix(c,'FFDDDA',.46*math.exp(-((a-73)/27)**2-((t-347)/21)**2))
    c=mix(c,'FFC7B8',.5*smooth((a-82)/28))
    # Hand-shaped underside of the fringe
    tip=max(227+(a/105)**2*60,310-61*((x-4)/48)**2,271-1.0*abs(a-84))
    # Diffuse pink occlusion and a narrower warm edge under the curved fringe.
    shadow=tip+3*sin(.091*x)
    c=mix(c,'FFD0CB',.56*smooth((shadow+10-t)/18))
    c=mix(c,'F1ABA9',.33*smooth((shadow-t)/6))
    return mix(c,'F6BFBB',.40*smooth((y+30)/47))
p=Part('Cheeks',head,'head',2.82,'162E52')
p.rings([[(w*sp(cos(a),2/2.07),m+r*sp(sin(a),2/2.07),t) for a in angles(80 if mobile else 112)] for t,w,r,m in sections],complexion)
p.end()
p=Part('Ears',head,'head',1.65)
for k,sd in sides:
    orb(p,(k*115,-22,332),(21,14,23),skin)
    orb(p,(k*122,-32,333),(10,5,12),'FFC6AF')
p.end()
# One editable mesh for all facial controls, including both eyelids and five vowels.
p=Part('Expression',face)
def sheet(x,t,depth):return (x,front(x,t)-depth,t)
def patch(fn,n=32,m=6):
    indices=[[fn(i/n,j/m) for i in range(n+1)] for j in range(m+1)]
    for j in range(m):
        for i in range(n):
            a,b=indices[j],indices[j+1]
            f=(a[i],b[i],b[i+1],a[i+1])
            v=p.v
            if (v[f[1]]-v[f[0]]).cross(v[f[2]]-v[f[0]]).y>0: f=f[::-1]
            p.f.append(f)
def disk(fn,cx,t,w,h,d,color,tilt=0,n=32,m=9):
    def F(u,v):
        a=pi*(u-.5)*.994
        x=w*sin(a)
        y=h*cos(a)*(v*2-1)
        cc=color(x/w,y/h) if callable(color) else color
        return fn(cx+x,t+y+tilt*x,d,cc)
    patch(F,n,m)
def stroke(fn,path,d,c):
    path=list(spline(path,5))
    def F(u,v):
        i=round(u*(len(path)-1))
        x,y,r=path[i]
        a,b=path[max(0,i-1)],path[min(len(path)-1,i+1)]
        ax,ay=b[0]-a[0],b[1]-a[1]
        L=math.hypot(ax,ay)
        return fn(x-ay/L*r*(2*v-1),y+ax/L*r*(2*v-1),d,c)
    patch(F,len(path)-1,3)
# Flat-v2. One catchlight, a blue lower bounce and a deep blue upper mass.
def iris_color(x,y):
    iris=mix('073971','1384D3',smooth((y+.65)/1.29))
    return mix(iris,'063776',.49*smooth((x*x+y*y-.57)/.41))
for k,sd in sides:
    def flat(x,y,d,c):return p.point(sheet(k*x,y,d),c)
    def eyelid(x,y,d,c):
        lash=d>=5.5
        arc=320-11*(1-((x-54)/33)**2)
        yy=arc+(y-284)*(.45 if lash else .009)
        # Keep iris layers registered all the way to the closing lash.
        closed=sheet(k*x,yy,d-3 if lash else -1.7)
        # Eye paint travels along the same curved face as the iris. Keep the
        # sclera and the eyelash anchored; stop a few pixels before the rim.
        sx=k*x
        shapes={'blink'+sd.title():closed}
        if 1.0<d<5.5:
            for n,dx,dy in [('Left',5.1,0),('Right',-5.1,0),('Up',0,-4.4),('Down',0,3.4)]:
                dest=y+dy*(1-.78*abs(y-312)/30)
                shapes['look'+n]=sheet(sx+dx,dest,d)
        # Independent narrow lid, the upper lash drops more than the lower.
        shapes['squint']=sheet(sx,317+(y-311)*(.56 if not lash else .54),d)
        return p.point(sheet(sx,y,d),c,None,shapes)
    disk(eyelid,53,314,33.3,30.4,.83,lambda x,y:mix('FFFEFF','D4DFF0',smooth((-y-.43)/.46)),-.05)
    disk(eyelid,51.4,315.1,22.4,27.9,1.48,iris_color,n=40,m=15)
    # The lower lens follows the actual iris edge; there is no extra rim or pupil.
    disk(eyelid,51.25,330,13.65,12.5,2.1,lambda x,y:mix('49ABFA','B4EBFF',smooth((y+1)*.57)),n=28,m=10)
    disk(eyelid,51.4+3.6*k,303.8,6.0,6.25,3.3,'FCFDFF',n=22,m=8)
    stroke(eyelid,[(24,285,.07),(33,279,.65),(44,277,.8),(56,278,.08)],1.6,'EEAF9B')
    stroke(eyelid,[(20,302,.08),(27,293,2.7),(41,285.8,4.55),(57,284.6,5.0),(71,289,5.35),(80,299,4.5),(83,312,3.1),(78,328,.16)],5.63,'122D52')
    stroke(eyelid,[(64,288,2.1),(76,291,3.95),(83,289.5,2.25),(90,285,.12)],5.72,'142D50')
    stroke(eyelid,[(77,301,2.5),(84,303,3.2),(91,302,.12)],5.85,'26304B')
    stroke(eyelid,[(76,329,.08),(81,320,1.55),(85,310,1.5),(86,304,.12)],6.38,'49334B')
    def brow(x,y,d,c):
        return p.point(sheet(k*x,y,d),c,None,{'browUp':sheet(k*x,y-8,d),'worry':sheet(k*x,y+(x-51)*.39+4,d)})
    stroke(brow,[(24,250,.2),(40,244,1.3),(55,245,1.38),(68,250,1.1),(79,260,.08)],1.7,'493F67')
    disk(flat,62,352,16.8,10.1,.76,lambda x,y:mix('FFB3A9','FFEAE0',.13+.87*smooth(x*x+y*y)),n=28,m=10)
    for a in [-7,0,7]:
        stroke(flat,[(62+a-2.6*k,357,.45),(62+a,352,1.18),(62+a+2.6*k,347,.45)],1.4,'FFA897')
# A small warm open mouth with an asymmetric corner, matching the printed smile.
mouth={'aa':(16,13,1),'ih':(17,4.2,.5),'ou':(6,6.7,.15),'ee':(19,6,.83),'oh':(10,12,.12),'close':(15,1.1,0)}
def lips(x,y,d,c):
    def at(w,r,smile):
        return sheet(x*w,354+(y+.16)*r-x*smile*.55+(1-smile)*(-3*x*x),d+1.75)
    return p.point(at(14.7,10.7,1),c,None,{n:at(*v) for n,v in mouth.items()})
def mouthpatch(u,v,d,c,r):
    a=pi*(u-.5)*.998
    x=sin(a)
    y=-.91+.38*x**4+cos(a)**.75*v*1.91
    return lips(x*r,y*r,d,c)
patch(lambda u,v:mouthpatch(u,v,1.1,'975861',1),32,9)
patch(lambda u,v:mouthpatch(u,v,1.9,'E48686',.86),32,9)
patch(lambda u,v:lips(.765*sin(pi*(u-.5)),.18+(.5-v)*1.48*cos(pi*(u-.5)),2.55,'FFB9B3'),22,5)
patch(lambda u,v:lips(.48+(u-.5)*.235*(1-.99*v),-.74+v*.26,3.35,'FFFFFF'),6,4)
expression=p.end()
