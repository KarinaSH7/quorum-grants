from pathlib import Path
import base64,hashlib
qr='const QR=(()=>{const modules={},cache={}; function require(k){if(!cache[k]){let m={};modules[k](m,require);cache[k]=m.exports}return cache[k]}\n'
for f in sorted(Path('vendor/QRCode').glob('*.js')):
 qr+="modules['./"+f.stem+"']=function(module,require){\n"+f.read_text()+"\n};\n"
qr+="return require('./index')})();"
code='\n'.join([qr,Path('engine.js').read_text(),Path('app.js').read_text()])
code=code.replace('COIN_DATA',base64.b64encode(Path('assets/coin.webp').read_bytes()).decode())
digest=base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
Path('dist').mkdir(exist_ok=True)
Path('dist/index.html').write_text(Path('ui.html').read_text().replace('SCRIPT_HASH',digest).replace('/*CODE*/',code))
