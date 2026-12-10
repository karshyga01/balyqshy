import { component, defineMarkdocConfig, nodes } from '@astrojs/markdoc/config';
import { FIGURE_SRC_RE, figureProblems } from './src/lib/articles/figure.ts';
import { VIDEO_ID_RE, videoCountProblem, videoProblems } from './src/lib/articles/video.ts';

// Article bodies render straight into ArticleLayout's <article> (no second <article> wrapper).
// Articles use standard Markdown (headings, lists, tables, links) plus the tags below. A tag here must
// also be known to the admin's editor (ARTICLE_COMPONENTS in src/keystatic/components.ts), or opening
// and saving the article in /keystatic would lose it; tests/unit/article-figure.test.ts and
// tests/unit/article-video.test.ts check both.
export default defineMarkdocConfig({
  nodes: {
    document: {
      ...nodes.document,
      render: null,
      // At most MAX_VIDEOS_PER_ARTICLE {% video %} cards per article (src/lib/articles/video.ts).
      validate(node) {
        let count = 0;
        for (const child of node.walk()) if (child.type === 'tag' && child.tag === 'video') count += 1;
        const message = videoCountProblem(count);
        return message ? [{ id: 'video-too-many', level: 'error', message }] : [];
      },
    },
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
    // A YouTube video as a card without a player, see src/lib/articles/video.ts.
    video: {
      render: component('./src/components/articles/Video.astro'),
      selfClosing: true,
      attributes: {
        id: { type: String, required: true, matches: VIDEO_ID_RE },
        title: { type: String, required: true },
        author: { type: String, required: true },
      },
      validate(node) {
        return videoProblems(node.attributes).map((message) => ({ id: 'video-invalid', level: 'error', message }));
      },
    },
  },
});
