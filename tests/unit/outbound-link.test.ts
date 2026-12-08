import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, test } from 'vitest';
import OutboundLink from '../../src/components/OutboundLink.astro';

async function render(props: Record<string, unknown>, text = 'Ссылка'): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(OutboundLink, { props, slots: { default: text } });
}

describe('OutboundLink', () => {
  test('sponsored: rel="sponsored nofollow noopener", new tab', async () => {
    const html = await render({ href: 'https://shop.example/item', kind: 'sponsored' });
    expect(html).toContain('href="https://shop.example/item"');
    expect(html).toContain('rel="sponsored nofollow noopener"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('Ссылка');
  });

  test('store: rel="nofollow noopener" (unpaid store link), new tab', async () => {
    const html = await render({ href: 'https://shop.example/item', kind: 'store' });
    expect(html).toContain('rel="nofollow noopener"');
    expect(html).toContain('target="_blank"');
    expect(html).not.toContain('sponsored');
  });

  test('external: rel="noopener", new tab', async () => {
    const html = await render({ href: 'https://api.met.no/', kind: 'external' });
    expect(html).toContain('rel="noopener"');
    expect(html).toContain('target="_blank"');
    expect(html).not.toContain('sponsored');
    expect(html).not.toContain('nofollow');
  });

  test('passes through class', async () => {
    const html = await render({ href: 'https://api.met.no/', kind: 'external', class: 'foo' });
    expect(html).toMatch(/class="[^"]*\bfoo\b/);
  });
});
