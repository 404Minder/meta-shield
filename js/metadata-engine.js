/**
 * META-SHIELD — metadata-engine.js
 * -----------------------------------------------------------------------
 * Real, in-browser metadata reading & stripping. No file this module
 * touches is ever uploaded anywhere — every function below operates
 * only on File / ArrayBuffer / <canvas> / Blob objects that live in
 * the tab's own memory.
 *
 * External libraries (both MIT-licensed, loaded via CDN in index.html):
 *   - exifr    https://github.com/MikeKovarik/exifr    (reads EXIF/GPS)
 *   - pdf-lib  https://github.com/Hopding/pdf-lib       (reads/writes PDF Info)
 *
 * Supported today:
 *   - JPG / PNG / WEBP  -> full read + full strip (canvas re-encode)
 *   - PDF                -> Info-dictionary read + strip
 *   - HEIC / HEIF         -> detected, but most browsers cannot decode
 *                            HEIC natively, so read/strip are skipped.
 *                            Convert to JPEG first, or see the README's
 *                            "Known limitations" section.
 *
 * Known limitations (see README.md for the full list):
 *   - PDF stripping clears the standard /Info dictionary. Some PDFs
 *     also carry a separate embedded XMP metadata stream, which this
 *     version does not scrub yet. Contributions welcome.
 *   - Image stripping re-encodes JPEG at quality 0.95, which is
 *     visually lossless for almost all use cases but is a re-encode,
 *     not a byte-identical copy. PNG/WEBP re-encode is lossless.
 * -----------------------------------------------------------------------
 */

