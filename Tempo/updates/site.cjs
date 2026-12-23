// Stage a local Pages build. No network access or publication.
const fs=require('node:fs')
const version=fs.readFileSync('app.js','utf8').match(/const version='([\d.]+)'/)[1]
const source='releases/v'+version
const out='build/site-'+version
fs.mkdirSync(out+'/downloads',{recursive:true})
for(const name of ['LICENSE','landscape.js','site.css','tempo.png','Tempo-preview.jpg']){
 fs.copyFileSync('Tempo-site/'+name,out+'/'+name)
}
for(const name of fs.readdirSync('Tempo-site/downloads').filter(n=>n.startsWith('Tempo-Focus'))){
 fs.copyFileSync('Tempo-site/downloads/'+name,out+'/downloads/'+name)
}
const mac='Tempo-'+version+'-macOS-arm64.zip'
const win='Tempo-Setup-'+version+'-x64.exe'
const files=[mac,mac+'.sig',win,win+'.sig','Tempo-'+version+'.dmg','SHA256SUMS.txt']
const assets=files.map(name=>{
 fs.copyFileSync(source+'/'+name,out+'/downloads/'+name)
 return {name,browser_download_url:'https://tempo-focus.github.io/downloads/'+name}
})
fs.writeFileSync(out+'/index.html',fs.readFileSync('Tempo-site/index.html','utf8').replaceAll('3.4.0',version))
fs.writeFileSync(out+'/latest.json',JSON.stringify({tag_name:'v'+version,assets},null,2)+'\n')
console.log(out)
