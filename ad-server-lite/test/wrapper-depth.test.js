import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveVastWaterfall } from '../src/demand/fetcher.js';

const WRAPPER_XML = (nextUrl) => `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0"><Ad><Wrapper><VASTAdTagURI>${nextUrl}</VASTAdTagURI></Wrapper></Ad></VAST>`;

const INLINE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0"><Ad><InLine><Creatives><Creative><Linear><MediaFiles><MediaFile delivery="progressive" type="video/mp4">https://cdn.example/video.mp4</MediaFile></MediaFiles></Linear></Creative></Creatives></InLine></Ad></VAST>`;

test('wrapper resolution succeeds within depth limit', async () => {
  const responses = new Map([
    ['https://93.184.216.34/w1', WRAPPER_XML('https://93.184.216.34/w2')],
    ['https://93.184.216.34/w2', INLINE_XML],
  ]);

  const result = await resolveVastWaterfall({
    initialUrl: 'https://93.184.216.34/w1',
    wrapperDepthMax: 2,
    deadlineAt: Date.now() + 500,
    fetchXml: async (url) => responses.get(url),
    allowedHosts: ['93.184.216.34'],
    errors: [],
  });

  assert.equal(result.ok, true);
  assert.match(result.xml, /<InLine>/);
});

test('wrapper resolution fails when depth exceeds limit', async () => {
  const responses = new Map([
    ['https://93.184.216.34/w1', WRAPPER_XML('https://93.184.216.34/w2')],
    ['https://93.184.216.34/w2', WRAPPER_XML('https://93.184.216.34/w3')],
    ['https://93.184.216.34/w3', INLINE_XML],
  ]);

  const errors = [];
  const result = await resolveVastWaterfall({
    initialUrl: 'https://93.184.216.34/w1',
    wrapperDepthMax: 1,
    deadlineAt: Date.now() + 500,
    fetchXml: async (url) => responses.get(url),
    allowedHosts: ['93.184.216.34'],
    errors,
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'wrapper_depth_exceeded');
  assert.ok(errors.includes('wrapper_depth_exceeded'));
});
