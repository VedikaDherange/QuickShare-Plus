import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV='test';
process.env.AES_KEY_HEX='8f7b1b9f1dc10b76d622aa741be04a793c4d392531fa0c8d58463c8217205a91';
const {encrypt,decrypt}=await import('../src/services/crypto.js');
const {chunkText}=await import('../src/services/chunking.js');
const {default:app}=await import('../src/index.js');
const request=(await import('supertest')).default;
const {env}=await import('../src/config/env.js');
const {default:RevokedToken}=await import('../src/models/RevokedToken.js');

test('AES-256-GCM round-trip preserves original bytes',()=>{
 const original=Buffer.from('QuickShare+ encrypted file test');const record=encrypt(original);
 assert.deepEqual(decrypt(record.ciphertext,record.nonce,record.tag),original);
});

test('AES-256-GCM rejects modified ciphertext',()=>{
 const record=encrypt(Buffer.from('authenticated content'));record.ciphertext[0]^=1;
 assert.throws(()=>decrypt(record.ciphertext,record.nonce,record.tag));
});

test('AES-256-GCM preserves empty and arbitrary binary files',()=>{
 for(const original of [Buffer.alloc(0),Buffer.from([0,255,1,128,13,10]),Buffer.from(Array.from({length:65536},(_,i)=>i%256))]){
  const record=encrypt(original);assert.deepEqual(decrypt(record.ciphertext,record.nonce,record.tag),original);
 }
});

test('AES-256-GCM rejects an invalid authentication tag',()=>{
 const record=encrypt(Buffer.from('tag integrity'));record.tag=Buffer.alloc(16).toString('base64');
 assert.throws(()=>decrypt(record.ciphertext,record.nonce,record.tag));
});

test('document chunking keeps content and overlaps adjacent chunks',()=>{
 const source='a'.repeat(2600);const chunks=chunkText(source,1000,100);
 assert.equal(chunks.length,3);assert.equal(chunks[0].slice(-100),chunks[1].slice(0,100));
});

test('protected file routes reject a request without a JWT',async()=>{
 const response=await request(app).get('/api/files');
 assert.equal(response.status,401);assert.match(response.body.error,/Authentication required/);
});

test('protected AI and activity routes reject requests without a JWT',async()=>{
 for(const url of ['/api/ai/semantic-search','/api/ai/similarity','/api/activity','/api/activity/anomalies']){
  const response=await request(app).get(url);assert.equal(response.status,401,url);
 }
});

test('API health check does not require a database session',async()=>{
 const response=await request(app).get('/api/health');assert.equal(response.status,200);assert.equal(response.body.status,'ok');
});

test('logout revokes the current bearer token for later requests',async()=>{
 const oldExists=RevokedToken.exists,oldUpdate=RevokedToken.updateOne;let revoked=false;
 RevokedToken.exists=async()=>revoked?{_id:'revoked'}:null;
 RevokedToken.updateOne=async()=>{revoked=true;return {acknowledged:true}};
 try{
  const token=jwt.sign({sub:'unit-user',purpose:'access'},env.JWT_SECRET,{expiresIn:'1m'});
  const logout=await request(app).post('/api/auth/logout').set('Authorization',`Bearer ${token}`);
  assert.equal(logout.status,200);
  const later=await request(app).get('/api/files').set('Authorization',`Bearer ${token}`);
  assert.equal(later.status,401);assert.match(later.body.error,/signed out/i);
 }finally{RevokedToken.exists=oldExists;RevokedToken.updateOne=oldUpdate}
});
