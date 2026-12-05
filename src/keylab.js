// Physical-layer key-generation teaching model. No physical measurements are used.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const bytes=s=>new TextEncoder().encode(s);
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function gaussian(r){const u=Math.max(r(),1e-12),v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
function bitString(values,threshold){return values.map(v=>v>=threshold?"1":"0").join("");}
function hamming(a,b){let n=0;for(let i=0;i<Math.min(a.length,b.length);i++)if(a[i]!==b[i])n++;return n;}
export async function runKeyLab({samples=512,eveDistanceCm=40,noise=.18,seed=20261205}={}){
  const r=rng(seed), decorrelation=18, rho=Math.exp(-eveDistanceCm/decorrelation);
  const alice=[],bob=[],eve=[];
  for(let i=0;i<samples;i++){
    const common=gaussian(r), independent=gaussian(r), eNoise=gaussian(r);
    alice.push(common+noise*gaussian(r));
    bob.push(common+noise*gaussian(r));
    eve.push(rho*common+Math.sqrt(Math.max(0,1-rho*rho))*independent+noise*eNoise);
  }
  const sorted=[...alice].sort((a,b)=>a-b), threshold=sorted[Math.floor(sorted.length/2)];
  const aBits=bitString(alice,threshold),bBits=bitString(bob,threshold),eBits=bitString(eve,threshold);
  const rawErrors=hamming(aBits,bBits),qber=rawErrors/samples;
  // Public reconciliation is modelled as a bounded syndrome-leakage budget, not a real code.
  const reconciliationLeak=Math.ceil(samples*Math.min(.5,Math.max(.02,qber*2.2+0.02)));
  const remaining=Math.max(0,samples-reconciliationLeak);
  const sharedPrefix=Math.min(aBits.length,bBits.length);
  const corrected=bBits.split("").map((bit,i)=>aBits[i]===bit?bit:aBits[i]).join("");
  const agreement=1-hamming(aBits,corrected)/samples;
  const material=aBits.slice(0,remaining);
  const digest=await crypto.subtle.digest("SHA-256",bytes(material+"|AirShield-demo|"+seed));
  const derived=hex(digest);
  // HMAC authenticates the demo transcript with a demo-only shared bootstrap secret.
  const bootstrap=await crypto.subtle.importKey("raw",bytes("AIRSHIELD-DEMO-BOOTSTRAP-NOT-SECRET"),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
  const transcript=bytes(JSON.stringify({seed,samples,qber,reconciliationLeak,derived}));
  const mac=await crypto.subtle.sign("HMAC",bootstrap,transcript);
  const verified=await crypto.subtle.verify("HMAC",bootstrap,mac,transcript);
  // Demonstrate authenticated encryption with the derived demo key; never use this key for real data.
  const aesKey=await crypto.subtle.importKey("raw",digest,{name:"AES-GCM"},false,["encrypt","decrypt"]);
  const iv=crypto.getRandomValues(new Uint8Array(12)),plain=bytes("AirShield simulated protected message");
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},aesKey,plain);
  const recovered=await crypto.subtle.decrypt({name:"AES-GCM",iv},aesKey,cipher);
  const correlation=(x,y)=>{const mx=x.reduce((a,b)=>a+b,0)/x.length,my=y.reduce((a,b)=>a+b,0)/y.length;let n=0,dx=0,dy=0;for(let i=0;i<x.length;i++){n+=(x[i]-mx)*(y[i]-my);dx+=(x[i]-mx)**2;dy+=(y[i]-my)**2;}return n/Math.sqrt(dx*dy||1);};
  return {samples,qber,rawErrors,aliceBobCorrelation:correlation(alice,bob),eveCorrelation:correlation(alice,eve),eveBitAgreement:1-hamming(aBits,eBits)/samples,reconciliationLeak,estimatedRemainingBits:remaining,derivedKeyFingerprint:derived.slice(0,24),transcriptAuthenticated:verified,aesGcmRoundTrip:new TextDecoder().decode(recovered)===new TextDecoder().decode(plain),warning:"Synthetic correlated Gaussian samples; median quantisation; toy reconciliation; SHA-256 digest compression is not a proven privacy-amplification extractor. No physical entropy or formal secrecy guarantee."};
}
