/**
 * PTG Page Generator
 * Creates every HTML stub from the sitemap in one run.
 * Run: node _gen-pages.js
 */
const fs   = require('fs');
const path = require('path');

// ── SHARED NAV HTML ─────────────────────────────────────
const NAV = `<nav id="ptg-nav">
  <a href="/index.html" class="ptg-logo">PTG</a>
  <div class="ptg-nav-links">
    <a href="/index.html"          class="ptg-nav-link">Home</a>
    <a href="/ourstory.html"       class="ptg-nav-link">Our Story</a>
    <a href="/events/index.html"   class="ptg-nav-link">Events</a>
    <a href="/programs/index.html" class="ptg-nav-link">Programs</a>
    <a href="/surveys/gaming-survey.html" class="ptg-nav-link">Survey</a>
    <a href="/contact.html"        class="ptg-nav-link">Contact</a>
  </div>
  <a href="/members-login.html" class="ptg-nav-cta" id="ptg-login-btn">Sign In</a>
  <button onclick="ptgLogout()" class="ptg-nav-cta btn-red" id="ptg-logout-btn" style="display:none;border:none;cursor:pointer;">Sign Out</button>
</nav>`;

// ── SHARED FOOTER HTML ──────────────────────────────────
const FOOTER = `<footer id="ptg-footer">
  <div class="ptg-footer-grid">
    <div class="ptg-footer-col"><h4>PTG</h4>
      <p style="font-size:0.8rem;color:var(--ptg-text-dim);line-height:1.5;">Perfect Timing Gaming — community-first.</p>
      <p style="font-size:0.75rem;color:var(--ptg-text-muted);margin-top:6px;">Logged in as: <span id="ptg-footer-user" style="display:none;color:var(--ptg-gold);"></span></p>
    </div>
    <div class="ptg-footer-col"><h4>Public</h4>
      <a href="/index.html">Home</a><a href="/ourstory.html">Our Story</a>
      <a href="/rules.html">Rules</a><a href="/sponsors.html">Sponsors</a>
      <a href="/contact.html">Contact</a><a href="/sitemap.html">Site Map</a>
    </div>
    <div class="ptg-footer-col"><h4>Programs</h4>
      <a href="/programs/index.html">All Programs</a>
      <a href="/programs/youth.html">Youth</a>
      <a href="/programs/tournaments.html">Tournaments</a>
      <a href="/programs/learning.html">Learning</a>
      <a href="/programs/repair.html">Repair</a>
    </div>
    <div class="ptg-footer-col"><h4>Legal</h4>
      <a href="/privacy.html">Privacy</a>
      <a href="/terms.html">Terms</a>
      <a href="/accessibility.html">Accessibility</a>
    </div>
  </div>
  <div class="ptg-footer-bottom">&copy; 2026 Perfect Timing Gaming &mdash; <a href="mailto:changethewrld@outlook.com" style="color:var(--ptg-text-muted);">changethewrld@outlook.com</a></div>
</footer>`;

