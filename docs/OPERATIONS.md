# Эксплуатация сайта Балықшы

Инструкции для владельца и разработчика. Шаги, которые делает только владелец, помечены **[владелец]**.

## Админка Keystatic

Админка — это страница `/keystatic`. В ней владелец проверяет записи о запретах и публикует статьи.

### Что где лежит

| Раздел админки | Файлы в проекте | Что здесь делают |
|---|---|---|
| Запреты | `src/data/bans/<область>-<год>.yaml` | Сверяют периоды с источниками (ссылка «Открыть» у каждого источника) и ставят «Проверено владельцем: Да» |
| Статьи RU, Статьи KZ | `src/content/articles/ru/*.mdoc`, `src/content/articles/kk/*.mdoc` | Читают, правят, переводят «Статус публикации» в «Опубликовано» |
| Города | `src/data/cities/*.yaml` | Описания рыбалки и список водоёмов рядом |
| Водоёмы | `src/data/waterbodies.yaml` | Названия водоёмов. Новый водоём добавляет разработчик |
| Области | `src/data/regions/*.yaml` | Названия областей. Обычно менять не нужно |

Поля с пометкой «Техническое поле — не менять без необходимости» нужны сайту (адреса страниц, координаты для прогноза, коды).
Если такое поле изменить по ошибке, может сломаться адрес страницы или прогноз.

Каждое сохранение в админке — это изменение файла в репозитории. После него сайт пересобирается, и через несколько минут правка видна на сайте.

### Что меняется в файле при сохранении

Админка записывает файл целиком заново. Данные остаются те же, но меняется оформление:

- исчезают комментарии (строки, начинающиеся с `#`);
- длинные строки переносятся на несколько строк;
- в статьях таблицы записываются в виде `{% table %}`, а нумерованные списки — как `1.` у каждого пункта.

На сайте всё выглядит так же. Если статья без источников, админка запишет `sources: []`, это тоже нормально.

### Как работает на компьютере разработчика

`npm run dev`, затем открыть <http://127.0.0.1:4321/keystatic>.
В этом режиме админка правит файлы прямо в папке проекта, без входа через GitHub. Потом изменения коммитят как обычно.

### Как работает на сайте (режим GitHub)

На `https://balyqshy.com/keystatic` админка открывает кнопку «Log in with GitHub».
Войти и сохранять может только тот, у кого есть доступ на запись в репозиторий.
Сохранение создаёт коммит в репозитории, после него запускается сборка и деплой.

Страница `/keystatic` и адреса `/api/keystatic/…` работают в Cloudflare Worker. Все остальные страницы сайта — готовые HTML-файлы.

### Настройки и секреты

Ни один из этих секретов **никогда не кладётся в репозиторий** (ни в код, ни в файлы `.env` или `.dev.vars` — они в `.gitignore`).

| Имя | Что это | Секрет? | Куда положить |
|---|---|---|---|
| `PUBLIC_KEYSTATIC_REPO` | Репозиторий в виде `владелец/balyqshy`, например `ivan-ivanov/balyqshy` | Нет | GitHub → репозиторий → Settings → Secrets and variables → Actions → вкладка **Variables**. Нужен **при сборке**: процесс сборки передаёт его в `npm run build` |
| `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` | Короткое имя GitHub App из её адреса `github.com/apps/<имя>` | Нет | Там же, во вкладке **Variables**. Нужен **при сборке** |
| `KEYSTATIC_GITHUB_CLIENT_ID` | Client ID приложения GitHub App | Да | Секрет Cloudflare Worker (см. ниже) |
| `KEYSTATIC_GITHUB_CLIENT_SECRET` | Client secret приложения GitHub App | Да | Секрет Cloudflare Worker |
| `KEYSTATIC_SECRET` | Случайная строка не короче 32 символов, ею шифруется вход в админку | Да | Секрет Cloudflare Worker |

Как положить секрет в Cloudflare Worker (любой из двух способов):

- в панели Cloudflare: Workers & Pages → `balyqshy` → Settings → Variables and Secrets → Add → тип **Secret**;
- или из командной строки разработчика: `npx wrangler secret put KEYSTATIC_SECRET` (wrangler спросит значение).

Если деплой из GitHub Actions будет сам записывать секреты в Worker, их значения хранятся в GitHub → Settings → Secrets and variables → Actions → вкладка **Secrets** (не Variables), а workflow передаёт их в `wrangler secret put`. Это настраивается вместе с деплоем.

Если `PUBLIC_KEYSTATIC_REPO` не задан при сборке, сайт собирается, но админка на сайте не сможет открыть репозиторий.

### Шаги владельца

1. **[владелец]** Создать репозиторий `balyqshy` на GitHub и включить двухфакторную защиту аккаунта (Settings → Password and authentication).
2. **[владелец]** Создать GitHub App для админки: GitHub → Settings → Developer settings → GitHub Apps → New GitHub App.
   - GitHub App name: например `Balyqshy Keystatic`.
   - Homepage URL: `https://balyqshy.com/keystatic`.
   - Callback URL: `https://balyqshy.com/api/keystatic/github/oauth/callback`. Для проверки на компьютере разработчика можно добавить второй: `http://127.0.0.1:4321/api/keystatic/github/oauth/callback`.
   - Отметить «Request user authorization (OAuth) during installation».
   - Webhook: снять галочку «Active».
   - Repository permissions: Contents — **Read and write**, Metadata — **Read-only**, Pull requests — **Read-only**.
   - Where can this GitHub App be installed: **Only on this account**.
   - После создания: скопировать Client ID, нажать «Generate a new client secret» и скопировать секрет. Имя из адреса страницы приложения (`github.com/apps/<имя>`) — это `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG`.
   - Нажать «Install App» и установить приложение только на репозиторий `balyqshy`.
3. **[владелец]** Придумать `KEYSTATIC_SECRET`: например, выполнить `openssl rand -hex 32` или сгенерировать пароль из 40+ символов в менеджере паролей.
4. **[владелец]** Положить три секрета в Cloudflare Worker и две переменные в GitHub (таблица выше). Значения секретов никому не пересылать в чатах и письмах.
5. После следующего деплоя открыть `https://balyqshy.com/keystatic`, нажать «Log in with GitHub» и проверить, что видны разделы «Запреты» и «Статьи».

### Запасной вариант: Keystatic Cloud

Если админка в Cloudflare Worker перестанет работать, Keystatic умеет хранить вход через свой сервис Keystatic Cloud (`storage: { kind: 'cloud' }` в `keystatic.config.ts`, плюс проект на keystatic.cloud).
Сейчас он не нужен: при проверке 06.12.2026 маршруты админки запускались в среде Cloudflare Workers (локально, через `astro preview`) и доходили до входа через GitHub.
