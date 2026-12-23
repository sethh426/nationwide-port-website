import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, validateSnapshot } from '../scripts/exchange-data.mjs';
const today='2026-12-22';
const row=(key,overrides={})=>({organizationKey:key,zip:'01234',publicationApproved:true,status:'active',evidenceKind:'direct_buyer_confirmation',evidenceRef:'private-reference',verifiedOn:today,...overrides});
test('empty means unknown, no fake market',()=>assert.deepEqual(aggregate([],today).markets,[]));
test('distinct organizations only, leading zeros retained',()=>{
 const s=aggregate([row('A'),row(' a '),row('B'),row('C')],today);
 assert.deepEqual(s.markets,[{zip:'01234',buyerBand:'3–5',expiresOn:'2027-01-21'}]);
 assert.ok(!JSON.stringify(s).includes('private-reference'));
});
test('small groups suppressed',()=>assert.equal(aggregate([row('A'),row('B')],today).markets.length,0));
test('exclude inferred, unapproved, expired, future, inactive and missing proof',()=>{
 const invalid=[{evidenceKind:'permit_application'},{publicationApproved:false},{verifiedOn:'2026-11-22'},{verifiedOn:'2026-12-23'},{status:'inactive'},{evidenceRef:''},{zip:'1234'}];
 for(const x of invalid)assert.equal(aggregate([row('A'),row('B'),row('C',x)],today).markets.length,0);
});
test('expiry uses oldest included confirmation',()=>{
 const s=aggregate([row('A',{verifiedOn:'2026-12-01'}),row('B'),row('C')],today);
 assert.equal(s.markets[0].expiresOn,'2026-12-31');
 assert.equal(validateSnapshot(s,'2026-12-31').markets.length,0);
});
test('snapshot rejects raw buyer details, duplicate ZIP and future dates',()=>{
 const s=aggregate([row('A'),row('B'),row('C')],today);
 assert.throws(()=>validateSnapshot({...s,markets:[{...s.markets[0],buyerName:'private'}]},today));
 assert.throws(()=>validateSnapshot({...s,markets:[...s.markets,...s.markets]},today));
 assert.throws(()=>validateSnapshot({...s,asOf:'2026-12-23'},today));
});
test('reject invalid date or unsupported band',()=>{
 assert.throws(()=>aggregate([],'2026-02-30'));
 const s=aggregate([row('A'),row('B'),row('C')],today);
 assert.throws(()=>validateSnapshot({...s,markets:[{...s.markets[0],buyerBand:'1'}]},today));
});
