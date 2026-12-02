// Strict per-view reference matching for the independent MP5A3 candidate.
// A photograph is accepted only when its file title explicitly identifies MP5A3
// and explicitly signals the requested view. Query wording alone is not evidence.
export const MP5A3_VIEW_SPECS = Object.freeze([
  { view:'front', label:'Front / muzzle end', alpha:Math.PI/2, beta:Math.PI/2, queries:['MP5A3 front view','Heckler Koch MP5A3 front muzzle'] , patterns:[/front view|view from front|frontal view|front elevation/i] },
  { view:'rear', label:'Rear / stock end', alpha:-Math.PI/2, beta:Math.PI/2, queries:['MP5A3 rear view','Heckler Koch MP5A3 rear stock end'], patterns:[/rear view|view from rear|rear elevation/i] },
  { view:'left', label:'Left side', alpha:0, beta:Math.PI/2, queries:['MP5A3 left side view','MP5A3 left profile'], patterns:[/left side|left profile|view from left/i] },
  { view:'right', label:'Right side', alpha:Math.PI, beta:Math.PI/2, queries:['MP5A3 right side view','MP5A3 right profile'], patterns:[/right side|right profile|view from right/i] },
  { view:'top', label:'Top', alpha:Math.PI/2, beta:.08, queries:['MP5A3 top view','Heckler Koch MP5A3 viewed from above'], patterns:[/top view|view from above|overhead view/i] },
  { view:'bottom', label:'Bottom', alpha:Math.PI/2, beta:Math.PI-.08, queries:['MP5A3 bottom view','Heckler Koch MP5A3 underside'], patterns:[/bottom view|underside view|view from below/i] },
  { view:'oblique', label:'Oblique / three-quarter', alpha:Math.PI/4, beta:1.1, queries:['MP5A3 three quarter view','MP5A3 3 4 view oblique'], patterns:[/three[ -]?quarter view|3[ -]?4 view|oblique view|perspective view/i] }
]);
const normalize = value => String(value ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ');
export function isExplicitMP5A3Reference(item) {
  const title=normalize([item?.title,item?.description].filter(Boolean).join(' '));
  return /(^| )mp5a3( |$)/.test(title) || /(^| )mp5 a3( |$)/.test(title);
}
export function matchesMP5A3View(item, spec) {
  const title=[item?.title,item?.description].filter(Boolean).join(' ');
  return spec.patterns.some(pattern=>pattern.test(title));
}
export function selectDistinctMP5A3ViewReferences(resultsByView) {
  const used=new Set(), selected=[];
  for(const spec of MP5A3_VIEW_SPECS){
    const candidates=resultsByView?.[spec.view] ?? [];
    const match=candidates.find(item=>item?.sourceUrl&&!used.has(item.sourceUrl)&&isExplicitMP5A3Reference(item)&&matchesMP5A3View(item,spec));
    if(match){used.add(match.sourceUrl);selected.push({view:spec.view,label:spec.label,status:'matched',variantMatch:true,viewMatch:true,reference:match});}
    else selected.push({view:spec.view,label:spec.label,status:'unavailable',variantMatch:false,viewMatch:false,reference:null,reason:'No distinct openly licensed photograph explicitly identifying MP5A3 and this view was found.'});
  }
  return selected;
}
