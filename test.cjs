const fs=require('fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const read=f=>fs.readFileSync(f+'.js','utf8');
const filter=read('filter');
const ctx={assert,chrome:{i18n:{getUILanguage:()=>'en-US'}}};
vm.runInNewContext(['languages','shared','extras'].map(read).join('\n')+'\n'+filter.slice(filter.indexOf('function metric('),filter.indexOf('const collator'))+`
for(const lang of ftLanguages){
 ftLanguage(lang);init_pages();init_sortModes();
 for(const key of Object.keys(ftStrings))assert.ok(ftText(key));
 assert.equal(validateBackup({app:'FreshTube',version:1,data:{base:{enabled:true},language:lang}}).language,lang);
 assert.equal(statReasons.length,12);
 assert.equal(optionsFor({base:{threshold:90},home:{threshold:50}},'home').threshold,50);
}
assert.throws(()=>validateBackup({app:'FreshTube',version:1,data:{base:{},language:'zz'}}));
for(const label of ['2 days ago','2 дня назад','2 дні тому','vor 2 Tagen','hace 2 días','il y a 2 jours','há 2 dias'])assert.equal(metric(label,'recent'),172800,label);
for(const label of ['2K views','2 тыс. просмотров','2 тис. переглядів','2 Tsd. Aufrufe','2 mil vistas','2 k vues','2 mil visualizações'])assert.equal(metric(label,'popular'),2000,label);
`,ctx);
console.log('Passed localization, backup, profile and feed metric tests.');
