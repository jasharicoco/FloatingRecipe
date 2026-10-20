import { createServer } from 'node:net';
import { once } from 'node:events';

export async function startSmtpServer(t, { rejectRecipients = false } = {}) {
  const messages = [];
  const sockets = new Set();
  const waiters = [];
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.write('220 localhost test SMTP\r\n');
    let buffer = '';
    let message = null;
    socket.on('data', (chunk) => {
      buffer += chunk.toString();
      while (buffer.includes('\r\n')) {
        const end = buffer.indexOf('\r\n');
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (message !== null) {
          if (line === '.') {
            messages.push(message.join('\r\n'));
            waiters.splice(0).forEach((notify) => notify());
            message = null;
            socket.write('250 Message accepted\r\n');
          } else message.push(line.replace(/^\.\./, '.'));
        } else if (/^(EHLO|HELO)/.test(line)) socket.write('250-localhost\r\n250 8BITMIME\r\n');
        else if (line === 'DATA') { message = []; socket.write('354 Send message\r\n'); }
        else if (line === 'QUIT') { socket.end('221 Bye\r\n'); }
        else if (/^RCPT TO:/.test(line) && rejectRecipients) socket.write('550 Recipient rejected\r\n');
        else socket.write('250 OK\r\n');
      }
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    sockets.forEach((socket) => socket.destroy());
    await new Promise((resolve) => server.close(resolve));
  });
  return {
    port: server.address().port,
    messages,
    async message(index = 0) {
      if (!messages[index]) {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('No SMTP message received')), 4000);
          waiters.push(() => { clearTimeout(timer); resolve(); });
        });
      }
      return messages[index];
    },
  };
}

export function messageText(message) {
  const separator = message.indexOf('\r\n\r\n');
  const headers = message.slice(0, separator);
  const body = message.slice(separator + 4);
  if (/Content-Transfer-Encoding: base64/i.test(headers)) return Buffer.from(body, 'base64').toString('utf8');
  if (/Content-Transfer-Encoding: quoted-printable/i.test(headers)) {
    return Buffer.from(body.replace(/=\r\n/g, '').replace(/=([\dA-F]{2})/gi,
      (_, hex) => String.fromCharCode(parseInt(hex, 16))), 'latin1').toString('utf8');
  }
  return body;
}
