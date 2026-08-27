/**
 * META-SHIELD — app.js
 * UI wiring for the workspace, live inspector, architecture diagram and
 * enterprise CTA. All metadata reading/stripping is delegated to
 * window.MetaEngine (see metadata-engine.js) — this file only touches
 * the DOM and Chart.js.
 */
(function () {
  'use strict';

  /* ================= NAV SCROLL-SPY ================= */
  const navtabs = document.querySelectorAll('.navtab');
  const sections = ['workspace', 'inspector', 'architecture', 'enterprise'].map((id) => document.getElementById(id));

  navtabs.forEach((tab) => {
    tab.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById(tab.dataset.tab).scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navtabs.forEach((t) => t.classList.remove('active'));
        const match = document.querySelector(`.navtab[data-tab="${entry.target.id}"]`);
        if (match) match.classList.add('active');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
  sections.forEach((s) => s && spy.observe(s));

  /* ================= COUNT-UP STAT TILES ================= */
  const countEls = document.querySelectorAll('.count-up');
  const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      if (el.dataset.done) return;
      el.dataset.done = '1';
      const target = parseFloat(el.dataset.target);
      const suffix = el.dataset.suffix || '';
      const duration = 1100;
      const start = performance.now();
      function step(now) {
        const p = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target + suffix;
      }
      requestAnimationFrame(step);
      countObserver.unobserve(el);
    });
  }, { threshold: 0.4 });
  countEls.forEach((el) => countObserver.observe(el));

  /* ================= CHARTS ================= */
  Chart.defaults.font.family = "'JetBrains Mono', monospace";
  Chart.defaults.color = '#9CA3AF';

  const CAT_COLORS = ['#8B87FF', '#FB7185', '#FBBF24', '#22D3EE']; // Authorship, Geolocation, Device/Software, Document History

  const threatChart = new Chart(document.getElementById('threatChart'), {
    type: 'doughnut',
    data: {
      labels: MetaEngine.CATEGORIES,
      datasets: [{
        data: [0, 0, 0, 0],
        backgroundColor: CAT_COLORS,
        borderColor: '#030712',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A', borderColor: '#334155', borderWidth: 1,
          titleColor: '#F9FAFB', bodyColor: '#9CA3AF', padding: 10,
          callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.raw}% exposure` },
        },
      },
    },
  });

  function renderThreatLegend(data) {
    const legend = document.getElementById('threatLegend');
    legend.innerHTML = MetaEngine.CATEGORIES.map((l, i) => `
      <div class="flex items-center gap-2">
        <span class="w-2 h-2 rounded-full" style="background:${CAT_COLORS[i]};"></span>
        <span class="text-faint">${l}</span>
        <span class="text-primary ml-auto">${data[i]}%</span>
      </div>
    `).join('');
  }

  const privacyLabels = Array.from({ length: 24 }, (_, i) => i);
  const privacyChart = new Chart(document.getElementById('privacyChart'), {
    type: 'line',
    data: {
      labels: privacyLabels,
      datasets: [{
        data: Array(24).fill(0),
        borderColor: '#FB7185',
        backgroundColor: 'rgba(251,113,133,0.12)',
        borderWidth: 2, fill: true, tension: 0.35, pointRadius: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      scales: {
        x: { display: false },
        y: { min: 0, max: 100, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#6B7280', font: { size: 10 } } },
      },
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
    },
  });

  let telemetryTimer = null;
  let telemetryTarget = 0;
  let telemetryCurrent = 0;

  function setPrivacyLevel(target, color) {
    telemetryTarget = target;
    document.getElementById('privacyScoreBig').textContent = Math.round(target) + '%';
    document.getElementById('privacyScoreBig').style.color = color;
    privacyChart.data.datasets[0].borderColor = color;
    privacyChart.data.datasets[0].backgroundColor =
      color === '#10B981' ? 'rgba(16,185,129,0.12)' : color === '#FBBF24' ? 'rgba(251,191,36,0.12)' : 'rgba(251,113,133,0.12)';
  }

  function startTelemetry() {
    if (telemetryTimer) clearInterval(telemetryTimer);
    telemetryTimer = setInterval(() => {
      telemetryCurrent += (telemetryTarget - telemetryCurrent) * 0.35 + (Math.random() - 0.5) * 2.5;
      telemetryCurrent = Math.max(0, Math.min(100, telemetryCurrent));
      const ds = privacyChart.data.datasets[0].data;
      ds.shift(); ds.push(Math.round(telemetryCurrent));
      privacyChart.update('none');
    }, 350);
  }
  startTelemetry();

  function colorForRisk(score) {
    return score < 40 ? '#FB7185' : score < 70 ? '#FBBF24' : '#10B981';
  }

  function exposureColor(level) { return level === 'high' ? '#FB7185' : level === 'med' ? '#FBBF24' : '#10B981'; }
  function exposureDot(level) {
    const c = exposureColor(level);
    return `<span class="inline-flex items-center gap-1.5 justify-end"><span class="w-1.5 h-1.5 rounded-full" style="background:${c};box-shadow:0 0 6px ${c}"></span><span style="color:${c}" class="text-[10px] tracking-widest">${level.toUpperCase()}</span></span>`;
  }

  /* ================= CONSOLE LOG ================= */
  const consoleLog = document.getElementById('consoleLog');
  function resetConsole() { consoleLog.innerHTML = ''; }
  function appendLog(ts, msg, type) {
    const line = document.createElement('div');
    line.className = 'console-line fade-log ' + (type || '');
    line.innerHTML = `<span class="ts">[${ts}s]</span><span class="msg">${msg}</span>`;
    consoleLog.appendChild(line);
    consoleLog.scrollTop = consoleLog.scrollHeight;
  }
  function playLines(lines, gapMs, onDone) {
    let t = 0.01;
    lines.forEach((entry, i) => {
      setTimeout(() => {
        appendLog(t.toFixed(2), entry[0], entry[1]);
        if (i === lines.length - 1 && onDone) setTimeout(onDone, 200);
      }, i * gapMs);
      t += gapMs / 1000 + Math.random() * 0.02;
    });
  }

  /* ================= STATE ================= */
  let currentFile = null;
  let currentRead = null;   // last MetaEngine.read() result
  let currentFileURL = null;
  let afterState = false;
  let afterRead = null;     // MetaEngine.read() result on the CLEANED file, once purged

  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const dropIdle = document.getElementById('dropIdle');
  const dropScanning = document.getElementById('dropScanning');
  const scanLineWrap = document.getElementById('scanLineWrap');
  const metaTableBody = document.getElementById('metaTableBody');
  const fileNameLabel = document.getElementById('fileNameLabel');
  const purgeBtnTop = document.getElementById('purgeBtnTop');
  const downloadReady = document.getElementById('downloadReady');
  const scanStatusText = document.getElementById('scanStatusText');
  const beforeAfterToggle = document.getElementById('beforeAfterToggle');
  const toggleLabelBefore = document.getElementById('toggleLabelBefore');
  const toggleLabelAfter = document.getElementById('toggleLabelAfter');

  function renderTable() {
    const source = afterState ? (afterRead ? afterRead.rows : []) : (currentRead ? currentRead.rows : []);
    metaTableBody.innerHTML = '';

    if (afterState && source.length === 0) {
      metaTableBody.innerHTML = `<tr><td class="py-4" colspan="3"><span class="verified-badge">✓ VERIFIED CLEAN — 0 tracked fields remain</span></td></tr>`;
      return;
    }
    if (!afterState && source.length === 0) {
      metaTableBody.innerHTML = `<tr><td class="py-4 text-faint" colspan="3">No tracked metadata fields detected in this file.</td></tr>`;
      return;
    }

    source.forEach((row, i) => {
      const tr = document.createElement('tr');
      tr.className = 'fade-row border-b';
      tr.style.borderColor = '#1F2937';
      tr.style.animationDelay = (i * 60) + 'ms';
      if (afterState) {
        tr.innerHTML = `
          <td class="py-3 pr-4" style="color:#9CA3AF;">${row.field}</td>
          <td class="py-3 pr-4" style="color:#4B5563; text-decoration:line-through;">${row.value}</td>
          <td class="py-3 text-right">${exposureDot('low')}<span class="text-faint text-[10px] ml-1">STILL PRESENT</span></td>
        `;
      } else {
        tr.innerHTML = `
          <td class="py-3 pr-4" style="color:#9CA3AF;">${row.field}</td>
          <td class="py-3 pr-4" style="color:#22D3EE;">${row.value}</td>
          <td class="py-3 text-right">${exposureDot(row.exposure)}</td>
        `;
      }
      metaTableBody.appendChild(tr);
    });
  }

  beforeAfterToggle.addEventListener('click', () => {
    if (!currentRead) return;
    if (afterState && !afterRead) return; // no "after" data yet — nothing purged
    afterState = !afterState;
    beforeAfterToggle.classList.toggle('on', afterState);
    toggleLabelBefore.className = afterState ? 'font-mono text-[11px] text-faint tracking-wide' : 'font-mono text-[11px] text-primary tracking-wide';
    toggleLabelAfter.className = afterState ? 'font-mono text-[11px] text-primary tracking-wide' : 'font-mono text-[11px] text-faint tracking-wide';
    renderTable();
  });

  async function handleFiles(files) {
    if (!files || !files.length) return;
    const file = files[0];
    currentFile = file;
    afterState = false;
    afterRead = null;
    beforeAfterToggle.classList.remove('on');
    toggleLabelBefore.className = 'font-mono text-[11px] text-primary tracking-wide';
    toggleLabelAfter.className = 'font-mono text-[11px] text-faint tracking-wide';
    downloadReady.classList.add('hidden');
    purgeBtnTop.disabled = true;
    purgeBtnTop.innerHTML = purgeIconSvg() + ' PURGE ALL METADATA &amp; DOWNLOAD';

    dropIdle.classList.add('hidden');
    dropScanning.classList.remove('hidden');
    dropScanning.classList.add('flex');
    scanLineWrap.classList.remove('hidden');
    resetConsole();

    const statuses = ['ANALYZING BINARY STREAM', 'READING METADATA SEGMENTS', 'MAPPING OBJECT TREE', 'COMPILING RISK REPORT'];
    let s = 0;
    const spinInterval = setInterval(() => {
      s = (s + 1) % statuses.length;
      scanStatusText.innerHTML = statuses[s] + '<span class="blink-cursor"></span>';
    }, 380);

    appendLog('0.00', `Reading local buffer (${(file.size / 1024).toFixed(1)} KB)…`, 'info');

    const kind = MetaEngine.fileKind(file);
    if (kind === 'heic') {
      appendLog('0.02', 'HEIC detected — most browsers cannot decode HEIC natively.', 'warn');
      appendLog('0.03', 'Convert to JPEG/PNG first, or use a native build. See README.', 'warn');
    } else if (kind === 'unknown') {
      appendLog('0.02', 'Unrecognized file type — no reader available for this format.', 'warn');
    } else {
      appendLog('0.02', `Parsing via ${kind === 'image' ? 'exifr (EXIF/GPS)' : 'pdf-lib (Info dictionary)'}…`, 'info');
    }

    let result;
    try {
      result = await MetaEngine.read(file);
    } catch (e) {
      result = { kind: 'unknown', rows: [], summary: { chartData: [0, 0, 0, 0], privacyScore: 100 }, unsupported: true };
      appendLog('0.05', 'Read failed: ' + e.message, 'warn');
    }
    currentRead = result;

    if (!result.unsupported) {
      appendLog('0.05', `Found ${result.rows.length} tracked metadata field(s).`, result.rows.length ? 'warn' : 'ok');
      result.rows.forEach((r) => appendLog((0.06 + Math.random() * 0.02).toFixed(2), `Detected ${r.field}: ${r.value}`, 'warn'));
      appendLog((0.09 + result.rows.length * 0.01).toFixed(2), 'Risk report compiled.', 'ok');
    }

    setTimeout(() => {
      clearInterval(spinInterval);
      dropScanning.classList.add('hidden');
      dropScanning.classList.remove('flex');
      dropIdle.classList.remove('hidden');
      scanLineWrap.classList.add('hidden');

      fileNameLabel.textContent = `${file.name}  ·  ${(file.size / 1024).toFixed(1)} KB`;
      renderTable();

      threatChart.data.datasets[0].data = result.summary.chartData;
      threatChart.update();
      renderThreatLegend(result.summary.chartData);

      setPrivacyLevel(result.summary.privacyScore, colorForRisk(result.summary.privacyScore));

      purgeBtnTop.disabled = !!result.unsupported;
    }, 1300);
  }

  function purgeIconSvg() {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2 3 6v6c0 5.25 3.6 9.75 9 11 5.4-1.25 9-5.75 9-11V6l-9-4Z"/><path d="m9 12 2 2 4-4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function spinnerIconSvg() {
    return '<svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9" stroke-opacity="0.25"/><path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round"/></svg>';
  }

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => handleFiles(e.target.files));
  ['dragenter', 'dragover'].forEach((evt) => dropzone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); dropzone.classList.add('hover-active'); }));
  ['dragleave', 'drop'].forEach((evt) => dropzone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); dropzone.classList.remove('hover-active'); }));
  dropzone.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files));

  purgeBtnTop.addEventListener('click', async () => {
    if (!currentFile || !currentRead || currentRead.unsupported) return;
    purgeBtnTop.disabled = true;
    purgeBtnTop.innerHTML = spinnerIconSvg() + ' STRIPPING METADATA…';

    const kind = currentRead.kind;
    appendLog('+0.01', 'Executing purge routine…', 'info');
    appendLog('+0.02', kind === 'image'
      ? 'Re-encoding image via <canvas> (drops all metadata by construction)…'
      : 'Clearing PDF Info dictionary (Title/Author/Subject/Keywords/Creator/Producer/Dates)…', 'info');

    try {
      const { blob } = await MetaEngine.strip(currentFile);

      // Re-scan the CLEANED output to verify the result — not an assumption.
      const cleanName = 'clean_' + currentFile.name;
      const cleanFileForVerify = new File([blob], cleanName, { type: blob.type });
      afterRead = await MetaEngine.read(cleanFileForVerify);

      appendLog('+0.05', `Verification scan: ${afterRead.rows.length} tracked field(s) remain.`, afterRead.rows.length ? 'warn' : 'ok');
      appendLog('+0.06', 'Binary rebuilt. Ready for download.', 'ok');

      if (currentFileURL) URL.revokeObjectURL(currentFileURL);
      currentFileURL = URL.createObjectURL(blob);
      downloadReady.href = currentFileURL;
      downloadReady.download = cleanName;
      downloadReady.classList.remove('hidden');

      afterState = true;
      beforeAfterToggle.classList.add('on');
      toggleLabelBefore.className = 'font-mono text-[11px] text-faint tracking-wide';
      toggleLabelAfter.className = 'font-mono text-[11px] text-primary tracking-wide';
      renderTable();

      threatChart.data.datasets[0].data = afterRead.summary.chartData;
      threatChart.update();
      renderThreatLegend(afterRead.summary.chartData);
      setPrivacyLevel(afterRead.summary.privacyScore, colorForRisk(afterRead.summary.privacyScore));

      purgeBtnTop.innerHTML = purgeIconSvg() + ' METADATA PURGED ✓';
    } catch (e) {
      appendLog('+0.05', 'Strip failed: ' + e.message, 'warn');
      purgeBtnTop.innerHTML = purgeIconSvg() + ' PURGE ALL METADATA &amp; DOWNLOAD';
    } finally {
      purgeBtnTop.disabled = false;
    }
  });

  /* ================= ARCHITECTURE DIAGRAM ================= */
  const stageDetails = [
    'Stage 01 — Input File: the browser File API reads the selected file into memory as a File object. No upload request is created; the file handle never leaves this tab.',
    'Stage 02 — In-Browser Parsing: the file is converted into an ArrayBuffer so its byte structure can be walked directly in JavaScript (via exifr or pdf-lib), entirely inside the page memory space.',
    'Stage 03 — Tree Stripping: images are redrawn onto a <canvas> and re-exported (which structurally drops all EXIF/IPTC/XMP data); PDFs have their /Info dictionary fields cleared via pdf-lib.',
    'Stage 04 — Clean Output: the sanitized bytes are wrapped in a new Blob and exposed via a local object URL — a plain browser download, not a server response. The result is then re-scanned to verify it is clean.',
  ];
  const stageButtons = document.querySelectorAll('.stage-btn');
  const stageDetail = document.getElementById('stageDetail');
  stageButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      stageButtons.forEach((b) => { b.classList.remove('active'); b.style.borderColor = 'transparent'; });
      btn.classList.add('active');
      stageDetail.textContent = stageDetails[Number(btn.dataset.stage)];
    });
  });

  /* ================= ENTERPRISE CTA ================= */
  const requestBuildBtn = document.getElementById('requestBuildBtn');
  if (requestBuildBtn) {
    requestBuildBtn.addEventListener('click', () => {
      document.getElementById('requestConfirm').classList.remove('hidden');
    });
  }
})();
