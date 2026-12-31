import * as bootstrap from 'bootstrap';
import Swal from 'sweetalert2';
import DataTable from 'datatables.net-bs5';
import 'datatables.net-bs5/css/dataTables.bootstrap5.css';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);
window.bootstrap = bootstrap;
window.Swal = Swal;
window.Chart = Chart;

const swalTheme = { confirmButtonColor: '#E8613C', cancelButtonColor: '#6E665D' };
window.confirmDialog = (opts) => Swal.fire({
  icon: 'warning',
  showCancelButton: true,
  confirmButtonText: 'Ya, lanjutkan',
  cancelButtonText: 'Batal',
  ...swalTheme,
  ...opts,
});

/* ---------------- Moodly Toast System ---------------- */
window.moodlyToast = (type = 'info', message = '', action = null) => {
  const stack = document.getElementById('mToastStack');
  if (!stack || !message) return;

  const el = document.createElement('div');
  el.className = `m-toast is-${type}`;
  const iconSvg = type === 'success'
    ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3E9B65" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
    : type === 'error'
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B83227" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F3A386" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';

  el.innerHTML = `${iconSvg}<span></span>`;
  el.querySelector('span').textContent = message;

  if (action?.href && action?.label) {
    const link = document.createElement('a');
    link.href = action.href;
    link.textContent = action.label;
    link.style.cssText = 'margin-left:6px;text-decoration:underline;font-weight:700;color:var(--color-text-brand);white-space:nowrap;';
    if (type === 'info') link.style.color = '#F3A386';
    el.appendChild(link);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Tutup');
  closeBtn.style.cssText = 'border:none;background:transparent;color:inherit;opacity:.6;padding:0 2px;cursor:pointer;font-size:16px;line-height:1';
  closeBtn.innerHTML = '&times;';
  el.appendChild(closeBtn);

  const remove = () => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity .18s ease, transform .18s ease';
    setTimeout(() => el.remove(), 180);
  };
  closeBtn.addEventListener('click', remove);
  stack.appendChild(el);
  setTimeout(remove, action ? 5500 : 3400);
};

/* ---------------- Landing Hero Before–After Interactive Card ---------------- */
function initLandingHero() {
  const stage = document.getElementById('heroBaStage');
  if (!stage) return;

  const setSplit = (clientX) => {
    const rect = stage.getBoundingClientRect();
    const pct = Math.max(6, Math.min(94, ((clientX - rect.left) / rect.width) * 100));
    stage.style.setProperty('--split', `${pct.toFixed(1)}%`);
  };

  let dragging = false;
  stage.addEventListener('pointerdown', (e) => {
    dragging = true;
    stage.setPointerCapture(e.pointerId);
    setSplit(e.clientX);
  });
  stage.addEventListener('pointermove', (e) => {
    if (dragging) setSplit(e.clientX);
  });
  stage.addEventListener('pointerup', () => { dragging = false; });
  stage.addEventListener('pointercancel', () => { dragging = false; });

  const afterMoodWrap = document.getElementById('heroAfterMood');
  const afterLabel = document.getElementById('heroAfterLabel');
  const moodPanels = document.querySelectorAll('[data-hero-mood]');
  const chips = document.querySelectorAll('[data-hero-chip]');
  const slider = document.getElementById('heroIntensity');
  const sliderVal = document.getElementById('heroIntensityVal');

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const target = chip.dataset.heroChip;
      chips.forEach((c) => c.classList.toggle('is-selected', c === chip));
      moodPanels.forEach((p) => p.classList.toggle('d-none', p.dataset.heroMood !== target));
      if (afterLabel) afterLabel.textContent = `Sesudah · ${chip.dataset.label}`;
    });
  });

  if (slider) {
    const syncIntensity = () => {
      const v = Number(slider.value);
      slider.style.setProperty('--pct', `${v}%`);
      if (sliderVal) sliderVal.textContent = `${v}%`;
      if (afterMoodWrap) afterMoodWrap.style.opacity = (v / 100).toFixed(2);
    };
    slider.addEventListener('input', syncIntensity);
    syncIntensity();
  }
}

/* ---------------- Draft Foto Saya Filter Chips ---------------- */
function initDraftFilters() {
  const wrap = document.getElementById('draftFilters');
  const grid = document.getElementById('draftGrid');
  if (!wrap || !grid) return;

  const buttons = wrap.querySelectorAll('[data-filter]');
  const cards = grid.querySelectorAll('[data-mode]');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      buttons.forEach((b) => b.classList.toggle('is-active', b === btn));
      cards.forEach((card) => {
        card.classList.toggle('d-none', f !== 'all' && card.dataset.mode !== f);
      });
    });
  });
}

/* ---------------- Auth Pending Draft Banner ---------------- */
function initAuthPendingBanner() {
  const banner = document.getElementById('pendingDraftBanner');
  const textEl = document.getElementById('pendingDraftText');
  if (!banner || !textEl) return;

  try {
    const raw = sessionStorage.getItem('moodly_pending_draft');
    if (raw) {
      const info = JSON.parse(raw);
      if (info?.filename) {
        textEl.textContent = `Draft "${info.filename}" (${info.modeLabel || 'Edit'}) menunggu. Masuk untuk menyimpan draft & presetmu.`;
      }
    }
  } catch {
    // ignore storage errors
  }
}

