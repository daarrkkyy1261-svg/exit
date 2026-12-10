import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage();
await p.goto("http://localhost:3000/", { waitUntil: "networkidle" });
await p.waitForTimeout(800);
console.log("form html:", await p.evaluate(() => document.querySelector("form")?.outerHTML.slice(0, 700)));
console.log("submit btn form owner:", await p.evaluate(() => { const b = document.querySelector('button[type="submit"]'); return b ? (b.form ? "inside form" : "NO FORM OWNER") : "no button"; }));
console.log("btn outer:", await p.evaluate(() => document.querySelector('button[type="submit"]')?.outerHTML.slice(0, 200)));
await b.close();
