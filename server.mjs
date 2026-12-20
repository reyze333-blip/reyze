import http from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./site/',import.meta.url))
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.ttf':'font/ttf','.svg':'image/svg+xml','.webp':'image/webp','.txt':'text/plain; charset=utf-8'
}
const port=Number(process.env.PORT || 4188)
http.createServer(async (req,res)=>{
  try {
    const {pathname}=new URL(req.url,'http://localhost')
    const name=pathname==='/' ? 'index.html' : decodeURIComponent(pathname.slice(1))
    const file=path.resolve(root,name)
    const type=types[path.extname(file)]
    if(!file.startsWith(root) || !type) throw new Error('Missing')
    const data=await readFile(file)
    res.writeHead(200,{'Content-Type':type, 'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('404')
  }
}).listen(port,'127.0.0.1',()=>console.log('reyze studio  http://localhost:'+port))
