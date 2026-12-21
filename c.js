const {start}=require('./tests/harness');const base=+process.argv[2];let crash=0,runs=0;const t0=Date.now();
for(let s=base;Date.now()-t0<25000;s+=4){runs++;let x=s*7919+1;const R=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};Math.random=R;
 const g=start(),{T}=g,{Game}=T;g.stop();Game.open({level:20});const log=[];const any=n=>Math.floor(R()*n);let i=0;
 try{for(;i<6000;i++){const r=R();
  if(r<.25){const k=any(T.glasses.length);log.push(i+' tap'+k);Game.tap(k)}else if(r<.27){log.push(i+' undo');Game.undo()}else if(r<.272){log.push(i+' restart');Game.restart()}else if(r<.28){log.push(i+' tip');Game.tip()}else if(r<.2805){log.push(i+' extra');Game.addGlass()}
  else if(r<.285){g.window.innerWidth=320+any(1500);g.window.innerHeight=350+any(800);T.layout(true);log.push(i+' resize')}
  T.advance(R()<.01?9999:R()*.05);if(Game.won){Game.open({level:20});log.push(i+' open')}}}
 catch(e){crash++;if(crash<3){const p=T.pours.find(p=>p.phase==='pour'&&!p.A.layers.length)||T.pours[0];console.log('seed',s,'schritt',i,e.message,'| rest',p.left,'n',p.n,'phase',p.phase,'transfers',T.transfers.length,'| logik',T.Position.write(Game.tubes),'|',log.slice(-14).join(', '))}}}
console.log('Läufe',runs,'Abstürze',crash);
