import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../frontend/node_modules/playwright/index.mjs';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mp4 = path.join(dir, 'NileSky_SMS_LinkedIn_Demo.mp4');
const temp = path.join(dir, 'NileSky_SMS_LinkedIn_Demo_final.mp4');
const data = (await fs.readFile(mp4)).toString('base64');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent(`<video id="v" src="data:video/mp4;base64,${data}" muted playsinline></video><canvas id="c" width="1920" height="1080"></canvas>`);
  await page.waitForFunction(() => document.querySelector('#v').readyState >= 2, null, { timeout: 30000 });
  await page.evaluate(async () => {
    const v=document.querySelector('#v'), c=document.querySelector('#c'), x=c.getContext('2d');
    await new Promise(resolve => { v.currentTime=5.1; v.onseeked=resolve; });
    const stream=c.captureStream(30);
    const mime=MediaRecorder.isTypeSupported('video/mp4;codecs="avc1.42E01E"')?'video/mp4;codecs="avc1.42E01E"':'video/mp4';
    const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:9000000});
    const chunks=[]; rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)};
    window.__finalVideo=new Promise(resolve=>rec.onstop=async()=>{
      const blob=new Blob(chunks,{type:mime});
      const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='NileSky_SMS_LinkedIn_Demo_final.mp4'; a.click();
      window.__done={mime,bytes:blob.size}; resolve(true);
    });
    const drawIntro=t=>{
      const g=x.createRadialGradient(1510,330,80,1370,420,1400);g.addColorStop(0,'#153c5a');g.addColorStop(.52,'#0b1f3a');g.addColorStop(1,'#061322');x.fillStyle=g;x.fillRect(0,0,1920,1080);
      x.strokeStyle='rgba(104,185,222,.075)';x.lineWidth=1;
      for(let xx=0;xx<=1920;xx+=80){x.beginPath();x.moveTo(xx,0);x.lineTo(xx,1080);x.stroke()}
      for(let yy=0;yy<=1080;yy+=80){x.beginPath();x.moveTo(0,yy);x.lineTo(1920,yy);x.stroke()}
      x.save();x.setLineDash([8,12]);x.strokeStyle='rgba(116,218,245,.52)';x.lineWidth=2;x.beginPath();x.moveTo(780,335);x.bezierCurveTo(1020,260,1300,220,1760,170);x.stroke();x.restore();
      const px=-100+(1920+240)*Math.min(1,t/4.6), py=335-155*Math.min(1,t/4.6);
      x.save();x.translate(px,py);x.rotate(-.09);x.scale(.9,.9);x.fillStyle='#c9e8f5';x.shadowColor='rgba(94,197,236,.3)';x.shadowBlur=18;
      x.beginPath();x.moveTo(92,0);x.lineTo(16,-7);x.lineTo(5,-52);x.lineTo(-6,-52);x.lineTo(-2,-8);x.lineTo(-62,-17);x.lineTo(-84,-32);x.lineTo(-92,-28);x.lineTo(-75,-8);x.lineTo(-105,0);x.lineTo(-75,8);x.lineTo(-92,28);x.lineTo(-84,32);x.lineTo(-62,17);x.lineTo(-2,8);x.lineTo(-6,52);x.lineTo(5,52);x.lineTo(16,7);x.closePath();x.fill();x.restore();
      x.fillStyle='#83daf5';x.font='700 17px Arial';x.letterSpacing='4px';x.fillText('NILESKY SMS   /   ACADEMIC PROTOTYPE',154,294);
      x.fillStyle='#f7fbff';x.font='700 61px Arial';x.letterSpacing='-1px';x.fillText('From a Maintenance Safety Report',154,395);x.fillText('to a Controlled Safety Decision',154,472);
      x.fillStyle='#c5dceb';x.font='30px Arial';x.letterSpacing='0px';x.fillText('Safety Management System for Aviation Maintenance',154,548);
      x.fillStyle='#4fa3d1';x.fillRect(154,592,174,4);
      x.fillStyle='#93b5cc';x.font='16px Arial';x.letterSpacing='2px';x.fillText('FICTIONAL ORGANIZATION   ·   DEMONSTRATION DATA',154,632);
      x.fillStyle='rgba(6,16,28,.74)';x.fillRect(0,960,1920,120);x.strokeStyle='rgba(93,186,223,.24)';x.beginPath();x.moveTo(0,960);x.lineTo(1920,960);x.stroke();
      for(let i=0;i<14;i++){x.beginPath();x.fillStyle=`rgba(105,200,233,${.45+.45*Math.abs(Math.sin(t*1.3+i))})`;x.arc(88+i*130,1018,5,0,Math.PI*2);x.fill()}
      if(t>4.25){x.fillStyle=`rgba(6,19,34,${Math.min(1,(t-4.25)/.7)})`;x.fillRect(0,0,1920,1080)}
    };
    let started=false, start=0, endCardStart=null;
    const drawEnd=alpha=>{
      x.fillStyle='#081a2d';x.fillRect(0,0,1920,1080);
      const g=x.createRadialGradient(1510,300,40,1350,400,1250);g.addColorStop(0,'#153c5a');g.addColorStop(1,'#081a2d');x.fillStyle=g;x.fillRect(0,0,1920,1080);
      x.globalAlpha=alpha;
      x.fillStyle='#83daf5';x.font='700 18px Arial';x.letterSpacing='4px';x.fillText('NILESKY SMS',160,356);
      x.fillStyle='#f7fbff';x.font='700 62px Arial';x.letterSpacing='-1px';x.fillText('Safety Management System',160,452);x.fillText('for Aviation Maintenance',160,528);
      x.fillStyle='#c5dceb';x.font='30px Arial';x.letterSpacing='0px';x.fillText('React   |   TypeScript   |   FastAPI   |   PostgreSQL',160,598);
      x.fillStyle='#93b5cc';x.font='700 16px Arial';x.letterSpacing='2px';x.fillText('ACADEMIC PROJECT / PROTOTYPE   ·   FICTIONAL DEMO DATA',160,678);
      x.font='15px Arial';x.letterSpacing='1px';x.fillText('NOT ICAO/ECAA CERTIFIED   ·   NOT FOR OPERATIONAL USE',160,712);
      x.globalAlpha=1;
    };
    const frame=now=>{
      if(!start)start=now;
      const t=(now-start)/1000;
      if(t<5){drawIntro(t)}else{
        if(!started){started=true;v.play()}
        if(v.ended){if(endCardStart===null)endCardStart=now;drawEnd(Math.min(1,(now-endCardStart)/700));if(now-endCardStart>=5000){rec.stop();return}}
        else x.drawImage(v,0,0,1920,1080);
      }
      requestAnimationFrame(frame);
    };
    rec.start(1000);requestAnimationFrame(frame);
  });
  const download=await page.waitForEvent('download',{timeout:120000});
  await page.waitForFunction(()=>window.__done?.bytes>0,null,{timeout:120000});
  await download.saveAs(temp);
  await fs.rename(temp,mp4);
  console.log(await page.evaluate(()=>JSON.stringify(window.__done)));
} finally { await browser.close(); }
