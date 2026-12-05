import test from "node:test";
import assert from "node:assert/strict";
import { generateHpsInstance } from "../src/hps.js";
import { runHiddenHpsExhaustiveAttack } from "../src/hps-hidden-attack.js";

test("hidden attack supports each product-Pauli measurement design",()=>{
 const instance={n:2,m:1,q:4,architecture:new Uint32Array([1]),angleIndices:new Uint32Array([1])};
 for(const strategy of ["x-only","y-only","z-only","xy-balanced","random-local-pauli"]){
  const result=runHiddenHpsExhaustiveAttack(instance,{trainingCopies:1000,evaluationCopies:500,maxCandidates:100,seed:51,strategy});
  assert.equal(result.measurementStrategy,strategy);
  assert.equal(result.totalCopies,1500);
  assert.ok(result.trainingDistinctSettings>=1);
  assert.ok(Number.isFinite(result.heldOutAverageNegativeLogLikelihood));
 }
});

test("Z-only is uninformative and has identical likelihood for all candidates",()=>{
 const instance={n:2,m:1,q:4,architecture:new Uint32Array([1]),angleIndices:new Uint32Array([1])};
 const result=runHiddenHpsExhaustiveAttack(instance,{trainingCopies:500,evaluationCopies:500,maxCandidates:100,seed:7,strategy:"z-only"});
 assert.equal(result.projectiveStateMatch,false);
 assert.equal(result.verifierFidelity,1);
});

test("measurement strategy rejects unsupported values",()=>{
 const instance=generateHpsInstance({n:2,m:1,q:4,seed:4});
 assert.throws(()=>runHiddenHpsExhaustiveAttack(instance,{strategy:"adaptive"}),RangeError);
});
