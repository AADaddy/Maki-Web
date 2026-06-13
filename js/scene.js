/**
 * MĀKI — Three.js Scene + GSAP Scroll Journey
 * Globals expected: THREE, gsap, ScrollTrigger, createUSV
 */

window.addEventListener('load', function () {

  // ── Guard: check dependencies ──────────────────────────
  if (typeof THREE === 'undefined') {
    showError('Three.js failed to load. Check your internet connection.');
    return;
  }

  try {
    initScene();
  } catch (e) {
    showError(e.message + '\n' + e.stack);
    console.error('MĀKI scene error:', e);
  }

  function showError(msg) {
    var el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:60px;left:20px;right:20px;padding:16px;background:rgba(200,20,20,0.9);color:#fff;z-index:9999;font-family:monospace;font-size:12px;border-radius:6px;white-space:pre-wrap;max-height:40vh;overflow:auto;';
    el.textContent = 'Scene error: ' + msg;
    document.body.appendChild(el);
  }

  // ────────────────────────────────────────────────────────
  function initScene() {

    // ── GSAP (optional — degrade gracefully if missing) ───
    var hasGSAP = (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined');
    if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

    // ── Renderer ──────────────────────────────────────────
    var canvas = document.getElementById('three-canvas');
    if (!canvas) throw new Error('Canvas #three-canvas not found in DOM');

    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace || THREE.LinearSRGBColorSpace;
    renderer.shadowMap.enabled = true;

    // ── Scene ─────────────────────────────────────────────
    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06101e);
    scene.fog = new THREE.FogExp2(0x06101e, 0.055);

    // ── Camera ────────────────────────────────────────────
    var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);
    camera.position.set(0, 2.5, 6.5);
    camera.lookAt(0.5, 0, 0);

    // ── Lighting ──────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0x152545, 1.8));

    // Key moon light — high angle, cool white, casts shadows
    var moon = new THREE.DirectionalLight(0xadd4ff, 2.6);
    moon.position.set(-6, 12, -4);
    moon.castShadow = true;
    scene.add(moon);

    // Fill from the opposite side — warm cyan reflection in water
    var fill = new THREE.DirectionalLight(0x00BFFF, 0.85);
    fill.position.set(5, 3, 4);
    scene.add(fill);

    // Horizon back-light — gives water a luminous distant glow
    var backlight = new THREE.DirectionalLight(0x0066aa, 0.45);
    backlight.position.set(0, 1, -20);
    scene.add(backlight);

    // ── Shared wave formula — used by BOTH mesh AND USV ─────
    // Calm lake: long gentle swells + micro-surface texture
    function waveHeight(x, z, t) {
      return (
        Math.sin(x * 0.55 + t * 0.28) * 0.040 +   // primary swell
        Math.sin(z * 0.72 + t * 0.22) * 0.032 +   // cross swell
        Math.sin(x * 0.22 + z * 0.38 + t * 0.18) * 0.048 + // diagonal
        Math.sin(x * 1.30 + z * 0.85 + t * 0.42) * 0.014 + // chop
        Math.sin(x * 4.10 + z * 3.20 + t * 0.78) * 0.006 + // micro-ripple A
        Math.sin(x * 6.40 - z * 2.70 + t * 1.05) * 0.004   // micro-ripple B
      );
    }

    // ── Water normal maps (generated once, scrolled each frame) ──
    // Two DataTextures with complementary ripple patterns; the GPU does
    // all the per-pixel work so there is zero per-frame CPU cost.
    (function buildWaterNormalMaps() {
      var NM = 256;

      function makeNormalData(freqA, freqB, freqC, angA, angB) {
        var data = new Uint8Array(NM * NM * 4);
        for (var ny = 0; ny < NM; ny++) {
          for (var nx = 0; nx < NM; nx++) {
            var u = nx / NM, v = ny / NM;
            // Three overlapping wave trains → tangent-space normal XY
            var bx = Math.sin(u * freqA + v * angA) * 0.45
                   + Math.sin(u * freqB - v * freqC) * 0.28
                   + Math.sin((u + v) * freqC + angB) * 0.16;
            var by = Math.cos(v * freqA + u * angB) * 0.45
                   + Math.cos(v * freqB - u * freqC) * 0.28
                   + Math.cos((u - v) * freqC + angA) * 0.16;
            var i4 = (ny * NM + nx) * 4;
            data[i4]     = Math.floor((bx * 0.40 + 0.5) * 255);
            data[i4 + 1] = Math.floor((by * 0.40 + 0.5) * 255);
            data[i4 + 2] = 255;   // Z always faces up
            data[i4 + 3] = 255;
          }
        }
        var tex = new THREE.DataTexture(data, NM, NM, THREE.RGBAFormat);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.needsUpdate = true;
        return tex;
      }

      // Pattern A — diagonal ripples (tiled 16×)
      window._waterNormA = makeNormalData(18.85, 11.0, 7.85, 6.28, 3.14);
      window._waterNormA.repeat.set(16, 16);

      // Pattern B — cross ripples, different scale (tiled 10×)
      window._waterNormB = makeNormalData(14.14, 8.48, 5.24, 9.42, 1.57);
      window._waterNormB.repeat.set(10, 10);
    })();

    // ── Water mesh ────────────────────────────────────────────
    var WATER_W = 90;
    var waterGeo = new THREE.PlaneGeometry(160, 160, WATER_W, WATER_W);
    waterGeo.rotateX(-Math.PI / 2);

    var waterMat = new THREE.MeshPhysicalMaterial({
      color:                0x0e5e8a,   // bright teal-blue lake
      emissive:             0x021018,
      roughness:            0.02,
      metalness:            0.00,
      clearcoat:            1.00,
      clearcoatRoughness:   0.04,
      reflectivity:         0.95,
      envMapIntensity:      1.2,
      transparent:          true,
      opacity:              0.93,
      normalMap:            window._waterNormA,
      normalScale:          new THREE.Vector2(0.55, 0.55),
      clearcoatNormalMap:   window._waterNormB,
      clearcoatNormalScale: new THREE.Vector2(0.35, 0.35),
      side: THREE.FrontSide,
    });
    var waterMesh = new THREE.Mesh(waterGeo, waterMat);
    scene.add(waterMesh);

    // ── Water gloss overlay — diffuse sky reflection tint ─────
    var glossGeo = new THREE.PlaneGeometry(160, 160);
    var glossMat = new THREE.MeshBasicMaterial({
      color:      0x88c8e8,
      transparent: true,
      opacity:     0.09,
      depthWrite:  false,
      side:        THREE.FrontSide,
    });
    var glossMesh = new THREE.Mesh(glossGeo, glossMat);
    glossMesh.rotation.x = -Math.PI / 2;
    glossMesh.position.y = 0.012;
    scene.add(glossMesh);

    // Cache position buffer
    var waterPositions = waterGeo.attributes.position;

    // ── Shared circular sprite for ALL particle systems ───
    // Replaces the default square PointsMaterial sprite with a soft round dot
    var particleSprite = (function makeCircleSprite() {
      var c = document.createElement('canvas');
      c.width = c.height = 64;
      var ctx = c.getContext('2d');
      var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0.0,  'rgba(255,255,255,1.0)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.80, 'rgba(255,255,255,0.25)');
      g.addColorStop(1.0,  'rgba(255,255,255,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })();

    // ── Stars ─────────────────────────────────────────────
    (function addStars() {
      var count = 1600;
      var pos   = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        var r   = 70 + Math.random() * 60;
        var th  = Math.random() * Math.PI * 2;
        var phi = (0.05 + Math.random() * 0.42) * Math.PI;
        pos[i*3]   = r * Math.sin(phi) * Math.cos(th);
        pos[i*3+1] = r * Math.cos(phi);
        pos[i*3+2] = r * Math.sin(phi) * Math.sin(th);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xc8dfff, size: 0.14, sizeAttenuation: true,
        map: particleSprite, alphaTest: 0.02,
        transparent: true, opacity: 0.7
      })));
    })();

    // ── Horizon glow ──────────────────────────────────────
    var hGeo = new THREE.PlaneGeometry(200, 10);
    var hMat = new THREE.MeshBasicMaterial({ color: 0x003060, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    var hMesh = new THREE.Mesh(hGeo, hMat);
    hMesh.position.set(0, 0.5, -75);
    scene.add(hMesh);

    // ── USV ───────────────────────────────────────────────
    var usv = (typeof createUSV === 'function') ? createUSV() : null;
    if (usv) {
      usv.position.set(1.3, 0.05, 0);   // start right of centre
      scene.add(usv);
    }

    // ── Bow wake / foam trail ─────────────────────────────
    var wakeCount = 120;
    var wakePos   = new Float32Array(wakeCount * 3);
    var wakeGeo   = new THREE.BufferGeometry();
    wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3));
    var wakeMat = new THREE.PointsMaterial({
      color: 0xc8eeff, size: 0.10, transparent: true, opacity: 0.0, sizeAttenuation: true,
      map: particleSprite, alphaTest: 0.02,
    });
    var wakePoints = new THREE.Points(wakeGeo, wakeMat);
    scene.add(wakePoints);

    var wakeParts = [];
    for (var w = 0; w < wakeCount; w++) {
      wakeParts.push({
        x:      (Math.random() - 0.5) * 0.35,
        age:    Math.random(),
        spd:    0.25 + Math.random() * 0.4,
        spread: 0.4  + Math.random() * 0.8
      });
    }

    // ── Layer 1: Bow wave (V-spread from pontoon bows) ────
    var BOW_COUNT = 60;
    var bowPos = new Float32Array(BOW_COUNT * 3);
    var bowGeo = new THREE.BufferGeometry();
    bowGeo.setAttribute('position', new THREE.BufferAttribute(bowPos, 3));
    var bowMat = new THREE.PointsMaterial({
      color: 0xe8f4ff, size: 0.036, transparent: true, opacity: 0.0, sizeAttenuation: true,
      map: particleSprite, alphaTest: 0.02,
    });
    scene.add(new THREE.Points(bowGeo, bowMat));

    var bowParts = [];
    for (var bw = 0; bw < BOW_COUNT; bw++) {
      var bside = (bw < BOW_COUNT / 2) ? -1 : 1;
      bowParts.push({
        side:   bside,
        age:    Math.random(),
        spd:    0.16 + Math.random() * 0.14,
        startX: bside * (0.20 + Math.random() * 0.08),  // outer pontoon edge
        angle:  0.26 + Math.random() * 0.20              // V-spread angle
      });
    }

    // ── Layer 2: Hull waterline foam (thin strip each side) ─
    var FOAM_COUNT = 80;
    var foamPos = new Float32Array(FOAM_COUNT * 3);
    var foamGeo = new THREE.BufferGeometry();
    foamGeo.setAttribute('position', new THREE.BufferAttribute(foamPos, 3));
    var foamMat = new THREE.PointsMaterial({
      color: 0xddf4ff, size: 0.022, transparent: true, opacity: 0.0, sizeAttenuation: true,
      map: particleSprite, alphaTest: 0.02,
    });
    scene.add(new THREE.Points(foamGeo, foamMat));

    var foamParts = [];
    for (var fm = 0; fm < FOAM_COUNT; fm++) {
      var fside = (fm < FOAM_COUNT / 2) ? -1 : 1;
      var fi = fm % (FOAM_COUNT / 2);
      foamParts.push({
        side:        fside,
        along:       -0.58 + fi / (FOAM_COUNT / 2 - 1) * 1.16,  // stern→bow
        phase:       Math.random() * Math.PI * 2,
        shimmerAmp:  0.006 + Math.random() * 0.010,
        shimmerFreq: 1.2 + Math.random() * 1.8
      });
    }

    // ── Layer 3: Rooster tail / propeller wash ─────────────
    // Moderate fan — balanced with bow wave, not overwhelming
    var ROOSTER_COUNT = 110;
    var roosterPos = new Float32Array(ROOSTER_COUNT * 3);
    var roosterGeo = new THREE.BufferGeometry();
    roosterGeo.setAttribute('position', new THREE.BufferAttribute(roosterPos, 3));
    var roosterMat = new THREE.PointsMaterial({
      color: 0xdcf0ff, size: 0.042, transparent: true, opacity: 0.0, sizeAttenuation: true,
      map: particleSprite, alphaTest: 0.02,
    });
    var roosterMist = new THREE.PointsMaterial({
      color: 0xffffff, size: 0.022, transparent: true, opacity: 0.0, sizeAttenuation: true,
      map: particleSprite, alphaTest: 0.02,
    });
    var roosterMistGeo = new THREE.BufferGeometry();
    roosterMistGeo.setAttribute('position', new THREE.BufferAttribute(roosterPos, 3));
    scene.add(new THREE.Points(roosterGeo, roosterMat));
    scene.add(new THREE.Points(roosterMistGeo, roosterMist));

    var roosterParts = [];
    for (var rt = 0; rt < ROOSTER_COUNT; rt++) {
      var isMist = rt >= 75;
      roosterParts.push({
        age:      Math.random(),
        spd:      0.28 + Math.random() * 0.34,
        fanAngle: (Math.random() - 0.5) * Math.PI * 0.60,
        peakH:    isMist
                    ? 0.05 + Math.random() * 0.12
                    : 0.10 + Math.random() * 0.18,
        drift:    (Math.random() - 0.5) * 0.10,
        originZ:  -(0.55 + Math.random() * 0.16),
      });
    }

    // ── Sensor particles (env monitoring scene) ───────────
    var sensorCount = 200;
    var sensorPos   = new Float32Array(sensorCount * 3);
    var sensorGeo   = new THREE.BufferGeometry();
    for (var s = 0; s < sensorCount; s++) {
      var sr = 3 + Math.random() * 10;
      var sa = Math.random() * Math.PI * 2;
      sensorPos[s*3]   = Math.cos(sa) * sr;
      sensorPos[s*3+1] = -Math.random() * 0.4;
      sensorPos[s*3+2] = Math.sin(sa) * sr;
    }
    sensorGeo.setAttribute('position', new THREE.BufferAttribute(sensorPos, 3));
    var sensorMat = new THREE.PointsMaterial({ color: 0x00BFFF, size: 0.11, transparent: true, opacity: 0.0, sizeAttenuation: true, map: particleSprite, alphaTest: 0.02 });
    var sensorPoints = new THREE.Points(sensorGeo, sensorMat);
    scene.add(sensorPoints);

    // ── Sonar rings ───────────────────────────────────────
    var sonarRings = [];
    for (var ri = 0; ri < 5; ri++) {
      var rGeo = new THREE.RingGeometry(0.01, 0.06, 48);
      var rMat = new THREE.MeshBasicMaterial({ color: 0x00BFFF, transparent: true, opacity: 0.0, side: THREE.DoubleSide });
      var ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = -Math.PI / 2;
      ring.userData.phase = ri / 5;
      scene.add(ring);
      sonarRings.push(ring);
    }

    // ── Wireframe terrain ─────────────────────────────────
    var terrainGeo = new THREE.PlaneGeometry(22, 22, 38, 38);
    var tVerts = terrainGeo.attributes.position.array;
    for (var ti = 0; ti < tVerts.length; ti += 3) {
      tVerts[ti+2] = -(Math.sin(tVerts[ti]*0.55)*1.1 + Math.cos(tVerts[ti+1]*0.48)*0.7 + Math.sin(tVerts[ti]*0.22+tVerts[ti+1]*0.32)*0.55);
    }
    terrainGeo.computeVertexNormals();
    var terrainMat = new THREE.MeshBasicMaterial({ color: 0x00BFFF, wireframe: true, transparent: true, opacity: 0.0 });
    var terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.set(0, -3.5, 0);
    scene.add(terrain);

    // ── Drone ─────────────────────────────────────────────
    var drone = (function() {
      var g = new THREE.Group();
      var bMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.6 });
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), bMat));
      var armGeo = new THREE.BoxGeometry(0.30, 0.014, 0.024);
      [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(d) {
        var arm = new THREE.Mesh(armGeo, bMat);
        arm.position.set(d[0]*0.1, 0, d[1]*0.1);
        arm.rotation.y = Math.atan2(d[1], d[0]);
        g.add(arm);
        var pDisk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.07, 0.004, 14),
          new THREE.MeshBasicMaterial({ color: 0x444444, transparent: true, opacity: 0.5 })
        );
        pDisk.position.set(d[0]*0.18, 0.01, d[1]*0.18);
        g.add(pDisk);
      });
      g.scale.setScalar(0.5);
      g.position.set(0, 0.15, 0);
      g.visible = false;
      return g;
    })();
    scene.add(drone);

    // ── Scroll-driven camera state ────────────────────────
    var camTarget  = { x: 0, y: 2.5, z: 6.5, lx: 0.5, ly: 0, lz: 0 };
    var camCurrent = { x: 0, y: 2.5, z: 6.5, lx: 0.5, ly: 0, lz: 0 };
    var currentSection = 0;

    // ── GSAP Scroll Timeline ──────────────────────────────
    if (hasGSAP) {
      var tl = gsap.timeline({
        scrollTrigger: {
          trigger: '#scroll-journey',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 3.5,
          onUpdate: function(self) {
            currentSection = Math.floor(self.progress * 5);
          }
        }
      });

      // 0→1 : Env monitoring — ship_z=0.8, cam gap=6.0 → cam_z=6.8
      tl.to(camTarget, { z: 6.8, y: 2.2, lx: 0.5, duration: 1 }, 0)
        .to(sensorMat, { opacity: 0.85, duration: 0.6 }, 0.35)
        .to(usv ? usv.position : {}, { z: 0.8, x: 1.3, duration: 1 }, 0);

      // 1→2 : Bathymetric — ship_z=1.8, cam gap=5.5 → cam_z=7.3
      tl.to(camTarget, { z: 7.3, y: 1.8, lx: -0.5, duration: 1 }, 1)
        .to(sensorMat, { opacity: 0.0, duration: 0.4 }, 1.1)
        .to(terrainMat, { opacity: 0.35, duration: 0.8 }, 1.3)
        .to(terrain.position, { y: -1.6, duration: 0.9 }, 1.2)
        .to(usv ? usv.position : {}, { z: 1.8, x: -1.3, duration: 1 }, 1);

      // 2→3 : Topographic — ship_z=2.8, cam gap=5.0 → cam_z=7.8, camera rises
      tl.to(camTarget, { z: 7.8, y: 2.6, lx: 0.5, duration: 1 }, 2)
        .to(terrainMat, { opacity: 0.0, duration: 0.4 }, 2.1)
        .to(drone.position, { y: 2.5, duration: 0.9 }, 2.2)
        .to(usv ? usv.position : {}, { z: 2.8, x: 1.3, duration: 1 }, 2)
        .call(function() { drone.visible = true; }, [], 2.05);

      // 3→4 : Asset inspection — ship_z=2.8, cam gap=4.5 → cam_z=7.3 (closest relative view)
      tl.to(camTarget, { z: 7.3, y: 2.0, x: 0.5, lx: -0.3, duration: 1 }, 3)
        .to(drone.position, { y: 0.15, duration: 0.5 }, 3.45)
        .call(function() { drone.visible = false; }, [], 3.96)
        .to(usv ? usv.position : {}, { z: 2.8, x: -0.7, duration: 1 }, 3);

      // Section reveal triggers
      document.querySelectorAll('.journey-section').forEach(function(el) {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 65%',
          onEnter:     function() { el.classList.add('visible'); },
          onLeaveBack: function() { el.classList.remove('visible'); }
        });
      });
    }

    // ── Nav scroll class ──────────────────────────────────
    var nav = document.getElementById('nav');
    if (nav) {
      window.addEventListener('scroll', function() {
        nav.classList.toggle('scrolled', window.scrollY > 60);
      });
    }

    // ── Fade-up observer ──────────────────────────────────
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function(entries) {
        entries.forEach(function(e) { if (e.isIntersecting) e.target.classList.add('visible'); });
      }, { threshold: 0.12 });
      document.querySelectorAll('.fade-up').forEach(function(el) { io.observe(el); });
    }

    // ── Resize ────────────────────────────────────────────
    window.addEventListener('resize', function() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // ── Animation Loop ────────────────────────────────────
    var clock = new THREE.Clock();

    function animate() {
      requestAnimationFrame(animate);
      var t = clock.getElapsedTime();

      // ── Scroll water normal maps (GPU cost only — zero CPU) ──
      // Two layers drift in different directions → complex cross-ripple
      if (window._waterNormA) {
        window._waterNormA.offset.set( t * 0.036,  t * 0.022);
        window._waterNormB.offset.set(-t * 0.019,  t * 0.031);
      }

      // Water — base wave + ship-generated Kelvin V-wake
      var wpa = waterPositions.array;
      var shipX = usv ? usv.position.x : 0;
      var shipZ = usv ? usv.position.z : 0;
      for (var wi = 0; wi < wpa.length; wi += 3) {
        var vx = wpa[wi];
        var vz = wpa[wi + 2];
        var h  = waveHeight(vx, vz, t);

        // Ship V-wake: Kelvin-cone pattern behind the hull
        var dvx = vx - shipX;
        var dvz = vz - shipZ;
        if (dvz < -0.4 && dvz > -8.0) {
          var tanA = Math.abs(dvx) / (-dvz);   // 0 = dead-astern, grows outward
          if (tanA < 0.60) {
            var wDist   = Math.sqrt(dvx * dvx + dvz * dvz);
            var falloff = Math.exp(-wDist * 0.32) * (1.0 - tanA / 0.60);
            h += Math.sin(wDist * 2.6 - t * 2.4) * 0.052 * falloff;
          }
        }
        wpa[wi + 1] = h;
      }
      waterPositions.needsUpdate = true;
      waterGeo.computeVertexNormals();

      // USV — float on wave surface with heave bounce + rocking
      if (usv) {
        var ux = usv.position.x;
        var uz = usv.position.z;
        var surfaceY = waveHeight(ux, uz, t);

        // Gentle heave: two overlapping sine cycles (primary + secondary chop)
        var heave = Math.sin(t * 1.75 + 0.4) * 0.018
                  + Math.sin(t * 2.90 + 1.1) * 0.008;
        usv.position.y = surfaceY + 0.12 + heave;

        // Rocking: wave slope drives roll/pitch; slightly amplified
        var eps    = 0.5;
        var slopeX = (waveHeight(ux + eps, uz, t) - waveHeight(ux - eps, uz, t)) / (2 * eps);
        var slopeZ = (waveHeight(ux, uz + eps, t) - waveHeight(ux, uz - eps, t)) / (2 * eps);
        // Add a gentle independent rock on top of wave-driven tilt
        var extraRoll  = Math.sin(t * 1.60 + 0.8) * 0.012;
        var extraPitch = Math.sin(t * 1.25 + 0.2) * 0.008;
        usv.rotation.z = -slopeX * 0.75 + extraRoll;
        usv.rotation.x =  slopeZ * 0.75 + extraPitch;
      }

      // Drone hover
      if (drone.visible) {
        drone.position.y += Math.sin(t * 2.1) * 0.001;
        drone.rotation.y  = t * 0.5;
      }

      // Sonar rings (bathymetric scene)
      sonarRings.forEach(function(ring) {
        if (currentSection === 2) {
          var phase = ((t * 0.55 + ring.userData.phase) % 1.0);
          ring.scale.setScalar(0.4 + phase * 9.0);
          ring.material.opacity = (1.0 - phase) * 0.65;
          if (usv) {
            ring.position.x = usv.position.x;
            ring.position.z = usv.position.z;
            ring.position.y = usv.position.y - 0.1;
          }
        } else {
          ring.material.opacity = 0;
        }
      });

      // ── Foam wake trail (behind hull) ──────────────────
      var usvMoving = usv && Math.abs(usv.position.z) > 0.15;
      wakeParts.forEach(function(p, i) {
        p.age += 0.016 * p.spd;
        if (p.age > 1) {
          p.age = 0;
          p.x = (Math.random() - 0.5) * 0.32;
          p.spread = 0.4 + Math.random() * 0.8;
        }
        var sp = p.spread * p.age;
        var wkx = (usv ? usv.position.x : 0) + p.x * (1 + sp);
        var wkz = (usv ? usv.position.z : 0) - 0.55 - p.age * 2.2;
        wakePos[i*3]   = wkx;
        wakePos[i*3+1] = waveHeight(wkx, wkz, t) + 0.03;
        wakePos[i*3+2] = wkz;
      });
      wakeGeo.attributes.position.needsUpdate = true;
      wakeMat.opacity = usvMoving
        ? Math.min(0.55, wakeMat.opacity + 0.025)
        : Math.max(0,    wakeMat.opacity - 0.012);

      // ── Layer 1: Bow wave (V from each pontoon tip) ───────
      if (usv) {
        var ux2 = usv.position.x;
        var uz2 = usv.position.z;
        for (var bwi = 0; bwi < BOW_COUNT; bwi++) {
          var bp = bowParts[bwi];
          bp.age += 0.016 * bp.spd;
          if (bp.age > 1) bp.age = 0;
          // V-spread: lateral grows with age, starting at bow tip
          var bx = ux2 + bp.startX + bp.side * bp.angle * bp.age * 1.6;
          var bz = uz2 + 0.56 - bp.age * 1.1;
          bowPos[bwi*3]   = bx;
          bowPos[bwi*3+1] = waveHeight(bx, bz, t) + 0.008;
          bowPos[bwi*3+2] = bz;
        }
        bowGeo.attributes.position.needsUpdate = true;
        bowMat.opacity = Math.min(0.52, bowMat.opacity + 0.018);
      }

      // ── Layer 2: Hull waterline foam ──────────────────────
      if (usv) {
        var ux3 = usv.position.x;
        var uz3 = usv.position.z;
        for (var fmi = 0; fmi < FOAM_COUNT; fmi++) {
          var fp = foamParts[fmi];
          // Sit right at the outer hull face, tiny shimmer
          var fx = ux3 + fp.side * (0.31 + fp.shimmerAmp * Math.sin(t * fp.shimmerFreq + fp.phase));
          var fz = uz3 + fp.along;
          foamPos[fmi*3]   = fx;
          foamPos[fmi*3+1] = waveHeight(fx, fz, t) + 0.007;
          foamPos[fmi*3+2] = fz;
        }
        foamGeo.attributes.position.needsUpdate = true;
        foamMat.opacity = Math.min(0.36, foamMat.opacity + 0.012);
      }

      // ── Layer 3: Rooster tail (propeller wash) ────────────
      if (usv) {
        var ux4 = usv.position.x;
        var uy4 = usv.position.y;
        var uz4 = usv.position.z;

        for (var rti = 0; rti < ROOSTER_COUNT; rti++) {
          var rp = roosterParts[rti];
          rp.age += 0.016 * rp.spd;
          if (rp.age > 1) {
            rp.age = 0;
            rp.fanAngle  = (Math.random() - 0.5) * Math.PI * 0.72;
            rp.peakH     = (rti >= 140)
              ? 0.08 + Math.random() * 0.20
              : 0.18 + Math.random() * 0.30;
            rp.drift     = (Math.random() - 0.5) * 0.12;
            rp.originZ   = -(0.55 + Math.random() * 0.18);
          }

          // Parabolic arc: sin curve peaks at mid-age
          var arc    = Math.sin(rp.age * Math.PI);
          var height = arc * rp.peakH;

          // Fan spread: lateral distance grows with age, wider at lower heights
          var spread = Math.sin(rp.fanAngle) * rp.age * 1.05 + rp.drift * rp.age;

          // Aft drift: particles blow backward as they age
          var trailZ = rp.originZ - rp.age * 1.60;

          var rrx = ux4 + spread;
          var rrz = uz4 + trailZ;
          var surfY = waveHeight(rrx, rrz, t);
          var rry = surfY + Math.max(0, height);

          roosterPos[rti * 3]     = rrx;
          roosterPos[rti * 3 + 1] = rry;
          roosterPos[rti * 3 + 2] = rrz;
        }
        roosterGeo.attributes.position.needsUpdate = true;

        // Rooster tail: moderate at-rest, fuller when moving
        var targetOpacity = usvMoving ? 0.60 : 0.32;
        roosterMat.opacity  += (targetOpacity       - roosterMat.opacity)  * 0.04;
        roosterMist.opacity += (targetOpacity * 0.55 - roosterMist.opacity) * 0.04;
      }

      // Sensor drift
      if (sensorMat.opacity > 0.05) {
        for (var si = 0; si < sensorCount; si++) {
          sensorPos[si*3+1] = Math.sin(t * 0.5 + si * 0.28) * 0.09 - 0.05;
        }
        sensorGeo.attributes.position.needsUpdate = true;
      }

      // Smooth camera lerp
      var k = 0.05;
      camCurrent.x  += (camTarget.x  - camCurrent.x)  * k;
      camCurrent.y  += (camTarget.y  - camCurrent.y)  * k;
      camCurrent.z  += (camTarget.z  - camCurrent.z)  * k;
      camCurrent.lx += (camTarget.lx - camCurrent.lx) * k;
      camCurrent.ly += (camTarget.ly - camCurrent.ly) * k;
      camCurrent.lz += (camTarget.lz - camCurrent.lz) * k;
      camera.position.set(camCurrent.x, camCurrent.y, camCurrent.z);
      camera.lookAt(camCurrent.lx, camCurrent.ly, camCurrent.lz);

      renderer.render(scene, camera);
    }

    animate();
  } // end initScene

}); // end window.load
