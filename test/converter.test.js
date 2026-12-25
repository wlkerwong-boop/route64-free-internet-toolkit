const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'Route64转Clash工具_离线版.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
// Deterministic dummy bytes for format checks only.
const privateKey = Buffer.alloc(32, 1).toString('base64');
const publicKey = Buffer.alloc(32, 2).toString('base64');
const sharedKey = Buffer.alloc(32, 255).toString('base64');
const config = `[Interface]
PrivateKey = ${privateKey}
Address = 2001:db8::2/64
[Peer]
PublicKey = ${publicKey}
Endpoint = demo.invalid:51820`;

function page() {
  const conf = { value: config };
  const out = { value: '' };
  const alerts = [];
  const downloads = [];
  const document = {
    getElementById: id => ({ conf, out })[id],
    createElement: () => ({
      click() { downloads.push({ name: this.download, blob: this.href }); }
    })
  };
  class MockURL extends URL {
    static createObjectURL(blob) { return blob; }
    static revokeObjectURL() {}
  }
  const context = vm.createContext({
    document, URL: MockURL, Blob,
    alert: message => alerts.push(message),
    setTimeout: callback => callback()
  });
  vm.runInContext(script, context);
  return { context, conf, out, alerts, downloads };
}

function convert(input) {
  const { context } = page();
  return context.buildYaml(context.parseConf(input));
}

test('IPv6-only defaults, key padding and fixed group', () => {
  const yaml = convert(config);
  assert.match(yaml, /ipv6: "2001:db8::2"/);
  assert.doesNotMatch(yaml, /^    ip:/m);
  assert.ok(yaml.includes(`private-key: "${privateKey}"`));
  assert.ok(yaml.includes(`public-key: "${publicKey}"`));
  assert.match(yaml, /mtu: 1280/);
  assert.match(yaml, /persistent-keepalive: 25/);
  assert.match(yaml, /"2a00:1098:2b::1"/);
  assert.match(yaml, /"2001:67c:2960::64"/);
  assert.match(yaml, /MATCH,免费备用/);
});

test('repeated dual-stack fields, comments, CRLF and bracketed IPv6', () => {
  const input = config.replace('[Peer]', `Address = 192.0.2.2/24
DNS = 192.0.2.53
DNS = 2001:db8::53 # example
MTU = 1400
[Peer]`).replace('demo.invalid:51820', '[2001:db8::1]:080 # comment');
  const yaml = convert((input + '\nPersistentKeepalive = off\nping example.invalid').replaceAll('\n', '\r\n'));
  assert.match(yaml, /server: "2001:db8::1"\n    port: 80\n/);
  assert.match(yaml, /ip: 192\.0\.2\.2/);
  assert.match(yaml, /ipv6: "2001:db8::2"/);
  assert.match(yaml, /IP-CIDR,192\.0\.2\.53\/32,免费备用/);
  assert.match(yaml, /IP-CIDR6,2001:db8::53\/128,免费备用/);
  assert.equal(yaml.match(/"2001:db8::53"/g).length, 2);
  assert.match(yaml, /mtu: 1400/);
  assert.match(yaml, /persistent-keepalive: 0/);
});

test('Chinese aliases, IPv4 and optional preshared field', () => {
  const yaml = convert(`私钥=${privateKey}
地址=192.0.2.2
DNS=192.0.2.53
公钥=${publicKey}
端点=192.0.2.1:1
预共享密钥=${sharedKey}`);
  assert.ok(yaml.includes(`pre-shared-key: "${sharedKey}"`));
  assert.match(yaml, /server: "192.0.2.1"/);
});

for (const endpoint of ['demo.invalid:0', 'demo.invalid:65536', 'demo.invalid',
  '2001:db8::1:80', '[::gg]:1', '[::1:80', '999.0.0.1:80', 'bad name:1']) {
  test('reject endpoint ' + endpoint, () => {
    assert.throws(() => convert(config.replace('demo.invalid:51820', endpoint)), /Endpoint/);
  });
}

for (const field of ['PrivateKey', 'PublicKey', 'Address', 'Endpoint']) {
  test('require ' + field, () => {
    assert.throws(() => convert(config.replace(field, 'omitted')), new RegExp(field));
  });
}

for (const [line, error] of [
  ['[Peer] # second', /Peer/], ['[同行]', /Peer/], ['PublicKey=x', /PublicKey/],
  ['Address=2001:db8::3', /Address/], ['Address=192.0.2.3/33', /Address/],
  ['Address=:::/64', /Address/], ['DNS=example.invalid', /DNS/],
  ['MTU=abc', /MTU/], ['PersistentKeepalive=-1', /PersistentKeepalive/]
]) {
  test('reject ' + line, () => {
    assert.throws(() => convert(config + '\n' + line), error);
  });
}

test('download current output only, clear on edit and on failed regeneration', async () => {
  const { context, conf, out, alerts, downloads } = page();
  context.gen();
  context.dl();
  assert.equal(downloads[0].name, 'route64.yaml');
  assert.equal(await downloads[0].blob.text(), convert(config));
  vm.runInContext(html.match(/oninput="([^"]+)"/)[1], context);
  assert.equal(out.value, '');
  context.dl();
  context.gen();
  conf.value = '';
  context.gen();
  assert.equal(out.value, '');
  context.dl();
  assert.equal(alerts.length, 3);
  assert.equal(downloads.length, 1);
});

test('accept CR line endings, maximum port and a 253-character host', () => {
  const host = 'a'.repeat(63) + ('.' + 'b'.repeat(62)).repeat(3) + 'c';
  const input = config.replace('demo.invalid:51820', host + ':65535').replaceAll('\n', '\r');
  assert.match(convert(input), /port: 65535/);
  assert.throws(() => convert(input.replace(host, 'x' + host)), /Endpoint/);
});

test('reject invalid key encoding without echoing the supplied value', () => {
  for (const value of ['short', 'A'.repeat(42) + 'B=', '!'.repeat(43) + '=', 'A'.repeat(44)]) {
    assert.throws(() => convert(config.replace(privateKey, value)),
      error => error.message.includes('PrivateKey') && !error.message.includes(value));
  }
  assert.throws(() => convert(config.replace(publicKey, 'short')), /PublicKey/);
  assert.throws(() => convert(config + '\nPresharedKey=short'), /PresharedKey/);
});

test('require a DNS server in a configured address family', () => {
  const ipv4 = config.replace('2001:db8::2/64', '192.0.2.2/24');
  assert.throws(() => convert(ipv4), /IPv4 DNS/);
  assert.throws(() => convert(ipv4 + '\nDNS=2001:db8::53'), /DNS/);
  assert.throws(() => convert(config + '\nDNS=192.0.2.53'), /DNS/);
  assert.match(convert(ipv4 + '\nDNS=192.0.2.53\nMTU=68'), /mtu: 68/);
  assert.throws(() => convert(ipv4 + '\nDNS=192.0.2.53\nMTU=67'), /MTU/);
});

for (const [line, field] of [
  ['DNS=', 'DNS'], ['DNS=2001:db8::53,', 'DNS'], ['Address=,192.0.2.1', 'Address'],
  ['MTU=1279', 'MTU'], ['MTU=', 'MTU'], ['PersistentKeepalive=', 'PersistentKeepalive'],
  ['PresharedKey=', 'PresharedKey'], ['[对等方]', 'Peer']
]) {
  test('reject incomplete or incompatible ' + line, () => {
    assert.throws(() => convert(config + '\n' + line), new RegExp(field));
  });
}
