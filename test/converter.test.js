const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'Route64转Clash工具_离线版.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const config = `[Interface]
PrivateKey = placeholder=
Address = 2001:db8::2/64
[Peer]
PublicKey = example=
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
  assert.match(yaml, /private-key: "placeholder="/);
  assert.match(yaml, /public-key: "example="/);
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
  const yaml = convert('私钥=x\n地址=192.0.2.2\n公钥=y\n端点=192.0.2.1:1\n预共享密钥=z');
  assert.match(yaml, /pre-shared-key: "z"/);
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
