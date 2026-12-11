from pathlib import Path
import json
assets={url:Path('dist',name).read_text() for url,name in [('/','index.html'),('/postventa.js','postventa.js'),('/equipo.js','equipo.js')]}
Path('dist/server/index.js').write_text('const assets='+json.dumps(assets)+';\n'+Path('worker.mjs').read_text())