window.MetaEngine = (function () {
  'use strict';

  const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp'];
  const HEIC_EXT = ['heic', 'heif'];
  const PDF_EXT = ['pdf'];

  function extOf(file) {
    return (file.name.split('.').pop() || '').toLowerCase();
  }

  function fileKind(file) {
    const ext = extOf(file);
    if (IMAGE_EXT.includes(ext)) return 'image';
    if (HEIC_EXT.includes(ext)) return 'heic';
    if (PDF_EXT.includes(ext)) return 'pdf';
    return 'unknown';
  }

  // ---------------------------------------------------------------------
  // Field classification: raw tag name -> { display label, chart category,
  // exposure level }. Anything not listed here is ignored (kept out of the
  // UI) rather than shown as a confusing raw key.
  // ---------------------------------------------------------------------
  const FIELD_MAP = {
    // ---- image / EXIF ----
    GPSLatitude:       { label: 'GPS Latitude',          category: 'Geolocation',      exposure: 'high' },
    GPSLongitude:      { label: 'GPS Longitude',         category: 'Geolocation',      exposure: 'high' },
    GPSAltitude:       { label: 'GPS Altitude',          category: 'Geolocation',      exposure: 'med'  },
    Make:              { label: 'Camera Make',           category: 'Device / Software', exposure: 'med'  },
    Model:             { label: 'Camera Model',          category: 'Device / Software', exposure: 'med'  },
    Software:          { label: 'Software Build',        category: 'Device / Software', exposure: 'med'  },
    LensModel:         { label: 'Lens Model',            category: 'Device / Software', exposure: 'low'  },
    SerialNumber:      { label: 'Camera Serial Number',  category: 'Device / Software', exposure: 'high' },
    BodySerialNumber:  { label: 'Body Serial Number',    category: 'Device / Software', exposure: 'high' },
    LensSerialNumber:  { label: 'Lens Serial Number',    category: 'Device / Software', exposure: 'high' },
    Artist:            { label: 'Author / Artist',       category: 'Authorship',        exposure: 'high' },
    Copyright:         { label: 'Copyright Owner',       category: 'Authorship',        exposure: 'med'  },
    OwnerName:         { label: 'Camera Owner Name',     category: 'Authorship',        exposure: 'high' },
    DateTimeOriginal:  { label: 'Original Capture Date', category: 'Document History',  exposure: 'med'  },
    CreateDate:        { label: 'Creation Date',         category: 'Document History',  exposure: 'med'  },
    ModifyDate:        { label: 'Modify Date',           category: 'Document History',  exposure: 'low'  },
    ImageDescription:  { label: 'Image Description',     category: 'Document History',  exposure: 'low'  },
    UserComment:       { label: 'User Comment',          category: 'Document History',  exposure: 'low'  },

    // ---- PDF Info dictionary ----
    Author:            { label: 'Author',                category: 'Authorship',        exposure: 'high' },
    Title:             { label: 'Title',                 category: 'Document History',  exposure: 'low'  },
    Subject:           { label: 'Subject',                category: 'Document History',  exposure: 'low'  },
    Keywords:          { label: 'Keywords',               category: 'Document History',  exposure: 'low'  },
    Creator:           { label: 'Creator Application',    category: 'Device / Software', exposure: 'med'  },
    Producer:          { label: 'Producer / PDF Engine',  category: 'Device / Software', exposure: 'med'  },
    CreationDate:      { label: 'Creation Date',          category: 'Document History',  exposure: 'med'  },
    ModDate:           { label: 'Modification Date',      category: 'Document History',  exposure: 'low'  },
  };

  const RISK_WEIGHT = { high: 26, med: 12, low: 5 };
  const CATEGORIES = ['Authorship', 'Geolocation', 'Device / Software', 'Document History'];

  function buildRows(rawFields) {
    const rows = [];
    Object.keys(rawFields || {}).forEach((key) => {
      const val = rawFields[key];
      if (val === undefined || val === null || val === '') return;
      const meta = FIELD_MAP[key];
      if (!meta) return; // ignore fields we don't have a display mapping for
      rows.push({
        field: meta.label,
        value: formatValue(key, val),
        category: meta.category,
        exposure: meta.exposure,
      });
    });
    return rows;
  }

  function formatValue(key, val) {
    if (key === 'GPSLatitude' || key === 'GPSLongitude') {
      return Number(val).toFixed(4) + '°';
    }
    if (val instanceof Date) return val.toISOString().replace('T', ' ').slice(0, 19);
    if (Array.isArray(val)) return val.join(', ');
    return String(val).slice(0, 70);
  }

  function summarize(rows) {
    const catCounts = {};
    CATEGORIES.forEach((c) => { catCounts[c] = 0; });
    let weighted = 0;
    rows.forEach((r) => {
      catCounts[r.category] = (catCounts[r.category] || 0) + 1;
      weighted += RISK_WEIGHT[r.exposure] || 0;
    });
    const chartData = CATEGORIES.map((c) => Math.min(100, catCounts[c] * 30));
    const privacyScore = Math.max(4, 100 - Math.min(92, weighted));
    let risk = 'LOW';
    if (privacyScore < 40) risk = 'HIGH';
    else if (privacyScore < 70) risk = 'MED';
    return { categories: CATEGORIES, chartData, privacyScore, risk, fieldCount: rows.length };
  }

  // ---------------------------------------------------------------------
  // READERS
  // ---------------------------------------------------------------------
  async function readImage(file) {
    const buf = await file.arrayBuffer();
    let tags = {};
    try {
      tags = (await exifr.parse(buf, { tiff: true, exif: true, gps: true, ifd0: true })) || {};
    } catch (e) {
      tags = {};
    }
    // exifr's simplified GPS output uses `latitude`/`longitude`; normalize
    // those onto the raw EXIF tag names our FIELD_MAP understands.
    if (tags.latitude !== undefined && tags.GPSLatitude === undefined) tags.GPSLatitude = tags.latitude;
    if (tags.longitude !== undefined && tags.GPSLongitude === undefined) tags.GPSLongitude = tags.longitude;

    const rows = buildRows(tags);
    return { rows, summary: summarize(rows), raw: tags };
  }

  async function readPdf(file) {
    const buf = await file.arrayBuffer();
    let info = {};
    try {
      const doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
      info = {
        Title: safeCall(() => doc.getTitle()),
        Author: safeCall(() => doc.getAuthor()),
        Subject: safeCall(() => doc.getSubject()),
        Keywords: safeCall(() => doc.getKeywords()),
        Creator: safeCall(() => doc.getCreator()),
        Producer: safeCall(() => doc.getProducer()),
        CreationDate: safeCall(() => doc.getCreationDate()),
        ModDate: safeCall(() => doc.getModificationDate()),
      };
    } catch (e) {
      info = {};
    }
    const rows = buildRows(info);
    return { rows, summary: summarize(rows), raw: info };
  }

  function safeCall(fn) {
    try { return fn(); } catch (e) { return undefined; }
  }

  async function read(file) {
    const kind = fileKind(file);
    if (kind === 'image') return { kind, ...(await readImage(file)) };
    if (kind === 'pdf') return { kind, ...(await readPdf(file)) };
    if (kind === 'heic') return { kind, rows: [], summary: summarize([]), raw: {}, unsupported: true };
    return { kind: 'unknown', rows: [], summary: summarize([]), raw: {}, unsupported: true };
  }

  // ---------------------------------------------------------------------
  // STRIPPERS
  // ---------------------------------------------------------------------

  // Images: redraw onto a <canvas> and re-export. Canvas pixel data carries
  // no EXIF/IPTC/XMP payload by design, so this removes 100% of metadata —
  // it is not a "best effort" strip, it is structurally impossible for any
  // tag to survive a canvas round-trip.
  function stripImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const mime = file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
        const quality = mime === 'image/jpeg' ? 0.95 : undefined;
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (!blob) { reject(new Error('Canvas export failed')); return; }
          resolve(blob);
        }, mime, quality);
      };
      img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
      img.src = url;
    });
  }

  // PDFs: clear the standard Info dictionary (Title / Author / Subject /
  // Keywords / Creator / Producer / CreationDate / ModDate) — the fields
  // every major PDF writer populates. See "Known limitations" above.
  async function stripPdf(file) {
    const buf = await file.arrayBuffer();
    const doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('META-SHIELD');
    doc.setCreationDate(new Date(0));
    doc.setModificationDate(new Date(0));
    const bytes = await doc.save();
    return new Blob([bytes], { type: 'application/pdf' });
  }

  async function strip(file) {
    const kind = fileKind(file);
    if (kind === 'image') return { blob: await stripImage(file), kind };
    if (kind === 'pdf') return { blob: await stripPdf(file), kind };
    throw new Error('Unsupported file type for stripping: ' + kind);
  }

  return { fileKind, read, strip, FIELD_MAP, CATEGORIES };
})();
