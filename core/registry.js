/* Component documentation shared by every org. Markup is plain HTML + the
   classes in core/components.css; each org's tokens do the styling.
   "from": "wireframe" = found in an org's wireframes; "core" = standard set. */
window.DS_REGISTRY = (function () {
  var I = {
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    person: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    upload: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>'
  };

  var C = [
  /* ---------------- Actions ---------------- */
  { id: "button", name: "Button", cat: "Actions", from: "wireframe",
    desc: "One primary action per view. Secondary for alternatives, link for low-emphasis or navigation-like actions, CTA (gold) for the single most important conversion on a page, such as Apply or Pay.",
    html: '<div class="row">\n  <button class="btn btn--pri">Register for course</button>\n  <button class="btn">Save for later</button>\n  <button class="btn btn--link">View details</button>\n  <button class="btn btn--cta">Start application</button>\n  <button class="btn btn--danger">Withdraw</button>\n  <button class="btn btn--pri" disabled>Submitted</button>\n</div>',
    tokens: ["--ds-surface-chrome", "--ds-text-on-chrome", "--ds-text-link", "--ds-border-focus", "--ds-action-cta", "--ds-action-on-cta", "--ds-text-disabled"],
    a11y: ["Use <button> for actions and <a class=\"btn\"> for navigation.", "Disabled buttons can't be focused; if the reason matters, keep it enabled and explain on click.", "Minimum height is 40px; 32px for .btn--sm in dense tables only."] },

  { id: "icon-button", name: "Icon button", cat: "Actions", from: "wireframe",
    desc: "Round icon-only button for header utilities (notifications, profile). Optional count badge.",
    html: '<div class="row">\n  <button class="icob" aria-label="Notifications, 3 unread" aria-expanded="false">' + I.bell + '<span class="badge">3</span></button>\n  <button class="icob" aria-label="Profile">' + I.person + '</button>\n</div>',
    tokens: ["--c-iconbtn-icon", "--c-iconbtn-icon-hover", "--c-iconbtn-hover-bg", "--c-notif-badge-bg", "--c-notif-badge-text"],
    a11y: ["Always give an aria-label; include the count in it.", "Use aria-expanded when it opens a popover or drawer."] },

  { id: "segmented", name: "Segmented control", cat: "Actions", from: "wireframe",
    desc: "Switches between 2 to 5 views of the same content (for example Desktop and Mobile, or pace options).",
    html: '<div class="switcher" role="group" aria-label="Pace">\n  <button aria-pressed="false">1 course</button>\n  <button aria-pressed="true">2 courses</button>\n  <button aria-pressed="false">3 courses</button>\n</div>',
    tokens: ["--c-segmented-container-bg", "--c-segmented-active-bg", "--c-segmented-active-text", "--c-segmented-inactive-text"],
    a11y: ["Use aria-pressed on each button and a group label.", "For switching page sections, use Tabs instead."] },

  /* ---------------- Forms ---------------- */
  { id: "text-field", name: "Text field", cat: "Forms", from: "wireframe",
    desc: "Label above, optional hint, error message below. Shown here in default, error and disabled states.",
    html: '<div class="stack" style="max-width:420px;gap:16px">\n  <div class="field">\n    <label for="f1">Preferred name <span class="required" aria-hidden="true">*</span></label>\n    <input id="f1" placeholder="e.g. Sam" aria-describedby="f1h">\n    <span class="hint" id="f1h">Shown to instructors and advisors.</span>\n  </div>\n  <div class="field is-error">\n    <label for="f2">Student ID</label>\n    <input id="f2" value="12-44" aria-invalid="true" aria-describedby="f2e">\n    <span class="error-msg" id="f2e">Enter the 8-digit ID from your welcome email.</span>\n  </div>\n  <div class="field">\n    <label for="f3">Program</label>\n    <input id="f3" value="B.S. Environmental Science" disabled>\n  </div>\n</div>',
    tokens: ["--c-field-label-text", "--c-field-helper", "--c-field-required", "--c-field-error-text", "--c-input-bg", "--c-input-border", "--c-input-border-focus", "--c-input-border-error", "--c-input-radius"],
    a11y: ["Every input has a visible <label for>.", "Link hint and error text with aria-describedby; set aria-invalid on error.", "Don't use placeholder text as the label.", "Audit: the default input border is under 3:1 against the input background; the label and hint carry the affordance."] },

  { id: "select-textarea", name: "Select and textarea", cat: "Forms", from: "wireframe",
    desc: "Same field anatomy as Text field.",
    html: '<div class="stack" style="max-width:420px;gap:16px">\n  <div class="field">\n    <label for="s1">Start term</label>\n    <select id="s1"><option>Term 3, 6 Jan</option><option>Term 4, 10 Feb</option></select>\n  </div>\n  <div class="field">\n    <label for="t1">Describe how your condition affects your coursework</label>\n    <textarea id="t1"></textarea>\n    <span class="hint">A few sentences is enough.</span>\n  </div>\n</div>',
    tokens: ["--c-input-bg", "--c-input-border", "--c-input-border-focus"], a11y: ["Prefer a native <select>; it works with every assistive technology."] },

  { id: "search", name: "Search", cat: "Forms", from: "core",
    desc: "Search input with a leading icon and a clear button.",
    html: '<div class="field" style="max-width:420px">\n  <label for="q">Search courses</label>\n  <div class="search">\n    ' + I.search + '\n    <input id="q" type="search" value="Ecology">\n    <button class="clear" aria-label="Clear search">&times;</button>\n  </div>\n</div>',
    tokens: ["--c-search-icon", "--c-search-clear", "--c-search-clear-hover"], a11y: ["Use type=\"search\" and a visible label (or aria-label if the context is obvious)."] },

  { id: "option-card", name: "Option card", cat: "Forms", from: "wireframe",
    desc: "Single choice with a short explanation per option. Use when options need more than a few words.",
    html: '<div class="stack" role="radiogroup" aria-label="Meeting format" style="max-width:480px">\n  <button class="opt" role="radio" aria-checked="true"><span class="dot"></span><span><b>Video call</b><span>About 30 minutes, any weekday</span></span></button>\n  <button class="opt" role="radio" aria-checked="false"><span class="dot"></span><span><b>Phone call</b><span>About 30 minutes, any weekday</span></span></button>\n</div>',
    tokens: ["--ds-border-focus", "--ds-surface-brand-subtle", "--ds-radius-container"],
    a11y: ["Use role=radiogroup / radio with aria-checked, and arrow-key navigation in production; or use native radio inputs styled as cards."] },

  { id: "checkbox-list", name: "Checkbox list", cat: "Forms", from: "wireframe",
    desc: "Acknowledgements and multi-select lists. Checked rows tint green.",
    html: '<div class="ackl" style="max-width:520px">\n  <label class="on"><input type="checkbox" checked> I have read the accommodation agreement.</label>\n  <label><input type="checkbox"> I understand accommodations are not retroactive.</label>\n  <label><input type="checkbox"> I will contact ADA Services if something changes.</label>\n</div>',
    tokens: ["--ds-status-success-subtle", "--ds-border-default"], a11y: ["Wrap each checkbox in its label so the whole row is clickable."] },

  { id: "toggle", name: "Toggle", cat: "Forms", from: "core",
    desc: "On/off settings that apply immediately.",
    html: '<div class="stack">\n  <label class="toggle"><input type="checkbox" role="switch" checked> Email me about deadlines</label>\n  <label class="toggle"><input type="checkbox" role="switch"> Text me about deadlines</label>\n</div>',
    tokens: ["--ds-surface-chrome", "--ds-border-strong"], a11y: ["Use role=switch. If the change needs a Save button, use a checkbox instead."] },

  { id: "upload", name: "File upload", cat: "Forms", from: "wireframe",
    desc: "Drop zone plus uploaded file rows.",
    html: '<div class="stack" style="max-width:520px">\n  <label class="drop">\n    ' + I.upload + '\n    <b>Drag files here or browse</b>\n    PDF, JPG or PNG, up to 10 MB\n    <input type="file" hidden>\n  </label>\n  <div class="file"><span class="ftype">PDF</span><span>Practitioner_form.pdf <span class="meta">&middot; 240 KB</span></span><button class="remove" aria-label="Remove Practitioner_form.pdf">&times;</button></div>\n</div>',
    tokens: ["--c-upload-zone-bg", "--c-upload-zone-bg-hover", "--c-upload-zone-border", "--c-upload-zone-border-hover", "--c-upload-zone-radius", "--c-upload-file-name", "--c-upload-remove-hover"],
    a11y: ["Keep a real <input type=file> reachable by keyboard; the drop zone is an enhancement.", "Use .drop.is-error with an error message for rejected files."] },

  /* ---------------- Feedback ---------------- */
  { id: "callout", name: "Callout", cat: "Feedback", from: "wireframe",
    desc: "Inline message tied to the content around it, with a tag that names the type: info, success (.good), warning (.warn), error (.stop) and neutral. Change the tag text with data-label; put links in callout-actions.",
    html: '<div class="stack" style="gap:18px">\n  <div class="callout warn" data-label="Needs you">\n    <h4>No course activity for 4 days</h4>\n    <p>Post in ENV 301 by Saturday 7 Nov to avoid administrative withdrawal.</p>\n    <div class="callout-actions"><a href="#">Open in Canvas</a></div>\n  </div>\n  <div class="callout info" data-label="In progress">\n    <h4>Your evaluation is in progress</h4>\n    <p>We\'ll email you when it\'s ready, usually within 5 business days.</p>\n    <div class="callout-actions"><a href="#">Track evaluation</a></div>\n  </div>\n  <div class="callout good">\n    <h4>You\'re registered for Ecology 210</h4>\n    <p>It starts Monday 6 January. The syllabus opens on Thursday.</p>\n    <div class="callout-actions"><a href="#">View course</a><a href="#">Add to calendar</a></div>\n  </div>\n  <div class="callout stop">\n    <h4>Your payment didn\'t go through</h4>\n    <p>Update your card before 15 January to keep your registration.</p>\n    <div class="callout-actions"><a href="#">Update card</a></div>\n  </div>\n  <div class="callout">\n    <h4>Terms are five weeks long</h4>\n    <p>Most students take one course per term.</p>\n  </div>\n</div>',
    tokens: ["--ds-status-info-surface", "--ds-status-info-text", "--ds-status-success-subtle", "--ds-status-hold-surface", "--ds-status-error-surface", "--c-callout-info-border", "--c-callout-tag-text", "--c-callout-link", "--c-callout-radius", "--c-callout-padding", "--c-callout-border-opacity"],
    a11y: ["The tag text is read by screen readers, so keep it short and meaningful (default: Info, Success, Warning, Error, Note). The icon in the tag is decorative.", "Don't rely on color: the tag and the heading say what kind of message it is.", "If it appears after an action, put it in a role=status (or role=alert for errors) region.", "The tag sits 11px above the box; leave at least that much space above a callout."] },

  { id: "toast", name: "Toast", cat: "Feedback", from: "wireframe",
    desc: "Short confirmation after an action. Disappears on its own; never holds the only copy of important information.",
    html: '<div class="stack" style="align-items:flex-start">\n  <div class="toast" role="status"><div><b>Request sent</b>An ADA coordinator will contact you within 2 business days.</div></div>\n  <div class="toast warn" role="status"><div><b>Saved as draft</b>Finish by 20 January to keep your spot.</div></div>\n</div>',
    tokens: ["--ds-status-success-base", "--ds-status-warning-base", "--ds-status-error-base"], a11y: ["role=status (polite). Keep it on screen at least 5 seconds, and pause on hover."] },

  { id: "status-chip", name: "Status chip", cat: "Feedback", from: "wireframe",
    desc: "Who has the next move. Wireframe names: .you (action needed), .us (waiting on the school), .done, .no. Also .review, .hold, .pending and .info.",
    html: '<div class="row">\n  <span class="chip you">Action needed</span>\n  <span class="chip us">Waiting on us</span>\n  <span class="chip done">Complete</span>\n  <span class="chip no">Declined</span>\n  <span class="chip hold">On hold</span>\n  <span class="chip info">New</span>\n  <span class="chip">Not started</span>\n</div>',
    tokens: ["--ds-status-review-surface", "--ds-status-review-text", "--ds-status-pending-surface", "--ds-status-pending-text", "--ds-status-hold-surface", "--ds-status-success-subtle", "--ds-status-error-surface", "--ds-status-incomplete-surface"],
    a11y: ["Chip text must be self-explanatory; the dot and color are supporting cues."] },

  { id: "empty-state", name: "Empty state", cat: "Feedback", from: "wireframe",
    desc: "When a list or section has nothing to show. Say why, and what happens next.",
    html: '<div class="empty">\n  <h4>You\'re all caught up</h4>\n  <p>New tasks from Billing, Financial Aid and your courses will show up here.</p>\n</div>',
    tokens: ["--ds-surface-card-alt", "--ds-text-heading"], a11y: [] },

  /* ---------------- Data display ---------------- */
  { id: "course-card", name: "Card", cat: "Data display", from: "wireframe",
    desc: "Course card from the portal: title in the display face, the most urgent fact first, details in key/value rows.",
    html: '<div class="ccard" style="max-width:360px">\n  <div class="row" style="justify-content:space-between"><span class="eyebrow">ECOL 210 &middot; Term 3</span><span class="chip done">Enrolled</span></div>\n  <h4>Ecology of Northern Forests</h4>\n  <div>\n    <div class="kv"><span class="k">Next deadline</span><span>Thu 9 Jan, first post</span></div>\n    <div class="kv"><span class="k">Last activity</span><span>2 days ago</span></div>\n    <div class="kv"><span class="k">Credits</span><span>3</span></div>\n  </div>\n  <div class="row"><a class="btn btn--pri" href="#">Go to course</a><button class="btn btn--link">Syllabus</button></div>\n</div>',
    tokens: ["--ds-surface-raised", "--ds-border-default", "--ds-radius-container", "--ds-shadow-raised", "--ds-heading-font", "--ds-text-heading"], a11y: ["Card titles are real headings at the right level for the page."] },

  { id: "panel", name: "Panel", cat: "Data display", from: "wireframe",
    desc: "Titled group with an optional action in the header. Used for Needs your attention, requirement lists and settings.",
    html: '<div class="panel" style="max-width:560px">\n  <div class="panel-h"><div class="ph-t"><h4>Needs your attention</h4><span class="sub">3 items, most urgent first</span></div><button class="btn btn--link">See all</button></div>\n  <div class="panel-b">\n    <div class="row" style="justify-content:space-between"><span>Post in ECOL 210 by Saturday</span><span class="chip you">Action needed</span></div>\n    <div class="row" style="justify-content:space-between"><span>Spring balance due 15 Jan</span><span class="chip you">Action needed</span></div>\n    <div class="row" style="justify-content:space-between"><span>Transfer evaluation</span><span class="chip us">Waiting on us</span></div>\n  </div>\n</div>',
    tokens: ["--ds-surface-raised", "--ds-border-default", "--ds-border-divider"], a11y: [] },

  { id: "stat", name: "Stat", cat: "Data display", from: "wireframe",
    desc: "A single important number with a label and context.",
    html: '<div class="grid2" style="max-width:560px">\n  <div class="stat"><span class="k">Credits earned</span><span class="v">78 / 120</span><span class="s">42 to go, about 4 terms</span></div>\n  <div class="stat"><span class="k">Balance due</span><span class="v">$1,240</span><span class="s">Due 15 January</span></div>\n</div>',
    tokens: ["--c-stat-hero-font", "--c-stat-hero-size", "--c-stat-label", "--c-stat-sub"], a11y: ["Audit: --c-stat-sub uses text/muted, which fails contrast. Components use stat/label for the sub line instead."] },

  { id: "key-value", name: "Key / value list", cat: "Data display", from: "wireframe",
    desc: "Label on the left, value on the right. For record details and summaries.",
    html: '<div style="max-width:420px">\n  <div class="kv"><span class="k">Advisor</span><span>Jordan Ellis</span></div>\n  <div class="kv"><span class="k">Catalog year</span><span>2025&ndash;26</span></div>\n  <div class="kv"><span class="k">Expected graduation</span><span>Spring 2027</span></div>\n</div>',
    tokens: ["--c-kv-label-text", "--c-kv-value-text", "--c-kv-border"], a11y: ["For longer lists, use a <dl> with the same classes on <dt>/<dd>."] },

  { id: "table", name: "Table", cat: "Data display", from: "wireframe",
    desc: "Tabular data. Wrap in .scroll-x so it scrolls on small screens instead of breaking the layout.",
    html: '<div class="scroll-x">\n<table>\n  <thead><tr><th>Course</th><th>Term</th><th>Type</th><th class="num">Credits</th></tr></thead>\n  <tbody>\n    <tr><td>ENVS 101 <span class="sub">Intro to Environmental Science</span></td><td>Term 1</td><td><span class="cat gen-ed">Gen ed</span></td><td class="num">3</td></tr>\n    <tr><td>ECOL 210 <span class="sub">Ecology of Northern Forests</span></td><td>Term 3</td><td><span class="cat program-core">Program core</span></td><td class="num">3</td></tr>\n    <tr><td>ART 150 <span class="sub">Nature Illustration</span></td><td>Term 4</td><td><span class="cat electives">Elective</span></td><td class="num">3</td></tr>\n  </tbody>\n</table>\n</div>',
    tokens: ["--c-table-header-bg", "--c-table-header-text", "--c-table-row-bg", "--c-table-row-hover", "--c-table-row-border", "--c-table-row-text", "--c-table-row-secondary"], a11y: ["Use <th scope> on complex tables and a <caption> when the table isn't introduced by a heading."] },

  { id: "category-tag", name: "Category tag", cat: "Data display", from: "wireframe",
    desc: "Requirement type for a course. The wireframe's legend squares (GE, PC, EL, EP) map to these colors.",
    html: '<div class="row">\n  <span class="cat gen-ed">Gen ed</span>\n  <span class="cat program-core">Program core</span>\n  <span class="cat electives">Elective</span>\n  <span class="cat environmental">Environmental</span>\n</div>\n<div class="row" style="margin-top:12px">\n  <span class="req"><span class="sq GE"></span>Gen ed</span>\n  <span class="req"><span class="sq PC"></span>Program core</span>\n  <span class="req"><span class="sq EL"></span>Elective</span>\n  <span class="req"><span class="sq EP"></span>Environmental</span>\n</div>',
    tokens: ["--ds-category-gen-ed-text", "--ds-category-gen-ed-surface", "--ds-category-program-core-text", "--ds-category-electives-text", "--ds-category-environmental-text"],
    a11y: ["Audit: three of four tags fail text contrast in light mode, and Electives fails in dark. Darken the text tokens before using them for body-size text."] },

  { id: "progress", name: "Progress", cat: "Data display", from: "wireframe",
    desc: "Progress toward a total, such as credits toward a degree.",
    html: '<div class="stack" style="max-width:420px">\n  <div class="row" style="justify-content:space-between"><span>Degree progress</span><b>65%</b></div>\n  <div class="bar-track" role="progressbar" aria-valuenow="65" aria-valuemin="0" aria-valuemax="100" aria-label="Degree progress"><div class="bar-fill" style="width:65%"></div></div>\n</div>',
    tokens: ["--ds-progress-brand-fill", "--p-progress-height-thin", "--p-progress-height-thick"], a11y: ["role=progressbar with aria-valuenow, and the value in text."] },

  { id: "avatar", name: "Avatar", cat: "Data display", from: "wireframe",
    desc: "Initials when there's no photo.",
    html: '<div class="row"><span class="avatar" aria-hidden="true">SR</span><span class="avatar sm" aria-hidden="true">JE</span><span>Sam Rivera</span></div>',
    tokens: ["--c-avatar-placeholder-bg", "--c-avatar-initials", "--c-avatar-border"], a11y: ["Decorative next to a name: aria-hidden. On its own, give it an accessible name."] },

  { id: "document-list", name: "Document list", cat: "Data display", from: "wireframe",
    desc: "Files with type, name and date.",
    html: '<div style="max-width:420px">\n  <div class="doc"><span class="ftype">PDF</span><span class="t"><b>Academic Catalog 2025&ndash;26</b><span>Your edition</span></span></div>\n  <div class="doc"><span class="ftype">PDF</span><span class="t"><b>Student Handbook</b><span>Updated Aug 2025</span></span></div>\n  <div class="doc"><span class="ftype">DOC</span><span class="t"><b>Accommodation letter</b><span>2 Dec</span></span></div>\n</div>',
    tokens: ["--ds-border-divider", "--ds-surface-brand-subtle", "--ds-text-link"], a11y: ["Say the file type and size in the link text or nearby."] },

  /* ---------------- Navigation ---------------- */
  { id: "portal-header", name: "Portal header", cat: "Navigation", from: "wireframe",
    desc: "Top bar for student-facing portals: logo, primary navigation, utilities. Collapses to a menu button on narrow screens.",
    html: '<div class="portal"><div class="p-head" style="display:flex;align-items:center;gap:14px">\n  <span class="p-logo">UNITY</span>\n  <nav class="p-nav" aria-label="Portal" style="display:flex">\n    <button class="on" aria-current="page">Home</button><button>Degree Progress</button><button>Student Support</button><button>Financial Aid</button><button>Billing<span class="dot" aria-label="Something due"></span></button>\n  </nav>\n  <span class="p-icons" style="margin-left:auto;display:flex;gap:8px"><button class="icob" aria-label="Notifications, 2 unread">' + I.bell + '<span class="badge">2</span></button><button class="icob" aria-label="Profile">' + I.person + '</button></span>\n</div></div>',
    tokens: ["--ds-surface-chrome", "--ds-text-on-chrome", "--c-nav-item-default-text", "--c-nav-item-hover-bg", "--c-nav-item-active-bg", "--ds-action-cta"],
    a11y: ["Wrap links in <nav aria-label>. Mark the current page with aria-current=\"page\".", "The Billing dot needs a text equivalent."] },

  { id: "tabs", name: "Tabs", cat: "Navigation", from: "wireframe",
    desc: "Switch between sections of one page.",
    html: '<div class="tabs" role="tablist">\n  <button role="tab" aria-selected="true">Plan</button>\n  <button role="tab" aria-selected="false">Requirements</button>\n  <button role="tab" aria-selected="false">History</button>\n</div>',
    tokens: ["--c-segmented-tab-active-text", "--c-segmented-tab-border", "--c-segmented-tab-line"], a11y: ["Follow the WAI-ARIA tabs pattern: arrow keys move between tabs, and each tab controls a tabpanel."] },

  { id: "stepper", name: "Stepper", cat: "Navigation", from: "wireframe",
    desc: "Multi-step process. Vertical for tasks with descriptions; horizontal for short wizards such as the 4-step ADA request.",
    html: '<ol class="hsteps" style="max-width:560px">\n  <li class="hs done"><span class="d">&#10003;</span>Request</li>\n  <li class="hs on" aria-current="step"><span class="d">2</span>Practitioner</li>\n  <li class="hs"><span class="d">3</span>Meeting</li>\n  <li class="hs"><span class="d">4</span>Outcome</li>\n</ol>\n<div class="steps" style="max-width:420px;margin-top:20px">\n  <div class="step done"><span class="n">&#10003;</span><div class="t"><b>Submit request</b><p>Sent 2 Dec</p></div></div>\n  <div class="step on"><span class="n">2</span><div class="t"><b>Healthcare practitioner form</b><p>Upload or ask us to contact them</p></div></div>\n  <div class="step exception"><span class="n">!</span><div class="t"><b>Missing signature</b><p>Page 2 of the form</p></div></div>\n  <div class="step"><span class="n">4</span><div class="t"><b>Meet with a coordinator</b></div></div>\n</div>',
    tokens: ["--c-stepper-node-active-bg", "--c-stepper-node-complete-bg", "--c-stepper-node-complete-fg", "--c-stepper-node-exception-bg", "--c-stepper-node-upcoming-bg", "--c-stepper-label-active", "--c-stepper-connector-done", "--c-stepper-connector-ahead"],
    a11y: ["Use an ordered list and aria-current=\"step\".", "Audit: upcoming step labels use text/muted (2.5:1). Treat them as non-essential, or switch the token to text/subtle."] },

  { id: "accordion", name: "Accordion", cat: "Navigation", from: "wireframe",
    desc: "Native <details> disclosure for optional detail.",
    html: '<div class="stack" style="max-width:520px">\n  <details class="more" open><summary>What counts as an accommodation?</summary><p>Changes to how you take a course, such as extended time or alternative formats.</p></details>\n  <details class="more"><summary>How long does it take?</summary><p>Usually 2 to 3 weeks from a complete request.</p></details>\n</div>',
    tokens: ["--c-accordion-header-bg", "--c-accordion-header-bg-expanded", "--c-accordion-header-hover", "--c-accordion-chevron", "--c-accordion-border"], a11y: ["<details>/<summary> is keyboard and screen-reader accessible by default."] },

  { id: "breadcrumb", name: "Breadcrumb", cat: "Navigation", from: "wireframe",
    desc: "Shows where a page sits in a flow or hierarchy.",
    html: '<nav aria-label="Breadcrumb" class="crumbs"><a href="#">Degree Progress</a><span aria-hidden="true">/</span><a href="#">Electives</a><span aria-hidden="true">/</span><span aria-current="page">Add a course</span></nav>',
    tokens: ["--ds-text-link", "--ds-text-subtle"], a11y: [] },

  { id: "pagination", name: "Pagination", cat: "Navigation", from: "core",
    desc: "For long lists split into pages.",
    html: '<nav class="pager" aria-label="Pages"><a href="#" aria-label="Previous page">&lsaquo;</a><a href="#">1</a><a href="#" aria-current="page">2</a><a href="#">3</a><a href="#" aria-label="Next page">&rsaquo;</a></nav>',
    tokens: ["--ds-surface-chrome", "--ds-surface-hover"], a11y: [] },

  /* ---------------- Overlays ---------------- */
  { id: "modal", name: "Modal dialog", cat: "Overlays", from: "wireframe",
    desc: "Interrupts for a decision. Title, body, actions bottom-right with the primary action last.",
    html: '<div style="position:relative;height:300px;border-radius:12px;overflow:hidden">\n  <div class="dscrim2" style="position:absolute;inset:0"></div>\n  <div class="dbox" role="dialog" aria-modal="true" aria-labelledby="m1" style="position:absolute;top:24px;left:50%;transform:translateX(-50%);width:min(480px,calc(100% - 24px));display:flex;flex-direction:column">\n    <div class="dbox-h" style="display:flex;justify-content:space-between;align-items:center"><h4 id="m1" style="margin:0">Request a stop out?</h4><button class="icob" aria-label="Close" style="width:32px;height:32px">&times;</button></div>\n    <div class="dbox-b"><p style="margin:0">You can return within 12 months without reapplying. Your advisor will be notified.</p></div>\n    <div class="dbox-f" style="display:flex;gap:10px;justify-content:flex-end"><button class="btn">Cancel</button><button class="btn btn--pri">Request stop out</button></div>\n  </div>\n</div>',
    tokens: ["--ds-surface-raised", "--ds-shadow-overlay", "--p-color-overlay-scrim", "--ds-radius-container"], a11y: ["Use <dialog> (showModal) or role=dialog + aria-modal, trap focus, return focus on close, and close on Esc."] },

  { id: "notifications", name: "Notification popover", cat: "Overlays", from: "wireframe",
    desc: "Notification center opened from the bell icon. Financial items first.",
    html: '<div class="pop" style="position:static;width:min(370px,100%)">\n  <div class="pop-h" style="display:flex;justify-content:space-between;align-items:center"><h4 style="margin:0">Notifications</h4><button class="btn btn--link">Mark all read</button></div>\n  <div class="pop-b" style="padding:4px 14px 12px">\n    <div class="ntf unread" style="padding:10px 0;display:flex;flex-direction:column;gap:3px"><b>Spring balance due</b><span>$1,240 due 15 January</span><span class="meta">Billing &middot; 2h ago</span></div>\n    <div class="ntf" style="padding:10px 0;display:flex;flex-direction:column;gap:3px;border-bottom:0"><b>Grades posted</b><span>ENVS 101: A&minus;</span><span class="meta">Courses &middot; 3 days ago</span></div>\n  </div>\n</div>',
    tokens: ["--ds-surface-raised", "--ds-shadow-overlay", "--c-notif-badge-bg"], a11y: ["Unread state needs a text equivalent (visually hidden \"Unread\")."] },

  { id: "tooltip", name: "Tooltip", cat: "Overlays", from: "core",
    desc: "Short supplementary label on hover or focus. Never put essential information only in a tooltip.",
    html: '<span class="tooltip"><button class="btn btn--sm" aria-describedby="tt1">GPA</button><span role="tooltip" id="tt1">Cumulative, all terms</span></span>',
    tokens: ["--ds-text-default", "--ds-surface-raised"], a11y: ["Show on focus as well as hover; dismiss with Esc."] }
  ];

  var P = [
  { id: "pattern-form-step", name: "Form step", cat: "Patterns",
    desc: "One step of a multi-step request (from ADA step 2): progress, the questions, an aside, then actions.",
    html: '<div class="case" style="max-width:720px">\n  <ol class="hsteps"><li class="hs done"><span class="d">&#10003;</span>Request</li><li class="hs on" aria-current="step"><span class="d">2</span>Practitioner</li><li class="hs"><span class="d">3</span>Meeting</li><li class="hs"><span class="d">4</span>Outcome</li></ol>\n  <h3 style="margin:8px 0 0">Your healthcare practitioner</h3>\n  <p style="margin:0">We need a short form from a practitioner who knows your condition.</p>\n  <div class="stack" role="radiogroup" aria-label="How to share the form">\n    <button class="opt" role="radio" aria-checked="true"><span class="dot"></span><span><b>I\'ll upload it</b><span>PDF or photo of the signed form</span></span></button>\n    <button class="opt" role="radio" aria-checked="false"><span class="dot"></span><span><b>Contact my practitioner for me</b><span>We\'ll email them the form</span></span></button>\n  </div>\n  <label class="drop">' + I.upload + '<b>Drag the form here or browse</b>PDF, JPG or PNG, up to 10 MB</label>\n  <div class="callout info"><h4>Your information is private</h4><p>Only ADA Services sees your medical documents.</p></div>\n  <div class="row" style="justify-content:space-between"><button class="btn btn--link">Back</button><div class="row"><button class="btn">Save and finish later</button><button class="btn btn--pri">Continue</button></div></div>\n</div>' },

  { id: "pattern-dashboard", name: "Dashboard", cat: "Patterns",
    desc: "Portal home: header, main column ordered by urgency, sidebar with profile and documents.",
    html: '<div class="portal" style="border-radius:12px;overflow:hidden;border:1px solid var(--ds-border-default)">\n<div class="p-head" style="display:flex;align-items:center;gap:14px"><span class="p-logo">UNITY</span><nav class="p-nav" aria-label="Portal" style="display:flex"><button class="on" aria-current="page">Home</button><button>Degree Progress</button><button>Billing<span class="dot"></span></button></nav><span style="margin-left:auto;display:flex;gap:8px"><button class="icob" aria-label="Notifications">' + I.bell + '<span class="badge">2</span></button></span></div>\n<div style="display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:20px;padding:20px;background:var(--ds-surface-page)" class="s-dash">\n  <div class="stack" style="gap:20px">\n    <h3 style="margin:0">Good morning, Sam</h3>\n    <div class="panel"><div class="panel-h"><h4 style="margin:0">Needs your attention</h4></div><div class="panel-b"><div class="row" style="justify-content:space-between"><span>Post in ECOL 210 by Saturday</span><span class="chip you">Action needed</span></div><div class="row" style="justify-content:space-between"><span>Spring balance due 15 Jan</span><span class="chip you">Action needed</span></div></div></div>\n    <div class="ccard"><span class="eyebrow">Current course</span><h4 style="margin:0">Ecology of Northern Forests</h4><div class="kv"><span class="k">Next deadline</span><span>Thu 9 Jan</span></div><div class="kv"><span class="k">Last activity</span><span>2 days ago</span></div><div><a class="btn btn--pri" href="#">Go to course</a></div></div>\n  </div>\n  <div class="stack" style="gap:14px">\n    <div class="sbox"><div class="row"><span class="avatar sm">SR</span><b>Sam Rivera</b></div><div class="bar-track"><div class="bar-fill" style="width:65%"></div></div><span style="font-size:13px;color:var(--ds-text-subtle)">78 of 120 credits</span></div>\n    <div class="sbox"><div class="sbox-h"><h4 style="margin:0">My documents</h4></div><div class="doc"><span class="ftype">PDF</span><span class="t"><b>Student Handbook</b></span></div></div>\n  </div>\n</div></div>' },

  { id: "pattern-list-detail", name: "List / detail", cat: "Patterns",
    desc: "Pick from a list on the left, see detail on the right (Transfer Evaluation: my evaluations). Stacks on mobile.",
    html: '<div style="display:grid;grid-template-columns:minmax(200px,280px) minmax(0,1fr);gap:16px" class="s-ld">\n  <div class="panel"><div class="panel-h"><h4 style="margin:0">My evaluations</h4></div>\n    <div style="display:flex;flex-direction:column">\n      <button class="opt" aria-pressed="true" style="border-radius:0;border-width:0 0 1px 0"><span><b>Portland Community College</b><span>Official &middot; 24 credits</span></span></button>\n      <button class="opt" aria-pressed="false" style="border-radius:0;border-width:0"><span><b>Coursera (estimate)</b><span>Estimate &middot; 6 credits</span></span></button>\n    </div></div>\n  <div class="panel"><div class="panel-h"><div class="ph-t"><h4 style="margin:0">Portland Community College</h4><span class="sub">Evaluated 12 Nov</span></div><span class="chip done">Official</span></div>\n    <div class="panel-b"><div class="kv"><span class="k">Credits accepted</span><span>24 of 30</span></div><div class="kv"><span class="k">Applied to gen ed</span><span>15</span></div><div class="kv"><span class="k">Applied to electives</span><span>9</span></div><div class="row"><button class="btn">Download PDF</button><button class="btn btn--link">Ask a question</button></div></div></div>\n</div>' },

  { id: "pattern-settings", name: "Settings", cat: "Patterns",
    desc: "Profile details students can change, and notification preferences that apply immediately.",
    html: '<div class="panel" style="max-width:560px">\n  <div class="panel-h"><h4 style="margin:0">Notifications</h4></div>\n  <div class="panel-b">\n    <label class="toggle"><input type="checkbox" role="switch" checked> Email me about deadlines</label>\n    <label class="toggle"><input type="checkbox" role="switch" checked> Email me about billing</label>\n    <label class="toggle"><input type="checkbox" role="switch"> Text me about deadlines</label>\n  </div>\n  <div class="panel-h" style="border-top:1px solid var(--ds-border-divider)"><h4 style="margin:0">Contact details</h4><button class="btn btn--link">Edit</button></div>\n  <div class="panel-b"><div class="kv"><span class="k">Preferred name</span><span>Sam</span></div><div class="kv"><span class="k">Mobile</span><span>(207) 555-0142</span></div></div>\n</div>' },

  { id: "pattern-sign-in", name: "Sign in", cat: "Patterns",
    desc: "Centered card on the page background.",
    html: '<div style="display:grid;place-items:center;padding:32px;background:var(--ds-surface-page);border-radius:12px">\n  <div class="ccard" style="width:min(380px,100%);gap:16px">\n    <span class="p-mark" role="img" aria-label="Unity"></span>\n    <h3 style="margin:0">Sign in to your portal</h3>\n    <div class="field"><label for="u">Email</label><input id="u" type="email" autocomplete="username"></div>\n    <div class="field"><label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password"></div>\n    <button class="btn btn--pri">Sign in</button>\n    <button class="btn btn--link" style="align-self:center">Forgot your password?</button>\n  </div>\n</div>' }
  ];
  return { components: C, patterns: P };
})();
