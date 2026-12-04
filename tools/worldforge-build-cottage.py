import bpy, math, os
from mathutils import Vector
from math import radians

OUT=os.environ.get("COTTAGE_OUT","build/worldforge-cottage")
os.makedirs(OUT,exist_ok=True)
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
for m in bpy.data.materials: bpy.data.materials.remove(m)

def mat(name,color,metal=0.0,rough=.55):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Metallic"].default_value=metal; p.inputs["Roughness"].default_value=rough
    return m
stucco=mat("Warm ivory mineral render",(0.78,.72,.60),0,.82)
accent=mat("Muted sage facade",(0.20,.32,.29),0,.78)
stone=mat("Graphite split-face stone",(0.19,.22,.22),0,.9)
roof=mat("Charcoal standing-seam metal",(0.075,.095,.11),.68,.32)
roofedge=mat("Roof edge dark metal",(.035,.045,.052),.72,.28)
glass=mat("Blue low-E glazing",(.055,.19,.25),.45,.16)
wood=mat("Oiled oak",(.31,.16,.075),0,.48)
white=mat("Warm white trim",(.91,.87,.77),0,.45)
black=mat("Black powder-coated steel",(.025,.035,.04),.78,.3)
concrete=mat("Brushed architectural concrete",(.36,.38,.37),0,.88)
drive=mat("Pale grey driveway pavers",(.43,.45,.43),0,.9)
grass=mat("Deep green lawn",(.075,.16,.085),0,1)
soil=mat("Dark earth",(.09,.075,.055),0,1)
brick=mat("Terracotta brick",(.40,.19,.12),0,.9)
def bevel_box(name,loc,scale,material,bevel=.06,seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(material)
    if bevel:
        mod=o.modifiers.new("Machined softened edges","BEVEL"); mod.width=bevel; mod.segments=seg
        mod2=o.modifiers.new("Weighted corner normals","WEIGHTED_NORMAL")
    return o
def mesh_obj(name,verts,faces,material,solid=.0):
    me=bpy.data.meshes.new(name+" mesh"); me.from_pydata(verts,[],faces); me.materials.append(material); me.update()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    if solid:
        s=ob.modifiers.new("Architectural sheet thickness","SOLIDIFY"); s.thickness=solid
        b=ob.modifiers.new("Soft sheet edges","BEVEL"); b.width=.025; b.segments=2
    return ob
def beam(name,a,b,width,material):
    mid=(Vector(a)+Vector(b))/2; d=Vector(b)-Vector(a)
    o=bevel_box(name,mid,(width,width,d.length),material,.018,2); o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y')
    return o
# Site slab, paving and landscape
bevel_box("Site foundation", (0,0,-.22),(18,15,.42),concrete,.12,4)
bevel_box("Lawn plot",(0,0,-.48),(21,18,.16),grass,.08,3)
bevel_box("Front paved drive",(2.3,-6.0,-.36),(7.4,5.2,.12),drive,.04,2)
# Main two-storey volume; front is -Y
bevel_box("Main house ground floor",(0,0,1.55),(8.2,7.2,3.1),stucco,.10,4)
bevel_box("Upper floor volume",(-.25,.15,4.65),(7.7,6.8,3.05),accent,.10,4)
bevel_box("Foundation plinth",(0,0,.22),(8.45,7.4,.42),stone,.07,3)
# Floor band and corner trims
bevel_box("First floor horizontal belt",(0,-.02,3.16),(8.38,7.35,.18),white,.035,3)
for x in [-3.98,3.98]:
    for y in [-3.48,3.48]:
        bevel_box("Facade corner quoin",(x,y,1.7),(.16,.16,2.85),white,.025,2)
# Garage volume attached on right, lower than house
bevel_box("Attached garage block",(5.45,-.05,1.35),(4.0,6.8,2.7),stucco,.10,4)
bevel_box("Garage stone plinth",(5.45,-.05,.25),(4.12,6.9,.36),stone,.06,3)
# Garage opening frame and sectional door at front
bevel_box("Garage opening dark recess",(5.45,-3.49,1.42),(3.35,.12,2.28),black,.045,3)
bevel_box("Garage sectional insulated door",(5.45,-3.57,1.42),(3.12,.10,2.06),white,.045,3)
for z in [0.52,.82,1.12,1.42,1.72,2.02,2.32]:
    bevel_box("Garage door horizontal panel seam",(5.45,-3.632,z),(3.04,.018,.018),stone,.006,1)
for x in [3.86,7.04]:
    bevel_box("Garage portal trim",(x,-3.61,1.42),(.13,.18,2.35),stone,.025,2)
bevel_box("Garage lintel",(5.45,-3.61,2.61),(3.35,.18,.14),stone,.025,2)
# Main entrance recessed porch
bevel_box("Entrance recess",(0,-3.64,1.48),(1.55,.12,2.55),stone,.04,2)
bevel_box("Oak front door",(0,-3.73,1.42),(1.12,.10,2.18),wood,.035,3)
for z in [.65,.95,1.25,1.55,1.85,2.15]:
    bevel_box("Door fine timber groove",(0,-3.79,z),(.98,.012,.012),white,.003,1)
bevel_box("Entry sidelight left",(-.83,-3.73,1.47),(.25,.08,2.15),glass,.02,2)
bevel_box("Entry sidelight right",(.83,-3.73,1.47),(.25,.08,2.15),glass,.02,2)
bevel_box("Entry canopy",(0,-4.02,2.75),(2.35,.9,.14),roof,.045,3)
for x in [-.94,.94]: beam("Canopy support",(x,-4.22,1.9),(x,-4.22,2.7),.075,black)
# Windows: deep reveals, frame, glazing, mullions; front and rear elevations
def window_front(x,z,w,h,wall_y=-3.64,frame=white):
    bevel_box("Window reveal",(x,wall_y-.025,z),(w+.24,.13,h+.24),stone,.025,2)
    bevel_box("Insulated glazing",(x,wall_y-.105,z),(w,.07,h),glass,.012,2)
    for xx in [x-w/2-.045,x+w/2+.045]:
        bevel_box("Window frame jamb",(xx,wall_y-.16,z),(.085,.11,h+.17),frame,.012,2)
    for zz in [z-h/2-.045,z+h/2+.045]:
        bevel_box("Window frame rail",(x,wall_y-.16,zz),(w+.17,.11,.085),frame,.012,2)
    bevel_box("Window central mullion",(x,wall_y-.18,z),(.045,.12,h),black,.008,1)
    bevel_box("Window transom",(x,wall_y-.18,z),(w,.12,.04),black,.008,1)
    bevel_box("Window sill",(x,wall_y-.22,z-h/2-.12),(w+.30,.28,.10),white,.025,2)
for x in [-2.65,2.45]:
    window_front(x,1.95,1.45,1.48)
for x in [-2.55,1.75]:
    window_front(x,4.72,1.55,1.55,wall_y=-3.28)
# Side elevation windows (right x positive)
def window_side(y,z,w,h,x=4.13):
    bevel_box("Side window reveal",(x+.02,y,z),(.13,w+.22,h+.22),stone,.02,2)
    bevel_box("Side insulated glazing",(x+.10,y,z),(.07,w,h),glass,.012,2)
    for yy in [y-w/2-.04,y+w/2+.04]:
        bevel_box("Side window jamb",(x+.16,yy,z),(.11,.075,h+.14),white,.012,2)
    for zz in [z-h/2-.04,z+h/2+.04]:
        bevel_box("Side window rail",(x+.16,y,zz),(.11,w+.14,.075),white,.012,2)
    bevel_box("Side window mullion",(x+.18,y,z),(.12,.04,h),black,.008,1)
for y in [-1.9,1.45]:
    window_side(y,1.9,1.15,1.35)
    window_side(y,4.75,1.3,1.5,x=3.62)
# Roof: two pitched gables, overhangs and fascia; ridge along Y
def gable_roof(cx,cy,half_w,half_d,eave_z,ridge_z,material):
    # Two continuous roof planes with overhang; long ridge along Y
    y0=cy-half_d; y1=cy+half_d
    verts=[(cx-half_w,y0,eave_z),(cx,y0,ridge_z),(cx,y1,ridge_z),(cx-half_w,y1,eave_z),
           (cx,y0,ridge_z),(cx+half_w,y0,eave_z),(cx+half_w,y1,eave_z),(cx,y1,ridge_z)]
    mesh_obj("Pitched roof plane",verts,[(0,1,2,3),(4,5,6,7)],material,.12)
    for x in [cx-half_w,cx+half_w]:
        beam("Roof fascia", (x,y0,eave_z),(x,y1,eave_z),.12,roofedge)
    beam("Roof ridge cap",(cx,y0,ridge_z+.07),(cx,y1,ridge_z+.07),.13,roofedge)
    # Standing seams along each slope
    for side in [-1,1]:
        for i in range(1,9):
            y=y0+(y1-y0)*i/9
            beam("Standing seam roof rib",(cx,y,ridge_z+.045),(cx+side*half_w,y,eave_z+.045),.035,roofedge)
gable_roof(-.2,.1,4.55,4.05,6.18,7.78,roof)
# Garage lean-to roof with slight slope, not a primitive box
verts=[(3.35,-3.85,2.82),(7.55,-3.85,2.82),(7.55,3.75,3.45),(3.35,3.75,3.45)]
mesh_obj("Garage mono-pitch roof",verts,[(0,1,2,3)],roof,.14)
# Gutters and downpipes
for x in [-4.72,4.32,7.55]:
    beam("Rainwater gutter",(x,-4.02,6.15 if x<4 else 3.0),(x,4.18,6.15 if x<4 else 3.62),.09,black)
for x in [-4.55,4.42,7.42]:
    beam("Rainwater downpipe",(x,-3.92,.42),(x,-3.92,6.1 if x<4 else 3.4),.065,black)
# Chimney and exterior lighting
bevel_box("Stone chimney stack",(-2.7,1.8,7.35),(.72,.78,2.0),stone,.055,3)
bevel_box("Chimney cap",(-2.7,1.8,8.4),(.88,.94,.16),roofedge,.035,2)
for x in [-1.55,1.55,3.6,7.2]:
    bevel_box("Exterior wall lantern",(x,-3.86,2.45),(.16,.10,.34),black,.025,3)
    bevel_box("Warm lantern glass",(x,-3.925,2.45),(.09,.025,.22),white,.02,3)
# Balcony with metal rail on upper front
bevel_box("Upper balcony slab",(-2.55,-4.02,3.98),(2.45,1.05,.16),concrete,.045,3)
for x in [-3.68,-3.28,-2.88,-2.48,-2.08,-1.68,-1.42]:
    beam("Balcony baluster",(x,-4.48,4.05),(x,-4.48,4.92),.045,black)
beam("Balcony top rail",(-3.82,-4.48,4.94),(-1.30,-4.48,4.94),.075,black)
# Foundation steps and path
for i in range(4):
    bevel_box("Entry step",(0,-4.25-i*.32,.30-i*.075),(2.0,.42,.14),concrete,.035,2)
# Garden beds, low walls, hedges
for x in [-5.6,9.0]:
    bevel_box("Raised garden planter",(x,-2.2,.05),(1.1,3.0,.55),stone,.09,3)
    for j in range(7):
        bevel_box("Boxwood shrub",(x,-3.35+j*.38,.48),(.56,.42,.55),grass,.18,5)
# Walkway pavers
for i in range(9):
    bevel_box("Entry walkway paver",(0,-5.8-i*.48,-.25),(1.8,.39,.09),white,.035,2)
# Side boundary fence and warm path lights
for side in [-1,1]:
    x=side*9.3
    for y in [-5,-3,-1,1,3,5]:
        bevel_box("Garden fence post",(x,y,.42),(.12,.12,.9),wood,.025,2)
    for z in [.22,.66]:
        beam("Garden fence rail",(x,-5,z),(x,5,z),.065,wood)
# World and lighting
world=bpy.context.scene.world or bpy.data.worlds.new("Soft overcast blue sky"); bpy.context.scene.world=world
world.use_nodes=True; world.node_tree.nodes["Background"].inputs[0].default_value=(.32,.39,.48,1); world.node_tree.nodes["Background"].inputs[1].default_value=.55
def area(name,loc,power,size,color,target):
    d=bpy.data.lights.new(name,"AREA"); d.energy=power; d.shape="DISK"; d.size=size; d.color=color
    o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
area("Large softbox key",(-8,-10,13),1700,9,(1.0,.83,.68),(0,0,2))
area("Cool sky fill",(8,2,12),1300,10,(.66,.78,1.0),(0,0,3))
area("Front fill",(1,-12,7),900,8,(1.0,.92,.82),(0,0,3))
scene=bpy.context.scene
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.eevee.taa_render_samples=64
scene.render.resolution_x=1440; scene.render.resolution_y=1080; scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'; scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
def camera(name,loc,target,lens=55):
    d=bpy.data.cameras.new(name); o=bpy.data.objects.new(name,d); bpy.context.collection.objects.link(o)
    o.location=loc; o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler(); d.lens=lens; return o
views=[
("01-front-three-quarter",(13,-17,11),(0,0,3.3)),
("02-front",(0,-22,8),(0,0,3.4)),
("03-rear-three-quarter",(-13,16,10),(0,0,3.5)),
("04-left-side",(-19,-2,8),(0,0,3.4)),
("05-right-garage-side",(20,-1,8),(2,0,3.0)),
("06-aerial",(0,-5,23),(0,0,2.8))]
for name,loc,target in views:
    cam=camera(name,loc,target,52); scene.camera=cam
    scene.render.filepath=os.path.join(OUT,name+".png"); bpy.ops.render.render(write_still=True)
# Export a single editable GLB with all authored meshes/materials
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,"cottage-two-storey-attached-garage.glb"),export_format='GLB',use_selection=True,export_apply=True)
# Machine-readable build manifest
with open(os.path.join(OUT,"manifest.txt"),"w") as f:
    f.write("WorldForge Cottage Build\\n")
    f.write("Two-storey detached residence with attached garage; authored mesh construction; six rendered inspection views.\\n")
    f.write("GLB exported from Blender. Visual acceptance remains subject to review of the six rendered views.\\n")
print("WORLD_FORGE_COTTAGE_BUILD_OK",len(bpy.data.objects))
