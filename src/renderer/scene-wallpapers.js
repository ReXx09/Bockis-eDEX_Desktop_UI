/* Anchors are in the artwork's coordinate system (820 units wide). The entire scene is
   cropped as one unit so the effects stay on the paths on every monitor. */
(function (root) {
  'use strict';
  const designs = root.edexBackgroundDesigns;
  const ns = 'http://www.w3.org/2000/svg';
  let serial = 0;

  // Animate only local highlights. No drawing loop, video decoder or network.
  function effects(kind, uid) {
    const glow = (x, y, rx, ry, color, duration, delay = 0) =>
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${uid}-${color})"
        class="scene-breathe" style="animation-duration:${duration}s;animation-delay:-${delay}s"/>`;
    // A soft tail and a tiny hot spot travel together along a straight segment.
    function ray(x, y, endX, endY, length, color, seconds, delay) {
      const dx = endX - x, dy = endY - y;
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      return `<g transform="translate(${x} ${y}) rotate(${angle})">
        <g class="scene-ray" style="--distance:${Math.hypot(dx,dy)}px;animation-duration:${seconds}s;animation-delay:-${delay}s">
          <ellipse rx="${length}" ry="3" fill="url(#${uid}-${color})"/>
          <path d="M-${length} 0 L0 -.68 L4 0 L0 .68 Z" fill="#fffff4"/>
          <circle r="1" fill="white"/>
        </g></g>`;
    }
    const accent = kind === 'ember' ? ['red','#ff2410'] : ['ice','#3ceaff'];
    const defs = `<defs>${[accent,['sun','#ff993d'],['mist','#bbeaff']].map(([key,color])=>
      `<radialGradient id="${uid}-${key}"><stop stop-color="#fff" stop-opacity=".95"/>
       <stop offset=".24" stop-color="${color}" stop-opacity=".62"/>
       <stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`).join('')}</defs>`;

    const preset = designs.sceneFor(kind)?.motion;
    if (preset === 'jet-fire' || preset === 'jet-ice') {
      const tone = preset === 'jet-ice' ? 'ice' : 'sun';
      return defs + glow(159,222,10,7,tone,2) + glow(520,231,10,7,tone,2) +
        glow(243,313,32,12,tone,1.8) + glow(385,314,26,8,tone,1.7,.6) +
        glow(302,358,16,5,tone,3.8,.7) + ray(488,257,675,231,20,tone,4.2,1.8) +
        ray(518,278,710,241,16,tone,3.9,.8) + glow(689,188,42,16,tone,2.4,.4);
    }
    if (kind === 'gateway') {
      // The portal is slightly elliptical in perspective. Rotate inside the
      // ellipse so the leading edge and its halo follow the rim exactly.
      const orbit = (color, seconds, delay, reverse) =>
        `<g class="scene-orbit" style="animation-duration:${seconds}s;animation-delay:-${delay}s;animation-direction:${reverse?'reverse':'normal'}">
          <path d="M-59 -80.73 A100 100 0 0 1 0 -100" fill="none" stroke="${color==='ice'?'#9dfaff':'#ffd4ae'}" stroke-width="1.25" stroke-linecap="round"/>
          <circle cy="-100" r="13" fill="url(#${uid}-${color})"/><circle cy="-100" r="1.45" fill="white"/>
        </g>`;
      return defs + `<g transform="translate(407.5 133.2) scale(1.02 .984)">
        ${orbit('ice',15,11,false)}${orbit('sun',21,16,true)}</g>` +
        glow(409,232,64,7,'ice',3.3) + glow(502,120,21,30,'sun',4.2,2) +
        ray(381,368,407.5,231,23,'ice',4.4,0) + ray(410,232,434,367,24,'ice',4.8,2) +
        ray(101,369,391,236,23,'ice',7,3) + ray(435,237,705,370,19,'ice',7.4,1.3);
    }
    if (kind === 'citadel') {
      const cloud = (x, y, delay) => `<g transform="translate(${x} ${y})">
        <g class="scene-fog" style="animation-delay:-${delay}s" fill="url(#${uid}-mist)">
          <ellipse rx="71" ry="13"/><ellipse cx="-23" cy="-7" rx="33" ry="9"/>
        </g></g>`;
      const waterfall = (x, y, height, delay) => `<g transform="translate(${x} ${y})">
        <g class="scene-fall" fill="#befaff" style="--fall:${height}px;animation-delay:-${delay}s">
          <ellipse rx=".45" ry="5"/><ellipse cx="-2.5" cy="3" rx=".33" ry="3"/>
          <ellipse cx="3" cy="2" rx=".48" ry="7"/>
        </g></g>`;
      return defs + cloud(235,286,6) + cloud(476,311,19) + cloud(650,194,12) +
        waterfall(489,222,49,1.3) + waterfall(499,222,53,.42) +
        waterfall(307,242,42,1) + waterfall(578,189,22,.75) +
        ray(27,286,254,218,10,'ice',7,2) + ray(261,214,44,280,9,'sun',8,6) +
        ray(743,271,560,211,12,'ice',6.5,4) + ray(552,212,737,272,9,'sun',8.4,1.6) +
        ray(440.6,163,440.6,13,16,'ice',8,1) +
        glow(437,163,30,6,'ice',4.2) + glow(345,180,22,4,'ice',5,1.5) +
        glow(711,77,66,8,'sun',8,3);
    }
    // Keep the spray beyond the right wingtip (x = 503). The lower pair
    // of streaks follows the two wakes, clear of the rider and wings.
    const spray = Array.from({length: 7}, (_, i) => {
      const droplets = Array.from({length: 11}, (_, j) =>
        `<circle cx="${(17*j+i*3)%29}" cy="${(j*j+i*7)%13-7}" r="${.32+(i+j)%4*.14}"/>`).join('');
      return `<g transform="translate(${505+i*7} ${186-i*1.6})">
        <g class="scene-spray" fill="${i%2?'#ffcd58':'#fff6b8'}"
         style="--reach:${85+i*9}px;--lift:-${24+i*7}px;animation-delay:-${i*.39}s;animation-duration:${2.1+i*.11}s">${droplets}</g></g>`;
    }).join('');
    return defs + spray +
      glow(183,190.5,10,5,'red',2.4) + glow(422,194,10,5,'red',2.4) +
      glow(246,245.5,16,6,'sun',1.8) + glow(331,248,20,5,'sun',2.1,.8) +
      glow(275,277,11,3,'red',2,.4) + glow(586,149,72,17,'sun',3.3,1) +
      ray(465,205,644,185,18,'sun',3.3,.4) + ray(453,220,666,192,18,'sun',3.8,2.1) +
      ray(445,99,799,61,11,'sun',9,4) + ray(782,235,349,354,25,'sun',6,2);
  }

  function create(kind, motion, showImage = true) {
    const artwork = designs.sceneFor(kind);
    if (!artwork) return null;
    const height = 820 * artwork.height / artwork.width;
    const scene = document.createElementNS(ns, 'svg');
    scene.setAttribute('class', 'edex-scene');
    scene.setAttribute('data-wallpaper-kind', kind);
    scene.setAttribute('aria-hidden', 'true');
    scene.setAttribute('viewBox', '0 0 820 ' + height);
    scene.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    scene.setAttribute('width', '100%');
    scene.setAttribute('height', '100%');
    if (showImage) {
      const image = document.createElementNS(ns, 'image');
      image.setAttribute('href', designs.sampleImage(kind));
      image.setAttribute('width', '820');
      image.setAttribute('height', String(height));
      scene.append(image);
    }
    if (motion && artwork.motion !== 'still') {
      const group = document.createElementNS(ns, 'g');
      group.setAttribute('class', 'scene-fx');
      group.innerHTML = effects(kind, 'edex-fx-' + (++serial));
      scene.append(group);
    }
    return scene;
  }

  function sync(settings, selected) {
    const workspace = document.getElementById('workspace');
    if (!workspace) return;
    const current = workspace.querySelector(':scope > .edex-scene');
    const scene = selected ? designs.sceneFor(selected) :
      designs.allWallpapers().find(w => w.image && document.body.classList.contains('wp-' + w.id));
    const motion = settings.wallpaperMotion !== false;
    // Keep Windows icons visible in click-through mode: Windows supplies the
    // static image. Never project unrelated effects over a custom wallpaper.
    const overlay = settings.desktopMouseMode === 'overlay';
    if (!scene || settings.windowsWallpaper || (overlay && (!motion || scene.id !== settings.wallpaper))) {
      current?.remove();
      return;
    }
    const key = [scene.id, motion, overlay, scene.url, scene.motion].join('/');
    if (current?.dataset.sceneKey === key) return;
    const replacement = create(scene.id, motion, !overlay);
    replacement.dataset.sceneKey = key;
    current?.remove();
    workspace.prepend(replacement);
  }

  const visibility = () => document.documentElement.toggleAttribute('data-scene-paused', document.hidden);
  document.addEventListener('visibilitychange', visibility);
  visibility();
  root.edexScenes = {create, sync};
})(window);
