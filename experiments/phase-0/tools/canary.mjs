// Logs every request the hostile book manages to make. Run `adb reverse tcp:9999 tcp:9999` first.
import { createServer } from 'node:http';

createServer((request, response) => {
  console.log(`CANARY HIT ${request.url}`);
  response.writeHead(200, { 'access-control-allow-origin': '*' }).end();
}).listen(9999, '127.0.0.1', () => console.log('canary on 127.0.0.1:9999'));
