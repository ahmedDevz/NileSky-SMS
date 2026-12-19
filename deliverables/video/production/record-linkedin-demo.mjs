import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../frontend/node_modules/playwright/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../../..');
const outputDir = path.join(root, 'deliverables', 'video');
const mp4Path = path.join(outputDir, 'NileSky_SMS_LinkedIn_Demo.mp4');
const coverPath = path.join(outputDir, 'NileSky_SMS_LinkedIn_Cover.png');
const base = 'http://localhost:18081';
const profile = path.join(os.tmpdir(), 'nilesky-linkedin-demo-edge-profile');
const W = 1920, H = 1080;

await fs.mkdir(outputDir, { recursive: true });
const context = await chromium.launchPersistentContext(profile, {
  channel: 'msedge',
  headless: false,
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  acceptDownloads: true,
  args: ['--no-first-run', '--no-default-browser-check', '--disable-infobars'],
});

const pages = context.pages();
const app = pages[0] ?? await context.newPage();
const recorder = await context.newPage();
let failed = false;

function assertText(text) {
  return app.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout: 15000 });
}

async function injectCaption(kicker, line, duration = 3800) {
  await app.evaluate(({ kicker, line, duration }) => {
    document.getElementById('nilesky-caption')?.remove();
    const box = document.createElement('div');
    box.id = 'nilesky-caption';
    box.innerHTML = `<div class="k">${kicker}</div><div class="t">${line}</div>`;
    Object.assign(box.style, {
      position: 'fixed', left: '64px', bottom: '64px', zIndex: '2147483000',
      width: 'min(760px, calc(100vw - 128px))', padding: '22px 28px',
      borderLeft: '5px solid #58c9eb', borderRadius: '4px',
      background: 'rgba(7, 21, 38, .94)', color: '#f5fbff',
      fontFamily: 'Arial, Segoe UI, sans-serif', boxShadow: '0 14px 42px rgba(0,0,0,.28)',
      opacity: '0', transform: 'translateY(12px)', transition: 'opacity .55s ease, transform .55s ease',
      pointerEvents: 'none',
    });
    const style = document.createElement('style');
    style.textContent = '#nilesky-caption .k{font-size:14px;letter-spacing:2px;color:#7fd3f7;font-weight:700;margin-bottom:7px}#nilesky-caption .t{font-size:23px;line-height:1.3;font-weight:500}';
    document.head.appendChild(style);
    document.body.appendChild(box);
    requestAnimationFrame(() => { box.style.opacity = '1'; box.style.transform = 'translateY(0)'; });
    setTimeout(() => { box.style.opacity = '0'; box.style.transform = 'translateY(12px)'; }, duration);
    setTimeout(() => { box.remove(); style.remove(); }, duration + 800);
  }, { kicker, line, duration });
}

async function injectIntro() {
  await app.evaluate(() => {
    document.getElementById('nilesky-intro')?.remove();
    const intro = document.createElement('div');
    intro.id = 'nilesky-intro';
    intro.innerHTML = `<div class="grid"></div><div class="route"></div><div class="aircraft"><svg viewBox="0 0 240 100" aria-hidden="true"><path d="M8 53 93 43 126 9q5-5 10 0l-17 34 57-7 28-18q5-3 8 1l-15 22 27 4-2 5-28 3 15 21q-3 5-8 1l-27-18-57-7 17 35q-5 5-10 0L93 57 8 53z" fill="#c9e8f5"/></svg></div><div class="runway"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="copy"><div class="k">NILESKY SMS&nbsp;&nbsp; / &nbsp;&nbsp;ACADEMIC PROTOTYPE</div><div class="title">From a Maintenance Safety Report<br/>to a Controlled Safety Decision</div><div class="sub">Safety Management System for Aviation Maintenance</div><div class="line"></div><div class="tag">FICTIONAL ORGANIZATION&nbsp;&nbsp; · &nbsp;&nbsp;DEMONSTRATION DATA</div></div>`;
    const style = document.createElement('style');
    style.textContent = `#nilesky-intro{position:fixed;inset:0;z-index:2147483500;overflow:hidden;background:radial-gradient(ellipse at 78% 34%,#153c5a 0%,#0b1f3a 48%,#061322 100%);color:#fff;font-family:Arial,'Segoe UI',sans-serif;opacity:1;transition:opacity .9s ease}.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(104,185,222,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(104,185,222,.07) 1px,transparent 1px);background-size:80px 80px;mask-image:linear-gradient(90deg,transparent,black 28%,transparent 90%)}.route{position:absolute;left:54%;top:40%;width:54%;height:2px;border-top:2px dashed rgba(116,218,245,.55);transform:rotate(-13deg);transform-origin:left;animation:routein 2.2s ease-out both}.aircraft{position:absolute;top:27%;left:48%;width:145px;opacity:.88;filter:drop-shadow(0 6px 14px rgba(94,197,236,.26));animation:fly 4.8s cubic-bezier(.2,.65,.25,1) both}.aircraft svg{width:100%}.runway{position:absolute;left:0;right:0;bottom:0;height:120px;background:linear-gradient(180deg,transparent,#06101c 70%);border-top:1px solid rgba(93,186,223,.24)}.runway i{position:relative;display:inline-block;top:82px;left:4%;width:9px;height:9px;border-radius:50%;margin-right:3.2%;background:#69c8e9;box-shadow:0 0 14px rgba(95,202,240,.56);animation:light 2.4s ease-in-out infinite alternate}.runway i:nth-child(2n){animation-delay:.35s}.copy{position:absolute;left:8%;top:21%;max-width:1080px}.k{font-size:15px;letter-spacing:4px;color:#83daf5;font-weight:700;margin-bottom:28px}.title{font-size:56px;line-height:1.14;font-weight:700;letter-spacing:-1.2px}.sub{font-size:26px;color:#c5dceb;margin-top:24px}.line{height:4px;width:160px;background:#4fa3d1;margin:30px 0 20px}.tag{font-size:13px;letter-spacing:2px;color:#93b5cc}@keyframes routein{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}@keyframes fly{from{transform:translate(-20vw,45px) scale(.78);opacity:0}24%{opacity:.9}to{transform:translate(43vw,-18px) scale(.96);opacity:.28}}@keyframes light{from{opacity:.35}to{opacity:1}}`;
    document.head.appendChild(style);
    document.body.appendChild(intro);
  });
  await app.waitForTimeout(2600);
  await app.screenshot({ path: coverPath, fullPage: false });
}

