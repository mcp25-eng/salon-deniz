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
      note: "Alın geniş, çene dar. Sakal ve yan hacim denge sağlar; çok yüksek pompadour yormaz.",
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

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  const classifyLandmarks = (lm) => {
    const top = lm[10];
    const chin = lm[152];
    const left = lm[234];
    const right = lm[454];
    const jawL = lm[172] || lm[176];
    const jawR = lm[397] || lm[400];
    const cheekL = lm[93] || lm[132];
    const cheekR = lm[323] || lm[361];
    const browL = lm[54] || lm[21];
    const browR = lm[284] || lm[251];
    const faceW = dist(left, right);
    const faceH = dist(top, chin);
    const jawW = dist(jawL, jawR);
    const cheekW = dist(cheekL, cheekR);
    const foreheadW = dist(browL, browR);
    const ratio = faceH / Math.max(faceW, 0.0001);
    const jawToCheek = jawW / Math.max(cheekW, 0.0001);
    const foreheadToJaw = foreheadW / Math.max(jawW, 0.0001);
    let key = "oval";
    if (ratio > 1.62 && jawToCheek > 0.9) key = "uzun";
    else if (foreheadToJaw > 1.12 && jawToCheek < 0.9) key = "kalp";
    else if (cheekW > jawW * 1.08 && cheekW > foreheadW * 1.06) key = "elmas";
    else if (ratio < 1.28 && jawToCheek > 0.92) key = "kare";
    else if (ratio < 1.32 && jawToCheek < 0.92) key = "yuvarlak";
    const scores = {
      oran: Math.min(99, Math.round(52 + Math.abs(1.45 - ratio) * 40)),
      cene: Math.min(99, Math.round(58 + Math.abs(1 - jawToCheek) * 80)),
      alin: Math.min(99, Math.round(60 + Math.abs(1 - foreheadToJaw) * 55)),
    };
    return { key, ratio, scores };
  };

  const renderResult = (key, source = "analiz", scores) => {
    const info = FACE_COPY[key] || FACE_COPY.oval;
    const recs = (REC[key] || REC.oval).slice(0, 3);
    resultEl.hidden = false;
    const msg = "Merhaba Salon Deniz, yapay zeka saç analizimi tamamladım. Sonuçlar sisteminize yüklendi. Randevu alarak tam raporu ve saç modelimi öğrenmek istiyorum.";
    const veil = (name) => name.split(" ").map((w, i) => i === 0 ? w.slice(0, 1) + "••••" : "••••").join(" ");
    const cards = recs.map((id) => {
      const m = MODEL_META[id];
      return '<figure><img src="' + m.file + '" alt=""><i>◇</i><figcaption>' + veil(m.name) + "</figcaption></figure>";
    }).join("");
    resultEl.innerHTML =
      '<div class="ai-lock">' +
      '<p class="ai-lock-badge">İlk bakış</p>' +
      "<h3>" + info.title + " tespit edildi</h3>" +
      "<p>Yüzün okundu. Aşağıda 3 modelin perdesi var. Net isim ve kesim koltukta açılır.</p>" +
      '<div class="ai-peek">' +
      '<p class="ai-peek-kicker">Ön izleme</p>' +
      "<h4>Uyum skoru yüksek</h4>" +
      '<div class="ai-peek-bar"><em></em></div>' +
      '<div class="ai-peek-models">' + cards + "</div>" +
      "</div>" +
      "<p>Randevu alarak analizin tam sonucunu öğrenip saç modelinizi yaptırabilirsiniz.</p>" +
      '<div class="ai-lock-actions">' +
      '<button type="button" class="btn btn-gold" data-ai-who="adalettin">Adalettin Ürküt ile randevu<small>0535 406 98 06</small></button>' +
      '<button type="button" class="btn btn-ghost" data-ai-who="deniz">Deniz \u00dcrk\u00fct ile randevu<small>0530 821 74 14</small></button>' +
      '<button type="button" class="btn btn-ghost" data-ai-who="batuhan">Batuhan \u00dcrk\u00fct ile randevu<small>0553 731 74 14</small></button>' +
      "</div></div>";
    resultEl.querySelectorAll("[data-ai-who]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const team = window.SalonDeniz?.TEAM || {};
        const usta = team[btn.dataset.aiWho] || { n: window.SalonDeniz?.WA_NUMBER, name: "Salon Deniz" };
        window.SalonDeniz.openWhatsApp(msg + " (Usta: " + usta.name + ")", usta.n);
      });
    });
    resultEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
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

  const loadMediaPipe = async () => {
    if (landmarker) return landmarker;
    if (mpLoading) return mpLoading;
    mpLoading = (async () => {
      setStatus("Analiz motoru yükleniyor...");
      const { FaceLandmarker, FilesetResolver } = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm"
      );
      const fileset = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
      );
      landmarker = await FaceLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
          delegate: "GPU",
        },
        runningMode: "IMAGE",
        numFaces: 1,
      });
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
        setStatus("Yüz net algılanamadı. Işığı düz tutup tekrar dene veya yüz şeklini seç.");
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
      setStatus("Analiz tamamlandı.");
      renderResult(out.key, "foto", {
        oran: Math.min(99, 78 + Math.round(out.ratio * 8)),
        cene: out.scores.cene,
        alin: out.scores.alin,
      });
    } catch (err) {
      console.warn(err);
      setStatus("Canlı tarama bu tarayıcıda açılamadı. Yüz şeklini seçerek devam edebilirsin.");
    } finally {
      scanEl?.classList.remove("is-on");
    }
  };

  const openCamera = (constraints) => navigator.mediaDevices.getUserMedia(constraints);

  document.querySelector("#ai-camera")?.addEventListener("click", async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus(
        "Kamera yalnızca https ile açılır. Adresi https://salondeniz.com.tr olarak açın veya fotoğraf / yüz şekli kullanın."
      );
      return;
    }
    try {
      setStatus("Kamera açılıyor...");
      let stream;
      try {
        stream = await openCamera({ video: { facingMode: "user" }, audio: false });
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
        setStatus("Kamera izni verilmedi. Fotoğraf yükleyebilir veya yüz şekli seçebilirsin.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setStatus("Kamera bulunamadı. Fotoğraf yükle veya yüz şekli seç.");
      } else {
        setStatus("Kamera açılamadı. Fotoğraf yükleyebilir veya yüz şekli seçebilirsin.");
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
    else setStatus("Önce kamera aç veya bir fotoğraf yükle.");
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
      setStatus("Yüz formu seçildi. Sana özel modeller hazırlandı.");
      renderResult(btn.dataset.face, "secim");
    });
  });

  window.addEventListener("pagehide", stopCamera);
})();
