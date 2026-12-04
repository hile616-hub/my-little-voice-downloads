import { createServer } from "node:http";
import { readFile, writeFile, mkdtemp } from "node:fs/promises";
import { join, extname, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
const root=resolve(process.argv[2]);
const locales=[{"code":"en","name":"English"},{"code":"et","name":"Eesti"},{"code":"fi","name":"Suomi"},{"code":"ru","name":"???????"},{"code":"es","name":"Espa�ol"},{"code":"pt","name":"Portugu�s (Brasil)","tag":"pt-BR"},{"code":"fr","name":"Fran�ais"},{"code":"de","name":"Deutsch"},{"code":"it","name":"Italiano"},{"code":"lv","name":"Latviesu"},{"code":"hi","name":"??????"},{"code":"vi","name":"Ti?ng Vi?t"},{"code":"id","name":"Bahasa Indonesia"},{"code":"lt","name":"Lietuviu"},{"code":"tr","name":"T�rk�e"},{"code":"sv","name":"Svenska"},{"code":"hr","name":"Hrvatski"},{"code":"cs","name":"Cestina"},{"code":"da","name":"Dansk"},{"code":"nl","name":"Nederlands"},{"code":"hu","name":"Magyar"},{"code":"pl","name":"Polski"},{"code":"ro","name":"Rom�na"},{"code":"sk","name":"Slovencina"},{"code":"sl","name":"Slovenscina"}];
const guideLocales = [...locales, ...[{"code":"pt-PT","name":"Português (Portugal)"},{"code":"bg","name":"Български"},{"code":"uk","name":"Українська"},{"code":"el","name":"Ελληνικά"},{"code":"zh-Hans","name":"简体中文"},{"code":"ar","name":"العربية"},{"code":"ja","name":"日本語"},{"code":"ko","name":"한국어"}]];
const privacyLocales = guideLocales;
const guideFile = (code) => code === "en" ? "app.html" : "app-" + code.toLowerCase() + ".html";
const server=createServer(async(req,res)=>{
  try{
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    if(!file.startsWith(root+"\\")&&!file.startsWith(root+"/"))throw Error("path");
    const bytes=await readFile(file);
    res.setHeader("Content-Type",({".html":"text/html; charset=utf-8",".png":"image/png",".xml":"application/xml",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".webp":"image/webp"})[extname(file)]??"text/plain; charset=utf-8");res.end(bytes);
  }catch{res.writeHead(404);res.end("Not found");}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const port=server.address().port,base="http://127.0.0.1:"+port;
const profile=await mkdtemp(join(tmpdir(),"aac-public-site-browser-"));
const chromePath = process.env.CHROME_BIN || (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : "google-chrome");
const chrome=spawn(chromePath,["--headless","--no-sandbox","--disable-gpu","--no-first-run","--remote-debugging-port=0","--user-data-dir="+profile],{windowsHide:true,stdio:["ignore","ignore","pipe"]});
let stderr="",ws;chrome.stderr.on("data",b=>stderr=(stderr+b).slice(-4000));
let assertions=0;const check=(condition,message)=>{assertions++;assert(condition,message);};
try{
  let debugPort;for(let i=0;i<200&&!debugPort;i++){try{debugPort=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];}catch{await pause(100);}}
  check(debugPort,"Chrome starts "+stderr);
  const tab=await(await fetch("http://127.0.0.1:"+debugPort+"/json/new?about:blank",{method:"PUT"})).json();
  ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener("open",r,{once:true});ws.addEventListener("error",j,{once:true});});
  let sequence=0;const pending=new Map();ws.addEventListener("message",({data})=>{const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}});
  const command=(method,params={})=>new Promise((r,j)=>{const id=++sequence;pending.set(id,{resolve:r,reject:j});ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async(expression)=>{const r=await command("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
  await command("Page.enable");await command("Runtime.enable");
  async function navigate(path){await command("Page.navigate",{url:base+"/"+path});for(let i=0;i<100;i++){if(await evaluate("document.readyState==='complete' && location.href==="+JSON.stringify(base+"/"+path)))return;await pause(50);}throw Error("load timeout "+path);}
  const routes = guideLocales.map(locale => [locale.tag ?? locale.code, guideFile(locale.code)]);
  const playUrl = "https://play.google.com/store/apps/details?id=org.mylittlevoice.aac";
  const englishCopy = new Map();
  for (const locale of guideLocales) {
    const file = guideFile(locale.code);
    await command("Emulation.setDeviceMetricsOverride", {width:375,height:812,deviceScaleFactor:1,mobile:false});
    await navigate(file);
    const info = await evaluate(`(() => {
      const controls = [...document.querySelectorAll("button[data-site-target]")];
      const ids = [...document.querySelectorAll("[id]")].map(node => node.id);
      const copy = [...document.querySelectorAll("main h1, main h2, main h3, main p")].map(node => node.textContent.trim());
      return {
        lang: document.documentElement.lang,
        direction: getComputedStyle(document.documentElement).direction,
        headings: document.querySelectorAll("h1").length,
        alternate: [...document.querySelectorAll('link[rel="alternate"]')].map(a => [a.hreflang, a.href.split("/").at(-1)]),
        canonical: document.querySelector('link[rel="canonical"]').href.split("/").at(-1),
        languageOptions: [...document.querySelectorAll(".language-options button")].map(button => [button.lang, button.dataset.siteTarget]),
        selected: [...document.querySelectorAll(".language-options [aria-current=page]")].map(button => button.dataset.siteTarget),
        privacy: controls.filter(node => node.dataset.siteTarget.startsWith("privacy.html")).map(node => node.dataset.siteTarget),
        credits: controls.filter(node => node.dataset.siteTarget.startsWith("voice-credits.html")).map(node => node.dataset.siteTarget),
        localTargets: controls.every(node => !node.dataset.siteTarget.startsWith("#") || document.getElementById(node.dataset.siteTarget.slice(1))),
        uniqueIds: ids.length === new Set(ids).size,
        links: [...document.querySelectorAll("a, area")].filter(a => !a.closest(".languages")).map(a => [a.href, !!a.closest("#join")]),
        languageLinks: [...document.querySelectorAll(".languages a")].map(a => [a.hreflang, a.getAttribute("href")]),
        selectedLanguageLink: document.querySelector(".languages [aria-current=page]")?.getAttribute("href"),
        languages: document.querySelectorAll(".languages li").length,
        steps: document.querySelectorAll(".guide-steps > li").length,
        modes: document.querySelectorAll(".modes article").length,
        copy,
      };
    })()`);
    check(info.lang === (locale.tag ?? locale.code) && info.headings === 1, "language and heading " + file);
    check(info.direction === (locale.code === "ar" ? "rtl" : "ltr"), "reading direction " + file);
    check(JSON.stringify(info.languageOptions) === JSON.stringify(routes) && info.selected.join() === file, "language menu " + file);
    check(JSON.stringify(info.alternate) === JSON.stringify([...routes, ["x-default", "app.html"]]) && info.canonical === file, "alternate URLs " + file);
    check(info.privacy.length === 2 && info.privacy.every(target => target === "privacy.html#" + locale.code), "privacy chapter " + file);
    check(info.credits.join() === "voice-credits.html#" + locale.code, "voice credits chapter " + file);
    check(info.localTargets && info.uniqueIds, "section navigation " + file);
    check(JSON.stringify(info.links) === JSON.stringify([[playUrl, true]]), "public Play link " + file);
    check(JSON.stringify(info.languageLinks) === JSON.stringify(routes) && info.selectedLanguageLink === file, "supported language links " + file);
    check(info.languages === 33 && info.steps === 3 && info.modes === 4, "launch guide coverage " + file);
    if (locale.code === "en") info.copy.forEach((value, index) => englishCopy.set(index, value));
    else check(info.copy.every((value, index) => value && value !== englishCopy.get(index)), "translated guide copy " + file);
    if (locale.code === "fi") {
      check(await evaluate(`(() => {
        const advice = document.querySelector(".guide-steps > li:first-child p").textContent;
        return advice.includes("Lopeta") && advice.includes("Auta minua") && !advice.includes("Käytä sitä");
      })()`), "Finnish first-board guide offers Stop and Help me");
    }
    for (const width of [320,375,768,1280]) {
      await command("Emulation.setDeviceMetricsOverride", {width,height:900,deviceScaleFactor:1,mobile:false});
      check(await evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "page layout " + file + " at " + width);
      check(await evaluate(`(() => {
        const summary = document.querySelector(".language-menu summary");
        return summary.getBoundingClientRect().height >= 44 && getComputedStyle(summary, "::before").backgroundImage.includes("data:image/svg+xml");
      })()`), "globe and language control size " + file + " at " + width);
      await evaluate("document.querySelector('.language-menu').open = true");
      check(await evaluate(`(() => {
        const menu = document.querySelector(".language-options").getBoundingClientRect();
        return menu.left >= -1 && menu.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1;
      })()`), "menu layout " + file + " at " + width);
      await evaluate("document.querySelector('.language-menu').open = false");
    }
  }
  await navigate("app.html");
  await evaluate(`(() => {
    document.querySelector(".language-menu summary").click();
    document.querySelector('.language-options button[lang="ar"]').click();
  })()`);
  for (let i = 0; i < 100 && !await evaluate('location.pathname === "/app-ar.html" && document.readyState === "complete"'); i++) await pause(50);
  check(await evaluate('location.pathname === "/app-ar.html" && document.documentElement.dir === "rtl"'), "language picker opens the Arabic page");
  await command("Emulation.setDeviceMetricsOverride", {width:375,height:812,deviceScaleFactor:1,mobile:false});
  const chooseDocumentLanguage = async (code) => {
    await evaluate(`(() => {
      const picker = document.getElementById("document-language");
      picker.value = ${JSON.stringify(code)};
      picker.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
  };
  for (const page of ["privacy.html", "voice-credits.html"]) {
    await navigate(page + "#ar");
    check(await evaluate(`(() => {
      const picker = document.getElementById("document-language");
      return !picker.closest(".language-picker").hidden && picker.options.length === ${privacyLocales.length}
        && picker.value === "ar" && document.documentElement.lang === "ar"
        && document.getElementById("ar").dir === "rtl" && !document.getElementById("ar").hidden
        && document.querySelectorAll("article").length === ${privacyLocales.length}
        && document.querySelectorAll("a, area").length === 0;
    })()`), "language coverage, Arabic deep link, and no clickable links on " + page);
    const englishContact = page === "privacy.html" ? await evaluate(`(() => {
      const address = document.querySelector("#en address");
      const lines = Array.from(address.childNodes, node => node.textContent.trim());
      return [lines.find(line => line.includes("@")), lines.find(line => line.startsWith("+"))];
    })()`) : [];
    for (const locale of privacyLocales) {
      await chooseDocumentLanguage(locale.code);
      const chapter = await evaluate(`(() => {
        const a = document.getElementById(${JSON.stringify(locale.code)});
        return {
          visible: !a.hidden && document.querySelectorAll("article:not([hidden])").length === 1,
          lang: a.lang,
          selected: document.documentElement.lang === a.lang && location.hash === "#" + a.id,
          headings: a.querySelectorAll("h2").length,
          ageSignals: a.querySelectorAll("[data-play-age-signals]").length,
          contact: a.querySelector("address")?.textContent,
          paragraphs: a.querySelectorAll("p").length,
          date: a.querySelector("time")?.dateTime,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          text: a.textContent,
        };
      })()`);
      check(chapter.visible && chapter.selected && chapter.lang === (locale.tag ?? locale.code), page + "#" + locale.code);
      check(!chapter.overflow, "document layout " + page + "#" + locale.code);
      if (page === "privacy.html") {
        check(chapter.headings === 7 && chapter.paragraphs >= 14, "privacy topics " + locale.code);
        check(englishContact.every(value => value && chapter.contact.includes(value)), "privacy contact " + locale.code);
        check(chapter.ageSignals === 1 && chapter.date === "2026-11-24", "policy disclosure and date " + locale.code);
        for (const address of ["https://policies.google.com/privacy", "https://www.aki.ee", "https://hile616-hub.github.io/my-little-voice-downloads/privacy.html"]) {
          check(chapter.text.includes(address), "plain privacy address " + locale.code + " " + address);
        }
      } else {
        check(chapter.headings >= 4 && !chapter.text.includes("github.com/"), "voice credits " + locale.code);
      }
    }
  }
  const notices = await evaluate(`[...document.querySelectorAll("details pre[data-notice]")].map(
    (notice) => [notice.dataset.notice, notice.textContent]
  )`);
  const noticeFiles = new Set(notices.map(([filename]) => filename));
  check(notices.length === 9 && noticeFiles.size === 9
    && noticeFiles.has("ONNXRuntime-1.24.3-MIT.txt")
    && noticeFiles.has("ONNXRuntime-1.24.3-THIRD-PARTY.txt"), "original licence notices available");
  for (const [filename, content] of notices) {
    const original = (await readFile(join(root, "notices", filename), "utf8")).replace(/\r\n/g, "\n");
    check(content === original, "verbatim original notice " + filename);
  }
  await command("Page.navigate", {url: base + "/"});
  for (let i = 0; i < 100 && !await evaluate('location.pathname === "/app.html" && document.readyState === "complete"'); i++) await pause(50);
  check(await evaluate('location.pathname === "/app.html" && document.documentElement.lang === "en"'), "site root opens English launch page");
  for (const width of [320, 375, 768, 1280]) {
    await command("Emulation.setDeviceMetricsOverride", {width, height: 900, deviceScaleFactor: 1, mobile: false});
    check(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), "launch layout at " + width);
    check(await evaluate(`(() => {
      const image = document.querySelector(".hero-screen").getBoundingClientRect();
      const stage = document.querySelector(".hero-stage").getBoundingClientRect();
      return image.top >= stage.top && image.bottom <= stage.bottom && image.left >= stage.left && image.right <= stage.right;
    })()`), "full picture board fits its illustration at " + width);
  }
  check(await evaluate(`(() => {
    const play = document.querySelector("#join a.play-button");
    const links = [...document.querySelectorAll("a, area")].filter(a => !a.closest(".languages"));
    return play?.href === "https://play.google.com/store/apps/details?id=org.mylittlevoice.aac"
      && links.length === 1 && links[0] === play
      && document.querySelectorAll(".modes article").length === 4;
  })()`), "launch links to the public Play listing and presents the four modes");
  await evaluate(`document.querySelector('.primary[data-site-target="#start"]').click()`);
  check(await evaluate('location.hash === "#start" && document.activeElement.id === "start" && document.querySelectorAll(".guide-steps > li").length === 3'), "first-board walkthrough opens and receives focus");
  await evaluate('document.querySelector(".guide-detail summary").click()');
  check(await evaluate('document.querySelector(".guide-detail").open && document.querySelector(".guide-detail").textContent.includes("Words to speak")'), "personalisation instructions expand");
  await evaluate(`document.querySelector('button[data-site-target="#features"]').click()`);
  check(await evaluate('location.hash === "#features" && document.activeElement.id === "features"'), "launch section control and focus work");
  await evaluate('document.querySelector(".languages-details summary").click()');
  check(await evaluate('document.querySelector(".languages-details").open && document.querySelectorAll(".languages li").length === 33'), "33 supported languages are revealed");
  await evaluate(`document.querySelector('.languages a[hreflang="fi"]').click()`);
  for (let i = 0; i < 100 && !await evaluate('location.pathname === "/app-fi.html" && document.readyState === "complete"'); i++) await pause(50);
  check(await evaluate('location.pathname === "/app-fi.html" && document.documentElement.lang === "fi"'), "supported language link opens the Finnish page");
  await navigate("app.html");
  await evaluate('document.querySelector(".routine-figure").scrollIntoView()');
  for (let i = 0; i < 100 && !await evaluate('[...document.images].every(img => img.complete && img.naturalWidth > 0)'); i++) await pause(50);
  check(await evaluate('[...document.images].every(img => img.complete && img.naturalWidth > 0)'), "launch screenshots load");
  await evaluate(`document.querySelector('footer button[data-site-target="privacy.html#en"]').click()`);
  for (let i = 0; i < 100 && !await evaluate('location.pathname === "/privacy.html" && location.hash === "#en"'); i++) await pause(20);
  check(await evaluate('location.pathname === "/privacy.html" && location.hash === "#en"'), "launch privacy link works");
  await navigate("app.html");
  await evaluate(`document.querySelector('footer button[data-site-target="voice-credits.html#en"]').click()`);
  for (let i = 0; i < 100 && !await evaluate('location.pathname === "/voice-credits.html" && location.hash === "#en"'); i++) await pause(20);
  check(await evaluate('location.pathname === "/voice-credits.html" && location.hash === "#en"'), "launch voice credits link works");
  await command("Emulation.setDeviceMetricsOverride", {width:375,height:812,deviceScaleFactor:1,mobile:false});
  await navigate("app-hr.html");
  const top=await command("Page.captureScreenshot",{format:"png"});await writeFile(join(root,"review-hr-phone.png"),Buffer.from(top.data,"base64"));
  await evaluate("document.getElementById('join').scrollIntoView()");
  const joinShot=await command("Page.captureScreenshot",{format:"png"});await writeFile(join(root,"review-hr-join.png"),Buffer.from(joinShot.data,"base64"));
  console.log(JSON.stringify({passed:true,assertions,pages:guideLocales.length,privacyLanguages:privacyLocales.length,widths:[320,375,768,1280]}));
}finally{ws?.close();chrome.kill();await new Promise(r=>server.close(r));}
