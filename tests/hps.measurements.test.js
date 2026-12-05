import test from "node:test";
import assert from "node:assert/strict";
import { generateHpsInstance, hpsComputationalBasisProbabilities, hpsXBasisProbabilities } from "../src/hps.js";
import { hpsProductBasisProbabilities, sampleHpsProductBasis, collectHpsMeasurementData, scoreHpsMeasurementData } from "../src/hps-measurements.js";

const close=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<t, a+" != "+b);

test("X product-basis probabilities match existing Walsh-Hadamard implementation",()=>{
 const x=generateHpsInstance({n:4,m:5,q:8,seed:17});
 const a=hpsProductBasisProbabilities(x,"XXXX");
 const b=hpsXBasisProbabilities(x);
 for(let i=0;i<a.length;i++)close(a[i],b[i]);
 assert.equal(a.length,16);
 close([...a].reduce((s,v)=>s+v,0),1);
});

test("Z basis is exactly uniform for every HPS instance",()=>{
 const x=generateHpsInstance({n:3,m:7,q:8,seed:3});
 const p=hpsProductBasisProbabilities(x,"ZZZ");
 const expected=hpsComputationalBasisProbabilities(x);
 for(let i=0;i<p.length;i++)close(p[i],expected[i]);
});

test("Y and mixed product bases produce normalized valid distributions",()=>{
 const x=generateHpsInstance({n:4,m:6,q:8,seed:99});
 for(const basis of ["YYYY","XYZZ","ZYXY","XXXX"]){
  const p=hpsProductBasisProbabilities(x,basis);
  close([...p].reduce((s,v)=>s+v,0),1);
  assert.ok([...p].every(v=>Number.isFinite(v)&&v>=0));
 }
});

test("measurement strategies conserve copies and are reproducible",()=>{
 const x=generateHpsInstance({n:3,m:4,q:8,seed:22});
 for(const strategy of ["x-only","y-only","z-only","xy-balanced","random-local-pauli"]){
  const a=collectHpsMeasurementData(x,300,strategy,123);
  const b=collectHpsMeasurementData(x,300,strategy,123);
  let total=0;
  for(const [basis,counts] of a.groups){
   total+=counts.reduce((s,v)=>s+v,0);
   assert.deepEqual([...counts],[...b.groups.get(basis)]);
  }
  assert.equal(total,300);
  assert.equal(scoreHpsMeasurementData(x,a).shots,300);
 }
});

test("random local Pauli includes multiple basis settings and Z-only has no state information",()=>{
 const x=generateHpsInstance({n:3,m:4,q:8,seed:11});
 const data=collectHpsMeasurementData(x,1000,"random-local-pauli",7);
 assert.ok(data.groups.size>1);
 const z=collectHpsMeasurementData(x,100,"z-only",7);
 assert.equal(z.groups.size,1);
 assert.deepEqual([...z.groups.values()][0], [...collectHpsMeasurementData({...x,angleIndices:new Uint32Array(x.m)},100,"z-only",7).groups.values()][0]);
});

test("single-qubit X and Y probabilities match analytic HPS phase expectations",()=>{
 const instance={n:1,m:1,q:8,architecture:new Uint32Array([1]),angleIndices:new Uint32Array([1])};
 const x=hpsProductBasisProbabilities(instance,"X");
 const y=hpsProductBasisProbabilities(instance,"Y");
 const z=hpsProductBasisProbabilities(instance,"Z");
 close(x[0],0.5); close(x[1],0.5);
 close(y[0],0); close(y[1],1);
 close(z[0],0.5); close(z[1],0.5);
});

test("q=4 HPS instances are deterministic in the global X basis",()=>{
 // At q=4, each diagonal parity phase is, up to a global phase,
 // either identity or a Pauli Z-string. Applied to |+>^n, the state
 // is therefore a product eigenstate of the global X measurement.
 for(let seed=0;seed<32;seed++){
  const instance=generateHpsInstance({n:3,m:4,q:4,seed});
  const probabilities=hpsXBasisProbabilities(instance);
  close([...probabilities].reduce((sum,value)=>sum+value,0),1);
  assert.ok(Math.max(...probabilities)>1-1e-10, "expected one deterministic X-basis outcome for seed "+seed);
 }
});
