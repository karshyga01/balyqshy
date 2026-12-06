import { defineMarkdocConfig, nodes } from '@astrojs/markdoc/config';

// Article bodies render straight into ArticleLayout's <article> (no second <article> wrapper).
// Articles use only standard Markdown (headings, lists, tables, links); add custom tags here when needed.
export default defineMarkdocConfig({
  nodes: {
    document: { ...nodes.document, render: null },
  },
});
