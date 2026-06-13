/**
 * MĀKI USV — Three.js Procedural Model v3
 *
 * Built from detailed written specification:
 *  - Shield/teardrop planform: wide rounded bow, max beam rear of centre, broad squared stern
 *  - Multi-level yellow deck: foredeck → central raised hatch → stern platform
 *  - Prominent D-section black perimeter bumper
 *  - Side-mounted longitudinal carry handle (starboard, arched)
 *  - Two tall forward posts (one angled + brass elbow)
 *  - Short hatch caps / knobs on raised enclosure
 *  - Rear waterproof connector + cable loop
 *  - Underside rectangular electronics housing
 *  - Single cylindrical motor / thruster (starboard stern)
 *  - MĀKI logo on port hull side, rear half
 *
 * createUSV() → THREE.Group,  1 unit = 1 metre
 */

function createUSV() {
  var group = new THREE.Group();

  // ─── Materials ─────────────────────────────────────────
  var matHull = new THREE.MeshPhysicalMaterial({
    color: 0xF5B200, roughness: 0.18, metalness: 0.02,
    clearcoat: 0.75, clearcoatRoughness: 0.10,
  });
  var matDeck = new THREE.MeshPhysicalMaterial({
    color: 0xF0AE00, roughness: 0.22, metalness: 0.02,
    clearcoat: 0.65, clearcoatRoughness: 0.14,
  });
  var matHatch = new THREE.MeshPhysicalMaterial({
    color: 0xEBAA00, roughness: 0.26, metalness: 0.02,
    clearcoat: 0.55, clearcoatRoughness: 0.17,
  });
  var matBumper = new THREE.MeshStandardMaterial({
    color: 0x181818, roughness: 0.96, metalness: 0.00,
  });
  var matBlack = new THREE.MeshStandardMaterial({
    color: 0x1C1C1C, roughness: 0.75, metalness: 0.06,
  });
  var matCable = new THREE.MeshStandardMaterial({
    color: 0x111111, roughness: 0.92, metalness: 0.00,
  });
  var matMetal = new THREE.MeshStandardMaterial({
    color: 0xA0A0A0, roughness: 0.22, metalness: 0.88,
  });
  var matBrass = new THREE.MeshStandardMaterial({
    color: 0xB8860B, roughness: 0.30, metalness: 0.80,
  });
  var matMotor = new THREE.MeshStandardMaterial({
    color: 0x1A1A1A, roughness: 0.45, metalness: 0.35,
  });

  // ─── Dimensions ────────────────────────────────────────
  var L  = 1.10;    // total length (Z: bow = +hl, stern = −hl)
  var W  = 0.64;    // max beam
  var H  = 0.20;    // hull side-wall height
  var hl = L / 2;   // 0.55
  var hw = W / 2;   // 0.32

  // Hatch position (30 → 88 % from bow → z = 0.22 … −0.42)
  var hatchLen  = 0.60;
  var hatchWid  = W * 0.68;
  var hatchH    = 0.072;
  var hatchTopY = H / 2 + hatchH;
  var hatchCZ   = -0.10;   // z-centre of hatch

  // ─── 1. Hull planform shape ────────────────────────────
  // Shield silhouette: wide soft bow, parallel sides, broad stern
  function makeHullShape() {
    var s = new THREE.Shape();
    var bowHW   = hw * 0.70;  // bow half-width (wide wedge, not a point)
    var midHW   = hw;         // max beam
    var sternHW = hw * 0.90;  // stern slightly narrower than max
    var bowZ    =  hl * 0.96;
    var midZ    =  hl * 0.08;  // max beam slightly aft of centre
    var sternZ  = -hl * 0.96;

    s.moveTo(-sternHW, sternZ);
    // Stern: broadly rounded (bows slightly aft)
    s.bezierCurveTo(-sternHW * 0.55, sternZ - 0.045,
                     sternHW * 0.55, sternZ - 0.045,
                     sternHW, sternZ);
    // Stbd side: stern → parallel run → bow taper
    s.bezierCurveTo(midHW + 0.018, midZ - 0.22,
                    midHW, midZ,
                    bowHW, bowZ * 0.72);
    // Bow: wide soft wedge (quadratic arc, not a spike)
    s.quadraticCurveTo(bowHW * 0.28, bowZ + 0.018, 0, bowZ);
    s.quadraticCurveTo(-bowHW * 0.28, bowZ + 0.018, -bowHW, bowZ * 0.72);
    // Port side: bow → parallel run → stern
    s.bezierCurveTo(-midHW, midZ,
                    -midHW - 0.018, midZ - 0.22,
                    -sternHW, sternZ);
    return s;
  }

  var hullShape = makeHullShape();
  var hullGeo   = new THREE.ExtrudeGeometry(hullShape, {
    depth: H, bevelEnabled: true,
    bevelThickness: 0.030, bevelSize: 0.026, bevelSegments: 8,
  });
  hullGeo.rotateX(-Math.PI / 2);
  hullGeo.translate(0, -H / 2, 0);  // waterline at y = 0

  var hullMesh = new THREE.Mesh(hullGeo, matHull);
  hullMesh.castShadow = hullMesh.receiveShadow = true;
  group.add(hullMesh);

  // ─── 2. Foredeck cap ───────────────────────────────────
  // Slightly convex low deck at the front third
  var fdShape = new THREE.Shape();
  var fdW = hw * 0.88, fdHL = L * 0.36 / 2;
  fdShape.moveTo(-fdW * 0.80, -fdHL);
  fdShape.lineTo( fdW * 0.80, -fdHL);
  fdShape.quadraticCurveTo(fdW, -fdHL, fdW, -fdHL + 0.04);
  fdShape.lineTo(fdW * 0.40, fdHL);
  fdShape.quadraticCurveTo(0, fdHL + 0.01, -fdW * 0.40, fdHL);
  fdShape.lineTo(-fdW, -fdHL + 0.04);
  fdShape.quadraticCurveTo(-fdW, -fdHL, -fdW * 0.80, -fdHL);

  var fdGeo = new THREE.ExtrudeGeometry(fdShape, {
    depth: 0.014, bevelEnabled: true,
    bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3,
  });
  fdGeo.rotateX(-Math.PI / 2);
  var foredeck = new THREE.Mesh(fdGeo, matDeck);
  foredeck.position.set(0, H / 2, hl * 0.58);
  group.add(foredeck);

  // ─── 3. Raised central hatch / electronics enclosure ──
  var hatchShape = new THREE.Shape();
  var hhl = hatchLen / 2, hhw = hatchWid / 2, hr = 0.042;
  hatchShape.moveTo(-hhw + hr, -hhl);
  hatchShape.lineTo( hhw - hr, -hhl);
  hatchShape.quadraticCurveTo( hhw, -hhl,  hhw, -hhl + hr);
  hatchShape.lineTo( hhw,  hhl - hr);
  hatchShape.quadraticCurveTo( hhw,  hhl,  hhw - hr,  hhl);
  hatchShape.lineTo(-hhw + hr,  hhl);
  hatchShape.quadraticCurveTo(-hhw,  hhl, -hhw,  hhl - hr);
  hatchShape.lineTo(-hhw, -hhl + hr);
  hatchShape.quadraticCurveTo(-hhw, -hhl, -hhw + hr, -hhl);

  var hatchGeo = new THREE.ExtrudeGeometry(hatchShape, {
    depth: hatchH, bevelEnabled: true,
    bevelThickness: 0.010, bevelSize: 0.008, bevelSegments: 4,
  });
  hatchGeo.rotateX(-Math.PI / 2);
  var hatchMesh = new THREE.Mesh(hatchGeo, matHatch);
  hatchMesh.position.set(0, H / 2 + hatchH / 2, hatchCZ);
  hatchMesh.castShadow = true;
  group.add(hatchMesh);

  // Slight sloped forward face detail (a thin wedge at hatch front)
  var slopeGeo = new THREE.BoxGeometry(hatchWid * 0.90, hatchH * 0.55, 0.032);
  var slope    = new THREE.Mesh(slopeGeo, matHatch);
  slope.rotation.x = 0.35;
  slope.position.set(0, H / 2 + hatchH * 0.72, hatchCZ + hatchLen / 2 + 0.008);
  group.add(slope);

  // ─── 4. Black perimeter bumper ─────────────────────────
  (function makePerimeterBumper() {
    var by  = H / 2 + 0.006;
    var bowHW   = hw * 0.72;
    var midHW   = hw * 1.01;
    var sternHW = hw * 0.92;
    var bowZ    =  hl * 0.98;
    var midZ    =  hl * 0.08;
    var sternZ  = -hl * 0.98;

    // Cubic bezier helper
    function cBez(t, p0, p1, p2, p3) {
      var u = 1 - t;
      return u*u*u*p0 + 3*u*u*t*p1 + 3*u*t*t*p2 + t*t*t*p3;
    }
    function qBez(t, p0, p1, p2) {
      var u = 1 - t;
      return u*u*p0 + 2*u*t*p1 + t*t*p2;
    }

    var pts = [];

    // Stern curve (port → stbd)
    for (var i = 0; i <= 14; i++) {
      var t = i / 14;
      pts.push(new THREE.Vector3(
        qBez(t, -sternHW, 0, sternHW),
        by,
        qBez(t, sternZ, sternZ - 0.048, sternZ)
      ));
    }
    // Stbd side
    for (var i = 0; i <= 22; i++) {
      var t = i / 22;
      pts.push(new THREE.Vector3(
        cBez(t, sternHW, midHW + 0.020, midHW, bowHW),
        by,
        cBez(t, sternZ, midZ - 0.22, midZ, bowZ * 0.72)
      ));
    }
    // Bow arc (stbd → port)
    for (var i = 0; i <= 20; i++) {
      var t = i / 20;
      pts.push(new THREE.Vector3(
        qBez(t, bowHW, bowHW * 0.26, 0),
        by,
        qBez(t, bowZ * 0.72, bowZ + 0.020, bowZ)
      ));
    }
    for (var i = 0; i <= 20; i++) {
      var t = i / 20;
      pts.push(new THREE.Vector3(
        qBez(t, 0, -bowHW * 0.26, -bowHW),
        by,
        qBez(t, bowZ, bowZ + 0.020, bowZ * 0.72)
      ));
    }
    // Port side
    for (var i = 0; i <= 22; i++) {
      var t = i / 22;
      pts.push(new THREE.Vector3(
        cBez(t, -bowHW, -midHW, -midHW - 0.020, -sternHW),
        by,
        cBez(t, bowZ * 0.72, midZ, midZ - 0.22, sternZ)
      ));
    }
    pts.push(pts[0].clone());

    var curve   = new THREE.CatmullRomCurve3(pts, true);
    var tubeGeo = new THREE.TubeGeometry(curve, 220, 0.026, 10, true);
    group.add(new THREE.Mesh(tubeGeo, matBumper));
  })();

  // ─── 5 & 6. Side carry handle + mounting feet (stbd) ──
  (function makeHandle() {
    var hx   = hw + 0.005;   // sits on stbd hull side
    var hy   = H / 2 + 0.010;
    var hz   = 0.05;         // longitudinally near midship
    var span = 0.26;         // handle length

    var hpts = [
      new THREE.Vector3(hx, hy + 0.000, hz + span / 2),
      new THREE.Vector3(hx, hy + 0.018, hz + span * 0.32),
      new THREE.Vector3(hx, hy + 0.046, hz + span * 0.10),
      new THREE.Vector3(hx, hy + 0.055, hz),
      new THREE.Vector3(hx, hy + 0.046, hz - span * 0.10),
      new THREE.Vector3(hx, hy + 0.018, hz - span * 0.32),
      new THREE.Vector3(hx, hy + 0.000, hz - span / 2),
    ];
    var hcurve = new THREE.CatmullRomCurve3(hpts, false);
    group.add(new THREE.Mesh(
      new THREE.TubeGeometry(hcurve, 32, 0.014, 10, false),
      matBlack
    ));

    // Two mounting feet
    var footGeo = new THREE.CylinderGeometry(0.020, 0.022, 0.028, 10);
    [hz + span / 2, hz - span / 2].forEach(function(fz) {
      var foot = new THREE.Mesh(footGeo, matBlack);
      foot.position.set(hx, hy + 0.014, fz);
      foot.rotation.z = Math.PI / 2;
      group.add(foot);
      // Bolt
      var bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.010, 6),
        matMetal
      );
      bolt.position.set(hx + 0.018, hy + 0.014, fz);
      bolt.rotation.z = Math.PI / 2;
      group.add(bolt);
    });
  })();

  // ─── 7. Tall forward posts ─────────────────────────────
  (function makeForwardPosts() {
    var dy = H / 2;

    // Post A: port-forward, slightly angled, brass elbow at base
    var pAx = -hw * 0.52, pAz = hl * 0.56;
    var postA = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.012, 0.175, 10),
      matBlack
    );
    postA.position.set(pAx, dy + 0.0875, pAz);
    postA.rotation.z = 0.09;
    postA.castShadow = true;
    group.add(postA);

    // Brass elbow torus at base of post A
    var elbow = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.007, 8, 14, Math.PI * 0.6),
      matBrass
    );
    elbow.position.set(pAx, dy + 0.008, pAz);
    elbow.rotation.x = Math.PI / 2;
    elbow.rotation.y = 0.22;
    group.add(elbow);

    var brassBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10), matBrass
    );
    brassBase.position.set(pAx, dy + 0.006, pAz);
    group.add(brassBase);

    // Post B: stbd-forward, more vertical
    var pBx = hw * 0.44, pBz = hl * 0.53;
    var postB = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.011, 0.160, 10), matBlack
    );
    postB.position.set(pBx, dy + 0.080, pBz);
    postB.rotation.z = -0.03;
    postB.castShadow = true;
    group.add(postB);

    var postBBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10), matBlack
    );
    postBBase.position.set(pBx, dy + 0.006, pBz);
    group.add(postBBase);
  })();

  // ─── 8. Short hatch knobs and caps ────────────────────
  (function makeHatchCaps() {
    var ty = hatchTopY + 0.003;
    // [x, z-offset-from-hatchCZ, radius, height]
    var caps = [
      [-0.09, +0.08, 0.017, 0.024],
      [+0.06, +0.02, 0.014, 0.019],
      [+0.09, -0.10, 0.021, 0.034],
      [-0.11, -0.13, 0.012, 0.016],
    ];
    caps.forEach(function(c) {
      var capGeo = new THREE.CylinderGeometry(c[2], c[2] * 0.82, c[3], 10);
      var cap    = new THREE.Mesh(capGeo, matBlack);
      cap.position.set(c[0], ty + c[3] / 2, hatchCZ + c[1]);
      group.add(cap);
      // Flat rim
      var rimGeo = new THREE.CylinderGeometry(c[2] * 1.12, c[2] * 1.12, 0.005, 10);
      var rim    = new THREE.Mesh(rimGeo, matBlack);
      rim.position.set(c[0], ty + c[3] + 0.003, hatchCZ + c[1]);
      group.add(rim);
    });
  })();

  // ─── 9. Silver and brass deck fittings ────────────────
  (function makeSmallFittings() {
    var dy = H / 2;
    // Small silver cap on foredeck
    var sc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.012, 0.016, 10), matMetal
    );
    sc.position.set(0.07, dy + 0.008, hl * 0.70);
    group.add(sc);

    // Knurled silver cylinder (rear of hatch)
    var kn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.013, 0.032, 14), matMetal
    );
    kn.position.set(-0.11, dy + 0.016, hatchCZ - hatchLen * 0.38);
    group.add(kn);

    // Small grey connector at stern corner
    var gc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.020, 8), matMetal
    );
    gc.position.set(hw * 0.52, dy + 0.010, -hl * 0.78);
    group.add(gc);
  })();

  // ─── 10 & 11. Rear connector + cable loop ─────────────
  (function makeRearCables() {
    var sy = H / 2 + 0.005;
    var sz = -hl * 0.72;

    // Waterproof connector body
    var conn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.016, 0.060, 12), matBlack
    );
    conn.position.set(0.07, sy + 0.030, sz);
    conn.rotation.set(0.38, 0, -0.14);
    group.add(conn);

    // Strain relief section
    var sr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, 0.025, 10), matCable
    );
    sr.position.set(0.065, sy + 0.062, sz - 0.018);
    sr.rotation.set(0.38, 0, -0.14);
    group.add(sr);

    // Main inverted-U cable loop above stern
    var loopPts = [
      new THREE.Vector3( 0.07, sy + 0.048, sz - 0.020),
      new THREE.Vector3( 0.06, sy + 0.125, sz - 0.032),
      new THREE.Vector3( 0.03, sy + 0.170, sz - 0.058),
      new THREE.Vector3(-0.03, sy + 0.162, sz - 0.082),
      new THREE.Vector3(-0.09, sy + 0.118, sz - 0.098),
      new THREE.Vector3(-0.13, sy + 0.052, sz - 0.108),
    ];
    group.add(new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(loopPts, false), 28, 0.011, 8, false
      ),
      matCable
    ));

    // Second cable: arcs down toward motor
    var c2pts = [
      new THREE.Vector3(0.10, sy + 0.035, sz),
      new THREE.Vector3(0.15, sy + 0.005, sz - 0.055),
      new THREE.Vector3(0.18, -H / 2 - 0.020, sz - 0.095),
      new THREE.Vector3(0.18, -H / 2 - 0.038, sz - 0.150),
    ];
    group.add(new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(c2pts, false), 16, 0.008, 8, false
      ),
      matCable
    ));
  })();

  // ─── 12. Underside rectangular electronics housing ────
  var boxGeo = new THREE.BoxGeometry(0.28, 0.078, 0.36);
  var boxHousing = new THREE.Mesh(boxGeo, matMotor);
  boxHousing.position.set(0.02, -H / 2 - 0.039, -hl * 0.20);
  group.add(boxHousing);

  // ─── 13 & 14. Cylindrical motor/thruster (stbd stern) ─
  (function makeMotor() {
    var mx = 0.15;
    var my = -H / 2 - 0.048;
    var mz = -hl * 0.70;

    // Stepped cylindrical housing, fore-aft axis (rotate X)
    var parts = [
      { r0: 0.042, r1: 0.042, len: 0.11, dz: 0.000 },
      { r0: 0.034, r1: 0.040, len: 0.060, dz: -0.085 },
      { r0: 0.027, r1: 0.032, len: 0.052, dz: -0.143 },
    ];
    parts.forEach(function(p) {
      var m = new THREE.Mesh(
        new THREE.CylinderGeometry(p.r0, p.r1, p.len, 14),
        matMotor
      );
      m.rotation.x = Math.PI / 2;
      m.position.set(mx, my, mz + p.dz);
      m.castShadow = true;
      group.add(m);
    });

    // Rear end-cap
    var cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.020, 0.020, 0.016, 10),
      matMetal
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.set(mx, my, mz - 0.188);
    group.add(cap);

    // Mounting bracket (vertical strut up to hull)
    var vstrut = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.072, 0.018), matMotor
    );
    vstrut.position.set(mx, my + 0.036, mz);
    group.add(vstrut);

    var hstrut = new THREE.Mesh(
      new THREE.BoxGeometry(0.060, 0.014, 0.018), matMotor
    );
    hstrut.position.set(mx - 0.018, -H / 2 - 0.007, mz);
    group.add(hstrut);
  })();

  // ─── 15. MĀKI logo on port hull side ──────────────────
  (function makeLogo() {
    var canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 176;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 176);

    // Teal/blue-green bold text
    ctx.font = 'bold 100px "Arial Black", Impact, sans-serif';
    ctx.fillStyle = '#006E7E';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('MĀKI', 22, 88);

    // Location pin after the I
    var px = 462, py = 72;
    ctx.beginPath();
    ctx.arc(px, py, 19, 0, Math.PI * 2);
    ctx.fillStyle = '#00BFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px - 12, py + 13);
    ctx.lineTo(px + 12, py + 13);
    ctx.lineTo(px, py + 33);
    ctx.closePath();
    ctx.fillStyle = '#00BFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#F5B200';
    ctx.fill();

    var tex      = new THREE.CanvasTexture(canvas);
    var logoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.158),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04 })
    );
    // Port side (−X face), rear half
    logoMesh.position.set(-(hw + 0.001), 0.005, -0.06);
    logoMesh.rotation.y = -Math.PI / 2;
    group.add(logoMesh);
  })();

  // ─── Bow marker light ──────────────────────────────────
  var bowLightMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x00BFFF })
  );
  bowLightMesh.position.set(0, H / 2 + 0.013, hl * 0.88);
  group.add(bowLightMesh);

  var usvLight = new THREE.PointLight(0x00BFFF, 0.90, 0.68);
  usvLight.position.set(0, H / 2 + 0.04, hl);
  group.add(usvLight);

  group.name = 'USV_MAKI';
  group.userData.bowLight = usvLight;
  return group;
}
