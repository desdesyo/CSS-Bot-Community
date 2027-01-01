// Разбор GLB автомата, выгруженного из модельера (только геометрия, цвета вершин и PBR-коэффициенты).
// Модельер в игру не подключается: это самостоятельный файл assets/ak74/ak74-classic-01.glb.
// Координаты результата: -X к дулу, +Y вверх, +Z вправо от стрелка (ось Z glTF отражена под левую систему Babylon).
const COMPONENTS={SCALAR:1,VEC3:3,VEC4:4};
const ARRAYS={5121:[Uint8Array,255],5123:[Uint16Array,65535],5125:[Uint32Array,1],5126:[Float32Array,1]};

export function parseAK74Glb(buffer){
  const head=new DataView(buffer),jsonLength=head.getUint32(12,true);
  if(head.getUint32(0,true)!==0x46546c67)throw new Error('AK-74: файл не является GLB');
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength))),binary=28+jsonLength;
  const read=index=>{
    const a=gltf.accessors[index],view=gltf.bufferViews[a.bufferView],[Type,scale]=ARRAYS[a.componentType],n=COMPONENTS[a.type];
    const start=binary+(view.byteOffset||0)+(a.byteOffset||0),stride=view.byteStride||n*Type.BYTES_PER_ELEMENT;
    const out=new Array(a.count*n);
    for(let i=0;i<a.count;i++){
      const item=new Type(buffer.slice(start+i*stride,start+i*stride+n*Type.BYTES_PER_ELEMENT));
      for(let k=0;k<n;k++)out[i*n+k]=a.normalized?item[k]/scale:item[k];
    }
    return out;
  };
  return gltf.nodes.filter(node=>node.mesh!==undefined).flatMap(node=>gltf.meshes[node.mesh].primitives.map(primitive=>{
    const material=gltf.materials?.[primitive.material]??{},pbr=material.pbrMetallicRoughness??{};
    const factor=pbr.baseColorFactor??[1,1,1,1];
    const positions=read(primitive.attributes.POSITION),normals=read(primitive.attributes.NORMAL),indices=read(primitive.indices);
    for(let i=2;i<positions.length;i+=3){positions[i]=-positions[i];normals[i]=-normals[i];}
    for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
    const source=primitive.attributes.COLOR_0===undefined?null:read(primitive.attributes.COLOR_0);
    const width=source?source.length/(positions.length/3):0,colors=[];
    for(let i=0;i<positions.length/3;i++)for(let k=0;k<4;k++)colors.push(k===3?1:factor[k]*(source?source[i*width+k]:1));
    return{name:node.name,positions,normals,colors,indices,metal:(pbr.metallicFactor??1)>.3};
  }));
}

export function ak74PartGroup(name){
  if(/^magazine_(?!catch)/.test(name))return'magazine';
  if(/^(charging_handle|bolt_carrier)/.test(name))return'handle';
  return'body';
}
