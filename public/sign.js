/* Vista de firma del directorio */
(() => {
  const cfg = window.__SIGN__ || {};

  /* Pestañas */
  const tabs = Array.from(document.querySelectorAll('[data-tab]'));
  const panels = {
    caratula: document.getElementById('panel-caratula'),
    cv: document.getElementById('panel-cv'),
    informe: document.getElementById('panel-informe'),
    resumen: document.getElementById('panel-resumen'),
  };

  function activate(name, scroll = false) {
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(active));
    });
    Object.entries(panels).forEach(([key, panel]) => {
      if (panel) panel.hidden = key !== name;
    });
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => activate(tab.dataset.tab, true)));
  if (window.location.hash === '#caratula') activate('caratula');

  /* Devolver con observaciones (E.13) */
  const observeModal = document.getElementById('observe-modal');
  const openObserve = document.getElementById('open-observe');
  if (observeModal && openObserve) {
    const observeReason = document.getElementById('observe-reason');
    const observeError = document.getElementById('observe-error');
    const confirmObserve = document.getElementById('confirm-observe');
    const observeFormView = document.getElementById('observe-form-view');
    const observeSuccess = document.getElementById('observe-success');
    let observing = false;

    const showObserveError = (message) => {
      if (!observeError) return;
      observeError.textContent = message || '';
      observeError.classList.toggle('is-visible', Boolean(message));
    };

    const openObserveModal = () => {
      observeModal.hidden = false;
      observeModal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      showObserveError('');
      requestAnimationFrame(() => observeReason?.focus({ preventScroll: true }));
    };

    const closeObserveModal = () => {
      if (observing) return;
      observeModal.classList.remove('is-open');
      observeModal.hidden = true;
      document.body.style.overflow = '';
      openObserve.focus({ preventScroll: true });
    };

    openObserve.addEventListener('click', openObserveModal);
    observeModal.querySelectorAll('[data-close-observe]').forEach((el) => el.addEventListener('click', closeObserveModal));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !observeModal.hidden) closeObserveModal();
    });
    observeReason?.addEventListener('input', () => showObserveError(''));

    confirmObserve?.addEventListener('click', async () => {
      if (observing) return;
      const observation = (observeReason?.value || '').trim();
      if (observation.length < 5) {
        showObserveError('Escribí la observación o corrección solicitada (al menos 5 caracteres).');
        observeReason?.focus();
        return;
      }
      observing = true;
      const original = confirmObserve.textContent;
      confirmObserve.disabled = true;
      confirmObserve.textContent = 'Enviando…';
      try {
        const res = await fetch(cfg.observeEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ observation }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudieron enviar las observaciones.');
        if (observeFormView) observeFormView.hidden = true;
        if (observeSuccess) observeSuccess.hidden = false;
        observeModal.querySelector('.modal__sheet')?.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => window.location.reload(), 2200);
      } catch (err) {
        showObserveError(err.message || 'No se pudieron enviar las observaciones. Probá de nuevo.');
        confirmObserve.disabled = false;
        confirmObserve.textContent = original;
        observing = false;
      }
    });
  }

  /* Rechazo del candidato (sólo Directorio) */
  const rejectModal = document.getElementById('reject-modal');
  const openReject = document.getElementById('open-reject');
  if (rejectModal && openReject) {
    const rejectReason = document.getElementById('reject-reason');
    const rejectError = document.getElementById('reject-error');
    const confirmReject = document.getElementById('confirm-reject');
    const rejectFormView = document.getElementById('reject-form-view');
    const rejectSuccess = document.getElementById('reject-success');
    let rejecting = false;

    const showRejectError = (message) => {
      if (!rejectError) return;
      rejectError.textContent = message || '';
      rejectError.classList.toggle('is-visible', Boolean(message));
    };

    const openRejectModal = () => {
      rejectModal.hidden = false;
      rejectModal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      showRejectError('');
      requestAnimationFrame(() => rejectReason?.focus({ preventScroll: true }));
    };

    const closeRejectModal = () => {
      if (rejecting) return;
      rejectModal.classList.remove('is-open');
      rejectModal.hidden = true;
      document.body.style.overflow = '';
      openReject.focus({ preventScroll: true });
    };

    openReject.addEventListener('click', openRejectModal);
    rejectModal.querySelectorAll('[data-close-reject]').forEach((el) => el.addEventListener('click', closeRejectModal));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !rejectModal.hidden) closeRejectModal();
    });
    rejectReason?.addEventListener('input', () => showRejectError(''));

    confirmReject?.addEventListener('click', async () => {
      if (rejecting) return;
      const reason = (rejectReason?.value || '').trim();
      if (reason.length < 5) {
        showRejectError('Escribí el motivo del rechazo (al menos 5 caracteres).');
        rejectReason?.focus();
        return;
      }
      rejecting = true;
      const original = confirmReject.textContent;
      confirmReject.disabled = true;
      confirmReject.textContent = 'Rechazando…';
      try {
        const res = await fetch(cfg.rejectEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ reason }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo registrar el rechazo.');
        if (rejectFormView) rejectFormView.hidden = true;
        if (rejectSuccess) rejectSuccess.hidden = false;
        rejectModal.querySelector('.modal__sheet')?.scrollTo({ top: 0, behavior: 'smooth' });
        setTimeout(() => window.location.reload(), 2600);
      } catch (err) {
        showRejectError(err.message || 'No se pudo registrar el rechazo. Probá de nuevo.');
        confirmReject.disabled = false;
        confirmReject.textContent = original;
        rejecting = false;
      }
    });
  }

  if (cfg.signed) return;

  /* Valor Agregado Esperado en USD (cargado por el Líder al firmar) */
  const vaCard = document.getElementById('leader-va-card');
  const vaResultPresetSel = document.getElementById('s-va-result-preset');
  const vaResultIn = document.getElementById('s-va-result');
  const vaUsdIn = document.getElementById('s-va-usd');
  const vaLevelSel = document.getElementById('s-va-level');
  const vaHoursIn = document.getElementById('s-va-hours');
  const vaPreviewEl = document.getElementById('s-va-preview');
  const vaBadgeEl = document.getElementById('s-va-badge');
  const vaErrorEl = document.getElementById('signer-va-error');
  const vaSaveBtn = document.getElementById('btn-save-signer-va');
  const coverVaCell = document.getElementById('cover-va-cell');

  function autoFitVaTextarea() {
    if (!vaResultIn) return;
    vaResultIn.style.height = 'auto';
    vaResultIn.style.height = `${Math.max(74, vaResultIn.scrollHeight + 4)}px`;
  }

  function populateVaPresetOptions(mod) {
    if (!vaResultPresetSel) return;
    const presets = (cfg.vaResultPresets && cfg.vaResultPresets[mod]) || [];
    const curTx = (vaResultIn?.value || '').trim();
    const matched = presets.find((p) => p.toLowerCase() === curTx.toLowerCase()) || '';
    vaResultPresetSel.innerHTML = '';
    const optEmpty = document.createElement('option');
    optEmpty.value = '';
    optEmpty.textContent = 'Seleccionar resultado habitual o escribir detalle abajo…';
    vaResultPresetSel.appendChild(optEmpty);
    presets.forEach((p) => {
      const o = document.createElement('option');
      o.value = p;
      o.textContent = p;
      if (matched === p) o.selected = true;
      vaResultPresetSel.appendChild(o);
    });
    const optOtro = document.createElement('option');
    optOtro.value = '__OTRO__';
    optOtro.textContent = 'OTRO / Detallar o editar manualmente abajo…';
    if (curTx && !matched) optOtro.selected = true;
    vaResultPresetSel.appendChild(optOtro);
  }

  function showVaError(msg) {
    if (!vaErrorEl) return;
    vaErrorEl.textContent = msg || '';
    vaErrorEl.classList.toggle('is-visible', Boolean(msg));
  }

  function currentSignerVa() {
    if (!vaCard) return null;
    const modRadio = document.querySelector('input[name="s_va_modality"]:checked');
    const modality = modRadio ? modRadio.value : 'apoya';
    const expected_result = (vaResultIn?.value || '').trim();
    const monthly_usd = (vaUsdIn?.value || '').replace(/[^\d.]/g, '');
    const freed_level = vaLevelSel?.value || '';
    const hours_saved = (vaHoursIn?.value || '').replace(/[^\d.]/g, '');
    let usd = 0;
    if (modality === 'genera') {
      usd = Math.round(Number(monthly_usd) || 0);
    } else {
      const opt = vaLevelSel?.options[vaLevelSel.selectedIndex];
      const hUsd = Number(opt?.dataset?.usd || 0);
      usd = Math.round((Number(hours_saved) || 0) * hUsd);
    }
    const valid = Boolean(
      expected_result &&
      usd > 0 &&
      (modality === 'genera' || (freed_level && Number(hours_saved) > 0)),
    );
    const summary = valid
      ? `USD ${usd.toLocaleString('es-AR')}/mes — ${expected_result}`
      : '';
    return {
      modality,
      expected_result,
      monthly_usd,
      freed_level,
      hours_saved,
      computed_usd: usd,
      valid,
      summary,
    };
  }

  function refreshVaUi() {
    if (!vaCard) return;
    const v = currentSignerVa();
    if (!v) return;
    document.querySelectorAll('[data-s-va-card]').forEach((lbl) => {
      lbl.style.borderColor = lbl.dataset.sVaCard === v.modality ? '#c8102e' : '#cbd5e1';
    });
    const genWrap = document.getElementById('s-va-genera-wrap');
    const lvlWrap = document.getElementById('s-va-level-wrap');
    const hrsWrap = document.getElementById('s-va-hours-wrap');
    const sameAlert = document.getElementById('s-va-same-level-alert');
    if (genWrap) genWrap.style.display = v.modality === 'genera' ? '' : 'none';
    if (lvlWrap) lvlWrap.style.display = v.modality === 'apoya' ? '' : 'none';
    if (hrsWrap) hrsWrap.style.display = v.modality === 'apoya' ? '' : 'none';
    if (sameAlert) {
      sameAlert.style.display = (v.modality === 'apoya' && v.freed_level && cfg.hiredLevel && v.freed_level === cfg.hiredLevel) ? '' : 'none';
    }

    if (vaPreviewEl) {
      vaPreviewEl.textContent = v.valid
        ? v.summary
        : v.computed_usd > 0
          ? `USD ${v.computed_usd.toLocaleString('es-AR')}/mes (falta describir el resultado esperado)`
          : 'Completá los campos de arriba para calcular la Proyección Inicial en USD/mes.';
    }
    if (coverVaCell && v.valid) {
      coverVaCell.textContent = v.summary;
      coverVaCell.classList.remove('gsb-field__value--empty');
    }
    if (vaBadgeEl) {
      vaBadgeEl.textContent = v.valid ? `✓ USD ${v.computed_usd.toLocaleString('es-AR')}/mes listo` : 'Requerido al firmar';
      vaBadgeEl.className = `pill ${v.valid ? 'pill--signed' : 'pill--sent'}`;
    }
    if (v.valid) showVaError('');
  }

  if (vaCard) {
    document.querySelectorAll('input[name="s_va_modality"]').forEach((r) =>
      r.addEventListener('change', () => {
        populateVaPresetOptions(r.value);
        refreshVaUi();
      }),
    );
    vaResultPresetSel?.addEventListener('change', () => {
      const val = vaResultPresetSel.value;
      if (val && val !== '__OTRO__' && vaResultIn) {
        vaResultIn.value = val;
        autoFitVaTextarea();
        refreshVaUi();
      } else if (val === '__OTRO__') {
        vaResultIn?.focus();
      }
    });
    vaResultIn?.addEventListener('input', () => {
      autoFitVaTextarea();
      if (vaResultPresetSel) {
        const modRadio = document.querySelector('input[name="s_va_modality"]:checked');
        const presets = (cfg.vaResultPresets && cfg.vaResultPresets[modRadio ? modRadio.value : 'apoya']) || [];
        const cur = vaResultIn.value.trim();
        const m = presets.find((p) => p.toLowerCase() === cur.toLowerCase());
        vaResultPresetSel.value = m || (cur ? '__OTRO__' : '');
      }
      refreshVaUi();
    });
    [vaUsdIn, vaLevelSel, vaHoursIn].forEach((el) => {
      el?.addEventListener('input', refreshVaUi);
      el?.addEventListener('change', refreshVaUi);
    });
    autoFitVaTextarea();
    refreshVaUi();

    vaSaveBtn?.addEventListener('click', async () => {
      const v = currentSignerVa();
      if (!v || !v.valid) {
        showVaError('Completá el resultado esperado y el monto en USD (o nivel + horas ahorradas).');
        vaResultIn?.focus();
        return;
      }
      vaSaveBtn.disabled = true;
      const orig = vaSaveBtn.textContent;
      vaSaveBtn.textContent = 'Guardando…';
      try {
        const res = await fetch(cfg.vaEndpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ va: v }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo guardar.');
        cfg.hasExistingVa = true;
        vaSaveBtn.textContent = '✓ Guardado';
        setTimeout(() => {
          vaSaveBtn.textContent = orig;
          vaSaveBtn.disabled = false;
        }, 1800);
      } catch (err) {
        showVaError(err.message || 'No se pudo guardar.');
        vaSaveBtn.textContent = orig;
        vaSaveBtn.disabled = false;
      }
    });
  }

  /* Modal de firma */
  const modal = document.getElementById('sign-modal');
  const openBtn = document.getElementById('open-sign');
  if (!modal || !openBtn) return;

  const canvas = document.getElementById('sig-canvas');
  const wrap = document.getElementById('sig-wrap');
  const clearBtn = document.getElementById('clear-sign');
  const confirmBtn = document.getElementById('confirm-sign');
  const consent = document.getElementById('consent');
  const errorEl = document.getElementById('sign-error');
  const formView = document.getElementById('sign-form-view');
  const successView = document.getElementById('sign-success');
  const successHash = document.getElementById('success-hash');

  let pad = null;
  let lastFocus = null;
  let submitting = false;

  function showError(message) {
    if (!errorEl) return;
    errorEl.textContent = message || '';
    errorEl.classList.toggle('is-visible', Boolean(message));
  }

  function sizeCanvas() {
    if (!canvas) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(ratio, ratio);
  }

  function initPad() {
    if (pad) {
      sizeCanvas();
      pad.clear();
      wrap?.classList.remove('is-signed');
      return;
    }
    sizeCanvas();
    if (typeof window.SignaturePad !== 'function') {
      showError('No se pudo cargar el área de firma. Recargá la página e intentá de nuevo.');
      return;
    }
    pad = new window.SignaturePad(canvas, {
      backgroundColor: 'rgba(255,255,255,0)',
      penColor: '#101c22',
      minWidth: 0.8,
      maxWidth: 2.6,
      throttle: 8,
    });
    pad.addEventListener('beginStroke', () => wrap?.classList.add('is-signed'));
  }

  function openModal() {
    if (cfg.isLeader) {
      const v = currentSignerVa();
      if (!(v && v.valid) && !cfg.hasExistingVa) {
        activate('caratula');
        if (vaCard && vaCard.tagName === 'DETAILS') vaCard.open = true;
        showVaError('Como Líder directo, completá primero el Valor Agregado Esperado en USD acá arriba antes de estampar tu firma.');
        vaCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => vaResultIn?.focus({ preventScroll: true }), 350);
        return;
      }
    }
    lastFocus = document.activeElement;
    modal.hidden = false;
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    showError('');
    requestAnimationFrame(() => {
      initPad();
      modal.querySelector('.modal__close')?.focus({ preventScroll: true });
    });
  }

  function closeModal() {
    if (submitting) return;
    modal.classList.remove('is-open');
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  openBtn.addEventListener('click', openModal);
  modal.querySelectorAll('[data-close-sign]').forEach((el) => el.addEventListener('click', closeModal));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.hidden) closeModal();
  });

  // Al rotar o redimensionar, redibujar el canvas (se limpia la firma).
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (modal.hidden) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (pad && !pad.isEmpty()) {
        const was = pad.toData();
        sizeCanvas();
        pad.clear();
        pad.fromData(was);
      } else {
        initPad();
      }
    }, 200);
  });

  clearBtn?.addEventListener('click', () => {
    pad?.clear();
    wrap?.classList.remove('is-signed');
    showError('');
  });

  consent?.addEventListener('change', () => showError(''));

  confirmBtn?.addEventListener('click', async () => {
    if (submitting) return;
    showError('');

    if (!pad || pad.isEmpty()) {
      showError('Dibujá tu firma antes de confirmar.');
      return;
    }
    const dniInput = document.getElementById('signer-dni');
    let dni = dniInput ? dniInput.value.replace(/\D/g, '').trim() : '';
    if (!dni) {
      showError('Ingresá tu número de DNI para validar la firma.');
      dniInput?.focus();
      return;
    }
    if (dni.length !== 8) {
      showError('El DNI debe tener exactamente 8 dígitos numéricos.');
      dniInput?.focus();
      return;
    }
    if (dniInput) dniInput.value = dni;
    if (!consent?.checked) {
      showError('Marcá la declaración para poder firmar.');
      return;
    }

    const vaState = currentSignerVa();
    if (cfg.isLeader && !(vaState && vaState.valid) && !cfg.hasExistingVa) {
      closeModal();
      activate('caratula');
      showVaError('Completá el Valor Agregado Esperado en USD antes de firmar.');
      vaCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    submitting = true;
    const original = confirmBtn.textContent;
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Firmando…';

    try {
      const res = await fetch(cfg.endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          signature: pad.toDataURL('image/png'),
          accepted: true,
          dni,
          va: vaState && vaState.valid ? vaState : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo registrar la firma.');

      formView.hidden = true;
      successView.hidden = false;
      if (successHash && (data.signatureHash || data.hash)) {
        successHash.textContent = `Código de firma SHA-256 ${data.signatureHash || data.hash}`;
      }
      modal.querySelector('.modal__sheet')?.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => window.location.reload(), 4000);
    } catch (err) {
      showError(err.message || 'No se pudo registrar la firma. Probá de nuevo.');
      confirmBtn.disabled = false;
      confirmBtn.textContent = original;
      submitting = false;
    }
  });
})();
