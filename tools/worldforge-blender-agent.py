#!/usr/bin/env python3
"""WorldForge Blender headless production backend.
Consumes a declarative modeling task, builds authored mesh geometry, creates HP/LP,
unwraps UVs, bakes BaseColor/AO/Normal, and exports editable .blend + GLB.
"""
import bpy, json, math, os, sys, traceback
from mathutils import Vector

def arg_value(flag, default=None):
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    return args[args.index(flag)+1] if flag in args else default

task_path=arg_value("--task")
out_dir=arg_value("--output","artifacts/worldforge-blender")
if not task_path: raise RuntimeError("Missing --task")
os.makedirs(out_dir,exist_ok=True)
with open(task_path,encoding="utf-8") as f: task=json.load(f)
if task.get("schemaVersion") != 2 or not isinstance(task.get("operations"),list) or not task["operations"]:
    raise ValueError("Expected schemaVersion 2 and non-empty operations[]")
if len(task["operations"])>200: raise ValueError("Operation limit exceeded")

def clean_scene():
    bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.meshes,bpy.data.curves,bpy.data.materials,bpy.data.cameras,bpy.data.lights,bpy.data.images):
        for block in list(datablocks):
            if block.users==0: datablocks.remove(block)
clean_scene()
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=int(task.get("render",{}).get("samples",24))
scene.render.resolution_x=int(task.get("render",{}).get("width",1200))
scene.render.resolution_y=int(task.get("render",{}).get("height",900))
scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG"
scene.render.film_transparent=False
scene.world.color=(0.055,0.065,0.08)

root=bpy.data.collections.new(task.get("name","WorldForge Model"))
scene.collection.children.link(root)
hp_col=bpy.data.collections.new("01_HIGH_POLY"); scene.collection.children.link(hp_col)
lp_col=bpy.data.collections.new("02_LOW_POLY"); scene.collection.children.link(lp_col)
ref_col=bpy.data.collections.new("00_REFERENCES"); scene.collection.children.link(ref_col)
created=[]

def material_for(spec):
    spec=spec or {}; name=spec.get("name","PBR Material")
    mat=bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color=tuple(spec.get("color",[0.32,0.38,0.42,1]))
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get("Principled BSDF")
    if bs:
        bs.inputs["Base Color"].default_value=mat.diffuse_color
        bs.inputs["Metallic"].default_value=float(spec.get("metallic",0.15))
        bs.inputs["Roughness"].default_value=float(spec.get("roughness",0.48))
    return mat

def mesh_object(name,verts,faces,op):
    mesh=bpy.data.meshes.new(name+"Mesh"); mesh.from_pydata(verts,[],faces); mesh.validate(verbose=True); mesh.update()
    obj=bpy.data.objects.new(name,mesh); hp_col.objects.link(obj)
    obj.location=tuple(op.get("location",[0,0,0])); obj.rotation_euler=tuple(op.get("rotation",[0,0,0])); obj.scale=tuple(op.get("scale",[1,1,1]))
    obj.data.materials.append(material_for(op.get("material")))
    for poly in mesh.polygons: poly.use_smooth=bool(op.get("smooth",True))
    return obj

def lathe(op):
    profile=op["profile"]; seg=max(12,min(192,int(op.get("segments",64))))
    verts=[]; faces=[]
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in profile: verts.append((r*math.cos(a),r*math.sin(a),z))
    n=len(profile)
    for i in range(seg):
        ni=(i+1)%seg
        for j in range(n-1):
            a=i*n+j; b=ni*n+j
            faces.append((a,b,b+1,a+1))
    return mesh_object(op["name"],verts,faces,op)

def tube(op):
    pts=[Vector(p) for p in op["points"]]; sides=max(6,min(48,int(op.get("sides",16)))); radius=float(op["radius"])
    verts=[]; faces=[]
    for i,p in enumerate(pts):
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
        axis=tangent.cross(Vector((0,0,1)))
        if axis.length<1e-5: axis=tangent.cross(Vector((0,1,0)))
        axis.normalize(); other=tangent.cross(axis).normalized()
        for j in range(sides):
            a=2*math.pi*j/sides; v=p+radius*(math.cos(a)*axis+math.sin(a)*other); verts.append(tuple(v))
    for i in range(len(pts)-1):
        for j in range(sides):
            a=i*sides+j; b=i*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple(range(sides-1,-1,-1)))
    faces.append(tuple((len(pts)-1)*sides+j for j in range(sides)))
    return mesh_object(op["name"],verts,faces,op)

