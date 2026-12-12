/* ============================================================
   FRADPAIX ADMIN — scrolling-strip.js
   Manage the scrolling marquee strip:
     - Enable / disable the strip
     - Add, edit, delete, reorder, activate/deactivate messages
     - Change direction, speed, colors, font-size, letter-spacing
     - Toggle dot separators
     - Live preview before publishing
     - Save & publish to Supabase (reflected on site without redeploy)
   ============================================================ */

(function () {
  'use strict';

  /* ---- Speed map: label → animation duration (seconds) ---- */
  var SPEED_MAP = { slow: 48, normal: 28, fast: 14 };

  /* ---- State ---- */
  var _client  = null;
  var _config  = null;   // current config row (from DB)
  var _msgs    = [];     // current message rows (from DB, all inc inactive)
  var _draft   = null;   // working copy of config (not yet published)
  var _draftMsgs = [];   // working copy of messages (not yet published)

  /* ---- Drag state ---- */
  var _dragIdx = null;

  /* ---- Helpers ---- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---- Default config (used when DB row is missing) ---- */
  function defaultConfig() {
    return {
      id: 1,
      enabled: true,
      direction: 'left',
      speed: 'normal',
      bg_color: '#00bfbf',
      text_color: '#0d0d0d',
      font_size: '0.78rem',
      letter_spacing: '0.15em',
      show_dots: true
    };
  }

  /* ============================================================
     MAIN
  ============================================================ */
  async function main() {
    var ctx = await AdminGuard.requireAdmin();
    if (!ctx) return;
    _client = ctx.client;

    var layout = AdminLayout.init('scrolling-strip');
    AdminLayout.setUser(ctx);
    var c = layout.content;

    /* ---- Load from DB ---- */
    await loadData();

    /* ---- Build UI ---- */
    buildUI(c);
  }

  /* ---- Load config + messages from Supabase ---- */
  async function loadData() {
    try {
      var cfgRes = await _client.from('scrolling_strip_config').select('*').limit(1);
      _config = (cfgRes.data && cfgRes.data[0]) ? cfgRes.data[0] : defaultConfig();
    } catch (e) {
      _config = defaultConfig();
    }

    try {
      var msgRes = await _client
        .from('scrolling_strip_messages')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('id', { ascending: true });
      _msgs = (msgRes.data && Array.isArray(msgRes.data)) ? msgRes.data : [];
    } catch (e) {
      _msgs = [];
    }

    _draft     = cloneObj(_config);
    _draftMsgs = cloneObj(_msgs);
  }

  /* ============================================================
     UI BUILD
  ============================================================ */
  function buildUI(c) {

    /* ---- Publish bar ---- */
    var pubBar = document.createElement('div');
    pubBar.className = 'publish-bar';
    pubBar.id = 'strip-pub-bar';
    pubBar.innerHTML =
      '<div class="publish-bar__label">Changes are <strong>drafts</strong> until you publish. ' +
      'The live website updates immediately on publish.</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<button class="btn btn--ghost btn--sm" id="strip-discard">Discard Changes</button>' +
      '<button class="btn btn--primary" id="strip-publish">Save &amp; Publish</button>' +
      '</div>';
    c.appendChild(pubBar);

    /* ---- Preview panel ---- */
    var previewPanel = document.createElement('div');
    previewPanel.className = 'panel';
    previewPanel.innerHTML =
      '<div class="panel__head"><h2>Live Preview</h2>' +
      '<span style="font-size:0.72rem;color:var(--a-muted)">Updates as you edit settings below</span></div>' +
      '<div class="panel__body" style="padding:0"><div class="strip-preview-wrap" id="preview-wrap">' +
      '<span class="strip-preview-label">PREVIEW</span>' +
      '<div class="strip-preview-inner" id="preview-inner">' +
      '<div class="strip-preview-track" id="preview-track"></div>' +
      '</div></div></div>';
    c.appendChild(previewPanel);

    /* ---- Strip enable toggle + config panel ---- */
    var cfgPanel = document.createElement('div');
    cfgPanel.className = 'panel';
    cfgPanel.id = 'strip-cfg-panel';
    c.appendChild(cfgPanel);
    buildConfigPanel(cfgPanel);

    /* ---- Messages panel ---- */
    var msgPanel = document.createElement('div');
    msgPanel.className = 'panel';
    msgPanel.id = 'strip-msg-panel';
    c.appendChild(msgPanel);
    buildMessagesPanel(msgPanel);

    /* ---- Wire publish / discard ---- */
    document.getElementById('strip-publish').addEventListener('click', publishAll);
    document.getElementById('strip-discard').addEventListener('click', function () {
      _draft     = cloneObj(_config);
      _draftMsgs = cloneObj(_msgs);
      buildConfigPanel(document.getElementById('strip-cfg-panel'));
      buildMessagesPanel(document.getElementById('strip-msg-panel'));
      updatePreview();
      Toast.ok('Changes discarded.');
    });

    /* ---- Initial preview render ---- */
    updatePreview();
  }

  /* ============================================================
     CONFIG PANEL
  ============================================================ */
  function buildConfigPanel(panel) {
    panel.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'panel__head';
    head.innerHTML =
      '<h2>Strip Settings</h2>' +
      '<label class="strip-toggle">' +
      '<span>Strip enabled</span>' +
      '<span class="toggle-switch">' +
      '<input type="checkbox" id="cfg-enabled"' + (_draft.enabled ? ' checked' : '') + ' />' +
      '<span class="toggle-track"></span>' +
      '</span>' +
      '</label>';
    panel.appendChild(head);

    var body = document.createElement('div');
    body.className = 'panel__body';

    body.innerHTML =
      '<div class="cfg-grid">' +

      /* Direction */
      '<div><label>Scroll Direction</label>' +
      '<select id="cfg-direction">' +
      '<option value="left"'  + (_draft.direction === 'left'  ? ' selected' : '') + '>← Left (default)</option>' +
      '<option value="right"' + (_draft.direction === 'right' ? ' selected' : '') + '>→ Right</option>' +
      '</select></div>' +

      /* Speed */
      '<div><label>Scroll Speed</label>' +
      '<select id="cfg-speed">' +
      '<option value="slow"'   + (_draft.speed === 'slow'   ? ' selected' : '') + '>Slow</option>' +
      '<option value="normal"' + (_draft.speed === 'normal' ? ' selected' : '') + '>Normal</option>' +
      '<option value="fast"'   + (_draft.speed === 'fast'   ? ' selected' : '') + '>Fast</option>' +
      '</select></div>' +

      /* Background color */
      '<div><label>Background Color</label>' +
      '<div class="color-row">' +
      '<input type="color" id="cfg-bg-picker" value="' + esc(_draft.bg_color) + '" />' +
      '<input type="text"  id="cfg-bg-text"   value="' + esc(_draft.bg_color) + '" placeholder="#00bfbf" />' +
      '</div></div>' +

      /* Text color */
      '<div><label>Text Color</label>' +
      '<div class="color-row">' +
      '<input type="color" id="cfg-txt-picker" value="' + esc(_draft.text_color) + '" />' +
      '<input type="text"  id="cfg-txt-text"   value="' + esc(_draft.text_color) + '" placeholder="#0d0d0d" />' +
      '</div></div>' +

      /* Font size */
      '<div><label>Font Size</label>' +
      '<input type="text" id="cfg-font-size" value="' + esc(_draft.font_size) + '" placeholder="0.78rem" />' +
      '<div style="font-size:0.72rem;color:var(--a-muted);margin-top:3px">CSS value, e.g. 0.78rem, 13px</div>' +
      '</div>' +

      /* Letter spacing */
      '<div><label>Letter Spacing</label>' +
      '<input type="text" id="cfg-letter-spacing" value="' + esc(_draft.letter_spacing) + '" placeholder="0.15em" />' +
      '<div style="font-size:0.72rem;color:var(--a-muted);margin-top:3px">CSS value, e.g. 0.15em, 2px</div>' +
      '</div>' +

      /* Dot separators */
      '<div class="full" style="display:flex;align-items:center;gap:12px;padding-top:4px">' +
      '<label class="strip-toggle">' +
      '<span style="color:#fff;font-size:0.82rem">Show dot separators between messages</span>' +
      '<span class="toggle-switch">' +
      '<input type="checkbox" id="cfg-dots"' + (_draft.show_dots ? ' checked' : '') + ' />' +
      '<span class="toggle-track"></span>' +
      '</span></label></div>' +

      '</div>';/* end cfg-grid */

    panel.appendChild(body);

    /* ---- Wire all config controls to draft + preview ---- */
    function wireCheck(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', function () {
        _draft[key] = el.checked;
        updatePreview();
      });
    }
    function wireSelect(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', function () {
        _draft[key] = el.value;
        updatePreview();
      });
    }
    function wireColorPair(pickerId, textId, key) {
      var picker = document.getElementById(pickerId);
      var text   = document.getElementById(textId);
      if (!picker || !text) return;
      picker.addEventListener('input', function () {
        text.value = picker.value;
        _draft[key] = picker.value;
        updatePreview();
      });
      text.addEventListener('input', function () {
        _draft[key] = text.value.trim();
        if (/^#[0-9a-fA-F]{6}$/.test(_draft[key])) picker.value = _draft[key];
        updatePreview();
      });
    }
    function wireText(id, key) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        _draft[key] = el.value.trim();
        updatePreview();
      });
    }

    wireCheck('cfg-enabled',         'enabled');
    wireSelect('cfg-direction',       'direction');
    wireSelect('cfg-speed',           'speed');
    wireColorPair('cfg-bg-picker',  'cfg-bg-text',  'bg_color');
    wireColorPair('cfg-txt-picker', 'cfg-txt-text', 'text_color');
    wireText('cfg-font-size',         'font_size');
    wireText('cfg-letter-spacing',    'letter_spacing');
    wireCheck('cfg-dots',             'show_dots');
  }

  /* ============================================================
     MESSAGES PANEL
  ============================================================ */
  function buildMessagesPanel(panel) {
    panel.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'panel__head';
    head.innerHTML =
      '<h2>Messages</h2>' +
      '<span style="font-size:0.72rem;color:var(--a-muted)">Drag to reorder · click status pill to toggle active</span>';
    panel.appendChild(head);

    var body = document.createElement('div');
    body.className = 'panel__body';
    panel.appendChild(body);

    /* ---- Message list ---- */
    var list = document.createElement('ul');
    list.className = 'msg-list';
    list.id = 'msg-list';
    body.appendChild(list);
    renderMessageList(list);

    /* ---- Add message row ---- */
    var addRow = document.createElement('div');
    addRow.className = 'add-msg-row';
    addRow.innerHTML =
      '<input type="text" id="new-msg-input" placeholder="Type a new message…" maxlength="120" />' +
      '<button class="btn btn--primary" id="new-msg-btn">Add</button>';
    body.appendChild(addRow);

    document.getElementById('new-msg-btn').addEventListener('click', addMessage);
    document.getElementById('new-msg-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addMessage(); }
    });
  }

  /* ---- Render/re-render the draggable message list ---- */
  function renderMessageList(list) {
    if (!list) list = document.getElementById('msg-list');
    if (!list) return;
    list.innerHTML = '';

    _draftMsgs.forEach(function (msg, idx) {
      var li = document.createElement('li');
      li.className = 'msg-item' + (msg.active ? '' : ' inactive');
      li.dataset.idx = idx;
      li.draggable = true;

      /* drag handle */
      var handle = document.createElement('span');
      handle.className = 'msg-drag-handle';
      handle.textContent = '⠿';
      handle.title = 'Drag to reorder';

      /* text */
      var textSpan = document.createElement('span');
      textSpan.className = 'msg-text';
      textSpan.textContent = msg.text;

      /* status pill */
      var pill = document.createElement('span');
      pill.className = 'msg-status-pill ' + (msg.active ? 'active' : 'inactive');
      pill.textContent = msg.active ? 'Active' : 'Inactive';
      pill.title = msg.active ? 'Click to deactivate' : 'Click to activate';

      /* action buttons */
      var actions = document.createElement('div');
      actions.className = 'msg-actions';

      var editBtn = document.createElement('button');
      editBtn.textContent = 'Edit';
      editBtn.title = 'Edit message text';

      var delBtn = document.createElement('button');
      delBtn.className = 'del';
      delBtn.textContent = '✕';
      delBtn.title = 'Delete message';

      actions.append(editBtn, delBtn);
      li.append(handle, textSpan, pill, actions);
      list.appendChild(li);

      /* ---- Events ---- */

      /* Toggle active */
      pill.addEventListener('click', function () {
        _draftMsgs[idx].active = !_draftMsgs[idx].active;
        renderMessageList();
        updatePreview();
      });

      /* Edit */
      editBtn.addEventListener('click', function () {
        var current = _draftMsgs[idx].text;
        var newText = prompt('Edit message:', current);
        if (newText === null) return;         // cancelled
        newText = newText.trim();
        if (!newText) { Toast.err('Message cannot be empty.'); return; }
        _draftMsgs[idx].text = newText;
        renderMessageList();
        updatePreview();
      });

      /* Delete */
      delBtn.addEventListener('click', function () {
        if (!confirm('Delete "' + _draftMsgs[idx].text + '"?')) return;
        _draftMsgs.splice(idx, 1);
        renderMessageList();
        updatePreview();
      });

      /* ---- Drag & drop reordering ---- */
      li.addEventListener('dragstart', function (e) {
        _dragIdx = idx;
        e.dataTransfer.effectAllowed = 'move';
        li.style.opacity = '0.4';
      });
      li.addEventListener('dragend', function () {
        li.style.opacity = '';
        document.querySelectorAll('.msg-item.drag-over')
          .forEach(function (el) { el.classList.remove('drag-over'); });
      });
      li.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        li.classList.add('drag-over');
      });
      li.addEventListener('dragleave', function () {
        li.classList.remove('drag-over');
      });
      li.addEventListener('drop', function (e) {
        e.preventDefault();
        li.classList.remove('drag-over');
        if (_dragIdx === null || _dragIdx === idx) return;
        var moved = _draftMsgs.splice(_dragIdx, 1)[0];
        _draftMsgs.splice(idx, 0, moved);
        _dragIdx = null;
        renderMessageList();
        updatePreview();
      });
    });

    if (_draftMsgs.length === 0) {
      list.innerHTML = '<li style="color:var(--a-muted);padding:16px 0;text-align:center;font-size:0.82rem">No messages yet. Add one below.</li>';
    }
  }

  /* ---- Add a new message ---- */
  function addMessage() {
    var input = document.getElementById('new-msg-input');
    if (!input) return;
    var text = input.value.trim();
    if (!text) { Toast.err('Please type a message first.'); return; }
    _draftMsgs.push({
      id: null,              // null = not yet in DB
      text: text,
      active: true,
      sort_order: _draftMsgs.length
    });
    input.value = '';
    renderMessageList();
    updatePreview();
    Toast.ok('Message added. Publish to make it live.');
  }

  /* ============================================================
     LIVE PREVIEW
  ============================================================ */
  function updatePreview() {
    var wrap   = document.getElementById('preview-wrap');
    var inner  = document.getElementById('preview-inner');
    var track  = document.getElementById('preview-track');
    if (!wrap || !inner || !track) return;

    var d = _draft;

    /* Strip visibility */
    wrap.style.display = d.enabled ? '' : 'none';

    /* Background */
    inner.style.background = d.bg_color || '#00bfbf';

    /* Active messages */
    var active = _draftMsgs.filter(function (m) { return m.active; });
    if (!active.length) {
      track.innerHTML = '<span style="color:' + esc(d.text_color) + ';font-size:' + esc(d.font_size) +
        ';letter-spacing:' + esc(d.letter_spacing) + '">NO ACTIVE MESSAGES</span>';
      return;
    }

    /* Build HTML (doubled for seamless loop) */
    var items = active.map(function (m) {
      var item = '<span style="color:' + esc(d.text_color) +
        ';font-size:' + esc(d.font_size) +
        ';letter-spacing:' + esc(d.letter_spacing) + '">' +
        esc(m.text) + '</span>';
      if (d.show_dots) {
        item += '<span style="color:' + esc(d.text_color) + ';font-size:' + esc(d.font_size) + '">·</span>';
      }
      return item;
    }).join('');

    track.innerHTML = items + items;   // doubled for seamless CSS loop

    /* Direction */
    track.classList.toggle('direction-right', d.direction === 'right');

    /* Speed */
    var dur = SPEED_MAP[d.speed] || 28;
    track.style.animationDuration = dur + 's';
  }

  /* ============================================================
     PUBLISH
  ============================================================ */
  async function publishAll() {
    var btn = document.getElementById('strip-publish');
    if (btn) { btn.disabled = true; btn.textContent = 'Publishing…'; }

    try {
      /* 1. Save config */
      var cfgPayload = {
        enabled:        _draft.enabled,
        direction:      _draft.direction,
        speed:          _draft.speed,
        bg_color:       _draft.bg_color  || '#00bfbf',
        text_color:     _draft.text_color || '#0d0d0d',
        font_size:      _draft.font_size  || '0.78rem',
        letter_spacing: _draft.letter_spacing || '0.15em',
        show_dots:      _draft.show_dots,
        updated_at:     new Date().toISOString()
      };

      var cfgRes = await _client
        .from('scrolling_strip_config')
        .update(cfgPayload)
        .eq('id', _config.id || 1);

      if (cfgRes.error) throw new Error('Config save failed: ' + cfgRes.error.message);

      /* 2. Sync messages:
            a) Delete all existing DB rows
            b) Insert all draft rows in current order
         This is the simplest reliable approach for small lists. */

      /* a) Delete all current rows */
      var delRes = await _client
        .from('scrolling_strip_messages')
        .delete()
        .gte('id', 0);    // gte(0) matches all rows; RLS restricts to admin

      if (delRes.error) throw new Error('Message sync failed: ' + delRes.error.message);

      /* b) Insert draft rows in order */
      if (_draftMsgs.length > 0) {
        var insertRows = _draftMsgs.map(function (m, i) {
          return {
            text:       m.text,
            active:     m.active,
            sort_order: i,
            updated_at: new Date().toISOString()
          };
        });

        var insRes = await _client
          .from('scrolling_strip_messages')
          .insert(insertRows);

        if (insRes.error) throw new Error('Message insert failed: ' + insRes.error.message);
      }

      /* 3. Reload from DB so local state matches server */
      await loadData();

      /* 4. Invalidate the public-site cache so the next visitor gets fresh data */
      try {
        localStorage.removeItem('fradpaix-strip-v1');
      } catch (e) { /* ignore */ }

      Toast.ok('Published! Live website will reflect changes immediately.');

    } catch (err) {
      Toast.err(err.message || 'Publish failed.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Save & Publish'; }
    }
  }

  main();
})();
