// Stable, category-spanning acceptance benchmark. Cases are requirements, not fabricated passing scores.
export const WORLDFORGE_BENCHMARK_SCHEMA='worldforge.benchmark-suite.v1';
export const WORLDFORGE_BENCHMARK_CASES=Object.freeze([
 {id:'vehicle-sedan',category:'vehicle',name:'Passenger sedan',requiredRoles:['body shell','chassis','wheels','glass','lights'],minComponents:12},
 {id:'weapon-smg',category:'weapon',name:'Submachine gun',requiredRoles:['receiver','barrel','stock','grip','magazine','sights'],minComponents:12},
 {id:'architecture-house',category:'building',name:'Low-rise house',requiredRoles:['foundation','walls','roof','openings','doors','windows'],minComponents:10},
 {id:'furniture-chair',category:'furniture',name:'Chair',requiredRoles:['frame','legs','seat','backrest','joints'],minComponents:7},
 {id:'industrial-pump',category:'manufactured',name:'Industrial pump',requiredRoles:['housing','impeller','inlet','outlet','fasteners'],minComponents:8},
 {id:'electronics-radio',category:'electronic',name:'Portable radio',requiredRoles:['enclosure','display','controls','ports','vents'],minComponents:8},
 {id:'natural-tree',category:'natural',name:'Broadleaf tree',requiredRoles:['trunk','branches','leaves','roots'],minComponents:6},
 {id:'street-light',category:'manufactured',name:'Street light',requiredRoles:['pole','base','arm','luminaire','fasteners'],minComponents:6},
 {id:'road-vehicle',category:'vehicle',name:'Utility van',requiredRoles:['body shell','chassis','wheels','doors','glass'],minComponents:12},
 {id:'architecture-bridge',category:'building',name:'Road bridge',requiredRoles:['deck','supports','abutments','barriers','surface'],minComponents:10}
]);
export function evaluateBenchmarkCase(testCase,assembly) {
 if(!testCase||!Array.isArray(testCase.requiredRoles)||!assembly||!Array.isArray(assembly.components))throw new TypeError('Benchmark case and assembly are required.');
 const roles=assembly.components.map(c=>String(c.role||'').toLowerCase());
 const missing=testCase.requiredRoles.filter(required=>!roles.some(role=>role.includes(required.toLowerCase())));
 const count=assembly.components.length;
 return {id:testCase.id,category:testCase.category,componentCount:count,requiredComponentCount:testCase.minComponents,missingRoles:missing,passed:count>=testCase.minComponents&&missing.length===0};
}
export function evaluateBenchmarkSuite(results) {
 if(!Array.isArray(results)||!results.length)throw new TypeError('Benchmark results are required.');
 const passed=results.filter(r=>r.passed).length;
 return {schema:WORLDFORGE_BENCHMARK_SCHEMA,passed,total:results.length,passRate:passed/results.length,releaseReady:passed===results.length,results};
}
