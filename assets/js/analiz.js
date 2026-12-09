(() => {
  const FACE_COPY = {
    oval: {
      title: "Oval yüz",
      note: "Dengeli oranlar. Neredeyse her modern kesim yakışır; hacim ve fade ile karakter katılır.",
    },
    yuvarlak: {
      title: "Yuvarlak yüz",
      note: "Yüzü uzatan, üstte hacimli ve yanlarda sıkı kesimler en iyi sonucu verir.",
    },
    kare: {
      title: "Kare yüz",
      note: "Güçlü çene hattı. Texture ve yumuşak fade, sert hatları modernleştirir.",
    },
    uzun: {
      title: "Uzun yüz",
      note: "Yüzü kısaltan kahküllü / crop kesimler ve aşırı yüksek tepe hacminden kaçınmak gerekir.",
    },
    kalp: {
      title: "Kalp yüz",
      note: "Alın geniş, çene dar. Sakal ve yan hacim denge sağlar; çok yuksek pompadour yormaz.",
    },
    elmas: {
      title: "Elmas yüz",
      note: "Elmacık kemikleri belirgin. Crop ve fade, orta hacimle yüzü dengeler.",
    },
  };

  const REC = {
    oval: ["fade-textured", "pompadour", "yan-ayrilik", "sakal-fade"],
    yuvarlak: ["pompadour", "fade-textured", "undercut", "crew-cut"],
    kare: ["textured-crop", "yan-ayrilik", "sakal-fade", "modern-mullet"],
    uzun: ["textured-crop", "yan-ayrilik", "crew-cut", "sakal-fade"],
    kalp: ["yan-ayrilik", "sakal-fade", "crew-cut", "textured-crop"],
    elmas: ["textured-crop", "fade-textured", "undercut", "modern-mullet"],
  };

  const MODEL_META = {
    "fade-textured": { name: "Skin Fade + Texture", file: "assets/images/modeller/fade-textured.webp" },
    pompadour: { name: "Modern Pompadour", file: "assets/images/modeller/pompadour.webp" },
    "yan-ayrilik": { name: "Klasik Yan Ayrım", file: "assets/images/modeller/yan-ayrilik.webp" },
    "sakal-fade": { name: "Sakal + Low Fade", file: "assets/images/modeller/sakal-fade.webp" },
    "textured-crop": { name: "Textured Crop", file: "assets/images/modeller/textured-crop.webp" },
    undercut: { name: "Undercut", file: "assets/images/modeller/undercut.webp" },
    "crew-cut": { name: "Crew Cut", file: "assets/images/modeller/crew-cut.webp" },
    "modern-mullet": { name: "Modern Mullet", file: "assets/images/modeller/modern-mullet.webp" },
  };

  const stage = document.querySelector("#ai-stage");
  const video = document.querySelector("#ai-video");
  const canvas = document.querySelector("#ai-canvas");
  const fileInput = document.querySelector("#ai-file");
  const statusEl = document.querySelector("#ai-status");
  const resultEl = document.querySelector("#ai-result");
  const scanEl = document.querySelector("#ai-scan");
  if (!stage) return;

  const setStatus = (t) => {
    if (statusEl) statusEl.textContent = t;
  };

  const stopCamera = () => {
    const stream = video?.srcObject;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (video) video.srcObject = null;
  };

  const px = (a, b) => {
    const dx = (a.x - b.x) * canvas.width;
    const dy = (a.y - b.y) * canvas.height;
    return Math.hypot(dx, dy);
  };

  const classifyLandmarks = (lm) => {
    const top = lm[10];
    const chin = lm[152];
    const left = lm[234];
    const right = lm[454];
    const jawL = lm[172] || lm[176];
    const jawR = lm[397] || lm[400];
    const cheekL = lm[93] || lm[132];
    const cheekR = lm[323] || lm[361];
    const browL = lm[70] || lm[54] || lm[21];
    const browR = lm[300] || lm[284] || lm[251];
    const faceW = px(left, right);
    const faceH = px(top, chin);
    const jawW = px(jawL, jawR);
    const cheekW = px(cheekL, cheekR);
    const foreheadW = px(browL, browR);
    const ratio = faceH / Math.max(faceW, 1);
    const jawToCheek = jawW / Math.max(cheekW, 1);
    const foreheadToJaw = foreheadW / Math.max(jawW, 1);
    const cheekBoost = cheekW / Math.max((foreheadW + jawW) / 2, 1);
    const proto = {
      oval: { ratio: 1.46, jawToCheek: 0.9, foreheadToJaw: 1.02, cheekBoost: 1.05 },
      yuvarlak: { ratio: 1.2, jawToCheek: 0.95, foreheadToJaw: 1.0, cheekBoost: 1.08 },
      kare: { ratio: 1.26, jawToCheek: 1.0, foreheadToJaw: 0.98, cheekBoost: 1.02 },
      uzun: { ratio: 1.68, jawToCheek: 0.86, foreheadToJaw: 1.0, cheekBoost: 1.02 },
      kalp: { ratio: 1.42, jawToCheek: 0.76, foreheadToJaw: 1.2, cheekBoost: 1.0 },
      elmas: { ratio: 1.4, jawToCheek: 0.8, foreheadToJaw: 0.94, cheekBoost: 1.18 },
    };
    const w = { ratio: 2.4, jawToCheek: 1.8, foreheadToJaw: 2, cheekBoost: 1.6 };
    const scores = {};
    let key = "oval";
    let best = Infinity;
    Object.keys(proto).forEach((name) => {
      const p = proto[name];
      const d =
        w.ratio * (ratio - p.ratio) ** 2 +
        w.jawToCheek * (jawToCheek - p.jawToCheek) ** 2 +
        w.foreheadToJaw * (foreheadToJaw - p.foreheadToJaw) ** 2 +
        w.cheekBoost * (cheekBoost - p.cheekBoost) ** 2;
      scores[name] = Math.max(1, Math.round(100 - Math.sqrt(d) * 42));
      if (d < best) {
        best = d;
        key = name;
      }
    });
    return { key, ratio, jawToCheek, foreheadToJaw, cheekBoost, scores };
  };

  const loadImg = (src) =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  const drawCover = (ctx, img, x, y, w, h) => {
    const ir = img.width / img.height;
    const r = w / h;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (ir > r) {
      sw = img.height * r;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / r;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  };

  const boardFile = async (key, metrics) => {
    const ids = pickModels(key, metrics);
    const slots = [];
    if (canvas && canvas.width > 8 && canvas.height > 8) {
      slots.push({ img: canvas, name: "Müşteri" });
    }
    for (const id of ids) {
      const meta = MODEL_META[id];
      if (!meta) continue;
      try {
        slots.push({ img: await loadImg(meta.file), name: meta.name });
      } catch {
        /* model görseli yoksa atla */
      }
    }
    if (!slots.length) return null;
    const W = 1080;
    const pad = 28;
    const head = 96;
    const cell = Math.floor((W - pad * (slots.length + 1)) / slots.length);
    const H = head + cell + 64;
    const board = document.createElement("canvas");
    board.width = W;
    board.height = H;
    const ctx = board.getContext("2d");
    const info = FACE_COPY[key] || FACE_COPY.oval;
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 34px sans-serif";
    ctx.fillText("SALON DENİZ", pad, 46);
    ctx.fillStyle = "#e30613";
    ctx.font = "600 22px sans-serif";
    ctx.fillText(info.title + "  ·  önerilen kesimler", pad, 78);
    slots.forEach((slot, i) => {
      const x = pad + i * (cell + pad);
      const y = head;
      ctx.fillStyle = "#161616";
      ctx.fillRect(x, y, cell, cell);
      drawCover(ctx, slot.img, x, y, cell, cell);
      ctx.fillStyle = "#ffffff";
      ctx.font = "600 20px sans-serif";
      ctx.fillText(slot.name, x, y + cell + 34);
    });
    return new Promise((resolve) => {
      board.toBlob((blob) => {
        if (!blob) return resolve(null);
        resolve(new File([blob], "salon-deniz-oneriler.jpg", { type: "image/jpeg" }));
      }, "image/jpeg", 0.88);
    });
  };

  const notifyUstalar = async (key, source, number, metrics) => {
    const text = reportText(key, source, metrics);
    const shop = number || window.SalonDeniz?.WA_NUMBER || "905354069806";
    const file = await boardFile(key, metrics);
    const canShareFile =
      file &&
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files: [file] });
    if (canShareFile) {
      try {
        await navigator.share({
          files: [file],
          text,
          title: "Salon Deniz önerilen kesimler",
        });
        setStatus("Müşteri yüzü ve önerilen tıraş görselleri WhatsApp'a hazır. Ustaya gönderin.");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          setStatus("Gönderim iptal edildi. Aşağıdan usta seçebilirsiniz.");
          return;
        }
      }
    }
    window.SalonDeniz.openWhatsApp(text, shop);
    if (file) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = "salon-deniz-oneriler.jpg";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setStatus("Rapor WhatsApp'ta açıldı. Önerilen tıraş görseli indirildi, sohbete ekleyin.");
    } else {
      setStatus("Analiz ustalara WhatsApp ile iletildi.");
    }
  };

  const pickModels = (key, metrics) => {
    const pool = REC[key] || REC.oval;
    const shift = metrics
      ? Math.abs(Math.round(metrics.ratio * 17 + metrics.jawToCheek * 13 + metrics.foreheadToJaw * 11)) % pool.length
      : 0;
    return [...pool.slice(shift), ...pool.slice(0, shift)].slice(0, 3);
  };

  const measureLine = (m) => {
    if (!m) return "";
    const indeks = Math.round(m.ratio * 100);
    const cene = Math.round((1 - m.jawToCheek) * 100);
    const alin = Math.round((m.foreheadToJaw - 1) * 100);
    const yanak = Math.round((m.cheekBoost - 1) * 100);
    const ceneTxt = cene >= 0 ? "yanaktan %" + cene + " dar" : "yanaktan %" + Math.abs(cene) + " geniş";
    const alinTxt = alin >= 0 ? "ceneden %" + alin + " geniş" : "ceneden %" + Math.abs(alin) + " dar";
    const yanakTxt = yanak >= 0 ? "yanaklar %" + yanak + " daha geniş" : "yanaklar %" + Math.abs(yanak) + " daha dar";
    return "Ölçüler bu yüze özel: uzunluk endeksi " + indeks + ", cene " + ceneTxt + ", alin " + alinTxt + ", " + yanakTxt + ".";
  };

  const reportText = (key, source, metrics) => {
    const info = FACE_COPY[key] || FACE_COPY.oval;
    const recs = pickModels(key, metrics)
      .map((id) => MODEL_META[id].name)
      .join(", ");
    const when = new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });
    const src = source === "foto" ? "kamera / fotoğraf" : "yüz şekli seçimi";
    const rank = metrics && metrics.scores
      ? Object.entries(metrics.scores)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, score]) => (FACE_COPY[name] ? FACE_COPY[name].title : name) + " " + score)
          .join(", ")
      : "";
    return [
      "Salon Deniz AI saç analizi",
      "",
      "* Yüz: " + info.title,
      "* Not: " + info.note,
      metrics ? "* " + measureLine(metrics) : "",
      rank ? "* Yakın şekiller: " + rank : "",
      "* Önerilen modeller: " + recs,
      "* Kaynak: " + src,
      "* Saat: " + when,
      "",
      "Müşteri siteden analiz yaptırdı. Randevu için dönüş bekliyor.",
    ]
      .filter(Boolean)
      .join("\n");
  };

  const renderResult = (key, source = "analiz", metrics) => {
    const info = FACE_COPY[key] || FACE_COPY.oval;
    const recs = pickModels(key, metrics);
    resultEl.hidden = false;
    const personal = metrics ? measureLine(metrics) : info.note;
    const fit = metrics && metrics.scores ? metrics.scores[key] : null;
    const msg = reportText(key, source, metrics);
    const cards = recs
      .map((id) => {
        const m = MODEL_META[id];
        return (
          '<figure><img src="' +
          m.file +
          '" alt=""><figcaption>' +
          m.name +
          "</figcaption></figure>"
        );
      })
      .join("");
    resultEl.innerHTML =
      '<div class="ai-lock">' +
      '<p class="ai-lock-badge">Analiz tamam</p>' +
      "<h3>" +
      info.title +
      " tespit edildi" +
      (fit ? " · uyum " + fit : "") +
      "</h3>" +
      "<p>" +
      personal +
      "</p>" +
      '<div class="ai-peek">' +
      '<p class="ai-peek-kicker">Önerilen modeller</p>' +
      "<h4>Ustaya gönderilen rapor</h4>" +
      '<div class="ai-peek-bar"><em></em></div>' +
      '<div class="ai-peek-models">' +
      cards +
      "</div>" +
      "</div>" +
      "<p>Müşteri yüzü ve önerilen tıraş görselleri tek karede ustalara WhatsApp ile gider. Telefonda paylaşım ekranından WhatsApp'i seçin.</p>" +
      '<div class="ai-lock-actions">' +
      '<button type="button" class="btn btn-gold" id="ai-send-usta">Analizi ve fotoğrafı ustalara gönder</button>' +
      '<button type="button" class="btn btn-gold" data-ai-who="adalettin">Adalettin Ürküt<small>0535 406 98 06</small></button>' +
      '<button type="button" class="btn btn-ghost" data-ai-who="deniz">Deniz Ürküt<small>0530 821 74 14</small></button>' +
      '<button type="button" class="btn btn-ghost" data-ai-who="batuhan">Batuhan Ürküt<small>0553 731 74 14</small></button>' +
      "</div></div>";
    resultEl.querySelector("#ai-send-usta")?.addEventListener("click", () => {
      notifyUstalar(key, source, null, metrics);
    });
    resultEl.querySelectorAll("[data-ai-who]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const team = window.SalonDeniz?.TEAM || {};
        const usta = team[btn.dataset.aiWho] || {
          n: window.SalonDeniz?.WA_NUMBER,
          name: "Salon Deniz",
        };
        notifyUstalar(key, source, usta.n, metrics);
      });
    });
    resultEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    notifyUstalar(key, source, null, metrics);
  };

  const drawFrame = (source) => {
    const ctx = canvas.getContext("2d");
    const w = source.videoWidth || source.naturalWidth || source.width;
    const h = source.videoHeight || source.naturalHeight || source.height;
    if (!w || !h) return;
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(source, 0, 0, w, h);
    canvas.hidden = false;
    if (video) video.hidden = true;
  };

  let landmarker = null;
  let mpLoading = null;

  const createLandmarker = async (delegate) => {
    const { FaceLandmarker, FilesetResolver } = await import(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm"
    );
    const fileset = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );
    return FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
        delegate,
      },
      runningMode: "IMAGE",
      numFaces: 1,
    });
  };

  const loadMediaPipe = async () => {
    if (landmarker) return landmarker;
    if (mpLoading) return mpLoading;
    mpLoading = (async () => {
      setStatus("Analiz motoru yükleniyor...");
      try {
        landmarker = await createLandmarker("GPU");
      } catch {
        landmarker = await createLandmarker("CPU");
      }
      return landmarker;
    })().catch((err) => {
      mpLoading = null;
      throw err;
    });
    return mpLoading;
  };

  const analyzeCanvas = async () => {
    scanEl?.classList.add("is-on");
    setStatus("Yüz haritası çıkarılıyor...");
    try {
      const lm = await loadMediaPipe();
      const res = lm.detect(canvas);
      const face = res.faceLandmarks?.[0];
      if (!face) {
        setStatus("Yüz net algılanamadı. Işığı düz tutup tekrar dene veya yüz şekli seç.");
        scanEl?.classList.remove("is-on");
        return;
      }
      const ctx = canvas.getContext("2d");
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.lineWidth = Math.max(1.2, canvas.width * 0.002);
      for (let i = 0; i < face.length; i += 3) {
        const p = face[i];
        ctx.beginPath();
        ctx.arc(p.x * canvas.width, p.y * canvas.height, 1.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      const out = classifyLandmarks(face);
      setStatus("Analiz tamamlandı. Ustalara gönderiliyor...");
      renderResult(out.key, "foto", out);
    } catch (err) {
      console.warn(err);
      setStatus("Canlı tarama bu tarayicida açılamadı. Yüz şekli seçerek devam edebilirsin.");
    } finally {
      scanEl?.classList.remove("is-on");
    }
  };

  const openCamera = (constraints) => navigator.mediaDevices.getUserMedia(constraints);

  document.querySelector("#ai-camera")?.addEventListener("click", async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("Kamera yalnızca https ile açılır. Adresi https://salondeniz.com.tr olarak açın.");
      return;
    }
    try {
      setStatus("Kamera açılıyor...");
      let stream;
      try {
        stream = await openCamera({ video: { façıngMode: "user" }, audio: false });
      } catch {
        stream = await openCamera({ video: true, audio: false });
      }
      video.setAttribute("playsinline", "true");
      video.muted = true;
      video.srcObject = stream;
      video.hidden = false;
      canvas.hidden = true;
      await video.play();
      setStatus("Kareye gir, ardından Kareyi analiz et tuşuna bas.");
    } catch (err) {
      const name = err && err.name;
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setStatus("Kamera izni verilmedi. Fotoğraf yukleyebilir veya yüz şekli seçebilirsin.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setStatus("Kamera bulunamadı. Fotoğraf yukle veya yüz şekli seç.");
      } else {
        setStatus("Kamera açılamadı. Fotoğraf yukleyebilir veya yüz şekli seçebilirsin.");
      }
    }
  });

  document.querySelector("#ai-capture")?.addEventListener("click", async () => {
    if (video?.srcObject) {
      drawFrame(video);
      stopCamera();
      await analyzeCanvas();
      return;
    }
    if (!canvas.hidden) await analyzeCanvas();
    else setStatus("Önce kamera aç veya bir fotoğraf yukle.");
  });

  fileInput?.addEventListener("change", () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    const img = new Image();
    img.onload = async () => {
      drawFrame(img);
      URL.revokeObjectURL(img.src);
      await analyzeCanvas();
    };
    img.src = URL.createObjectURL(file);
  });

  document.querySelectorAll("[data-face]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-face]").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      stopCamera();
      setStatus("Yüz formu seçildi. Analiz ustalara gönderiliyor...");
      renderResult(btn.dataset.face, "secim");
    });
  });

  window.addEventListener("pagehide", stopCamera);
})();