async function navigate(url, expectedText) {
  await app.goto(`${base}${url}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await assertText(expectedText);
}

async function hold(seconds) { await app.waitForTimeout(Math.round(seconds * 1000)); }

try {
  // Verify the service, sign in with the built-in fictional demo account, and inspect the three records read-only.
  await app.goto(`${base}/overview`, { waitUntil: 'domcontentloaded' });
  if (app.url().endsWith('/login')) {
    await app.getByRole('button', { name: /Accountable Manager/ }).click();
    const signIn = app.getByRole('button', { name: 'Sign in' });
    if (await signIn.count()) await signIn.click();
  }
  await assertText('DEMO DATA');
  await navigate('/reports/6', 'RPT-2026-0006');
  await assertText('HAZ-2026-0004');
  await navigate('/hazards/4', 'HAZ-2026-0004');
  await assertText('Likelihood 2 × Severity 4 = 8');
  await assertText('Likelihood 1 × Severity 4 = 4');
  await assertText('ACT-2026-0005');
  await assertText('Closed');
  await navigate('/actions/5', 'ACT-2026-0005');
  await assertText('Nour Hassan');
  await assertText('Demo evidence reference');
  await navigate('/overview', 'Safety overview');
  await injectIntro();

  // Record in a separate same-origin control tab so the application page can navigate safely.
  await recorder.goto(`${base}/login`, { waitUntil: 'domcontentloaded' });
  await recorder.setContent(`<!doctype html><meta charset="utf-8"><title>NileSky recorder</title><body style="margin:0;background:#071526;color:#fff;font:20px Arial;display:grid;place-items:center;height:100vh"><div style="text-align:center"><p>Ready to record the verified NileSky demo.</p><button id="start-capture" style="font:600 18px Arial;padding:16px 24px;background:#1f5c99;color:#fff;border:1px solid #7fd3f7;border-radius:5px">Start tab capture</button></div><script>
    window.__startCapture = async () => {
      const stream = await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:30}}, audio:false});
      const track=stream.getVideoTracks()[0];
      try { await track.applyConstraints({frameRate:{ideal:30,max:30}}); } catch {}
      const mime = MediaRecorder.isTypeSupported('video/mp4;codecs="avc1.42E01E"') ? 'video/mp4;codecs="avc1.42E01E"' : 'video/mp4';
      window.__mime=mime; window.__settings=track.getSettings(); window.__chunks=[];
      const rec = new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:9000000}); window.__rec=rec;
      rec.ondataavailable=e=>{if(e.data&&e.data.size)window.__chunks.push(e.data)};
      rec.onstart=()=>{window.__recording=true};
      rec.start(1000);
      return {mime,settings:window.__settings};
    };
    window.__stopCapture = () => new Promise(resolve => {
      const rec=window.__rec; rec.onstop=()=>{
        const blob=new Blob(window.__chunks,{type:window.__mime});
        const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='NileSky_SMS_LinkedIn_Demo.mp4'; document.body.appendChild(a); a.click();
        setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},60000); resolve({type:blob.type,bytes:blob.size,settings:window.__settings});
      };
      rec.stop();
    });
    document.getElementById('start-capture').addEventListener('click', async () => {
      try { await window.__startCapture(); } catch (e) { window.__captureError=String(e); }
    });
  </script></body>`);
  await recorder.bringToFront();
  console.log('Ready: start tab capture from the browser picker and select the NileSky SMS application tab.');
  await recorder.getByRole('button', { name: 'Start tab capture' }).click();
  await recorder.waitForFunction(() => window.__recording === true || window.__captureError, null, { timeout: 180000 });
  const captureError = await recorder.evaluate(() => window.__captureError || null);
  if (captureError) throw new Error(`Screen capture could not start: ${captureError}`);
  const captureMeta = await recorder.evaluate(() => ({ mime: window.__mime, settings: window.__settings }));
  console.log(`CAPTURE_READY ${JSON.stringify(captureMeta)}`);

  await app.bringToFront();
  await navigate('/overview', 'Safety overview');
  await app.evaluate(() => {
    for (const selector of ['#nilesky-intro .aircraft', '#nilesky-intro .route']) {
      const el=document.querySelector(selector); if(el){el.style.animation='none'; void el.offsetWidth; el.style.animation='';}
    }
  });
  await hold(4.5);
  await app.evaluate(() => { const e=document.getElementById('nilesky-intro'); if(e){e.style.opacity='0';setTimeout(()=>e.remove(),950);} });
  await injectCaption('01 / DASHBOARD', 'A live overview brings reports, hazards, actions and safety indicators together.', 3500);
  await hold(7);

  await navigate('/reports/6', 'RPT-2026-0006');
  await injectCaption('02 / SAFETY REPORTING', 'RPT-2026-0006 records an incorrect part tag found at receiving inspection.', 4200);
  await hold(8);

  await navigate('/hazards/4', 'HAZ-2026-0004');
  await assertText('Likelihood 2 × Severity 4 = 8');
  await assertText('Likelihood 1 × Severity 4 = 4');
  await injectCaption('03 / HAZARD & INITIAL RISK', 'The linked hazard starts at 2 × 4 = 8, Medium on NileSky’s project-defined matrix.', 4800);
  await hold(11);

  await navigate('/actions/5', 'ACT-2026-0005');
  await assertText('Demo evidence reference');
  await injectCaption('04 / MITIGATION ACTION', 'Ahmed Fathy owns the completed action. The demo evidence reference is recorded.', 4300);
  await hold(11);

  await navigate('/hazards/4', 'HAZ-2026-0004');
  await app.getByRole('heading', { name: /Risk assessment history/ }).scrollIntoViewIfNeeded();
  await injectCaption('05 / INDEPENDENT VERIFICATION', 'Nour Hassan verified the action. The residual score is a separate assessment, not an automatic reduction.', 5000);
  await hold(11);

  await app.getByRole('heading', { name: /Workflow status/ }).scrollIntoViewIfNeeded();
  await assertText('Current: Closed');
  await assertText('Risk acceptances');
  await injectCaption('06 / CONTROLLED OUTCOME', 'Residual risk 1 × 4 = 4, Low. Acceptance is recorded and the hazard is closed.', 4500);
  await hold(10);

  await app.evaluate(() => {
    document.getElementById('nilesky-caption')?.remove();
    const c=document.createElement('div'); c.id='nilesky-close';
    c.innerHTML='<div class="k">NILESKY SMS</div><div class="t">Safety Management System<br/>for Aviation Maintenance</div><div class="stack">React&nbsp;&nbsp; | &nbsp;&nbsp;TypeScript&nbsp;&nbsp; | &nbsp;&nbsp;FastAPI&nbsp;&nbsp; | &nbsp;&nbsp;PostgreSQL</div><div class="tag">ACADEMIC PROJECT / PROTOTYPE&nbsp;&nbsp; · &nbsp;&nbsp;FICTIONAL DEMO DATA&nbsp;&nbsp; · &nbsp;&nbsp;NOT CERTIFIED OR FOR OPERATIONAL USE</div>';
    Object.assign(c.style,{position:'fixed',inset:'0',zIndex:'2147483500',display:'flex',flexDirection:'column',justifyContent:'center',padding:'0 9%',background:'radial-gradient(ellipse at 78% 34%,#153c5a 0%,#0b1f3a 50%,#061322 100%)',color:'#f5fbff',fontFamily:'Arial,Segoe UI,sans-serif',opacity:'0',transition:'opacity .8s ease',pointerEvents:'none'});
    const st=document.createElement('style');st.textContent='#nilesky-close .k{font-size:15px;letter-spacing:4px;color:#83daf5;font-weight:700;margin-bottom:26px}#nilesky-close .t{font-size:52px;font-weight:700;line-height:1.14}#nilesky-close .stack{font-size:22px;color:#c5dceb;margin-top:28px}#nilesky-close .tag{font-size:12px;letter-spacing:1.6px;color:#93b5cc;margin-top:36px}';document.head.appendChild(st);document.body.appendChild(c);requestAnimationFrame(()=>c.style.opacity='1');
  });
  await hold(7);

  const downloadPromise = recorder.waitForEvent('download', { timeout: 30000 });
  const stopped = await recorder.evaluate(() => window.__stopCapture());
  const download = await downloadPromise;
  await download.saveAs(mp4Path);
  console.log(`SAVED ${JSON.stringify({ mp4Path, coverPath, ...stopped, captureMeta })}`);
} catch (err) {
  failed = true;
  console.error(err?.stack || String(err));
} finally {
  await context.close().catch(() => {});
}

if (failed) process.exitCode = 1;
