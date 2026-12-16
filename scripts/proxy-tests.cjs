const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/proxy');
function res() {
  return {code:200,headers:{},value:null,status(code){this.code=code;return this},setHeader(k,v){this.headers[k]=v},json(x){this.value=x;return this},send(x){this.value=x;return this},end(){return this}};
}
test('proxy same-origin route, filters, JSON, and deletion',async()=>{
  process.env.BACKEND_URL='https://backend.example.com';
  const originalFetch=global.fetch;
  const seen=[];
  global.fetch=async(url,options)=>{seen.push({url,...options});return options.method==='DELETE'?new Response(null,{status:204}):new Response(JSON.stringify({ok:true}),{status:options.method==='POST'?201:200,headers:{'content-type':'application/json'}})};
  try {
    for (const [method,url,query,body,expected] of [
      ['GET','/api/dashboard/summary',{},undefined,200],
      ['GET','/api/proxy?route=job-cards&status=OPEN',{route:'job-cards'},undefined,200],
      ['POST','/api/proxy?route=customers',{route:'customers'},{fullName:'Demo'},201],
      ['DELETE','/api/proxy?route=customers/123',{route:'customers/123'},undefined,204]
    ]) { const out=res();await handler({method,url,query,body,headers:{'content-type':'application/json'},async *[Symbol.asyncIterator](){}},out);assert.equal(out.code,expected); }
    assert.equal(seen[0].url,'https://backend.example.com/api/dashboard/summary');
    assert.equal(seen[1].url,'https://backend.example.com/api/job-cards?status=OPEN');
    assert.equal(seen[2].body,JSON.stringify({fullName:'Demo'}));
    assert.equal(seen[3].method,'DELETE');
    const denied=res();await handler({method:'GET',url:'/api/invalid',headers:{}},denied);assert.equal(denied.code,404);
    delete process.env.BACKEND_URL;process.env.VERCEL='1';
    const config=res();await handler({method:'GET',url:'/api/health',headers:{}},config);assert.equal(config.code,503);
  } finally {global.fetch=originalFetch;delete process.env.VERCEL;delete process.env.BACKEND_URL;}
});