/* ---------------- Bulk Multi-Select Delete (Draft & Preset) ---------------- */
function initBulkSelect() {
  document.querySelectorAll('[data-bulk-scope]').forEach((scope) => {
    const toggleBtn = scope.querySelector('[data-bulk-toggle]');
    const cancelBtn = scope.querySelector('[data-bulk-cancel]');
    const selectAll = scope.querySelector('[data-bulk-all]');
    const countEl = scope.querySelector('[data-bulk-count]');
    const form = scope.querySelector('[data-bulk-form]');
    const inputsWrap = scope.querySelector('[data-bulk-inputs]');
    const submitBtn = scope.querySelector('[data-bulk-submit]');
    if (!toggleBtn || !form) return;

    const getVisibleChecks = () =>
      Array.from(scope.querySelectorAll('[data-bulk-check]')).filter(
        (cb) => !cb.closest('[data-bulk-card]')?.classList.contains('d-none'),
      );

    const syncBulk = () => {
      const checks = Array.from(scope.querySelectorAll('[data-bulk-check]'));
      const checked = checks.filter((cb) => cb.checked);
      checks.forEach((cb) => {
        cb.closest('[data-bulk-card]')?.classList.toggle('is-checked', cb.checked);
      });
      if (countEl) countEl.textContent = `${checked.length} dipilih`;
      if (submitBtn) submitBtn.disabled = checked.length === 0;
      const visible = getVisibleChecks();
      if (selectAll) {
        selectAll.checked = visible.length > 0 && visible.every((cb) => cb.checked);
        selectAll.indeterminate = checked.length > 0 && !selectAll.checked;
      }
      if (inputsWrap) {
        inputsWrap.innerHTML = '';
        checked.forEach((cb) => {
          const inp = document.createElement('input');
          inp.type = 'hidden';
          inp.name = 'ids[]';
          inp.value = cb.value;
          inputsWrap.appendChild(inp);
        });
      }
    };

    const setSelecting = (on) => {
      scope.classList.toggle('is-selecting', on);
      if (!on) {
        scope.querySelectorAll('[data-bulk-check]').forEach((cb) => { cb.checked = false; });
      }
      syncBulk();
    };

    toggleBtn.addEventListener('click', () => {
      setSelecting(!scope.classList.contains('is-selecting'));
    });
    cancelBtn?.addEventListener('click', () => setSelecting(false));

    selectAll?.addEventListener('change', () => {
      getVisibleChecks().forEach((cb) => { cb.checked = selectAll.checked; });
      syncBulk();
    });

    scope.querySelectorAll('[data-bulk-check]').forEach((cb) => {
      cb.addEventListener('change', syncBulk);
    });

    // Klik kartu saat mode pilih akan toggle centang
    scope.querySelectorAll('[data-bulk-card]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (!scope.classList.contains('is-selecting')) return;
        if (e.target.closest('input, button, form, .dropdown')) return;
        e.preventDefault();
        const cb = card.querySelector('[data-bulk-check]');
        if (cb) {
          cb.checked = !cb.checked;
          syncBulk();
        }
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const count = scope.querySelectorAll('[data-bulk-check]:checked').length;
      if (count === 0) return;
      const noun = form.dataset.bulkNoun || 'item';
      const r = await window.confirmDialog({
        title: `Hapus ${count} ${noun}?`,
        text: `Semua ${noun} yang dipilih akan dihapus dari daftar.`,
        confirmButtonText: 'Ya, hapus',
      });
      if (r.isConfirmed) form.submit();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Konfirmasi hapus (SweetAlert2)
  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await window.confirmDialog({
        title: form.dataset.confirm,
        text: form.dataset.text || '',
      });
      if (r.isConfirmed) form.submit();
    });
  });

  // DataTables
  document.querySelectorAll('table[data-datatable]').forEach((t) => {
    new DataTable(t, {
      language: {
        search: 'Cari:',
        lengthMenu: 'Tampilkan _MENU_',
        info: 'Menampilkan _START_–_END_ dari _TOTAL_',
        infoEmpty: 'Tidak ada data',
        zeroRecords: 'Tidak ada hasil',
        paginate: { previous: '‹', next: '›' },
      },
      order: [],
    });
  });

  // Flash message -> Moodly Toast
  const flash = document.getElementById('flash');
  if (flash?.dataset.msg) {
    window.moodlyToast(flash.dataset.type || 'success', flash.dataset.msg);
  }

  initLandingHero();
  initDraftFilters();
  initAuthPendingBanner();
  initBulkSelect();

  // Tutup mobile drawer otomatis saat klik anchor link (#fitur, #mood, #cara-kerja)
  const drawerEl = document.getElementById('mobileNavDrawer');
  if (drawerEl) {
    drawerEl.querySelectorAll('[data-drawer-close]').forEach((link) => {
      link.addEventListener('click', () => {
        bootstrap.Offcanvas.getInstance(drawerEl)?.hide();
      });
    });
  }

  if (document.getElementById('editor')) {
    import('./editor.js');
  }
});
