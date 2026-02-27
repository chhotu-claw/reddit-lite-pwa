const view = document.getElementById('view');
const refreshBtn = document.getElementById('refreshBtn');
const tabs = document.querySelectorAll('.tab');

const state = { feed: [] };

const decode = (s = '') => {
  const t = document.createElement('textarea');
  t.innerHTML = s;
  return t.value;
};

const toK = (n = 0) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n}`);

const thumbnailFor = (p) => {
  if (p.thumbnail?.startsWith('http')) return p.thumbnail;
  const img = p.preview?.images?.[0]?.source?.url;
  return img ? decode(img) : './icons/icon.svg';
};

function setActiveTab(tab) {
  tabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
}

function setLoading() {
  view.innerHTML = '<div class="state">Loading…</div>';
}

function renderFeed(posts) {
  if (!posts.length) {
    view.innerHTML = '<div class="state">No posts found.</div>';
    return;
  }

  view.innerHTML = posts
    .map(({ data: p }) => {
      const img = p.preview?.images?.[0]?.source?.url;
      return `
      <article class="card post-card" data-subreddit="${p.subreddit}" data-id="${p.id}">
        <img class="thumb" src="${thumbnailFor(p)}" alt="" loading="lazy" />
        <div class="post-content">
          <h2 class="title">${decode(p.title)}</h2>
          <p class="meta">r/${p.subreddit} • u/${p.author}</p>
          ${img ? `<img class="inline-image" src="${decode(img)}" alt="" loading="lazy" />` : ''}
          <div class="stats">▲ ${toK(p.ups)} • 💬 ${toK(p.num_comments)}</div>
        </div>
      </article>`;
    })
    .join('');
}

async function fetchFeed() {
  setLoading();
  try {
    const res = await fetch('https://www.reddit.com/r/popular/.json?raw_json=1&limit=25');
    const json = await res.json();
    state.feed = json?.data?.children || [];
    renderFeed(state.feed);
  } catch (e) {
    view.innerHTML = `<div class="state">Failed to load feed: ${e.message}</div>`;
  }
}

function textFromHtml(html = '') {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || '';
}

function renderCommentTree(nodes = [], depth = 0) {
  return nodes
    .filter((n) => n.kind === 't1' && n.data?.body_html)
    .map((n) => {
      const c = n.data;
      return `
      <article class="card comment" style="margin-left:${Math.min(depth * 10, 24)}px">
        <div class="author">u/${c.author} • ▲ ${toK(c.ups)}</div>
        <div class="body">${decode(textFromHtml(c.body_html))}</div>
        ${renderCommentTree(c.replies?.data?.children || [], depth + 1)}
      </article>`;
    })
    .join('');
}

async function fetchPost(subreddit, postId) {
  setLoading();
  try {
    const res = await fetch(`https://www.reddit.com/r/${subreddit}/comments/${postId}/.json?raw_json=1&limit=30`);
    const json = await res.json();
    const post = json?.[0]?.data?.children?.[0]?.data;
    const comments = json?.[1]?.data?.children || [];
    if (!post) throw new Error('Post not found');

    const inline = post.preview?.images?.[0]?.source?.url;
    view.innerHTML = `
      <section class="detail-header">
        <button class="back-btn" id="backBtn">← Back</button>
      </section>
      <article class="card" style="padding:0.8rem">
        <h2 class="title">${decode(post.title)}</h2>
        <p class="meta">r/${post.subreddit} • u/${post.author}</p>
        ${inline ? `<img class="inline-image" src="${decode(inline)}" alt="" />` : ''}
        <div class="stats">▲ ${toK(post.ups)} • 💬 ${toK(post.num_comments)}</div>
      </article>
      <section><h3>Comments</h3>${renderCommentTree(comments)}</section>
    `;

    document.getElementById('backBtn')?.addEventListener('click', () => {
      location.hash = '#popular';
    });
  } catch (e) {
    view.innerHTML = `<div class="state">Could not load post: ${e.message}</div>`;
  }
}

function renderPlaceholder(tab) {
  const m = {
    inbox: 'Inbox is disabled in anonymous mode.',
    profile: 'Profile requires login. Anonymous mode active.',
  };
  view.innerHTML = `<div class="state">${m[tab] || 'Popular feed'}</div>`;
}

function route() {
  const hash = location.hash || '#home';
  if (hash.startsWith('#post/')) {
    const [, , subreddit, postId] = hash.split('/');
    setActiveTab('popular');
    fetchPost(subreddit, postId);
    return;
  }

  const tab = hash.replace('#', '');
  setActiveTab(tab);
  if (tab === 'home' || tab === 'popular') fetchFeed();
  else renderPlaceholder(tab);
}

view.addEventListener('click', (e) => {
  const card = e.target.closest('.post-card');
  if (!card) return;
  location.hash = `#post/${card.dataset.subreddit}/${card.dataset.id}`;
});

refreshBtn.addEventListener('click', route);

tabs.forEach((t) => t.addEventListener('click', () => (location.hash = `#${t.dataset.tab}`)));
window.addEventListener('hashchange', route);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

route();