for op in task["operations"]:
    kind=op.get("type")
    if kind=="mesh":
        obj=mesh_object(op["name"],op["vertices"],op["faces"],op)
    elif kind=="lathe": obj=lathe(op)
    elif kind=="tube": obj=tube(op)
    else: raise ValueError("Unsupported geometry operation: "+str(kind))
    for mod in op.get("modifiers",[]):
        typ=mod["type"].upper()
        allowed={"BEVEL","SUBSURF","MIRROR","ARRAY","SOLIDIFY","WEIGHTED_NORMAL"}
        if typ not in allowed: raise ValueError("Unsupported modifier: "+typ)
        m=obj.modifiers.new(mod.get("name",typ.title()),typ)
        if typ=="BEVEL":
            m.width=float(mod.get("width",0.02)); m.segments=int(mod.get("segments",3))
        elif typ=="SUBSURF":
            m.levels=int(mod.get("levels",2)); m.render_levels=int(mod.get("render_levels",m.levels))
        elif typ=="MIRROR":
            m.use_axis=tuple(mod.get("axis",[True,False,False])); m.use_clip=bool(mod.get("clip",True))
        elif typ=="ARRAY":
            m.count=int(mod.get("count",2)); m.relative_offset_displace=tuple(mod.get("offset",[1.0,0,0]))
        elif typ=="SOLIDIFY": m.thickness=float(mod.get("thickness",0.02))
    created.append(obj)

if not created: raise RuntimeError("No geometry created")
# Keep the authored high-poly scene, duplicate a separate low-poly collection.
for obj in created:
    dup=obj.copy(); dup.data=obj.data.copy(); lp_col.objects.link(dup); dup.name=obj.name+"_LP"
    for m in list(dup.modifiers):
        if m.type not in {"BEVEL","WEIGHTED_NORMAL"}: dup.modifiers.remove(m)
    dec=dup.modifiers.new("LP polygon budget","DECIMATE"); dec.ratio=float(task.get("lowPoly",{}).get("decimateRatio",0.35))
    bpy.context.view_layer.objects.active=dup; dup.select_set(True); bpy.ops.object.modifier_apply(modifier=dec.name); dup.select_set(False)
    for p in dup.data.polygons: p.use_smooth=True

# UV unwrap all LP meshes; validate non-empty UVs.
for obj in [o for o in lp_col.objects if o.type=="MESH"]:
    bpy.context.view_layer.objects.active=obj; obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(island_margin=0.015)
    bpy.ops.object.mode_set(mode="OBJECT"); obj.select_set(False)
    if not obj.data.uv_layers: raise RuntimeError("UV generation failed: "+obj.name)

# Bake texture sets per LP object from its matching HP source.
bake_size=int(task.get("baking",{}).get("resolution",1024))
bake_records=[]
scene.render.engine="CYCLES"; scene.render.bake.use_selected_to_active=True
scene.render.bake.margin=8
for lp in [o for o in lp_col.objects if o.type=="MESH"]:
    hp=bpy.data.objects.get(lp.name[:-3])
    if not hp: continue
    image=bpy.data.images.new(lp.name+"_BaseColor",width=bake_size,height=bake_size,alpha=True)
    mat=lp.data.materials[0] if lp.data.materials else material_for({})
    nodes=mat.node_tree.nodes; tex=nodes.new("ShaderNodeTexImage"); tex.image=image
    for n in nodes: n.select=False
    tex.select=True; nodes.active=tex
    bpy.ops.object.select_all(action="DESELECT"); hp.select_set(True); lp.select_set(True); bpy.context.view_layer.objects.active=lp
    scene.render.bake.use_pass_color=True; scene.render.bake.use_pass_direct=False; scene.render.bake.use_pass_indirect=False
    bpy.ops.object.bake(type="DIFFUSE")
    base_path=os.path.join(out_dir,lp.name+"_BaseColor.png"); image.filepath_raw=base_path; image.file_format="PNG"; image.save()
    ao=bpy.data.images.new(lp.name+"_AO",width=bake_size,height=bake_size,alpha=True); tex.image=ao
    bpy.ops.object.bake(type="AO")
    ao_path=os.path.join(out_dir,lp.name+"_AO.png"); ao.filepath_raw=ao_path; ao.file_format="PNG"; ao.save()
    normal=bpy.data.images.new(lp.name+"_Normal",width=bake_size,height=bake_size,alpha=True); tex.image=normal
    bpy.ops.object.bake(type="NORMAL")
    normal_path=os.path.join(out_dir,lp.name+"_Normal.png"); normal.filepath_raw=normal_path; normal.file_format="PNG"; normal.save()
    # Wire baked Base Color and tangent-space Normal into the LP PBR material.
    bs=nodes.get("Principled BSDF")
    base_node=nodes.new("ShaderNodeTexImage"); base_node.image=image
    normal_node=nodes.new("ShaderNodeTexImage"); normal_node.image=normal
    normal_map=nodes.new("ShaderNodeNormalMap")
    if bs:
        mat.node_tree.links.new(base_node.outputs["Color"],bs.inputs["Base Color"])
        mat.node_tree.links.new(normal_node.outputs["Color"],normal_map.inputs["Color"])
        mat.node_tree.links.new(normal_map.outputs["Normal"],bs.inputs["Normal"])
    bake_records.append({"object":lp.name,"baseColor":os.path.basename(base_path),"ao":os.path.basename(ao_path),"normal":os.path.basename(normal_path)})
    bpy.ops.object.select_all(action="DESELECT")

