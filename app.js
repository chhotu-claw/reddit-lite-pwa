const app = document.getElementById('app');
const refreshBtn = document.getElementById('refreshBtn');
const tabs = document.querySelectorAll('.nav-btn');

const state = {
  feed: [],
  after: null,
  loading: false,
  currentTab: 'home',
};

const decode = (s = '') => {
  const textarea = document.createElement('textarea');
  textarea.innerHTML = s;
  return textarea.value;
};

const toK = (n = 0) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

const thumbFor = (post) => {
  const t = post.thumbnail;
  if (t && t.startsWith('http')) return t;
  const p = post.preview?.images?.[0]?.source?.url;
  return p ? decode(p) : './icons/icon.svg';
};

function setLoading() {
  app.innerHTML = `<div class="state">Loading…</div>`;
}

function renderCards(posts) {
  if (!posts.length) {
    app.innerHTML = `<div class="state">No posts found.</div>`;
    return;
  }

  app.innerHTML = posts
    .map(({ data: p }) => {
      const thumb = thumbFor(p);
      return `
      <article class="card">
        <a class="card-content" href="#post/${p.subreddit}/${p.id}">
          <img class="thumb" src="${thumb}" alt="" loading="lazy" />
          <div class="meta">
            <h2 class="title">${decode(p.title)}</h2>
            <p class="subline">r/${p.subreddit} • u/${p.author}</p>
            <div class="stats">
              <span class="vote">▲ ${toK(p.ups)}</span>
              <span>💬 ${toK(p.num_comments)}</span>
            </div>
          </div>
        </a>
      </article>`;
    })
    .join('');
}

async function fetchPopular() {
  state.loading = true;
  setLoading();
  try {
    const url = 'https://www.reddit.com/r/popular/.json?raw_json=1&limit=25';
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const json = await res.json();
    state.feed = json.data.children || [];
    state.after = json.data.after;
    renderCards(state.feed);
  } catch (err) {
    app.innerHTML = `<div class="state">Failed to load feed. ${err.message}</div>`;
  } finally {
    state.loading = false;
  }
}

function plainTextFromHtml(html = '') {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || div.innerText || '';
}

function renderComments(comments = [], depth = 0) {
  if (!comments.length || depth > 2) return '';
  return comments
    .filter((c) => c.kind === 't1' && c.data?.body_html)
    .map((c) => {
      const d = c.data;
      return `
      <div class="comment" style="margin-left:${depth * 10}px">
        <p class="author">u/${d.author} • ${toK(d.ups)}▲</p>
        <p>${decode(plainTextFromHtml(d.body_html))}</p>
        ${renderComments(d.replies?.data?.children || [], depth + 1)}
      </div>`;
    })
    .join('');
}

async function fetchPostDetail(subreddit, postId) {
  setLoading();
  try {
    const url = `https://www.reddit.com/r/${subreddit}/comments/${postId}/.json?raw_json=1&limit=20`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const json = await res.json();
    const post = json?.[0]?.data?.children?.[0]?.data;
    const comments = json?.[1]?.data?.children || [];

    if (!post) throw new Error('Post not found');

    const img = post.preview?.images?.[0]?.source?.url;
    const media = img ? `<img class="post-inline-img" src="${decode(img)}" alt=""/>` : '';

    app.innerHTML = `
      <article class="post-detail">
        <h2>${decode(post.title)}</h2>
        <p class="subline">r/${post.subreddit} • u/${post.author}</p>
        <div class="stats">
          <span class="vote">▲ ${toK(post.ups)}</span>
          <span>💬 ${toK(post.num_comments)}</span>
        </div>
        ${media}
        <section class="comments">
          <h3>Comments</h3>
          ${renderComments(comments)}
        </section>
      </article>
    `;
  } catch (err) {
    app.innerHTML = `<div class="state">Could not load post: ${err.message}</div>`;
  }
}

function renderPlaceholder(tab) {
  const info = {
    inbox: 'Inbox requires OAuth in real Reddit clients.',
    profile: 'Profile requires sign-in. Anonymous mode enabled.',
  };
  app.innerHTML = `<div class="state">${info[tab] || 'Popular feed'}</div>`;
}

function setActiveTab(tab) {
  tabs.forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
  state.currentTab = tab;
}

function route() {
  const hash = location.hash || '#home';
  if (hash.startsWith('#post/')) {
    const [, , subreddit, postId] = hash.split('/');
    setActiveTab('popular');
    fetchPostDetail(subreddit, postId);
    return;
  }

  const tab = hash.replace('#', '');
  setActiveTab(tab);

  if (tab === 'home' || tab === 'popular') fetchPopular();
  else renderPlaceholder(tab);
}

refreshBtn.addEventListener('click', () => {
  if (location.hash.startsWith('#post/')) route();
  else fetchPopular();
});

tabs.forEach((t) => {
  t.addEventListener('click', () => {
    location.hash = `#${t.dataset.tab}`;
  });
});

window.addEventListener('hashchange', route);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

route();
