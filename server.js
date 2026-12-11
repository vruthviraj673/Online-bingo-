const http=require('http'),fs=require('fs'),pth=require('path');
const rooms=new Map(),subs=new Map();
const snap=p=>{const r=rooms.get(p);return JSON.stringify({exists:!!r,data:r?r.data:null})};
const push=p=>(subs.get(p)||new Set()).forEach(res=>res.write('data: '+snap(p)+'\n\n'));
const page=fs.readFileSync(pth.join(__dirname,'index.html'));
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://x');
 if(u.pathname==='/sub'){
  const p=u.searchParams.get('path');
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive','X-Accel-Buffering':'no'});
  res.write('retry: 1500\n\n');
  if(!subs.has(p))subs.set(p,new Set());
  subs.get(p).add(res);res.write('data: '+snap(p)+'\n\n');
  const hb=setInterval(()=>res.write(': hb\n\n'),20000);
  req.on('close',()=>{clearInterval(hb);subs.get(p).delete(res)});return;
 }
 if(u.pathname==='/api'&&req.method==='POST'){
  let b='';req.on('data',c=>{b+=c;if(b.length>2e5)req.destroy()});
  req.on('end',()=>{try{
   const{op,path:p,data}=JSON.parse(b);if(!/^rooms\/[A-Z0-9]{5}$/.test(p))throw 0;
   const r=rooms.get(p);
   if(op==='set'){rooms.set(p,{data,t:Date.now()});push(p)}
   else if(op==='update'&&r){r.data={...r.data,...data};r.t=Date.now();push(p)}
   res.writeHead(200,{'Content-Type':'application/json'});res.end(snap(p));
  }catch(e){res.writeHead(400);res.end('{}')}});return;
 }
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page);
}).listen(process.env.PORT||3000,()=>console.log('Bingo server running'));
setInterval(()=>{for(const[k,v]of rooms)if(Date.now()-v.t>6*3600e3)rooms.delete(k)},600000);