// ── HEAD TEMPLATE ───────────────────────────────────────
function head(title, extra = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Perfect Timing Gaming</title>
  <link rel="stylesheet" href="/assets/css/ptg-tokens.css">
  <script src="/assets/js/ptg-auth.js" defer><\/script>${extra}
</head>
<body>
${NAV}`;
}

// ── CLOSE TEMPLATE ──────────────────────────────────────
function close(extraScript = '') {
  return `${FOOTER}
${extraScript}
</body>
</html>`;
}

// ── STUB BODY BUILDER ───────────────────────────────────
function stub(title, tag, tagClass, desc, authCall = '', icon = '&#128196;') {
  return `
<div class="ptg-hero">
  <div class="ptg-hero-eyebrow"><span class="status-tag ${tagClass}">${tag}</span></div>
  <h1>${icon} ${title}</h1>
  <p>${desc}</p>
</div>
<div class="ptg-section">
  <div class="ptg-alert alert-info" style="max-width:680px;">
    <strong>This page is scaffolded and ready for content.</strong>
    Status: <code>${tag}</code> — Connect your Cloudflare Worker / KV / DO backend to activate full functionality.
  </div>
  <p style="color:var(--ptg-text-dim);font-size:0.9rem;max-width:680px;line-height:1.7;">
    ${desc} This page will load fast on mobile and PS5 browser. Fonts and color tokens are frozen from
    <code>/assets/css/ptg-tokens.css</code>. All navigation and auth logic comes from <code>/assets/js/ptg-auth.js</code>.
    No inline styles or overrides — keep it canonical.
  </p>
</div>
`;
}

// ── PAGE DEFINITIONS ────────────────────────────────────
// [outputPath, title, statusTag, tagClass, description, authCall, icon]
const PAGES = [
  // 0) ROOT
  ['rules.html',        'Rules',         'LOCKED • Public',          'tag-locked',   'Parent-facing community rules. Stable, frozen, always accurate.',           '', '&#128220;'],
  ['rulesforus.html',   'Rules For Us',  'LIVE',                     'tag-live',     'Member-facing rules in a kid-friendly, approachable tone.',                 '', '&#128516;'],
  ['sitemap.html',      'Site Map',      'LIVE',                     'tag-live',     'Full interactive site map — every page, every section, every status tag.',  '', '&#128506;'],
  ['sponsors.html',     'Sponsors',      'LIVE',                     'tag-live',     'Sponsor hub with facts, stats, and partnership opportunities.',              '', '&#127775;'],
  ['ourstory.html',     'Our Story',     'LIVE',                     'tag-live',     'PTG origin story and executive hub. Who built this and why.',                '', '&#128218;'],
  ['dzstory.html',      'Dr. Zoom Story','LIVE',                     'tag-live',     'The story of Dr. Zoom — the founder, the mission, and the vision.',          '', '&#128101;'],
  ['contact.html',      'Contact',       'LIVE',                     'tag-live',     'Contact form, socials, and basic intake for the PTG community.',             '', '&#128140;'],
  ['privacy.html',      'Privacy',       'LIVE',                     'tag-live',     'Privacy policy and data handling practices for PTG members.',                '', '&#128274;'],
  ['terms.html',        'Terms',         'LIVE',                     'tag-live',     'Terms of use for the PTG site, apps, games, and programs.',                  '', '&#128203;'],
  ['accessibility.html','Accessibility', 'LIVE',                     'tag-live',     'PS5 TV-mode and mobile accessibility notes for the PTG platform.',           '', '&#9855;'],

  // 1) AUTH
  ['members-login.html','Sign In',        'LIVE • Auth',             'tag-live',     'Member login with rules agreement checkbox and Cloudflare Turnstile.',       '', '&#128272;'],
  ['logout.html',       'Sign Out',       'LIVE • Auth',             'tag-live',     'Logout endpoint. Clears session and redirects to home.',                     '', '&#128275;'],

  // 2) MEMBER AREA
  ['members/index.html',    'Member Home',     'MEMBER-ONLY',  'tag-member', 'Member landing page after login. Shows quick links and current season info.',     'PTGAuth.requireLogin()', '&#128100;'],
  ['members/dashboard.html','Member Dashboard','MEMBER-ONLY',  'tag-member', 'Full member dashboard: rewards, paths, door progress, recent activity.',          'PTGAuth.requireLogin()', '&#128202;'],
  ['members/profile.html',  'My Profile',      'MEMBER-ONLY',  'tag-member', 'Basic member profile: username, role, join date, preferences.',                   'PTGAuth.requireLogin()', '&#128100;'],
  ['members/paths.html',    'PTG Paths',       'MEMBER-ONLY',  'tag-member', 'The 3 PTG member paths — choose your journey through the community.',              'PTGAuth.requireLogin()', '&#128739;'],
  ['members/rules.html',    'Rules',           'MEMBER-ONLY',  'tag-member', 'Shortcut to rulesforus.html — always available from the member area.',             'PTGAuth.requireLogin()', '&#128220;'],
  ['members/rewards.html',  'My Rewards',      'MEMBER-ONLY',  'tag-member', 'Keys earned, learning progress, and reward history from the Doors system.',        'PTGAuth.requireLogin()', '&#127917;'],

  // 3) ADMIN AREA
  ['admin/index.html',           'Admin Home',      'ADMIN-ONLY', 'tag-admin', 'Admin landing page. Links to all control panels.',                              'PTGAuth.requireAdmin()', '&#128736;'],
  ['admin/dashboard.html',       'Admin Dashboard', 'ADMIN-ONLY', 'tag-admin', 'Unified dashboard for admins and staff. Real-time stats and quick actions.',    'PTGAuth.requireAdmin()', '&#128202;'],
  ['admin/users.html',           'User Management', 'ADMIN-ONLY', 'tag-admin', 'View, edit, role-assign, and ban/unban member accounts.',                       'PTGAuth.requireAdmin()', '&#128101;'],
  ['admin/rules-agreements.html','Rules Agreements','ADMIN-ONLY', 'tag-admin', 'Log of who agreed to rules, when, and on which login.',                         'PTGAuth.requireAdmin()', '&#128221;'],
  ['admin/logs.html',            'System Logs',     'ADMIN-ONLY', 'tag-admin', 'Attempt logs, security events, and member activity logs.',                      'PTGAuth.requireAdmin()', '&#128196;'],
  ['admin/season-controls.html', 'Season Controls', 'ADMIN-ONLY', 'tag-admin', 'Configure season settings. Note: door resets are manual-only.',                 'PTGAuth.requireAdmin()', '&#127859;'],
  ['admin/reset-controls.html',  'Reset Controls',  'ADMIN-ONLY', 'tag-admin', 'Reset ONE user\'s door progress OR reset ALL doors for the season.',            'PTGAuth.requireAdmin()', '&#9851;'],
  ['admin/content-locks.html',   'Content Locks',   'ADMIN-ONLY', 'tag-admin', 'View and manage lock/freeze status for all canonical pages.',                   'PTGAuth.requireAdmin()', '&#128274;'],

  // 4) DOORS
  ['doors/index.html',                   'Doors Hub',          'MEMBER-ONLY', 'tag-member', '7-door challenge system. Complete locks to earn Keys and rewards.', 'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/tutorial.html',                'Tutorial Door',      'MEMBER-ONLY', 'tag-member', 'Learn how the Doors system works with this 1-lock practice door.',   'PTGAuth.requireLogin()', '&#128218;'],
  ['doors/door-1.html',                  'Door 1',             'MEMBER-ONLY', 'tag-member', 'Door 1 of 7. Complete the locks inside to earn your reward.',        'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/door-2.html',                  'Door 2',             'MEMBER-ONLY', 'tag-member', 'Door 2 of 7. Complete the locks inside to earn your reward.',        'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/door-3.html',                  'Door 3',             'MEMBER-ONLY', 'tag-member', 'Door 3 of 7. Complete the locks inside to earn your reward.',        'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/door-4.html',                  'Door 4',             'MEMBER-ONLY', 'tag-member', 'Door 4 of 7. Complete the locks inside to earn your reward.',        'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/door-5.html',                  'Door 5',             'MEMBER-ONLY', 'tag-member', 'Door 5 of 7. Complete the locks inside to earn your reward.',        'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/door-6.html',                  'Door 6',             'MEMBER-ONLY', 'tag-member', 'Door 6 of 7. Complete the locks inside to earn your reward.',        'PTGAuth.requireLogin()', '&#128682;'],
  ['doors/door-7.html',                  'Door 7 — Gold',      'MEMBER-ONLY', 'tag-member', 'The Gold Door. 15 locks. Highest reward in the system. Gold aura.',  'PTGAuth.requireLogin()', '&#11088;'],
  ['doors/locks/lock-styles.html',       'Lock Styles Gallery','MEMBER-ONLY', 'tag-member', 'Reference gallery of all 15 lock styles used across the 7 doors.',   'PTGAuth.requireLogin()', '&#128274;'],
  ['doors/rewards/reward-received.html', 'Reward Received',    'MEMBER-ONLY', 'tag-member', 'Confirmation page shown after a reward is successfully claimed.',     'PTGAuth.requireLogin()', '&#127942;'],
  ['doors/rewards/reward-history.html',  'Reward History',     'MEMBER-ONLY', 'tag-member', 'Full log of rewards earned — visible to member and parent/guardian.', 'PTGAuth.requireLogin()', '&#128203;'],

  // 5) QUIZZES + SURVEYS
  ['quiz/role-quiz.html',        'Role Quiz v2',       'STAGED',      'tag-staged',  'Role Quiz v2 with scoring, % distribution, and full results page.',       '', '&#129526;'],
  ['quiz/role-results.html',     'Role Results',       'STAGED',      'tag-staged',  'Role quiz results explanation. No permissions granted from this page.',   '', '&#127775;'],
  ['surveys/gaming-survey.html', 'Gaming Survey',      'LIVE',        'tag-live',    'Market research gaming survey — public, sends to PTG email.',             '', '&#127918;'],
  ['surveys/community-pulse.html','Community Pulse',   'LIVE',        'tag-live',    'Regular community sentiment survey — how are members feeling?',           '', '&#128147;'],
  ['surveys/feedback.html',      'Feedback',           'LIVE',        'tag-live',    'General feedback form for events, programs, and site experience.',        '', '&#128172;'],

  // 6) PROGRAMS + EVENTS
  ['events/next.html',          'Next Event',         'LIVE',        'tag-live',    'Countdown timer and CTA for the next PTG event.',                         '', '&#9200;'],
  ['events/calendar.html',      'Event Calendar',     'LIVE',        'tag-live',    'Full calendar of upcoming PTG events, tournaments, and workshops.',        '', '&#128197;'],
  ['programs/index.html',       'Programs Hub',       'LIVE',        'tag-live',    'Overview of all PTG community programs — choose your path.',              '', '&#128218;'],
  ['programs/repair.html',      'Repair Program',     'LIVE',        'tag-live',    'Device repair workshops — bring your broken hardware, learn to fix it.',   '', '&#128296;'],
  ['programs/learning.html',    'Learning Program',   'LIVE',        'tag-live',    'Structured learning tracks: coding, game design, digital literacy.',       '', '&#127891;'],
  ['programs/tournaments.html', 'Tournaments',        'LIVE',        'tag-live',    'PTG tournament program — schedules, formats, prize pools, registration.', '', '&#127942;'],
  ['programs/youth.html',       'Youth Program',      'LIVE',        'tag-live',    'Parent-friendly overview of PTG youth programs including ZGTPI.',         '', '&#127856;'],

  // 7) MEDIA
  ['media/index.html', 'Media Hub',    'LIVE',        'tag-live',    'PTG media hub — photos, videos, stream archives, and press assets.',                   '', '&#127916;'],
  ['media/music.html', 'Music Player', 'LIVE',        'tag-live',    'Background music player page. Controls for the PTG lounge audio experience.',         '', '&#127925;'],

  // 8) POC
  ['poc/index.html',                   'POC Index',           'POC',         'tag-poc',     'Proof-of-concept staging area. Not live. For demo only.',                    '', '&#128300;'],
  ['poc/doors-economy-demo.html',      'Doors Economy Demo',  'POC',         'tag-poc',     'Demo of the Doors economy system — keys, locks, and rewards flow.',          '', '&#128682;'],
  ['poc/plc-dashboard-demo.html',      'PLC Dashboard Demo',  'POC',         'tag-poc',     'Demo of the PLC-style admin dashboard with live indicators.',                '', '&#128202;'],
  ['poc/device-tracking-demo.html',    'Device Tracking Demo','POC',         'tag-poc',     'Demo of device-level session tracking and fingerprint logging.',             '', '&#128241;'],

  // 9) LOGS
  ['logs/index.html',    'Logs Index',   'INTERNAL',    'tag-internal', 'Internal log viewer. Not public. Admin-only access.',                                '', '&#128196;'],
  ['logs/ptg-log.html',  'PTG Log Hub',  'INTERNAL',    'tag-internal', 'Master PTG activity and decision log for the founding team.',                       '', '&#128221;'],
];

// ── SPECIAL: SITEMAP PAGE ───────────────────────────────
function buildSitemap() {
  const sections = [
    { num: '0', title: 'Root — Public', color: 'var(--ptg-green)', pages: [
      ['/index.html','Home','LOCKED'],
      ['/rules.html','Rules (Parent-facing)','LOCKED'],
      ['/rulesforus.html','Rules For Us (Member-facing)','LIVE'],
      ['/sitemap.html','Site Map','LIVE'],
      ['/sponsors.html','Sponsors','LIVE'],
      ['/ourstory.html','Our Story + Executives','LIVE'],
      ['/dzstory.html','Dr. Zoom Story','LIVE'],
      ['/contact.html','Contact + Socials','LIVE'],
      ['/privacy.html','Privacy Policy','LIVE'],
      ['/terms.html','Terms of Use','LIVE'],
      ['/accessibility.html','Accessibility','LIVE'],
    ]},
    { num: '1', title: 'Auth', color: 'var(--ptg-gold)', pages: [
      ['/members-login.html','Login + Rules Agreement + Turnstile','LIVE'],
      ['/logout.html','Logout Utility','LIVE'],
    ]},
    { num: '2', title: 'Member Area', color: 'var(--ptg-blue)', pages: [
      ['/members/index.html','Member Home','MEMBER-ONLY'],
      ['/members/dashboard.html','Member Dashboard','MEMBER-ONLY'],
      ['/members/profile.html','My Profile','MEMBER-ONLY'],
      ['/members/paths.html','PTG Paths','MEMBER-ONLY'],
      ['/members/rules.html','Rules (shortcut)','MEMBER-ONLY'],
      ['/members/rewards.html','My Rewards','MEMBER-ONLY'],
    ]},
    { num: '3', title: 'Admin Area', color: 'var(--ptg-red)', pages: [
      ['/admin/index.html','Admin Home','ADMIN-ONLY'],
      ['/admin/dashboard.html','Admin Dashboard','ADMIN-ONLY'],
      ['/admin/users.html','User Management','ADMIN-ONLY'],
      ['/admin/rules-agreements.html','Rules Agreements Log','ADMIN-ONLY'],
      ['/admin/logs.html','System Logs','ADMIN-ONLY'],
      ['/admin/season-controls.html','Season Controls','ADMIN-ONLY'],
      ['/admin/reset-controls.html','Reset Controls','ADMIN-ONLY'],
      ['/admin/content-locks.html','Content Locks','ADMIN-ONLY'],
    ]},
    { num: '4', title: 'Doors System', color: 'var(--ptg-purple)', pages: [
      ['/doors/index.html','Doors Hub (7 Doors)','MEMBER-ONLY'],
      ['/doors/tutorial.html','Tutorial Door (1 lock)','MEMBER-ONLY'],
      ['/doors/door-1.html','Door 1','MEMBER-ONLY'],
      ['/doors/door-2.html','Door 2','MEMBER-ONLY'],
      ['/doors/door-3.html','Door 3','MEMBER-ONLY'],
      ['/doors/door-4.html','Door 4','MEMBER-ONLY'],
      ['/doors/door-5.html','Door 5','MEMBER-ONLY'],
      ['/doors/door-6.html','Door 6','MEMBER-ONLY'],
      ['/doors/door-7.html','Door 7 — Gold (15 locks)','MEMBER-ONLY'],
      ['/doors/locks/lock-styles.html','Lock Styles Gallery','MEMBER-ONLY'],
      ['/doors/rewards/reward-received.html','Reward Received','MEMBER-ONLY'],
      ['/doors/rewards/reward-history.html','Reward History','MEMBER-ONLY'],
    ]},
    { num: '5', title: 'Quizzes + Surveys', color: 'var(--ptg-gold)', pages: [
      ['/quiz/role-quiz.html','Role Quiz v2','STAGED'],
      ['/quiz/role-results.html','Role Results','STAGED'],
      ['/surveys/gaming-survey.html','Gaming Survey','LIVE'],
      ['/surveys/community-pulse.html','Community Pulse Survey','LIVE'],
      ['/surveys/feedback.html','Feedback Form','LIVE'],
    ]},
    { num: '6', title: 'Programs + Events', color: 'var(--ptg-green)', pages: [
      ['/events/index.html','Events Hub','LIVE'],
      ['/events/next.html','Next Event Countdown','LIVE'],
      ['/events/calendar.html','Event Calendar','LIVE'],
      ['/programs/index.html','Programs Hub','LIVE'],
      ['/programs/repair.html','Repair Program','LIVE'],
      ['/programs/learning.html','Learning Program','LIVE'],
      ['/programs/tournaments.html','Tournaments','LIVE'],
      ['/programs/youth.html','Youth Program','LIVE'],
    ]},
    { num: '7', title: 'Media', color: 'var(--ptg-blue)', pages: [
      ['/media/index.html','Media Hub','LIVE'],
      ['/media/music.html','Music Player','LIVE'],
    ]},
    { num: '8', title: 'Proof-of-Concept (Staged)', color: 'var(--ptg-purple)', pages: [
      ['/poc/index.html','POC Index','POC'],
      ['/poc/doors-economy-demo.html','Doors Economy Demo','POC'],
      ['/poc/plc-dashboard-demo.html','PLC Dashboard Demo','POC'],
      ['/poc/device-tracking-demo.html','Device Tracking Demo','POC'],
    ]},
    { num: '9', title: 'Logs + Internal', color: 'var(--ptg-text-dim)', pages: [
      ['/logs/index.html','Logs Viewer','INTERNAL'],
      ['/logs/ptg-log.html','PTG Log Hub','INTERNAL'],
    ]},
  ];

  const tagMap = {
    'LOCKED':'tag-locked','LIVE':'tag-live','MEMBER-ONLY':'tag-member',
    'ADMIN-ONLY':'tag-admin','STAGED':'tag-staged','POC':'tag-poc','INTERNAL':'tag-internal',
  };

  const sectionHTML = sections.map(s => `
    <div style="margin-bottom:32px;">
      <div style="font-size:0.7rem;letter-spacing:3px;text-transform:uppercase;color:${s.color};margin-bottom:10px;">
        Section ${s.num} — ${s.title}
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:8px;">
        ${s.pages.map(([href, name, tag]) => `
        <a href="${href}" style="display:flex;align-items:center;gap:10px;background:var(--ptg-surface);border:1px solid var(--ptg-border);border-radius:8px;padding:10px 14px;text-decoration:none;transition:all 0.18s;" onmouseover="this.style.borderColor='${s.color}'" onmouseout="this.style.borderColor='var(--ptg-border)'">
          <span class="status-tag ${tagMap[tag] || 'tag-live'}" style="flex-shrink:0;font-size:0.58rem;padding:2px 6px;">${tag}</span>
          <span style="color:var(--ptg-text);font-size:0.82rem;font-weight:500;">${name}</span>
          <span style="margin-left:auto;color:var(--ptg-text-muted);font-size:0.7rem;font-family:monospace;">${href}</span>
        </a>`).join('')}
      </div>
    </div>
  `).join('');

  return `
<div class="ptg-hero">
  <div class="ptg-hero-eyebrow"><span class="status-tag tag-live">LIVE • Public</span></div>
  <h1>&#128506; PTG Site Map</h1>
  <p>Every page, every section, every status tag. Use this as your navigation reference.</p>
</div>
<div class="ptg-section">
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:28px;">
    <span class="status-tag tag-locked">LOCKED — Frozen canonical</span>
    <span class="status-tag tag-live">LIVE — In nav</span>
    <span class="status-tag tag-member">MEMBER-ONLY — Requires login</span>
    <span class="status-tag tag-admin">ADMIN-ONLY — Staff only</span>
    <span class="status-tag tag-staged">STAGED — Hidden, ready</span>
    <span class="status-tag tag-poc">POC — Demo only</span>
    <span class="status-tag tag-internal">INTERNAL — Not public</span>
  </div>
  ${sectionHTML}
</div>`;
}

// ── SPECIAL: LOGIN PAGE ─────────────────────────────────
function buildLogin() {
  return `
<div style="min-height:calc(100vh - 60px);display:flex;align-items:center;justify-content:center;padding:24px;">
  <div style="background:var(--ptg-surface);border:2px solid var(--ptg-gold);border-radius:var(--ptg-radius);padding:36px;max-width:420px;width:100%;box-shadow:var(--ptg-glow);">
    <div style="text-align:center;margin-bottom:24px;">
      <div style="font-size:2rem;margin-bottom:8px;">&#128272;</div>
      <h1 style="font-size:1.4rem;margin-bottom:6px;">Member Sign In</h1>
      <p style="color:var(--ptg-text-dim);font-size:0.85rem;">Enter your credentials to access the PTG member area.</p>
    </div>
    <form id="login-form" onsubmit="handleLogin(event)">
      <div class="ptg-form-group">
        <label>Username or Email</label>
        <input class="ptg-input" type="text" id="login-user" placeholder="username or email" required autocomplete="username">
      </div>
      <div class="ptg-form-group">
        <label>Password</label>
        <input class="ptg-input" type="password" id="login-pass" placeholder="password" required autocomplete="current-password">
      </div>
      <div class="ptg-form-group" style="display:flex;align-items:flex-start;gap:10px;">
        <input type="checkbox" id="rules-agree" required style="margin-top:4px;accent-color:var(--ptg-gold);width:16px;height:16px;flex-shrink:0;">
        <label for="rules-agree" style="font-size:0.82rem;color:var(--ptg-text-dim);cursor:pointer;">
          I have read and agree to the <a href="/rules.html" style="color:var(--ptg-gold);">PTG Rules</a> and
          <a href="/rulesforus.html" style="color:var(--ptg-gold);">Rules For Us</a>.
        </label>
      </div>
      <div id="turnstile-container" style="margin-bottom:16px;min-height:65px;background:var(--ptg-surface2);border:1px solid var(--ptg-border);border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--ptg-text-dim);font-size:0.8rem;">
        &#128274; Cloudflare Turnstile loads here
      </div>
      <div id="login-error" class="ptg-alert alert-error" style="display:none;"></div>
      <button type="submit" class="btn btn-gold btn-block btn-lg">Sign In</button>
    </form>
    <p style="text-align:center;margin-top:16px;font-size:0.8rem;color:var(--ptg-text-dim);">
      Not a member? <a href="/contact.html" style="color:var(--ptg-gold);">Contact us to join</a>
    </p>
  </div>
</div>
<script>
function handleLogin(e) {
  e.preventDefault();
  const err = document.getElementById('login-error');
  err.style.display = 'none';
  // TODO: Replace with real Cloudflare Worker auth endpoint
  // POST /auth/login  { username, password, turnstile_token }
  // On success: PTGAuth.setSession({ username, role, token }) then redirect
  const u = document.getElementById('login-user').value;
  // Demo: simulate login
  PTGAuth.setSession({ username: u, role: 'member', token: 'demo' });
  const params = new URLSearchParams(window.location.search);
  window.location.href = params.get('next') || '/members/index.html';
}
<\/script>`;
}

// ── SPECIAL: LOGOUT ─────────────────────────────────────
function buildLogout() {
  return `
<div style="min-height:calc(100vh - 60px);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;">
  <div>
    <div style="font-size:3rem;margin-bottom:16px;">&#128275;</div>
    <h1 style="margin-bottom:10px;">You've been signed out.</h1>
    <p style="color:var(--ptg-text-dim);margin-bottom:24px;">Your PTG session has ended. See you next time!</p>
    <a href="/index.html" class="btn btn-gold">Return to Home</a>
  </div>
</div>
<script>PTGAuth.clearSession();<\/script>`;
}

// ── WRITE FUNCTION ──────────────────────────────────────
function writePage(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(filePath)) return; // skip existing files
  fs.writeFileSync(filePath, content, 'utf8');
  console.log('  wrote: ' + filePath);
}

// ── RUN ─────────────────────────────────────────────────
const base = path.resolve(__dirname);
let count = 0;

for (const [rel, title, tag, tagClass, desc, authCall, icon] of PAGES) {
  let body;
  if (rel === 'sitemap.html')      body = buildSitemap();
  else if (rel === 'members-login.html') body = buildLogin();
  else if (rel === 'logout.html')  body = buildLogout();
  else                             body = stub(title, tag, tagClass, desc, authCall, icon);

  const authScript = authCall ? `<script>document.addEventListener('DOMContentLoaded',function(){${authCall};});<\/script>` : '';
  const html = head(title) + body + close(authScript);
  writePage(path.join(base, rel), html);
  count++;
}

console.log(`\nGenerated ${count} pages.`);
