"""Closed stampings: parallel tool paths, quad rims, constrained caps.

An adaptation of the E mask tooling. Unlike a general Bevel modifier on a
triangulated face, the outside rail can't pull a long spike through a seal.
"""
from collections import Counter
from math import ceil
from mathutils import Vector as V, geometry
from sentinel_v4.parts import rounded, mesh


def path(loop, width, radius):
    # Intersect the rails on the material side: inward outside, outward in
    # ports, since ports wind the other way.
    rail=[]
    for i,p in enumerate(loop):
        a=(p-loop[i-1]).normalized()
        b=(loop[(i+1)%len(loop)]-p).normalized()
        bisector=a+b
        rail.append(p+V((-bisector.y,bisector.x))*(width/max(.13,1+a.dot(b))))
    return rounded(rail,max(.5,radius-width),6) if radius else rail


def casting(name, fn, shape, mat, stock, radius, bevel, pitch, ports, rim=None):
    # fn uses X right and Y up. Negative offsets retreat into the head.
    profile=[(0,stock),(0,bevel*1.24),(.13*bevel,.86*bevel),
             (.81*bevel,.08*bevel),(bevel,0)]
    vertices,faces,bands,edges,boundaries=[],[],[],set(),[]
    for j,raw in enumerate([shape,*ports]):
        loop=[V((x,-y)) for x,y in raw]
        if (sum(a.x*b.y-a.y*b.x for a,b in zip(loop,loop[1:]+loop[:1]))>0) != (j==0):
            loop.reverse()
        paths=[path(loop,w,0 if j else radius) for w,t in profile]
        spans=[max(1,ceil(max((q[i]-q[i-1]).length for q in paths)/pitch))
               for i in range(len(paths[0]))]
        length=sum(spans)
        first=len(vertices)
        for step,(line,(_,t)) in enumerate(zip(paths,profile)):
            rail=[p.lerp(line[(i+1)%len(line)],k/count) for i,p in enumerate(line)
                  for count in [spans[(i+1)%len(line)]] for k in range(count)]
            vertices.extend(fn(*p,t) for p in rail)
            if not step:
                back=rail
                continue
            start=first+(step-1)*length
            for k in range(length):
                a,b=start+k,start+(k+1)%length
                if step==3:
                    bands.append(len(faces))
                if step==1:
                    edges.add(tuple(sorted((a,b))))
                faces.append((a,b,b+length,a+length))
        boundaries.append(((first,back),(len(vertices)-length,rail)))

    def close(front):
        points,links,indices=[],[],[]
        for boundary in boundaries:
            origin,rail=boundary[int(front)]
            start=len(points)
            points.extend(rail)
            indices.extend(range(origin,origin+len(rail)))
            links.extend((start+i,start+(i+1)%len(rail)) for i in range(len(rail)))
        # Interior samples follow the curvature. Add all inside the bounding
        # box; flood from the directed outline to omit the parts in holes.
        xs,ys=zip(*points)
        fixed=points.copy()
        for j in range(1,ceil((max(ys)-min(ys))/pitch)):
            for k in range(1,ceil((max(xs)-min(xs))/pitch)):
                p=V((min(xs)+pitch*(k-.5*(j%2)),min(ys)+pitch*j))
                if all((p-q).length_squared>(.61*pitch)**2 for q in fixed):
                    points.append(p)
                    indices.append(None)
        pts,_,tris,sources,_,_=geometry.delaunay_2d_cdt(points,links,[],0,1e-5)
        if len(pts)!=len(points) or any(len(s)!=1 for s in sources):
            raise ValueError((name,'intersecting profile',len(pts),len(points),front))
        adjacent={}
        for tri in tris:
            a,b,c=[sources[i][0] for i in tri]
            for pair in ((a,b),(b,c),(c,a)):
                adjacent[pair]=(a,b,c)
        limits,stack,done=set(links),list(links),set()
        while stack:
            tri=adjacent[stack.pop()]
            if tri in done:
                continue
            done.add(tri)
            for i in tri:
                if indices[i] is None:
                    indices[i]=len(vertices)
                    vertices.append(fn(*points[i],0 if front else stock))
            a,b,c=tri
            faces.append(tuple(indices[i] for i in (tri if front else tri[::-1])))
            for i,j in ((a,b),(b,c),(c,a)):
                if (i,j) not in limits:
                    stack.append((j,i))
    close(True)
    close(False)
    uses=Counter((a,b) for face in faces for a,b in zip(face,face[1:]+face[:1]))
    assert all(n==1 and uses[b,a]==1 for (a,b),n in uses.items()), name
    obj=mesh(name,vertices,faces,mat)
    if rim:
        obj.data.materials.append(rim)
        for i in bands:
            obj.data.polygons[i].material_index=1
    for e in obj.data.edges:
        if e.key in edges:
            e.use_edge_sharp=True
    return obj

