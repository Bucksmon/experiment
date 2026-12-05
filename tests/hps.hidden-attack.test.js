import test from "node:test";
import assert from "node:assert/strict";
import { generateHpsInstance } from "../src/hps.js";
import { runHiddenHpsExhaustiveAttack } from "../src/hps-hidden-attack.js";

test("hidden-architecture exhaustive baseline recovers a tiny canonical instance",()=>{
 const instance={n:2,m:1,q:4,architecture:new Uint32Array([1]),angleIndices:new Uint32Array([1])};
 const result=runHiddenHpsExhaustiveAttack(instance,{trainingCopies:30000,evaluationCopies:2000,maxCandidates:100,seed:42});
 assert.equal(result.searchComplete,true);
 assert.equal(result.fullCanonicalHypothesisCount,"10");
 assert.equal(result.projectiveStateMatch,true);
 assert.ok(result.verifierFidelity>0.999999);
});

test("hidden attack exposes incomplete bounded search honestly",()=>{
 const instance=generateHpsInstance({n:3,m:2,q:4,seed:19});
 const result=runHiddenHpsExhaustiveAttack(instance,{trainingCopies:50,evaluationCopies:50,maxCandidates:5,seed:8});
 assert.equal(result.searchComplete,false);
 assert.equal(result.candidatesTested,5);
});

test("hidden attack validates sample and candidate budgets",()=>{
 const instance={n:2,m:1,q:4,architecture:new Uint32Array([1]),angleIndices:new Uint32Array([1])};
 assert.throws(()=>runHiddenHpsExhaustiveAttack(instance,{trainingCopies:0}),RangeError);
 assert.throws(()=>runHiddenHpsExhaustiveAttack(instance,{maxCandidates:0}),RangeError);
});

test("uninformative q=4 Y-only observations expose state-level ambiguity",()=>{
 const instance=generateHpsInstance({n:3,m:2,q:4,seed:20261205});
 const result=runHiddenHpsExhaustiveAttack(instance,{
  trainingCopies:500,evaluationCopies:500,maxCandidates:1000,seed:77,strategy:"y-only"
 });
 assert.equal(result.searchComplete,true);
 assert.equal(result.fullCanonicalHypothesisCount,"211");
 assert.equal(result.maximumLikelihoodTieCount,211);
 assert.equal(result.uniqueMaximumLikelihood,false);
 assert.equal(result.maximumLikelihoodTieProjectiveClassCount,211);
 assert.ok(Math.abs(result.maximumLikelihoodTieFidelityMin-0)<1e-12);
 assert.ok(Math.abs(result.maximumLikelihoodTieFidelityMax-1)<1e-12);
 assert.equal(result.allMaximumLikelihoodTiesMatchTargetState,false);
});

test("random local Pauli may leave parameter ties while identifying the state",()=>{
 const instance=generateHpsInstance({n:3,m:2,q:8,seed:20261206});
 const result=runHiddenHpsExhaustiveAttack(instance,{
  trainingCopies:1000,evaluationCopies:1000,maxCandidates:2000,seed:20680123,strategy:"random-local-pauli"
 });
 assert.equal(result.searchComplete,true);
 assert.ok(result.maximumLikelihoodTieCount>1);
 assert.equal(result.allMaximumLikelihoodTiesMatchTargetState,true);
});
