// Live smoke test using only temporary, removable records.
// API_BASE_URL=https://vehicle-service-centre-frontend.vercel.app/api node scripts/cloud-smoke.mjs
import assert from 'node:assert/strict';
const base=(process.env.API_BASE_URL ?? 'http://localhost:8080/api').replace(/\/$/,'');
const suffix=Date.now().toString(36).toUpperCase();
const date=(days=0)=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
const tracked=[];
let checks=0;
async function call(method,path,body,expected=200) {
  const res=await fetch(base+path,{method,headers:body===undefined?{}:{'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(90000)});
  const text=await res.text();
  assert.equal(res.status,expected,method+' '+path+': '+text.slice(0,300));
  checks++;
  return text?JSON.parse(text):null;
}
async function create(resource,body) {
  const result=await call('POST','/'+resource,body,201);
  assert.ok(result.id);
  tracked.push('/'+resource+'/'+result.id);
  return result;
}
async function snapshot() {
  const [s,j,b,c,v,t,status,report,overdue,upcoming]=await Promise.all([
    call('GET','/dashboard/summary'),call('GET','/job-cards'),call('GET','/service-bookings'),call('GET','/customers'),call('GET','/vehicles'),call('GET','/technicians'),call('GET','/dashboard/job-status-counts'),call('GET','/reports/completed-job-cards'),call('GET','/dashboard/delayed-jobs'),call('GET','/dashboard/upcoming-jobs')
  ]);
  assert.equal(s.jobCards,j.length);assert.equal(s.bookings,b.length);assert.equal(s.customers,c.length);assert.equal(s.vehicles,v.length);
  assert.equal(s.overdueJobs,overdue.length);assert.equal(s.upcomingJobs,upcoming.length);
  for (const x of status) assert.equal(x.count,j.filter(y=>y.jobStatus===x.status).length);
  assert.deepEqual(report.map(x=>x.id).sort(),j.filter(x=>['COMPLETED','DELIVERED'].includes(x.jobStatus)).map(x=>x.id).sort());
  assert.ok(j.every(x=>b.some(y=>y.id===x.bookingId)));
  assert.ok(b.every(x=>v.some(y=>y.id===x.vehicleId)));
  assert.ok(v.every(x=>c.some(y=>y.id===x.customerId)));
  assert.ok(j.every(x=>x.technicianId==null||t.some(y=>y.id===x.technicianId)));
  for(const x of j) {
    const expected=x.serviceTasks.reduce((sum,task)=>sum+Number(task.amount),0);
    assert.ok(Math.abs(Number(x.labourEstimate)-expected)<0.011,'Labour estimate mismatch: '+x.jobCardNumber);
  }
  return s;
}
try {
  const health=await call('GET','/health');
  assert.equal(health.status,'UP');assert.equal(health.database,'UP');
  const before=await snapshot();
  console.log('Baseline totals verified:',before);
  const customerBody={customerCode:'SMOKE-'+suffix,fullName:'Temporary Demo Customer',phone:'0000000001',email:'smoke-'+suffix.toLowerCase()+'@example.com',address:'Demo test street'};
  const customer=await create('customers',customerBody);
  await call('POST','/customers',{...customerBody,phone:'12'},400);
  await call('PUT','/customers/'+customer.id,{...customerBody,address:'Updated demo test street'});
  assert.equal((await call('GET','/customers/'+customer.id)).address,'Updated demo test street');
  const vehicleBody={registrationNumber:'SMOKE-'+suffix,make:'Hyundai',model:'i20',year:2021,fuelType:'PETROL',customerId:customer.id,odometerReading:24000};
  const vehicle=await create('vehicles',vehicleBody);
  await call('POST','/vehicles',vehicleBody,409);
  await call('PUT','/vehicles/'+vehicle.id,{...vehicleBody,odometerReading:25000});
  const techBody={technicianCode:'SMOKE-'+suffix,fullName:'Temporary Demo Technician',phone:'0000000002',skillArea:'General service',availabilityStatus:'AVAILABLE'};
  const tech=await create('technicians',techBody);
  await call('PUT','/technicians/'+tech.id,{...techBody,skillArea:'Periodic maintenance'});
  const bookingBody={bookingNumber:'SMOKE-'+suffix,vehicleId:vehicle.id,bookingDate:date(),preferredDate:date(2),complaint:'Demo oil service',bookingStatus:'PENDING'};
  const booking=await create('service-bookings',bookingBody);
  const task={taskName:'Oil change',description:'Replace oil and filter',estimatedHours:1.5,hourlyRate:800,amount:0};
  const jobBody={bookingId:booking.id,technicianId:tech.id,openedDate:date(),promisedDate:date(3),serviceTasks:[task]};
  await call('POST','/job-cards',jobBody,409);
  await call('PUT','/service-bookings/'+booking.id,{...bookingBody,bookingStatus:'CONFIRMED'});
  const job=await create('job-cards',jobBody);
  assert.equal(Number(job.labourEstimate),1200);
  await call('POST','/job-cards',jobBody,409);
  await call('DELETE','/customers/'+customer.id,undefined,409);
  await call('DELETE','/vehicles/'+vehicle.id,undefined,409);
  await call('DELETE','/service-bookings/'+booking.id,undefined,409);
  const update=(jobStatus)=>({technicianId:tech.id,openedDate:date(),promisedDate:date(3),jobStatus,completionNotes:null,serviceTasks:[task]});
  await call('PUT','/job-cards/'+job.id,update('DELIVERED'),409);
  await call('PUT','/job-cards/'+job.id,update('IN_PROGRESS'));
  await call('PUT','/job-cards/'+job.id,update('ON_HOLD'));
  await call('PUT','/job-cards/'+job.id,update('IN_PROGRESS'));
  await call('PUT','/job-cards/'+job.id,update('COMPLETED'),409);
  assert.equal((await call('GET','/job-cards/'+job.id)).jobStatus,'IN_PROGRESS');
  const after=await snapshot();
  assert.equal(after.jobCards,before.jobCards+1);
  assert.equal(after.customers,before.customers+1);
  assert.equal(after.bookings,before.bookings+1);
  assert.equal(after.vehicles,before.vehicles+1);
  await call('DELETE',tracked.at(-1),undefined,204); tracked.pop();
  assert.equal((await call('GET','/service-bookings/'+booking.id)).bookingStatus,'CONFIRMED');
  await call('POST','/service-bookings/'+booking.id+'/cancel',{});
  assert.equal((await call('GET','/service-bookings/'+booking.id)).bookingStatus,'CANCELLED');
  while(tracked.length) { await call('DELETE',tracked.at(-1),undefined,204); tracked.pop(); }
  assert.deepEqual(await snapshot(),before);
  console.log('PASS: '+checks+' HTTP assertions and live chart-data checks; test records removed.');
} finally {
  while(tracked.length) {
    const path=tracked.pop();
    try { await call('DELETE',path,undefined,204); } catch(e) {console.warn('Cleanup required for '+path,e.message);}
  }
}