# Camera, lights and render evidence.
center=sum((o.matrix_world.translation for o in created),Vector())/len(created)
bpy.ops.object.camera_add(location=center+Vector((4.8,-6.5,4.2))); cam=bpy.context.object; cam.name="WorldForge Preview Camera"
direction=center-cam.location; cam.rotation_euler=direction.to_track_quat("-Z","Y").to_euler(); cam.data.lens=52; scene.camera=cam
for loc,power,size in [((4,-4,6),1100,5),((-4,-1,3),750,4),((0,5,4),950,3)]:
    bpy.ops.object.light_add(type="AREA",location=loc); light=bpy.context.object; light.data.energy=power; light.data.shape="DISK"; light.data.size=size
    light.rotation_euler=(center-light.location).to_track_quat("-Z","Y").to_euler()
scene.render.filepath=os.path.join(out_dir,task.get("id","worldforge")+"_preview.png")
bpy.ops.render.render(write_still=True)
# Export only LP objects as game-ready GLB, preserve full editable HP+LP in blend.
bpy.ops.object.select_all(action="DESELECT")
for o in lp_col.objects: o.select_set(True)
bpy.context.view_layer.objects.active=next(iter(lp_col.objects))
glb_path=os.path.join(out_dir,task.get("id","worldforge")+".glb")
bpy.ops.export_scene.gltf(filepath=glb_path,export_format="GLB",use_selection=True,export_apply=True)
blend_path=os.path.join(out_dir,task.get("id","worldforge")+".blend")
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
mesh_stats=[]
for col in (hp_col,lp_col):
    for o in col.objects:
        if o.type=="MESH":
            mesh_stats.append({"name":o.name,"stage":col.name,"vertices":len(o.data.vertices),"faces":len(o.data.polygons),"uvLayers":len(o.data.uv_layers)})
if not any(x["stage"]=="02_LOW_POLY" and x["uvLayers"]>0 for x in mesh_stats): raise RuntimeError("LP/UV acceptance gate failed")
report={"ok":True,"taskId":task.get("id"),"name":task.get("name"),"backend":"Blender "+bpy.app.version_string,"operations":len(task["operations"]),"meshStats":mesh_stats,"bakes":bake_records,"artifacts":{"blend":os.path.basename(blend_path),"glb":os.path.basename(glb_path),"preview":os.path.basename(scene.render.filepath)},"stages":{"highPoly":len(hp_col.objects)>0,"lowPoly":len(lp_col.objects)>0,"uv":all(x["uvLayers"]>0 for x in mesh_stats if x["stage"]=="02_LOW_POLY"),"baking":len(bake_records)>0,"pbr":all(bool(o.data.materials) and o.data.materials[0].use_nodes for o in lp_col.objects if o.type=="MESH"),"export":os.path.getsize(glb_path)>1000}}
with open(os.path.join(out_dir,task.get("id","worldforge")+"-report.json"),"w",encoding="utf-8") as f: json.dump(report,f,ensure_ascii=False,indent=2)
print(json.dumps(report,ensure_ascii=False))
