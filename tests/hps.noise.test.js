import test from "node:test";
import assert from "node:assert/strict";
import { generateHpsInstance } from "../src/hps.js";
import { runPublicHpsAngleRecovery } from "../src/hps-public-attack.js";

test("readout noise parameters are validated",()=>{
 const instance={n:3,m:2,q:8,architecture:new Uint32Array([1,2]),angleIndices:new Uint32Array([1,3])};
 assert.throws(()=>runPublicHpsAngleRecovery(instance,{readoutFlipX:-0.1}),RangeError);
 assert.throws(()=>runPublicHpsAngleRecovery(instance,{readoutFlipY:0.51}),RangeError);
});

test("zero readout noise preserves the noiseless recovery model",()=>{
 const instance={n:4,m:3,q:8,architecture:new Uint32Array([1,2,4]),angleIndices:new Uint32Array([1,3,2])};
 const a=runPublicHpsAngleRecovery(instance,{copiesPerBasis:3000,seed:19});
 const b=runPublicHpsAngleRecovery(instance,{copiesPerBasis:3000,seed:19,readoutFlipX:0,readoutFlipY:0});
 assert.equal(a.verifierFidelity,b.verifierFidelity);
 assert.deepEqual(a.recoveredAngleIndices,b.recoveredAngleIndices);
});

test("symmetric readout noise is reflected in the result metadata",()=>{
 const instance=generateHpsInstance({n:6,m:3,q:8,seed:991});
 const result=runPublicHpsAngleRecovery(instance,{copiesPerBasis:2000,seed:4,readoutFlipX:0.05,readoutFlipY:0.1});
 assert.equal(result.readoutFlipX,0.05);
 assert.equal(result.readoutFlipY,0.1);
 assert.equal(result.totalQuantumCopies,4000);
});
