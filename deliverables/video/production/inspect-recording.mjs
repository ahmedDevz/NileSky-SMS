import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../../frontend/node_modules/playwright/index.mjs';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const videoPath = path.join(dir, 'NileSky_SMS_LinkedIn_Demo.mp4');
const bytes = await fs.readFile(videoPath);
const b64 = bytes.toString('base64');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent(`<video id="v" src="data:video/mp4;base64,${b64}" muted></video><canvas id="c" width="1920" height="1080"></canvas>`);
  await page.waitForFunction(() => document.querySelector('#v').readyState >= 2, null, { timeout: 30000 });
  const meta = await page.evaluate(async () => {
    const v = document.querySelector('#v');
    const c = document.querySelector('#c');
    const ctx = c.getContext('2d');
    const shots = [];
    for (const t of [0.7, 3.5, 5, 6, 8, 12, 36, 55, 73, Math.max(0, v.duration - 1)]) {
      await new Promise((resolve, reject) => {
        v.currentTime = Math.min(t, v.duration - 0.1);
        v.onseeked = resolve;
        v.onerror = reject;
      });
      ctx.drawImage(v, 0, 0, c.width, c.height);
      shots.push({ time: v.currentTime, data: c.toDataURL('image/png') });
    }
    return { duration: v.duration, width: v.videoWidth, height: v.videoHeight, readyState: v.readyState, shots };
  });
  for (const [i, shot] of meta.shots.entries()) {
    const out = path.join(dir, 'production', `qa-frame-${i + 1}.png`);
    await fs.writeFile(out, Buffer.from(shot.data.split(',')[1], 'base64'));
    delete shot.data;
    shot.path = out;
  }
  meta.playback = await page.evaluate(async () => {
    const v=document.querySelector('#v');
    let frames=0;
    const count=()=>{frames++;if(!v.ended)v.requestVideoFrameCallback(count)};
    v.currentTime=0;
    await new Promise(resolve=>{v.onseeked=resolve});
    v.requestVideoFrameCallback(count);
    await v.play();
    await new Promise((resolve,reject)=>{v.onended=resolve;v.onerror=()=>reject(v.error)});
    return {ended:v.ended,playbackTime:v.currentTime,frames};
  });
  console.log(JSON.stringify({ size: bytes.length, ...meta }, null, 2));
} finally {
  await browser.close();
}
