/* HASTI Daily Memory Gate
   Requires:
   window.hastiSupabase
   window.hastiCurrentUser
*/
(() => {
  'use strict';

  const ADMIN_ID = 'e9b1236b-aa5e-4893-bb9f-0189c1352ff3';
  const TABLE = 'daily_memories';
  const BUCKET = 'H.H';

  let recorder = null;
  let audioChunks = [];
  let audioBlob = null;
  let audioStream = null;
  let todayEntry = null;
  let checking = false;
  let opening = false;
  let saving = false;
  let lastCheckedDate = '';

  const $ = (selector) => document.querySelector(selector);
  const sb = () => window.hastiSupabase || null;
  const user = () => window.hastiCurrentUser || null;

  function localDate() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function faDate(value) {
    return new Date(`${value}T12:00:00`).toLocaleDateString('fa-IR');
  }

  function faTime(value) {
    return value
      ? new Date(value).toLocaleTimeString('fa-IR', {
          hour: '2-digit',
          minute: '2-digit'
        })
      : '';
  }

  function notify(text) {
    if (typeof window.toast === 'function') {
      window.toast(text);
    } else {
      window.alert(text);
    }
  }

  function addStyles() {
    if ($('#hastiDailyStyles')) return;

    const style = document.createElement('style');
    style.id = 'hastiDailyStyles';

    style.textContent = `
      #hastiDailyGate {
        position:fixed;
        inset:0;
        z-index:10000;
        display:none;
        overflow:auto;
        padding:14px;
        background:radial-gradient(ellipse at 50% 0%,#42236c88,transparent 55%),#070711f5;
        backdrop-filter:blur(18px);
      }

      #hastiDailyGate.open {
        display:grid;
        place-items:center;
      }

      .hd-card {
        width:min(780px,100%);
        max-height:calc(100dvh - 28px);
        overflow:auto;
        border:1px solid #ffffff24;
        border-radius:23px;
        padding:clamp(17px,4vw,29px);
        background:linear-gradient(145deg,#21152fef,#0d0a19f5);
        box-shadow:0 25px 100px #000b;
        color:#fff;
      }

      .hd-row {
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:10px;
        flex-wrap:wrap;
      }

      .hd-kicker {
        font:10px "DM Sans",sans-serif;
        letter-spacing:2px;
        color:#d4a3ff;
      }

      .hd-title {
        font-size:clamp(23px,5vw,34px);
        margin:10px 0;
      }

      .hd-muted {
        color:#b9adc6;
        font-size:12px;
        line-height:2;
      }

      .hd-text {
        width:100%;
        min-height:110px;
        resize:vertical;
        border:1px solid #ffffff24;
        border-radius:14px;
        background:#080713;
        color:#fff;
        padding:13px;
        font:inherit;
        font-size:16px;
        line-height:2;
        outline:none;
      }

      .hd-actions {
        display:flex;
        flex-wrap:wrap;
        gap:9px;
        margin-top:12px;
      }

      .hd-btn {
        border:1px solid #ffffff28;
        border-radius:12px;
        background:#ffffff0d;
        color:#fff;
        padding:11px 15px;
        font:inherit;
        font-size:12px;
        cursor:pointer;
      }

      .hd-primary {
        border:0;
        background:linear-gradient(110deg,#ff80cd,#a487ff 65%,#7ce4f2);
        color:#160b22;
        font-weight:900;
      }

      .hd-btn:disabled {
        opacity:.5;
        cursor:not-allowed;
      }

      .hd-status {
        color:#ff9acb;
        font-size:11px;
        min-height:22px;
        margin-top:8px;
      }

      .hd-stars {
        display:flex;
        flex-wrap:wrap;
        gap:9px;
        margin:15px 0;
      }

      .hd-star {
        width:42px;
        height:42px;
        border:1px solid #d6a7ff55;
        border-radius:50%;
        background:radial-gradient(circle,#d9b4ff55,#8c5bd322 65%,transparent);
        color:#ffe7a9;
        font-size:21px;
        cursor:pointer;
        box-shadow:0 0 20px #b57aff22;
      }

      .hd-star.today {
        box-shadow:0 0 25px #c58aff99;
        border-color:#e0baff;
      }

      .hd-list {
        display:grid;
        gap:8px;
        max-height:230px;
        overflow:auto;
        margin-top:12px;
      }

      .hd-item {
        padding:12px;
        border:1px solid #ffffff16;
        border-radius:13px;
        background:#ffffff08;
      }

      .hd-item b {
        font-size:12px;
        color:#f5dcff;
      }

      .hd-item p {
        font-size:12px;
        line-height:1.9;
        color:#ddd2e9;
        white-space:pre-wrap;
        overflow-wrap:anywhere;
        margin:7px 0;
      }

      .hd-audio {
        width:100%;
        height:38px;
        margin-top:8px;
      }

      .hd-sep {
        height:1px;
        background:#ffffff18;
        margin:18px 0;
      }

      .hd-admin {
        margin-top:20px;
        padding-top:17px;
        border-top:1px solid #ffffff20;
      }

      #hdAdminShortcut {
        position:fixed;
        z-index:9997;
        bottom:16px;
        right:16px;
        display:none;
        border:1px solid #c58aff;
        background:#251638;
        color:white;
        border-radius:12px;
        padding:10px 13px;
        font:12px Vazirmatn,sans-serif;
        box-shadow:0 5px 25px #0008;
      }

      @media(max-width:600px) {
        #hastiDailyGate {
          padding:8px;
        }

        .hd-card {
          max-height:calc(100dvh - 16px);
          border-radius:17px;
        }

        .hd-star {
          width:38px;
          height:38px;
        }

        #hdAdminShortcut {
          bottom:10px;
          right:10px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  function buildGate() {
    addStyles();

    if ($('#hastiDailyGate')) return;

    const gate = document.createElement('div');
    gate.id = 'hastiDailyGate';

    gate.innerHTML = `
      <section class="hd-card" role="dialog" aria-modal="true" aria-labelledby="hdTitle">

        <div class="hd-row">
          <span class="hd-kicker">HASTI / DAILY MEMORY</span>
          <span class="hd-kicker" id="hdDate"></span>
        </div>

        <h2 class="hd-title" id="hdTitle">
          ستاره‌ی امروزت رو ثبت کن ✦
        </h2>

        <p class="hd-muted" id="hdIntro">
          قبل از ورود به جهان امروزت، یک خاطره یا حس از امروزت ثبت کن.
          می‌تونی بنویسی یا صدات رو ضبط کنی.
        </p>

        <textarea
          class="hd-text"
          id="hdContent"
          placeholder="امروز چه اتفاقی افتاد؟ چه حسی داری؟"
        ></textarea>

        <div class="hd-actions">
          <button class="hd-btn" id="hdRecord">
            🎙️ شروع ضبط صدا
          </button>

          <button class="hd-btn" id="hdStop" disabled>
            توقف ضبط
          </button>

          <button class="hd-btn hd-primary" id="hdSave">
            ثبت خاطره‌ی امروز ✦
          </button>

          <button class="hd-btn hd-primary" id="hdEnter" hidden>
            ورود به جهان من ✨
          </button>
        </div>

        <div class="hd-status" id="hdStatus" aria-live="polite"></div>

        <audio
          id="hdPreview"
          class="hd-audio"
          controls
          hidden
        ></audio>

        <div class="hd-sep"></div>

        <div class="hd-row">
          <b>مسیر ستاره‌های تو</b>
          <span class="hd-kicker" id="hdCount"></span>
        </div>

        <p class="hd-muted">
          هر روزی که خاطره‌ای ثبت کنی، یک ستاره به مسیرت اضافه می‌شه.
        </p>

        <div class="hd-stars" id="hdStars"></div>
        <div class="hd-list" id="hdHistory"></div>

        <div class="hd-admin" id="hdAdmin" hidden>
          <div class="hd-row">
            <b>دفتر خاطرات کاربران</b>
            <button class="hd-btn" id="hdReload">
              به‌روزرسانی
            </button>
          </div>

          <p class="hd-muted">
            این بخش فقط برای حساب صاحب سایت نمایش داده می‌شود.
          </p>

          <div class="hd-list" id="hdAdminList"></div>
        </div>

      </section>
    `;

    document.body.appendChild(gate);

    const shortcut = document.createElement('button');
    shortcut.id = 'hdAdminShortcut';
    shortcut.textContent = '✦ دفتر خاطرات کاربران';
    shortcut.addEventListener('click', openDailyGate);

    document.body.appendChild(shortcut);

    $('#hdRecord').addEventListener('click', startRecording);
    $('#hdStop').addEventListener('click', stopRecording);
    $('#hdSave').addEventListener('click', saveMemory);

    $('#hdEnter').addEventListener('click', () => {
      if (todayEntry) closeGate();
    });

    $('#hdReload').addEventListener('click', loadAdminMemories);
  }

  function setGate(open) {
    buildGate();

    $('#hastiDailyGate').classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  }

  function closeGate() {
    if (!todayEntry) return;
    setGate(false);
  }

  async function getTodayEntry() {
    const client = sb();
    const current = user();

    if (!client || !current) {
      throw new Error('اتصال حساب کاربری آماده نیست.');
    }

    const { data, error } = await client
      .from(TABLE)
      .select('*')
      .eq('user_id', current.id)
      .eq('entry_date', localDate())
      .maybeSingle();

    if (error) throw error;

    return data;
  }

  async function openDailyGate() {
    const client = sb();
    const current = user();

    if (!client || !current || opening) return;

    opening = true;

    buildGate();
    setGate(true);

    $('#hdDate').textContent = faDate(localDate());
    $('#hdAdmin').hidden = current.id !== ADMIN_ID;

    $('#hdAdminShortcut').style.display =
      current.id === ADMIN_ID ? 'block' : 'none';

    $('#hdIntro').textContent = 'در حال بررسی خاطره‌ی امروز…';
    $('#hdStatus').textContent = '';

    lastCheckedDate = localDate();
    $('#hastiDailyGate').dataset.date = lastCheckedDate;

    try {
      todayEntry = await getTodayEntry();

      const exists = Boolean(todayEntry);

      $('#hdContent').value = todayEntry?.content || '';
      $('#hdContent').disabled = exists;

      $('#hdSave').disabled = exists;
      $('#hdSave').textContent = exists
        ? 'امروز ثبت شده ✓'
        : 'ثبت خاطره‌ی امروز ✦';

      $('#hdRecord').disabled = exists;
      $('#hdEnter').hidden = !exists;

      $('#hdIntro').textContent = exists
        ? 'خاطره‌ی امروزت ثبت شده؛ می‌تونی وارد سایت بشی یا ستاره‌های قبلیت رو ببینی.'
        : 'قبل از ورود به جهان امروزت، یک خاطره یا حس از امروزت ثبت کن. می‌تونی بنویسی یا صدات رو ضبط کنی.';

      await loadHistory();

      if (current.id === ADMIN_ID) {
        await loadAdminMemories();
      }

    } catch (error) {
      $('#hdIntro').textContent =
        'دریافت اطلاعات انجام نشد: ' + (error.message || error);

      $('#hdSave').disabled = true;

      $('#hdStatus').textContent =
        'اتصال به جدول خاطرات را در Supabase بررسی کن.';
    } finally {
      opening = false;
    }
  }

  async function startRecording() {
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        !window.MediaRecorder
      ) {
        throw new Error('ضبط صدا در این مرورگر پشتیبانی نمی‌شود.');
      }

      audioStream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });

      audioChunks = [];

      const mime =
        MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : '';

      recorder = new MediaRecorder(
        audioStream,
        mime ? { mimeType: mime } : undefined
      );

      recorder.ondataavailable = event => {
        if (event.data?.size) {
          audioChunks.push(event.data);
        }
      };

      recorder.onstop = () => {
        audioBlob = new Blob(audioChunks, {
          type: recorder.mimeType || 'audio/webm'
        });

        const preview = $('#hdPreview');

        preview.src = URL.createObjectURL(audioBlob);
        preview.hidden = false;

        $('#hdStatus').textContent =
          'ضبط آماده است؛ می‌تونی گوش بدی و بعد ثبت کنی.';

        audioStream?.getTracks().forEach(track => track.stop());
        audioStream = null;
      };

      recorder.start();

      $('#hdRecord').disabled = true;
      $('#hdStop').disabled = false;

      $('#hdStatus').textContent = 'در حال ضبط صدا…';

    } catch (error) {
      notify('ضبط صدا شروع نشد: ' + (error.message || error));
    }
  }

  function stopRecording() {
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }

    $('#hdRecord').disabled = false;
    $('#hdStop').disabled = true;
  }

  async function saveMemory() {
    const client = sb();
    const current = user();

    if (!client || !current) {
      return notify('ابتدا وارد حساب کاربری شو.');
    }

    if (saving) return;

    if (recorder && recorder.state !== 'inactive') {
      await new Promise(resolve => {
        recorder.addEventListener('stop', resolve, { once: true });
        stopRecording();
      });
    }

    const content = $('#hdContent').value.trim();

    if (!content && !audioBlob) {
      return notify('یک متن بنویس یا صدایت را ضبط کن.');
    }

    const saveButton = $('#hdSave');
    saving = true;

    saveButton.disabled = true;
    saveButton.textContent = 'در حال ذخیره…';

    $('#hdStatus').textContent = '';

    try {
      let audioUrl = null;

      if (audioBlob) {
        const extension =
          audioBlob.type.includes('mp4') ? 'm4a' : 'webm';

        const path =
          `daily-voice/${current.id}/${localDate()}-${Date.now()}.${extension}`;

        const { data, error } = await client.storage
          .from(BUCKET)
          .upload(path, audioBlob, {
            contentType: audioBlob.type || 'audio/webm',
            upsert: false
          });

        if (error) throw error;

        audioUrl = client.storage
          .from(BUCKET)
          .getPublicUrl(data.path)
          .data.publicUrl;
      }

      const row = {
        user_id: current.id,
        entry_date: localDate(),
        content: content || null,
        audio_url: audioUrl
      };

      const { error } = await client
        .from(TABLE)
        .insert(row);

      if (error) throw error;

      todayEntry = row;

      $('#hdContent').disabled = true;
      $('#hdSave').textContent = 'امروز ثبت شده ✓';
      $('#hdRecord').disabled = true;
      $('#hdEnter').hidden = false;

      $('#hdIntro').textContent =
        'خاطره‌ی امروزت با موفقیت ثبت شد. ستاره‌ی امروز به مسیرت اضافه شد ✨';

      $('#hdStatus').textContent =
        'حالا می‌تونی وارد سایت بشی.';

      await loadHistory();

      if (current.id === ADMIN_ID) {
        await loadAdminMemories();
      }

      notify('خاطره‌ی امروزت ثبت شد ✨');

    } catch (error) {
      saveButton.disabled = false;
      saveButton.textContent = 'ثبت خاطره‌ی امروز ✦';

      $('#hdStatus').textContent =
        error.message || String(error);

      notify('ذخیره انجام نشد: ' + (error.message || error));
    } finally {
      saving = false;
    }
  }

  function createMemoryCard(row, showUser = false) {
    const item = document.createElement('article');
    item.className = 'hd-item';

    const title = document.createElement('b');

    title.textContent =
      `${showUser ? `کاربر ${row.user_id} · ` : ''}✦ ${faDate(row.entry_date)} · ${faTime(row.created_at)}`;

    const content = document.createElement('p');
    content.textContent = row.content || 'خاطره‌ی صوتی';

    item.append(title, content);

    if (row.audio_url) {
      const audio = document.createElement('audio');

      audio.className = 'hd-audio';
      audio.controls = true;
      audio.preload = 'none';
      audio.src = row.audio_url;

      item.appendChild(audio);
    }

    return item;
  }

  async function loadHistory() {
    const client = sb();
    const current = user();

    if (!client || !current) return;

    const { data, error } = await client
      .from(TABLE)
      .select('id,entry_date,content,audio_url,created_at')
      .eq('user_id', current.id)
      .order('entry_date', { ascending: true })
      .limit(365);

    if (error) {
      $('#hdHistory').textContent =
        'تاریخچه بارگذاری نشد: ' + error.message;
      return;
    }

    const rows = data || [];

    $('#hdCount').textContent = `${rows.length} ستاره`;

    const stars = $('#hdStars');
    stars.replaceChildren();

    rows.forEach(row => {
      const star = document.createElement('button');

      star.className =
        'hd-star' +
        (row.entry_date === localDate() ? ' today' : '');

      star.textContent = '✦';
      star.title = faDate(row.entry_date);
      star.setAttribute('aria-label', faDate(row.entry_date));

      star.addEventListener('click', () => {
        const history = $('#hdHistory');
        history.prepend(createMemoryCard(row));
      });

      stars.appendChild(star);
    });

    const history = $('#hdHistory');
    history.replaceChildren();

    rows.slice().reverse().slice(0, 10).forEach(row => {
      history.appendChild(createMemoryCard(row));
    });
  }

  async function loadAdminMemories() {
    const client = sb();
    const current = user();

    if (!client || !current || current.id !== ADMIN_ID) {
      return;
    }

    const list = $('#hdAdminList');
    list.textContent = 'در حال دریافت خاطرات کاربران…';

    const { data, error } = await client
      .from(TABLE)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error) {
      list.textContent =
        'خطا در دریافت خاطرات: ' + error.message;
      return;
    }

    list.replaceChildren();

    (data || []).forEach(row => {
      list.appendChild(createMemoryCard(row, true));
    });

    if (!data?.length) {
      list.textContent = 'هنوز خاطره‌ای ثبت نشده است.';
    }
  }

  function hideGateForLogout() {
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch (_) {}
    }

    audioStream?.getTracks().forEach(track => track.stop());
    audioStream = null;
    audioChunks = [];
    audioBlob = null;

    if ($('#hastiDailyGate')) {
      $('#hastiDailyGate').classList.remove('open');
    }

    if ($('#hdAdminShortcut')) {
      $('#hdAdminShortcut').style.display = 'none';
    }

    document.body.style.overflow = '';
  }

  // بررسی تغییر روز محلی؛ هر ۱۵ ثانیه و هنگام بازگشت به تب
  setInterval(async () => {
    if (!user() || checking) return;

    const nowDate = localDate();

    if (nowDate === lastCheckedDate) return;

    checking = true;

    try {
      lastCheckedDate = nowDate;
      todayEntry = await getTodayEntry();

      if (!todayEntry) {
        await openDailyGate();
      } else if (
        $('#hastiDailyGate')?.classList.contains('open')
      ) {
        await openDailyGate();
      }

    } catch (error) {
      console.warn('HASTI daily-memory date check:', error);

    } finally {
      checking = false;
    }
  }, 15000);

  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !user()) return;

    if (localDate() !== lastCheckedDate) {
      lastCheckedDate = localDate();
      await openDailyGate();
    }
  });

  window.openDailyGate = openDailyGate;
  window.hastiHideDailyGate = hideGateForLogout;
  window.hastiLoadAdminMemories = loadAdminMemories;

})();
