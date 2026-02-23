import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSafeUrl, isPrivateIp } from '../src/security/ssrf.js';

test('isPrivateIp detects private and public ranges', () => {
  assert.equal(isPrivateIp('10.1.2.3'), true);
  assert.equal(isPrivateIp('192.168.1.2'), true);
  assert.equal(isPrivateIp('172.20.5.8'), true);
  assert.equal(isPrivateIp('127.0.0.1'), true);
  assert.equal(isPrivateIp('8.8.8.8'), false);
});

test('assertSafeUrl blocks non allowlisted host', async () => {
  const result = await assertSafeUrl('https://evil.example/vast', ['good.example']);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'host_not_allowlisted');
});

test('assertSafeUrl blocks private resolved IPs', async () => {
  const fakeResolve = async () => [{ address: '10.0.0.5' }];
  const result = await assertSafeUrl('https://good.example/vast', ['good.example'], fakeResolve);
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'private_ip_blocked');
});

test('assertSafeUrl allows allowlisted host with public DNS records', async () => {
  const fakeResolve = async () => [{ address: '93.184.216.34' }];
  const result = await assertSafeUrl('https://good.example/vast', ['good.example'], fakeResolve);
  assert.equal(result.ok, true);
});
