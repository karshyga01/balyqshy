// Markdoc tags the admin's article editor knows (keystatic.config.ts → fields.markdoc `components`).
//
// The editor rewrites the whole body on save; a tag it does not know cannot be kept. Every tag of
// markdoc.config.mjs is therefore declared here with the same attributes in the same order
// (tests/unit/article-figure.test.ts compares them and checks every article against this schema).
//
// No JSX here (see src/keystatic/fields.ts): the preview uses createElement.
import { fields } from '@keystatic/core';
import { block } from '@keystatic/core/content-components';
import { createElement as h } from 'react';
import { FIGURE_MAX_SIDE, FIGURE_SRC_RE } from '../lib/articles/figure';

const side = (label: string) =>
  fields.integer({
    label,
    description: 'Число без кавычек, как в viewBox рисунка. Нужно, чтобы страница не прыгала при загрузке.',
    validation: { isRequired: true, min: 1, max: FIGURE_MAX_SIDE },
  });

/** {% figure src alt width height caption /%}: a drawing from public/images/<article-slug>/. */
export const figure = block({
  label: 'Рисунок',
  description: 'Схема или рисунок из папки public/images/<адрес статьи>/ (файл кладёт разработчик).',
  schema: {
    src: fields.text({
      label: 'Файл',
      description: 'Путь вида /images/uzly/klinch.svg',
      validation: {
        isRequired: true,
        pattern: { regex: FIGURE_SRC_RE, message: 'Путь вида /images/<адрес-статьи>/<имя>.svg, латиницей через дефис' },
      },
    }),
    alt: fields.text({
      label: 'Описание рисунка',
      description: 'Что на рисунке — для незрячих читателей и поисковиков.',
      validation: { isRequired: true },
    }),
    width: side('Ширина, px'),
    height: side('Высота, px'),
    caption: fields.text({ label: 'Подпись под рисунком (необязательно)' }),
  },
  ContentView: ({ value }) =>
    h(
      'figure',
      { style: { margin: 0 } },
      value.src
        ? h('img', {
            src: value.src,
            alt: value.alt,
            style: { display: 'block', maxWidth: '100%', maxHeight: 320, padding: 8, background: '#fbf7ef', borderRadius: 8 },
          })
        : null,
      h('figcaption', { style: { marginTop: 6, fontSize: 13 } }, value.caption || value.alt || value.src),
    ),
});

/** All tags of article bodies, keyed by Markdoc tag name. */
export const ARTICLE_COMPONENTS = { figure };

/** Editor options of the article body: Markdown features the guides use, no images or code blocks. */
export const ARTICLE_EDITOR_OPTIONS = { heading: [2, 3, 4], image: false, codeBlock: false } as const;
