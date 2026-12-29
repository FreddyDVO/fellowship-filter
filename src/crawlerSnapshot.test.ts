import { expect, it } from 'vitest';
import { renderSnapshot } from '../scripts/crawler-snapshot';

const item = { name: 'A & B <Award>', sponsor: 'S', summary: '</script>', url: 'https://example.org/?a=1&b="2"' };

it('escapes stored text and links each fellowship', () => {
  const { body } = renderSnapshot([item]);
  expect(body).toContain('<a href="https://example.org/?a=1&amp;b=&quot;2&quot;">A &amp; B &lt;Award&gt;</a>');
  expect(body).not.toContain('</script>');
});

it('does not link anything but http(s)', () => {
  expect(renderSnapshot([{ ...item, url: 'javascript:alert(1)' }]).body).not.toContain('javascript:');
});

it('writes valid structured data', () => {
  expect(JSON.parse(renderSnapshot([item]).jsonLd)['@type']).toBe('WebApplication');
});
