import { component, defineMarkdocConfig, nodes } from '@astrojs/markdoc/config';
import { FIGURE_SRC_RE, figureProblems } from './src/lib/articles/figure.ts';

// Article bodies render straight into ArticleLayout's <article> (no second <article> wrapper).
// Articles use standard Markdown (headings, lists, tables, links) plus the tags below. A tag here must
// also be known to the admin's editor (ARTICLE_COMPONENTS in src/keystatic/components.ts), or opening
// and saving the article in /keystatic would lose it; tests/unit/article-figure.test.ts checks both.
export default defineMarkdocConfig({
  nodes: {
    document: { ...nodes.document, render: null },
  },
  tags: {
    // A drawing from public/images/<article-slug>/, see src/lib/articles/figure.ts.
    figure: {
      render: component('./src/components/articles/Figure.astro'),
      selfClosing: true,
      attributes: {
        src: { type: String, required: true, matches: FIGURE_SRC_RE },
        alt: { type: String, required: true },
        width: { type: Number, required: true },
        height: { type: Number, required: true },
        caption: { type: String },
      },
      validate(node) {
        return figureProblems(node.attributes).map((message) => ({ id: 'figure-invalid', level: 'error', message }));
      },
    },
  },
});
