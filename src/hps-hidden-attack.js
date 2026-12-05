// Small-instance hidden-architecture HPS maximum-likelihood baseline.
// The learner receives only X-basis outcome counts from independent copies.
// Enumeration is deliberately exponential and is not an efficient attack.
import { mulberry32 } from "./quantum.js";
import { validateHpsInstance, hpsXBasisProbabilities, sampleHpsXMeasurements, hpsFidelity, canonicalizeHpsInstance } from "./hps.js";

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

function logLikelihood(probabilities,counts){
  let value=0;
  for(let i=0;i<counts.length;i++) if(counts[i]) value+=counts[i]*Math.log(Math.max(probabilities[i],1e-300));
  return value;
}

function draw(probabilities,shots,random){
  return sampleHpsXMeasurements(probabilities,shots,random);
}

export function runHiddenHpsExhaustiveAttack(instance,options={}){
  validateHpsInstance(instance);
  const {n,m,q}=instance;
  const trainingCopies=options.trainingCopies??2000;
  const evaluationCopies=options.evaluationCopies??2000;
  const maxCandidates=options.maxCandidates??100000;
  const seed=options.seed??20261205;
  for(const [name,v,min] of [["trainingCopies",trainingCopies,1],["evaluationCopies",evaluationCopies,1],["maxCandidates",maxCandidates,1],["seed",seed,0]]){
    if(!Number.isSafeInteger(v)||v<min||(name==="seed"&&v>0xffffffff))throw new RangeError(name+" is invalid");
  }
  const random=mulberry32(seed);
  const trueProbabilities=hpsXBasisProbabilities(instance);
  const training=draw(trueProbabilities,trainingCopies,random);
  const evaluation=draw(trueProbabilities,evaluationCopies,random);
  let best=null, candidatesTested=0;
  for(const candidate of canonicalCandidates(n,m,q,maxCandidates)){
    const probabilities=hpsXBasisProbabilities(candidate);
    const score=logLikelihood(probabilities,training);
    candidatesTested++;
    if(!best||score>best.trainingLogLikelihood){
      best={candidate,probabilities,trainingLogLikelihood:score};
    }
  }
  const fullCount=sumCanonicalCount(n,m,q);
  const searchComplete=BigInt(candidatesTested)===fullCount;
  const evaluationLogLikelihood=best?logLikelihood(best.probabilities,evaluation):null;
  const verifierFidelity=best?hpsFidelity(instance,best.candidate):null;
  const trueCanonical=canonicalizeHpsInstance(instance);
  const candidateCanonical=best?canonicalizeHpsInstance(best.candidate):null;
  const canonicalParameterMatch=best&&trueCanonical.m===candidateCanonical.m&&
    trueCanonical.architecture.every((v,i)=>v===candidateCanonical.architecture[i])&&
    trueCanonical.angleIndices.every((v,i)=>v===candidateCanonical.angleIndices[i]);
  return {
    model:"hidden architecture; X-basis copies only; exhaustive canonical hypothesis enumeration; classical maximum likelihood",
    n,m,q,trainingCopies,evaluationCopies,totalCopies:trainingCopies+evaluationCopies,
    candidatesTested,searchComplete,fullCanonicalHypothesisCount:fullCount.toString(),
    candidateLimit:maxCandidates,
    recoveredArchitecture:best?Array.from(best.candidate.architecture):null,
    recoveredAngleIndices:best?Array.from(best.candidate.angleIndices):null,
    canonicalParameterMatch:Boolean(canonicalParameterMatch),
    projectiveStateMatch:verifierFidelity>1-1e-10,
    verifierFidelity,
    trainingLogLikelihood:best?.trainingLogLikelihood??null,
    heldOutLogLikelihood:evaluationLogLikelihood,
    heldOutAverageNegativeLogLikelihood:best?-evaluationLogLikelihood/evaluationCopies:null,
    caveat:"Exponential classical baseline for small instances. It enumerates a canonicalized subset of all HPS parameterizations with at most m nonzero distinct Z terms. It uses no state-vector amplitudes as learner input; state-vector simulation is used only to generate measurement distributions and evaluate the verifier."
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
