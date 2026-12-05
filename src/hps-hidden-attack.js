// Small-instance hidden-architecture HPS maximum-likelihood baseline.
// The learner receives only classical product-Pauli outcome counts from independent copies.
// Enumeration is deliberately exponential and is not an efficient attack.
import { validateHpsInstance, hpsFidelity, canonicalizeHpsInstance, hpsProjectiveKey } from "./hps.js";
import { collectHpsMeasurementData, scoreHpsMeasurementData } from "./hps-measurements.js";

function* canonicalCandidates(n,m,q,maxCandidates) {
  const masks=2**n-1;
  let emitted=0;
  for(let terms=0;terms<=Math.min(m,masks);terms++){
    const chosen=[];
    function* recurse(start,remaining){
      if(remaining===0){
        const angles=new Uint32Array(chosen.length);
        function* assign(index){
          if(index===chosen.length){
            if(emitted>=maxCandidates)return;
            emitted++;
            yield {n,m:chosen.length,q,architecture:Uint32Array.from(chosen),angleIndices:Uint32Array.from(angles)};
            return;
          }
          for(let k=1;k<q;k++){
            angles[index]=k;
            yield* assign(index+1);
            if(emitted>=maxCandidates)return;
          }
        }
        yield* assign(0);
        return;
      }
      for(let mask=start;mask<=masks-remaining+1;mask++){
        chosen.push(mask);
        yield* recurse(mask+1,remaining-1);
        chosen.pop();
        if(emitted>=maxCandidates)return;
      }
    }
    yield* recurse(1,terms);
    if(emitted>=maxCandidates)return;
  }
}

