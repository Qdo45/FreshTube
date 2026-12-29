const fs=require('fs'),vm=require('vm');
const context={chrome:{i18n:{getUILanguage:()=> 'en'}},fs};
vm.runInNewContext(fs.readFileSync('languages.js','utf8')+'\n'+
'const keys=new Set([...Object.keys(ftStrings),...Object.keys(ftExtra),...Object.values(packs).flatMap(Object.keys)]);fs.mkdirSync("locales",{recursive:true});for(const lang of ftLanguages){ftLanguage(lang);fs.writeFileSync("locales/"+lang+".json",JSON.stringify(Object.fromEntries([...keys].map(k=>[k,ftText(k)]))))}fs.writeFileSync("locale-index.json",JSON.stringify(ftLanguages));',context);
const langs=JSON.parse(fs.readFileSync('locale-index.json')),en=fs.readFileSync('locales/en.json','utf8');
fs.writeFileSync('locale-content.js','const ftLanguages='+JSON.stringify(langs)+'; const ftEnglish='+en+';\n'+
'let ftLocale="en",ftDictionary=ftEnglish,ftRevision=0;\n'+
'function detectLocale(pref){const raw=chrome.i18n.getUILanguage();const ui=raw.startsWith("zh")?(/TW|HK|Hant/i.test(raw)?"zh-TW":"zh-CN"):raw.split(/[-_]/)[0];return ftLanguages.includes(pref)?pref:ftLanguages.includes(ui)?ui:"en"}\n'+
'async function ftLanguage(pref){const lang=detectLocale(pref),rev=++ftRevision;ftLocale=lang;if(lang==="en"){ftDictionary=ftEnglish;return}try{const dict=await chrome.runtime.sendMessage({type:"ft-locale",language:lang});if(rev===ftRevision&&dict&&typeof dict==="object"&&!Array.isArray(dict))ftDictionary=dict;else if(rev===ftRevision)ftDictionary=ftEnglish}catch{if(rev===ftRevision)ftDictionary=ftEnglish}}\n'+
'function ftText(text){const key=text.trim(),value=ftDictionary[key]??ftEnglish[key];return typeof value==="string"?text.replace(key,value):text}\n');
fs.writeFileSync('locale-worker.js','const ftLanguages='+JSON.stringify(langs)+';function ftText(s){return s}\n');
fs.unlinkSync('locale-index.json');
