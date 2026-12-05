// Product-Pauli measurement simulator for HPS copies.
// Basis strings are indexed by qubit: X, Y, or Z. This is classical simulation,
// not a hardware experiment. Each shot consumes one independently prepared copy.
import { hpsStateVector, validateHpsInstance, sampleHpsXMeasurements } from "./hps.js";
import { mulberry32 } from "./quantum.js";

function validateBasis(basis,n){
  if(typeof basis!=="string"||basis.length!==n||!/^[XYZ]+$/.test(basis)){
    throw new TypeError("basis must be an n-character string over X, Y, Z");
  }
  return basis;
}

function applyProductBasisAdjoint(re,im,basis){
  const invSqrt2=1/Math.sqrt(2);
  for(let qubit=0;qubit<basis.length;qubit++){
    const type=basis[qubit];
    if(type==="Z")continue;
    const stride=2**qubit;
    for(let base=0;base<re.length;base+=2*stride){
      for(let offset=0;offset<stride;offset++){
        const a=base+offset,b=a+stride;
        const ar=re[a],ai=im[a],br=re[b],bi=im[b];
        if(type==="X"){
          re[a]=(ar+br)*invSqrt2; im[a]=(ai+bi)*invSqrt2;
          re[b]=(ar-br)*invSqrt2; im[b]=(ai-bi)*invSqrt2;
        }else{
          // H S-dagger: maps Y eigenvectors to computational outcomes.
          // S-dagger|1> = -i|1>.
          const sbr=bi, sbi=-br;
          re[a]=(ar+sbr)*invSqrt2; im[a]=(ai+sbi)*invSqrt2;
          re[b]=(ar-sbr)*invSqrt2; im[b]=(ai-sbi)*invSqrt2;
        }
      }
    }
  }
}

export function hpsProductBasisProbabilities(instance,basis){
  validateHpsInstance(instance);
  validateBasis(basis,instance.n);
  const {re,im}=hpsStateVector(instance);
  applyProductBasisAdjoint(re,im,basis);
  const probabilities=new Float64Array(re.length);
  let total=0;
  for(let i=0;i<re.length;i++){
    probabilities[i]=re[i]*re[i]+im[i]*im[i];
    total+=probabilities[i];
  }
  if(!(total>0)||!Number.isFinite(total))throw new Error("invalid transformed state norm");
  for(let i=0;i<probabilities.length;i++)probabilities[i]/=total;
  return probabilities;
}

export function sampleHpsProductBasis(instance,basis,shots,random=Math.random){
  return sampleHpsXMeasurements(hpsProductBasisProbabilities(instance,basis),shots,random);
}

function randomBasis(n,random){
  const letters="XYZ";
  let result="";
  for(let i=0;i<n;i++){
    const value=random();
    if(!Number.isFinite(value)||value<0||value>=1)throw new RangeError("random source must return values in [0,1)");
    result+=letters[Math.floor(value*3)];
  }
  return result;
}

// Returns grouped counts: Map<basis, Uint32Array outcomeCounts>.
// Strategy options: x-only, y-only, z-only, xy-balanced, random-local-pauli.
export function collectHpsMeasurementData(instance,shots,strategy,seed=20261205){
  validateHpsInstance(instance);
  if(!Number.isSafeInteger(shots)||shots<1)throw new RangeError("shots must be a positive integer");
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError("seed is invalid");
  const supported=["x-only","y-only","z-only","xy-balanced","random-local-pauli"];
  if(!supported.includes(strategy))throw new RangeError("unsupported measurement strategy");
  const random=mulberry32(seed);
  const groups=new Map();
  const fixed={ "x-only":"X".repeat(instance.n), "y-only":"Y".repeat(instance.n), "z-only":"Z".repeat(instance.n) };
  const probabilityCache=new Map();
  for(let shot=0;shot<shots;shot++){
    const basis=strategy==="random-local-pauli"
      ? randomBasis(instance.n,random)
      : strategy==="xy-balanced"
        ? (shot%2===0?"X":"Y").repeat(instance.n)
        : fixed[strategy];
    let group=groups.get(basis);
    if(!group){
      group={counts:new Uint32Array(2**instance.n),probabilities:hpsProductBasisProbabilities(instance,basis)};
      groups.set(basis,group);
    }
    const sample=sampleHpsXMeasurements(group.probabilities,1,random);
    for(let i=0;i<sample.length;i++)if(sample[i])group.counts[i]+=sample[i];
  }
  return {strategy,shots,groups:new Map([...groups].map(([basis,g])=>[basis,g.counts]))};
}

export function scoreHpsMeasurementData(instance,data){
  validateHpsInstance(instance);
  let logLikelihood=0,totalShots=0,distinctSettings=0;
  for(const [basis,counts] of data.groups){
    const probabilities=hpsProductBasisProbabilities(instance,basis);
    for(let i=0;i<counts.length;i++){
      if(counts[i])logLikelihood+=counts[i]*Math.log(Math.max(probabilities[i],1e-300));
      totalShots+=counts[i];
    }
    distinctSettings++;
  }
  return {logLikelihood,shots:totalShots,distinctSettings};
}