export function runHiddenHpsExhaustiveAttack(instance,options={}){
  const startedAt=performance.now();
  validateHpsInstance(instance);
  const {n,m,q}=instance;
  const trainingCopies=options.trainingCopies??2000;
  const evaluationCopies=options.evaluationCopies??2000;
  const maxCandidates=options.maxCandidates??100000;
  const seed=options.seed??20261205;
  const strategy=options.strategy??"x-only";
  const tieTolerance=options.tieTolerance??1e-10;
  for(const [name,v,min] of [["trainingCopies",trainingCopies,1],["evaluationCopies",evaluationCopies,1],["maxCandidates",maxCandidates,1],["seed",seed,0]]){
    if(!Number.isSafeInteger(v)||v<min||(name==="seed"&&v>0xffffffff))throw new RangeError(name+" is invalid");
  }
  if(!Number.isFinite(tieTolerance)||tieTolerance<0)throw new RangeError("tieTolerance must be a finite nonnegative number");
  const training=collectHpsMeasurementData(instance,trainingCopies,strategy,seed);
  const evaluation=collectHpsMeasurementData(instance,evaluationCopies,strategy,(seed^0x9e3779b9)>>>0);
  let best=null, candidatesTested=0, maximumLikelihoodTieCount=0;
  let maximumLikelihoodTieFidelityMin=Infinity, maximumLikelihoodTieFidelityMax=-Infinity;
  const maximumLikelihoodTieProjectiveKeys=new Set();
  for(const candidate of canonicalCandidates(n,m,q,maxCandidates)){
    const score=scoreHpsMeasurementData(candidate,training).logLikelihood;
    candidatesTested++;
    let isNewBest=false, isTie=false;
    if(!best){
      isNewBest=true;
    }else{
      const tolerance=tieTolerance*Math.max(1,Math.abs(score),Math.abs(best.trainingLogLikelihood));
      if(score>best.trainingLogLikelihood+tolerance)isNewBest=true;
      else if(Math.abs(score-best.trainingLogLikelihood)<=tolerance)isTie=true;
    }
    if(isNewBest){
      best={candidate,trainingLogLikelihood:score};
      maximumLikelihoodTieCount=0;
      maximumLikelihoodTieFidelityMin=Infinity;
      maximumLikelihoodTieFidelityMax=-Infinity;
      maximumLikelihoodTieProjectiveKeys.clear();
      isTie=true;
    }
    if(isTie){
      maximumLikelihoodTieCount++;
      const fidelity=hpsFidelity(instance,candidate);
      maximumLikelihoodTieFidelityMin=Math.min(maximumLikelihoodTieFidelityMin,fidelity);
      maximumLikelihoodTieFidelityMax=Math.max(maximumLikelihoodTieFidelityMax,fidelity);
      maximumLikelihoodTieProjectiveKeys.add(hpsProjectiveKey(candidate));
    }
  }
  const fullCount=sumCanonicalCount(n,m,q);
  const searchComplete=BigInt(candidatesTested)===fullCount;
  const evaluationLogLikelihood=best?scoreHpsMeasurementData(best.candidate,evaluation).logLikelihood:null;
  const verifierFidelity=best?hpsFidelity(instance,best.candidate):null;
  const trueCanonical=canonicalizeHpsInstance(instance);
  const candidateCanonical=best?canonicalizeHpsInstance(best.candidate):null;
  const canonicalParameterMatch=best&&trueCanonical.m===candidateCanonical.m&&
    trueCanonical.architecture.every((v,i)=>v===candidateCanonical.architecture[i])&&
    trueCanonical.angleIndices.every((v,i)=>v===candidateCanonical.angleIndices[i]);
  return {
    model:"hidden architecture; product-Pauli measurement copies; exhaustive canonical hypothesis enumeration; classical maximum likelihood",
    measurementStrategy:strategy,
    trainingDistinctSettings:training.groups.size,
    evaluationDistinctSettings:evaluation.groups.size,
    n,m,q,trainingCopies,evaluationCopies,totalCopies:trainingCopies+evaluationCopies,
    candidatesTested,searchComplete,fullCanonicalHypothesisCount:fullCount.toString(),
    candidateLimit:maxCandidates,
    maximumLikelihoodTieCount,
    uniqueMaximumLikelihood:maximumLikelihoodTieCount===1,
    tieTolerance,
    maximumLikelihoodTieProjectiveClassCount:maximumLikelihoodTieProjectiveKeys.size,
    maximumLikelihoodTieFidelityMin:Number.isFinite(maximumLikelihoodTieFidelityMin)?maximumLikelihoodTieFidelityMin:null,
    maximumLikelihoodTieFidelityMax:Number.isFinite(maximumLikelihoodTieFidelityMax)?maximumLikelihoodTieFidelityMax:null,
    allMaximumLikelihoodTiesMatchTargetState:maximumLikelihoodTieFidelityMin>1-1e-10,
    recoveredArchitecture:best?Array.from(best.candidate.architecture):null,
    recoveredAngleIndices:best?Array.from(best.candidate.angleIndices):null,
    canonicalParameterMatch:Boolean(canonicalParameterMatch),
    projectiveStateMatch:verifierFidelity>1-1e-10,
    verifierFidelity,
    trainingLogLikelihood:best?.trainingLogLikelihood??null,
    heldOutLogLikelihood:evaluationLogLikelihood,
    heldOutAverageNegativeLogLikelihood:best?-evaluationLogLikelihood/evaluationCopies:null,
    elapsedMilliseconds:performance.now()-startedAt,
    caveat:"Exponential classical baseline for small instances. It enumerates a canonicalized subset of all HPS parameterizations with at most m nonzero distinct Z terms. It uses no state-vector amplitudes as learner input; state-vector simulation is used only to generate measurement distributions and evaluate the verifier. When maximumLikelihoodTieCount exceeds one, selected-candidate recovery alone does not establish unique parameter identification. The fidelity range over all tied candidates is reported to distinguish harmless parameter aliases from state-level ambiguity."
  };
}

function sumCanonicalCount(n,m,q){
  const N=2**n-1;
  let total=1n, choose=1n, power=1n;
  for(let s=1;s<=Math.min(m,N);s++){
    choose=choose*BigInt(N-s+1)/BigInt(s);
    power*=BigInt(q-1);
    total+=choose*power;
  }
  return total;
}
