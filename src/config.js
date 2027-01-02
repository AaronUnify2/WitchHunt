// ALL tuning numbers live here. Code never hard-codes a number that a
// designer might want to change. Every value is a placeholder until
// play-testing (M14).

// The Men in Black's colours (config.people: mib, agent1..3).
const MIB = { skin: 0xc8a08a, top: 0x141418, sleeve: 0x141418, forearm: 0x141418, shirt: 0x8a8a86, tie: 0x0a0a0c, trousers: 0x141418, shoes: 0x0a0a0c, hair: 0x1a1612, eyes: 0x1a1410, brows: 0x1a1612, shades: 0x060608 };

export const config = {
  // Main loop
  loop: {
    maxFrameDt: 0.1, // seconds; longer frames (tab switch, hitch) are clamped
    frameCapToleranceMs: 2, // a frame this early still counts as on time under a frame cap
  },

  // Seeded random numbers
  rng: {
    // null = new random seed each run. A number or string fixes the seed.
    defaultSeed: null,
    // Dev convenience: ?seed=1234 in the URL overrides the seed.
    seedUrlParam: 'seed',
    randomSeedMax: 2147483647, // upper bound when rolling a fresh seed
  },

  // Day/night clock. Phases run in this order and repeat.
  // seconds = real seconds per phase at timeScale 1.
  // startHour = the in-world clock-face hour when that phase begins.
  clock: {
    timeScale: 1,
    timeScaleSteps: [1, 10, 60], // debug menu cycles through these
    startDay: 1,
    // M3 starts by day so the end-to-end map walk is easy to judge (Aaron).
    // M9 sets the real start (the opening has Tom wake at dawn).
    startPhase: 'day',
    phases: [
      { name: 'day', seconds: 480, startHour: 7 },
      { name: 'dusk', seconds: 60, startHour: 19 },
      { name: 'night', seconds: 360, startHour: 20 },
      { name: 'dawn', seconds: 60, startHour: 6 },
    ],
    hoursPerDay: 24,
    minutesPerHour: 60,
  },

  // Display: fullscreen and orientation
  display: {
    requestFullscreen: true,
    lockLandscape: true,
    // When the player leaves fullscreen (back gesture, Esc), show the
    // "tap to resume" screen so they can go back in with one tap.
    resumeScreenOnFullscreenExit: true,
    // Screen Wake Lock: stop the tablet dimming during controller-only play
    // (no screen touches). Re-acquired when the tab becomes visible again.
    keepScreenAwake: true,
  },

  // Rendering
  render: {
    renderScale: 0.65, // starting fraction of native resolution (tablet: ~1080p-class)
    maxDevicePixelRatio: 3,
    antialias: false,
    powerPreference: 'high-performance',
    fov: 70, // degrees, vertical
    near: 0.1,
    farMargin: 20, // metres beyond the draw distance before the camera clips
    targetFps: 60, // dynamic resolution aims for this (or the frame cap if set)
    toneMapping: 'ACESFilmic', // three.js tone mapping name without "ToneMapping"
    exposure: 1.0,
    // Session 10: the optional retro pixel filter (DESIGN.md "Rendering
    // pipeline"): render this many lines, upscaled with hard pixels.
    retro: { lines: 270 },
    dynamicResolution: {
      enabled: true,
      sampleSeconds: 1, // frame times are averaged over this window
      slowTolerance: 0.12, // average frame time this far over target counts as slow
      raiseAfterSeconds: 4, // on-target time needed before raising the scale
      // Session 22 (the flicker): a raise dropped again within this many
      // seconds was too much; the wait before the next raise doubles
      // (raiseBackoff) up to maxRaiseAfterSeconds. A new quality, frame
      // cap or on/off goes back to raiseAfterSeconds.
      failedRaiseSeconds: 3,
      raiseBackoff: 2,
      maxRaiseAfterSeconds: 60,
      step: 0.05, // render scale change per adjustment
    },
  },

  // Quality presets: the safety valve for the tablet. The debug menu
  // cycles them live. Retro filter, mist and particles come later.
  quality: {
    preset: 'medium', // default for the Galaxy Tab S10 FE
    presets: {
      low: {
        renderScaleMin: 0.4,
        renderScaleMax: 0.6,
        drawDistance: 60, // metres; fog end = draw distance
        flashlightShadow: false,
        shadowMapSize: 512,
        postFX: false,
        bloom: false,
        frameCap: 30, // 0 = no cap (display refresh rate)
        mist: 0, // Session 10: height-mist strength (0 = off, 1 = full)
        mistPuffs: 0, // drifting ground-mist billboards near you
        groundTwoSizes: false, // read each ground texture at two sizes (hides repeats; 3 more texture reads)
        treeTrunks: 0, // metres: trees this near you get a solid 3D trunk (0 = off)
        groundCover: 0, // Dec 22: grass, ferns and leaves on the forest floor: squares across a 4 m tile (0 = off)...
        groundCoverReach: 0, // ...and how far out, metres
        groundStains: 16, // Dec 22: bloodstains lying at once
        fallingLeaves: 0, // Dec 22: autumn leaves in the air (in a gust; a third of them otherwise)
        breath: 0, // Dec 22: Tom's breath in the cold (1 = on)
        fireflies: 0, // Session 10: fireflies round you at night
        beamDust: 0, // motes of dust that show in the torch beam
        lightShafts: 0, // strength of the moonlight shafts in clearings (0 = off)
        torchBeam: 0, // strength of the torch's visible beam in the air (0 = off)
        spentCases: 4, // Dec 22: how many spent cases of a kind can be about at once
      },
      medium: {
        renderScaleMin: 0.45,
        renderScaleMax: 0.75,
        drawDistance: 80,
        flashlightShadow: true,
        shadowMapSize: 512,
        postFX: true,
        bloom: true,
        frameCap: 0,
        mist: 0.75,
        mistPuffs: 54, // Aaron: triple the first count (18), now that they fade out from 25 m
        groundTwoSizes: true,
        treeTrunks: 30,
        groundCover: 6,
        groundCoverReach: 34, // (Aaron: "aren't spawning in until they're too close": was 23)
        groundStains: 48,
        fallingLeaves: 45,
        breath: 1,
        fireflies: 70,
        beamDust: 300,
        lightShafts: 0.8,
        torchBeam: 1,
        spentCases: 12, // Dec 22: how many spent cases of a kind can be about at once
      },
      high: {
        renderScaleMin: 0.5,
        renderScaleMax: 1,
        drawDistance: 100,
        flashlightShadow: true,
        shadowMapSize: 1024,
        postFX: true,
        bloom: true,
        frameCap: 0,
        mist: 1,
        mistPuffs: 96,
        groundTwoSizes: true,
        treeTrunks: 40,
        groundCover: 7,
        groundCoverReach: 40,
        groundStains: 72,
        fallingLeaves: 80,
        breath: 1,
        fireflies: 120,
        beamDust: 500,
        lightShafts: 1,
        torchBeam: 1,
        spentCases: 12, // Dec 22: how many spent cases of a kind can be about at once
      },
    },
    frameCapSteps: [0, 30, 60], // debug menu cycles through these
  },

  // Post-processing (grade, vignette and grain run after tone mapping)
  postFX: {
    bloom: {
      strength: 0.4,
      radius: 0.4,
      threshold: 0.92, // only brighter-than-this pixels bloom (flashlight hot spot, moon)
    },
    // Session 10: the colour grade by clock-face hour (blended like the
    // sky). shadows / highlights: the split-tone colours (cold shadows,
    // warm highlights); split: how strongly (0..1). lift: faded blacks,
    // toward the shadow colour (a printed look). saturation / contrast: 1 =
    // unchanged (contrast above 1 crushes night shadows to black).
    grade: {
      keys: [
        { hour: 0, saturation: 0.8, contrast: 1.04, shadows: 0x8898bc, highlights: 0xffe4c4, split: 0.38, lift: 0.022 },
        { hour: 5.25, saturation: 0.8, contrast: 1.04, shadows: 0x8898bc, highlights: 0xffe4c4, split: 0.38, lift: 0.022 },
        { hour: 6.5, saturation: 0.86, contrast: 1, shadows: 0x9a88c0, highlights: 0xffc4a0, split: 0.42, lift: 0.03 },
        { hour: 8, saturation: 0.84, contrast: 1, shadows: 0x98a4b4, highlights: 0xfff0d6, split: 0.2, lift: 0.025 },
        { hour: 17.5, saturation: 0.84, contrast: 1, shadows: 0x98a4b4, highlights: 0xfff0d6, split: 0.2, lift: 0.025 },
        { hour: 19, saturation: 0.88, contrast: 1.02, shadows: 0x9088a8, highlights: 0xffbc80, split: 0.38, lift: 0.028 },
        { hour: 20, saturation: 0.8, contrast: 1.04, shadows: 0x8898bc, highlights: 0xffe4c4, split: 0.38, lift: 0.022 },
      ],
      // The blood night (the final battle) pulls the grade toward this.
      blood: { saturation: 1.05, contrast: 1.08, shadows: 0x6a1010, highlights: 0xffa070, split: 0.6, lift: 0.03 },
    },
    vignette: {
      strength: 0.35, // how dark the corners get (0..1)
      start: 0.45, // distance from centre (0 = centre, 1 = corner) where it begins
    },
    grain: {
      strength: 0.045, // subtle film grain amplitude
    },
    // M8: the camera looks for cutscenes (DESIGN.md "Cutscenes"): "camera
    // styles tell you where you are". One full-screen pass after the grade.
    // tint: multiplied in after going to grey by (1 - saturation). gain:
    // brightness (night vision lifts the dark). noise: per-pixel static.
    // scanlines: strength, at lines per screen height. bend: barrel lens.
    // tear: rows that jump sideways now and then (a battered feed).
    // dropout: chance per second of a frame of static. chroma: colour
    // fringe (pixels). mask: a round scope mask (0 off).
    looks: {
      cctv: { tint: 0xd8e4dc, saturation: 0.25, contrast: 1.15, gain: 1.6, noise: 0.12, scanlines: 0.18, lines: 240, bend: 0.12, vignette: 0.55, tear: 0.0, dropout: 0.0, chroma: 1.2, mask: 0, soft: 0.15 },
      // Dec 1: a story cutscene out in the dark at night (Night 2's Screamer, 70 m past the floodlights): the night
      // lifted and cooled, so the scene can be seen; no camera artefacts.
      moonlit: { tint: 0xc4d0f0, saturation: 0.6, contrast: 1.12, gain: 3.4, noise: 0.03, scanlines: 0, lines: 240, bend: 0, vignette: 0.5, tear: 0, dropout: 0, chroma: 0, mask: 0, soft: 0.05 },
      // Dec 1 (Aaron: the infrared look, every trail cam): grey, not green; leaves and grass pale (ir), the IR lamp's
      // hot spot low in the middle falling off to dark (flash), a sigil's green and her eyes keeping some colour (keep).
      // Dec 22 (Aaron: the weakest scenes in Part One; docs/TRAILCAM_PLAN.md): it burned faces, cloth and branches out
      // to flat white. The gain down and the blow-out nearly gone, so the camera's lamp (config.cutscenes.infrared)
      // gives things their shape and falls off into the dark; no fireflies, no stars.
      trailcam: { tint: 0xe2e8e2, saturation: 0, contrast: 1.08, gain: 2.5, noise: 0.08, scanlines: 0.06, lines: 200, bend: 0.05, vignette: 0.45, tear: 0.0, dropout: 0.0, chroma: 0.4, mask: 0, soft: 0.12, blow: 0.06, blowAt: 0.85, ir: 1, keep: 0.9, flash: 0.45, flashY: -0.1, noShafts: true, noFireflies: true, noStars: true },
      camcorder: { tint: 0xfff0dc, saturation: 0.8, contrast: 1.08, gain: 1.5, noise: 0.07, scanlines: 0.08, lines: 288, bend: 0.03, vignette: 0.4, tear: 0.02, dropout: 0.0, chroma: 2.2, mask: 0, soft: 0.2, focusHunt: 0.75, blow: 0.8, blowAt: 0.6, wobble: 0.0035 },
      military: { tint: 0xd4dcc4, saturation: 0.35, contrast: 1.2, gain: 1.8, noise: 0.2, scanlines: 0.22, lines: 200, bend: 0.1, vignette: 0.6, tear: 0.25, dropout: 0.6, chroma: 1.8, mask: 0, soft: 0.25 },
      // Nov 2026 (Aaron: Roswell blue overrun by the witches' green): the cold open's camera, colour enough for both.
      groundZero: { tint: 0xd4e2ff, saturation: 0.85, contrast: 1.15, gain: 1.6, noise: 0.08, scanlines: 0.12, lines: 360, bend: 0.05, vignette: 0.5, tear: 0.03, dropout: 0.0, chroma: 1.0, mask: 0, blow: 0.6, blowAt: 0.8 },
      government: { tint: 0xb8d0ff, saturation: 0.3, contrast: 1.1, gain: 1.7, noise: 0.06, scanlines: 0.1, lines: 360, bend: 0.04, vignette: 0.45, tear: 0.0, dropout: 0.0, chroma: 0.4, mask: 0 },
      // Dec 21 (the news, news.report1): 2003 cable news through the comms room's set: clean, bright and a touch over-
      // saturated, faint scanlines and a little colour bleed (the HTML overlay, ui in story/Cutscenes.js, is the graphics).
      // Dec 21 (the aliens' Western; Aaron: "old school Technicolor film"): warm, rich, its three strips a hair out of
      // register at the edges, soft, grained, weaving in the gate. (Its colours themselves are painted: westernFilm.js.)
      technicolor: { tint: 0xfff2dc, saturation: 1, contrast: 1.16, gain: 1.1, noise: 0.035, scanlines: 0.02, lines: 480, bend: 0.01, vignette: 0.34, tear: 0, dropout: 0, chroma: 1.1, mask: 0, soft: 0.12, wobble: 0.0009 },
      // ...and what they see when the film stops: the station from above, now. Cold, clean, closer than it should be.
      fromAbove: { tint: 0xc4d8ff, saturation: 0.62, contrast: 1.08, gain: 3.2, noise: 0.05, scanlines: 0.05, lines: 480, bend: 0.03, vignette: 0.4, tear: 0.04, dropout: 0, chroma: 0.6, mask: 0, soft: 0 },
      // Dec 24 (Captain Porchlight): a children's show off an old tape, taped over and played too often: warm, its colours
      // run to the right of what they're on, soft, its lines never quite still.
      puppet: { tint: 0xfff4e2, saturation: 1.1, contrast: 1.05, gain: 1.32, noise: 0.055, scanlines: 0.11, lines: 262, bend: 0.03, vignette: 0.32, tear: 0.03, dropout: 0.06, chroma: 2.6, mask: 0, soft: 0.26, wobble: 0.0006 },
      // Dec 24 (the training film): a late-90s corporate video: bright, clean, a little warm, everything in soft focus.
      training: { tint: 0xfff9f0, saturation: 1.12, contrast: 1.0, gain: 1.1, noise: 0.014, scanlines: 0.03, lines: 480, bend: 0.01, vignette: 0.1, tear: 0, dropout: 0, chroma: 0.7, mask: 0, soft: 0.3, blow: 0.3, blowAt: 0.74 },
      // ...its call centre (Dec 25): the same video, under steel: colder, and darker at the edges.
      trainingCalls: { tint: 0xeefaff, saturation: 1.1, contrast: 1.04, gain: 1.16, noise: 0.018, scanlines: 0.03, lines: 480, bend: 0.01, vignette: 0.2, tear: 0, dropout: 0, chroma: 0.7, mask: 0, soft: 0.28, blow: 0.35, blowAt: 0.72 },
      // ...and its shots outdoors: the forest at noon, brighter and greener than it's ever been.
      trainingOut: { tint: 0xf2fbf4, saturation: 1.4, contrast: 1.0, gain: 1.38, noise: 0.014, scanlines: 0.03, lines: 480, bend: 0.01, vignette: 0.1, tear: 0, dropout: 0, chroma: 0.7, mask: 0, soft: 0.28 },
      // Dec 26 (the break room at night, once the film's over): no tape on it at all: dark, still, a little grain.
      breakRoom: { tint: 0xe6eeff, saturation: 0.95, contrast: 1.05, gain: 1.25, noise: 0.03, scanlines: 0, lines: 480, bend: 0, vignette: 0.35, tear: 0, dropout: 0, chroma: 0, mask: 0, soft: 0 },
      // Dec 24 (the Unlit Room): 1960, live, black and white: deep blacks, soft, its lines showing, a bright edge now and then.
      unlit: { tint: 0xf4f6fa, saturation: 0, contrast: 1.02, gain: 1.55, noise: 0.04, scanlines: 0.12, lines: 405, bend: 0.03, vignette: 0.36, tear: 0.008, dropout: 0, chroma: 0, mask: 0, soft: 0.2, wobble: 0.0004 },
      // Dec 24 (the Bigfoot documentary): a 1991 cable show off its tape: soft, warm, its reds running to the right.
      cable: { tint: 0xfff4ea, saturation: 1.18, contrast: 0.96, gain: 1.16, noise: 0.045, scanlines: 0.09, lines: 262, bend: 0.025, vignette: 0.24, tear: 0.015, dropout: 0, chroma: 2.8, mask: 0, soft: 0.3, wobble: 0.0004 },
      // ...and Earl's own camera, stood on his kitchen table at night: dim, brown, grainy, hunting for its focus.
      earlsCamera: { tint: 0xffe6c4, saturation: 0.78, contrast: 1.08, gain: 1.25, noise: 0.1, scanlines: 0.1, lines: 240, bend: 0.03, vignette: 0.5, tear: 0.02, dropout: 0, chroma: 1.8, mask: 0, soft: 0.24, focusHunt: 0.4 },
      broadcast: { tint: 0xf4f6ff, saturation: 1.12, contrast: 1.06, gain: 1.15, noise: 0.025, scanlines: 0.07, lines: 480, bend: 0.02, vignette: 0.25, tear: 0, dropout: 0, chroma: 0.9, mask: 0, soft: 0.08 },
      scope: { tint: 0xffffff, saturation: 0.9, contrast: 1.05, gain: 1.3, noise: 0.03, scanlines: 0, lines: 240, bend: 0, vignette: 0.2, tear: 0, dropout: 0, chroma: 0.6, mask: 1, sway: 1, milDots: 1, edgeDark: 0.55 },
    },
    // Session 19 (style pass 2): the new look numbers (each off when left
    // out): soft (a cheap lens, 0..1), focusHunt (a camcorder losing focus
    // now and then), blow / blowAt (highlights over blowAt pushed toward
    // white), wobble (a hand holding it), sway (the scope's breathing),
    // milDots, edgeDark (the scope's rim). And the treatments laid over the
    // live picture while no look is on (PostFX.setTreatment): the sweeps'
    // grade (a touch cooler, flatter and vignetted, easing in and out) and
    // a reveal's jolt (a hard vignette and colour fringe, fading fast).
    treatments: {
      sweep: { tint: 0xe4ecf4, saturation: 0.82, contrast: 1.06, vignette: 0.4, chroma: 0.5 },
      jolt: { saturation: 0.7, contrast: 1.15, vignette: 0.85, chroma: 4, noise: 0.05, bend: 0.06 },
    },
  },

  // Sky, sun/moon light and fog colour, keyed by clock-face hour.
  // Colours blend linearly between keys and wrap past midnight.
  sky: {
    domeFraction: 0.9, // dome radius as a fraction of the camera's far plane
    gradientExponent: 0.55, // how quickly the horizon colour gives way to the top colour
    domeSegments: 32,
    starCount: 1400,
    starSize: 2, // pixels
    starMinHeight: -0.05, // stars only above this height on the unit dome
    starTwinkleSpeed: 1.6,
    starTwinkleAmount: 0.45, // 0 = steady, 1 = full flicker
    moonDirection: { x: -0.35, y: 0.5, z: -0.8 },
    moonSize: 0.07, // fraction of the dome radius
    moonColor: 0xe4ebff,
    moonTextureSize: 128,
    // Dec 22: thin moving cloud in the dome's shader, low in contrast by day, lit at its edges
    // round a low sun and the moon, putting out the stars behind it. Its colours are the hour's sky
    // and horizon (sky.keys), so it's never brighter than they are.
    clouds: {
      noiseSize: 256, // pixels
      scale: 0.085, // bigger = smaller clouds
      drift: 0.0011, // how fast they cross (the texture's widths a second)
      cover: { day: 0.54, night: 0.52 }, // how much of the sky there's cloud in
      softness: 0.1, // of its edges
      cloud: { day: 0.85, night: 0.9 }, // how far it hides the sky behind it
      thick: { day: 0.68, night: 0.45 }, // how bright its thickest parts are against its thin ones
      glow: { day: 0.05, low: 0.5, moon: 0.1 }, // the light in its edges: a high sun, one at the horizon, the moon
      spread: { sun: 5, moon: 26 }, // how close round the light that keeps (higher = closer)
      lowSun: 0.45, // the sun's low below this height (the sine of its angle)
      hideStars: 0.95, // of a star, behind the thick of it
      hideMoon: 0.75,
    },
    sunriseHour: 6,
    sunsetHour: 19,
    sunMaxElevation: 55, // degrees at midday
    lightDistance: 60, // metres from the camera to place the directional light
    // mist / mistAmount (Session 10): the low ground mist's colour and
    // strength (thick at night and at dawn, burnt off by mid-morning).
    keys: [
      { hour: 0, skyTop: 0x050915, horizon: 0x18233a, ambient: 0x3a4a78, ambientIntensity: 1.1, light: 0x8ea6dc, lightIntensity: 0.9, stars: 1, mist: 0x2c3850, mistAmount: 0.8 },
      { hour: 5.25, skyTop: 0x050915, horizon: 0x18233a, ambient: 0x3a4a78, ambientIntensity: 1.1, light: 0x8ea6dc, lightIntensity: 0.9, stars: 1, mist: 0x2c3850, mistAmount: 0.85 },
      { hour: 6.5, skyTop: 0x2c3c60, horizon: 0x8a6c72, ambient: 0x6a72a0, ambientIntensity: 0.8, light: 0xffb98c, lightIntensity: 0.9, stars: 0.15, mist: 0x7c7480, mistAmount: 1.0 },
      { hour: 8, skyTop: 0x5d7da6, horizon: 0x9ca8b4, ambient: 0xa4b0c8, ambientIntensity: 1.2, light: 0xfff0dc, lightIntensity: 1.8, stars: 0, mist: 0x9aa4ae, mistAmount: 0.3 },
      { hour: 17.5, skyTop: 0x5d7da6, horizon: 0x9ca8b4, ambient: 0xa4b0c8, ambientIntensity: 1.2, light: 0xfff0dc, lightIntensity: 1.8, stars: 0, mist: 0x9aa4ae, mistAmount: 0.12 },
      { hour: 19, skyTop: 0x2a2c52, horizon: 0x9a5c4a, ambient: 0x5c5274, ambientIntensity: 0.75, light: 0xff9c62, lightIntensity: 0.8, stars: 0.15, mist: 0x6a5a62, mistAmount: 0.45 },
      { hour: 20, skyTop: 0x050915, horizon: 0x18233a, ambient: 0x3a4a78, ambientIntensity: 1.1, light: 0x8ea6dc, lightIntensity: 0.9, stars: 1, mist: 0x2c3850, mistAmount: 0.8 },
    ],
  },

  // Fog: linear, ending at the quality preset's draw distance.
  fog: {
    nearFraction: 0.12, // fog starts at this fraction of the draw distance
    // Session 10: the low ground mist, in every fogged material's shader.
    // Its colour and strength by hour are in sky.keys (mist, mistAmount);
    // the Quality preset's 'mist' scales it.
    mist: {
      layerHeight: 0.8, // metres: thins to about a third every this far above the ground under you
      hollowCap: 2.2, // in hollows below your feet it thickens, up to this many times
      reach: 0.035, // per metre: how fast it builds with distance (half at about 20 m)
      noiseScale: 0.07, // per metre: size of the thick and thin patches
      noiseAmount: 0.55, // how much the patches thin it (0 = even)
      drift: { x: 0.17, z: 0.07 }, // m/s the patches drift (Aaron: halved)
      maxOpacity: 0.85,
    },
    // Drifting mist sheets near you (count from the Quality preset). Each
    // stays parallel to the screen (no swinging round as you pass) and is
    // a soft, torn blob of one of these shapes. ragged: how torn its edge is.
    puffs: {
      radius: 70, // metres: they live within this of you (and inside the fog)
      shapes: [
        { weight: 3, width: [7, 12], height: [1.2, 1.8], ragged: 0.7 }, // a wide, low bank
        { weight: 2, width: [3, 5], height: [1.6, 2.6], ragged: 0.9 }, // a rounder tuft
        { weight: 1, width: [10, 16], height: [0.8, 1.2], ragged: 0.5 }, // a long, thin streak
      ],
      sink: 0.5, // metres below the ground their base sits (hides the cut)
      peak: 0.35, // 0..1 up the billboard where it's thickest
      opacity: 0.32,
      drift: 0.2, // m/s, along fog.mist.drift's direction (Aaron: halved, it moved too fast)
      billow: 0.5, // how fast the noise inside each one churns (1 = the first speed)
      // Aaron: they fade away as you approach, gone by about 25 m, so you
      // see mist out ahead, never a flat sheet up close (now about 22 m). Scaled down on a
      // fog night (the fog ends sooner).
      fadeNear: [17, 27], // metres: gone inside the first, full beyond the second (Aaron: 3 m closer)
      fadeIn: 2.5, // seconds to appear after being moved
      noiseScale: 0.35, // texture repeats per metre-ish
      noiseSize: 64, // pixels, the generated noise texture
      torchLit: 0.9, // how much the torch's beam brightens one it hits
      avoidMargin: 1, // metres round the station's cabin where none stand (they may drift inside the fence)
    },
    // Fireflies (Session 10): soft blinking glows low over the ground at
    // dusk and at night. Count from the Quality preset.
    fireflies: {
      box: 44, // metres: they fill a box this wide round you (it moves with you)
      height: [0.3, 1.6], // metres above the ground under you
      wander: 0.8, // metres each drifts about
      blinkPeriod: 4, // seconds between blinks (each one varies)
      size: 0.14, // metres
      fade: [14, 22], // metres: full inside the first, gone beyond the second
      near: 1.2, // metres: none right in your face
      color: 0xa8ff40,
      intensity: 4, // above 1, so the bloom catches them
      fogNightCut: 0.7, // fog nights have this much fewer
    },
    // Dec 22: autumn leaves coming down by day and at dusk, more in a gust. Count (in a full gust): the
    // Quality preset's fallingLeaves.
    leaves: {
      reach: 13, // metres round you (further off they're under a pixel or two)
      height: [3, 7.5], // metres up they start
      fall: [0.8, 1.35], // metres a second
      sway: 0.32, // metres of swing side to side
      size: 0.18, // metres (an oak's leaf)
      calm: 0.35, // how many of them are about with no gust
      gust: { along: 3.4, hold: 0.35, open: 0.5 }, // metres a second it carries them, how much it holds them up, how many more blow out over open ground
      maxOpen: 0.3, // over ground this open (paths, clearings)...
      openChance: 0.3, // ...only this many
      rest: 2.5, // seconds lying there
      colors: [0x84461e, 0x9a742c],
      ambient: 0.62, // how much of the sky's light they catch, and the sun's (0..1 of the ground's)
      sun: 0.4,
    },
    // Dec 22: Tom's breath in the cold, at night and at dawn. Barely there.
    breath: {
      every: [4.6, 1.7], // seconds between breaths: rested, winded
      dawn: [7, 8.75], // hours: still showing in full, gone
      ahead: 0.34, // metres before his eyes, and below them
      below: 0.13,
      breathOut: 0.5, // seconds a breath takes
      push: 0.5, // metres a second, at first
      rise: 0.07,
      size: [0.08, 0.42], // metres across, new and old
      seconds: 1.7,
      opacity: 0.12,
      bright: 1.25, // against the mist's colour
      torchLit: 1.6, // with the torch on
      zoomed: 0.6, // none looking through a scope (the zoom past this)
    },
    // Dust in the torch beam (Session 10). Count from the Quality preset.
    beamDust: {
      box: 9, // metres: the motes fill a box this wide round you
      range: 8, // metres: they show this far down the beam
      size: 0.012, // metres
      near: 0.5, // metres
      brightness: 0.9,
      day: 0.25, // how visible by day (1 at night)
    },
    // Shafts of moonlight (or low dawn sun) in the clearings (Session 10).
    // Strength from the Quality preset; they show in the mist.
    shafts: {
      perClearing: [2, 4],
      width: [2, 4.5], // metres
      length: 26, // metres, up toward the light
      spread: 1.6, // this much wider at the top
      strength: 0.025, // additive brightness at full (Aaron: much more subtle; was 0.07: a small moon in a clear sky can't throw strong beams)
      fadeNear: [3, 9], // metres: fade out as you walk into one
      minElevation: 0.2, // the light must be at least this high (sin of its angle) for shafts
      fogNightCut: 0.5, // fog nights hide this much of them
    },
    // The torch's beam made visible in the air (Session 10).
    torchBeam: {
      length: 12, // metres
      width: 0.85, // the cone's angle as a share of the torch's
      strength: 0.01, // additive brightness at full (Aaron: much more subtle; was 0.03)
      near: [3, 8], // metres from your eye: none inside the first, full beyond the second
      day: 0.1, // how visible by day (1 at night)
      clear: 0.35, // how visible with no mist (1 in full mist)
      fogNightBoost: 1.3, // thicker on a fog night
    },
    // Fog nights (Aaron): about one night in three, never night 1.
    nights: {
      chance: 0.34,
      firstNight: 2,
      liftDayFraction: 0.15, // it burns off over this much of the next day
      fogNear: 2, // metres: the fog's start on a fog night
      fogFar: 38, // metres: you see about this far (draw distance shrinks with it)
      mistBoost: 1.6, // the ground mist is thicker too
      colourMix: 0.65, // fog colour moves this far toward the mist colour (grey, not black)
      skyMix: 0.9, // how far the sky disappears into the fog
      drawDistanceStep: 5, // metres: the draw distance follows the fog in steps
    },
  },

  // World and collision
  world: {
    colliderCellSize: 8, // metres per spatial-grid cell for collision lookups
  },

  // The map (M3). North is -z, south is +z; x runs west (-) to east (+).
  // Decided with Aaron in M3: 1 km wide, 1.4 km north to south ("we'll see
  // how it goes"). The map is a graph: clearings are nodes, pathways edges.
  map: {
    width: 1000, // metres, west to east
    depth: 1400, // metres, north to south (the plateau above the cliff included)
    edgeMargin: 60, // the walkable area stops this far inside the east, west and south edges (dense forest beyond)
    clearingCount: 30, // home, the hut, one per encounter and sigil ground, the rest plain clearings (Session 21: 22 -> 30, so the fixed spine and the optional encounters leave room for plain clearings)
    maxAttempts: 40, // generation retries (each from a forked seed) until every rule holds
    // Bands by southness (0 at the cliff, 1 at the southern edge)
    // Session 14: north widened (0.34 -> 0.40) so the north frontier
    // still fits between the cordon and the middle band.
    bands: {
      north: [0, 0.4],
      middle: [0.4, 0.7],
      south: [0.7, 1],
    },
    bandPadding: 0.02, // clearings keep this far (southness) inside their band's edges
    // How often a non-guaranteed encounter appears (encounters.json "appears")
    appearChance: { every: 1, common: 0.75, uncommon: 0.4 },
    // The northern cliff: a tall rock wall the whole width of the map
    cliff: {
      plateauDepth: 40, // metres from the map's north edge to the cliff's mean line (trees on top)
      amplitude: 14, // metres the cliff line wanders north and south
      wavelength: 240, // metres between its bends
      height: 26, // metres
      heightVariation: 8, // +/- metres along its length
      rampWidth: 6, // metres the ground behind the face climbs to the plateau (hidden by the wall)
      segment: 3, // metres between columns of the wall mesh
      rows: 12, // rows of the wall mesh, bottom to top
      roughness: 2.5, // metres the face bulges out (never in)
      bumpSize: 5, // metres across a bulge
      ledges: 0.8, // metres of extra jut on horizontal ledges
      topJag: 4, // metres the top edge rises and falls
      talus: 1.5, // metres the foot of the wall slopes out
      sink: 2, // metres the wall's foot sits below the ground
      textureMeters: 8, // rock texture repeats every this many metres
      colliderSpacing: 2.5, // metres between collision circles along the foot
      colliderRadius: 1.6,
      walkMargin: 4.5, // the player and zombies stay this far south of the cliff line (clear of its bulges)
      clearingPadding: 4, // clearings keep this far south of the cliff line (beyond their radius)
      chunkWidth: 64, // metres of wall per mesh (for distance culling)
    },
    home: {
      radius: 42, // the compound (fence, station, tower; M5): 38 -> 42 so there's cleared ground outside the fence too
      offsetFromCliff: 32, // centre this far south of the cliff line
    },
    // The fixed opening cluster (DESIGN.md "Fixed opening cluster", M9.1):
    // home, the campsite, storm shelter, gas station, outpost and one sigil
    // ground, laid out in data/openingCluster.json and identical every run.
    // Everything north of the cordon (the cliff, the hills, the trees, the
    // cluster's pathways) comes from the fixed seed below, not the run's.
    cluster: {
      seed: 'opening-cluster',
      homeX: 0, // the station sits on the cliff in the middle of the north edge
      cordonSouthOfHome: 290, // metres from home's centre south to the cordon line (just past the outpost)
      fade: 60, // metres south of the cordon over which the fixed land blends into the run's
      frontierGap: 40, // frontier clearings keep this far south of the cordon (beyond their radius)
      checkpointExit: 30, // metres the frontier's first pathway runs due south from the outpost through the checkpoint
    },
    hut: {
      southnessMin: 0.9, // deep in the south (Session 21: the hut is on the fixed spine, data/storySpine.json; this is the rule it keeps)
      minHops: 4, // at least this many pathways from home
    },
    // Session 21 (M10.2): the optional encounters (encounters.json placement
    // "optional"; DESIGN.md "Optional encounters"). The seed deals this many
    // from the pool and places them anywhere around the spine, in any band.
    // Aaron (Session 21): as many as will reasonably fit, so all five designed
    // ones each run for now (the roster drops the last dealt if the map's full).
    optional: {
      min: 5,
      max: 5,
    },
    // Session 21: a faint trail (the stairs': off the pathways): metres wide, kept
    // clear either side, and how open and bare it is (1 = a pathway).
    faintTrail: { width: 1.6, clearance: 0.8, open: 0.7, dirt: 0.45, edgeNoise: 0.35 },
    // Plain clearings fill the bands in proportion to these (Session 21: the
    // north frontier between the cordon and the middle band is small).
    wildBandWeights: { north: 0.5, middle: 1, south: 1 },
    // Session 21 (M10.2): the 1903 railway line (world/railway.js; DESIGN.md
    // "the 1903 railway line"): the full width east to west on the border
    // between the middle and the south band, the same every run.
    railway: {
      southness: 0.7, // the middle/south border
      // Control points: x (metres), and metres south (+) of the border's line.
      // Long straights and gentle curves, as a surveyed line would run.
      points: [[-560, 8], [-330, 2], [-90, -9], [150, -3], [380, 10], [560, 14]],
      sample: 4, // metres between points along it
      bed: 3.4, // metres of ballast across (drawn as worn dirt)
      shoulder: 2.2, // metres each side of the bed kept thin (the old cleared strip, grown back)
      clearance: 26, // metres a clearing keeps from the line beyond its radius (the railway cutting excepted)
      bedOpen: 0.78, // the bed's open ground: 1 = no trees or undergrowth; less lets saplings and brush back onto it
      shoulderOpen: 0.45,
      // Graded, as a railway is: the ground along it is eased toward a smooth
      // grade (cuttings through rises, low banks over dips).
      grade: { window: 140, blend: 0.85, reach: 14, lift: 0.25 }, // window: metres smoothed over; reach: metres either side it eases the ground; lift: the bed's bank (metres)
      // The collapsed tunnels sit beyond the walkable area's east and west
      // edges, bored into hills that rise behind them (metres).
      tunnel: { beyondEdge: 6, hillFront: 18, hillRise: 22, hillHeight: 13, hillWidth: 42, cutHalf: 3.2, cutSlope: 7 }, // hillFront: metres in front of the portal its hill starts to rise; hillRise: over how far; cutHalf / cutSlope: the cutting's floor either side of the line and its banks
      // Session 27: the railway cutting (world/railCutting.js): where the seed's railwayCutting clearing
      // sits on the line, the ground either side is lifted into two banks the navvies blasted through in
      // 1902; the pathways come down into it through gullies. Metres. floorHalf: the open floor either side
      // of the line (wider than the ground's 4 m grid, so the floor stays flat); faceRun: the face's
      // slope; height: the south bank's and the north bank's; topOut / outFade: how far back the tops run
      // and fade into the forest; length / nose: the full banks either side of the middle, and their
      // taper to the mouths; lumps: the tops' unevenness; gully / gullyBlend: a pathway's cut.
      cutting: { floorHalf: 5.5, faceRun: 5, height: [5.6, 7.2], topOut: 19, outFade: 16, length: 15, nose: 14, lumps: 0.12, gully: 3.4, gullyBlend: 5, store: { z: 8 } },
      regrowth: { saplings: 0.12, saplingScale: [0.3, 0.55], bushes: 0.55 }, // on the bed: the chance per tree spot of a young tree (and its size), per bush spot of brush
      // Drawn (render/Railway.js).
      gauge: 1.435, // metres between the rails (standard gauge)
      tieSpacing: 0.9, // metres
      tieLength: 2.5,
      tiesGone: 0.32, // noise below this: the tie's rotted away
      railsGone: 0.36, // noise below this: the rail's buried or gone
      crossbuckBack: 4.5, // metres before the rails a crossing's crossbuck stands
      whistleBack: 60, // metres up and down the line from a crossing: the W posts
      poles: { spacing: 48, offset: 7, side: 1, height: 7.5, radius: 0.13, arm: 1.9, down: 0.18, leaning: 0.45, wiresGone: 0.55, sag: 1.1 }, // the telegraph line (side 1: north of it, as road.js frames count it); down / leaning: the share fallen and leaning hard
      tunnelLook: { width: 4.8, spring: 3.2, height: 8.4, faceWidth: 12 }, // the stone portals (metres)
      look: {
        weather: { rust: [0x3a2618, 0x2e2016] },
        rail: 0x3a2618,
        tie: 0x3a3228,
        tieDark: 0x2a241c,
        plank: 0x3e3428,
        plankDark: 0x2c261e,
        pole: 0x3a3026,
        wire: 0x1a1a1a,
        boardPaint: 0x6a665a,
        boardInk: 0x1a1612,
        post: 0x3a3228,
        stone: 0x4e4a42,
        stoneDark: 0x3c3934,
        stoneLight: 0x5c5850,
        rubble: 0x3e3a32,
        carve: 0x1e1c18,
      },
    },
    // Session 29: the moonshiners' holler's ground (world/hollerGround.js; model z ahead from the mouth
    // at -30, x on the walker's left). floorHalf / yardHalf: the floor's half width up the hollow and at
    // the still's yard (yard: the z it widens over); head: where the headwall starts; wind / windRate:
    // how far and how often the floor winds; the ridges' face, height (left, right), top and fade; mouth /
    // nose: the ridges come down to nothing over `nose` metres before the mouth; gullies for the other
    // pathways in.
    holler: { floorHalf: 4.2, yardHalf: 9.5, yard: [1, 10], head: 21, wind: 2.0, windRate: 0.085, faceRun: 5, height: [7.5, 8.6], topOut: 12, outFade: 14, mouth: -28, nose: 12, lumps: 0.12, gully: 2.4, gullyBlend: 3.2, wooded: 2.0 }, // wooded: metres up the faces the forest's trees start
    clearing: {
      radiusMin: 16,
      radiusMax: 24,
      minGap: 70, // metres between clearing edges
      placementTries: 300, // random positions tried per clearing
      relaxedGapFactor: 0.7, // if a clearing won't fit, retry with the gap shrunk by this factor
    },
    edges: {
      extraFraction: 0.45, // loops: extra pathways on top of the spanning tree, as a fraction of its edge count
      extraMaxLength: 480, // metres; longer shortcuts aren't added
      extraKeepChance: 0.8, // each candidate (shortest first) is taken with this chance, for variety
      detourRatio: 1.8, // a shortcut is only added if the pathways between its ends are at least this many times longer
      maxNorthDetour: 2.5, // rule: from the outpost (the frontier's way in), every north frontier clearing is at most this many times its straight-line distance away by pathway
      minAngleDegrees: 30, // two pathways leaving a clearing are at least this far apart
      clearance: 8, // metres a pathway keeps from clearings it doesn't join (beyond their radius)
    },
    paths: {
      width: 4.5, // metres of bare dirt
      clearance: 2.5, // metres each side beyond the dirt kept free of trees and undergrowth
      edgeSoftness: 1.2, // metres over which the dirt fades into the forest floor
      edgeNoise: 1.4, // metres the edge wanders (noise), so it isn't ruler-straight
      edgeNoiseScale: 9, // metres per wobble of the edge
      wiggle: 0.07, // sideways wander as a fraction of the pathway's length
      wiggleMax: 30, // metres; cap on the wander
      sampleSpacing: 4, // metres between points along a pathway
    },
    clearings: {
      edgeSoftness: 3, // metres over which a clearing's dirt fades into the forest floor
      edgeNoise: 4, // metres the clearing's outline wanders
      edgeNoiseScale: 14,
      treeClearance: 3, // metres beyond the radius kept free of trees
      dirtFraction: 0.75, // the bare dirt patch covers this fraction of the radius; the rest is grassy
    },
    sigilGrounds: {
      // Aaron (M6): two north, two in the middle, one south, so the witch's
      // sigils (and their marches) are spread over the whole map.
      perBand: { north: 2, middle: 2, south: 1 },
      min: 5, // never fewer (the roster drops optional encounters first)
      max: 5,
    },
    maskCell: 2, // metres per cell of the ground mask (dirt, open ground)
    // The gates on the cluster's paths (M9.1; data/openingCluster.json
    // "gates"): light, in-world blocks that stop Tom only (the dead clamber
    // over), each opening on a story progress flag (data/progress.json).
    // The off-path forest still only slows, so they're a soft funnel: their
    // wings run into the trees to make going round a long, slow detour.
    gates: {
      raise: { range: 2.4, seconds: 1.2 }, // Dec 27: the checkpoint's, raised by hand once the outpost's cleared
      bumpDistance: 1.6, // metres: walking this close to a shut gate tells you why it's shut
      bumpCooldown: 8, // seconds before the same gate tells you again
      pipeGate: { width: 5, wing: 7, height: 1.1, color: 0x3c3a22, post: 0x2c2a20, sign: 'PRIVATE \u2014 PRUITT LAND' },
      fallenTree: { length: 22, radius: 0.55, bark: 0x3a2c20, wood: 0x4e3e2a, branch: 0x2e241a }, // wood: the sawn faces, dull (paler glared)
      chainGate: { width: 6, wing: 9, height: 2.4, color: 0x26292b, chainLink: 0x2a2d30, sign: 'AUTHORIZED PERSONNEL ONLY' },
      fenceRip: { width: 6, wing: 9, height: 2.4, color: 0x26292b, chainLink: 0x2a2d30, sign: 'QUARANTINE ZONE  NO ENTRY' }, // Round 2: the back way into the outpost, torn open (render/GateProps.js)
      signColor: 0x4a4438, // dark, like the signposts: pale boards glare under the torch (Aaron)
      signText: 0x9c8a6c,
    },
    // The military cordon (M9.1; DESIGN.md "Fixed opening cluster"): chain-
    // link and razor wire the full width of the map along the cordon line
    // (config.map.cluster.cordonSouthOfHome). It stops Tom; the dead and the
    // witch come through the torn gaps (they walk the pathways, so mostly
    // through the checkpoint). Intact panels stop everyone; the gaps and the
    // checkpoint's gate stop only the player. Shots go through the wire.
    cordon: {
      postLean: 0.04, // Session 19: radians a post leans at most (six times that by a torn panel)
      shadeJitter: 0.18, // Session 19: each post, lamp and barrier up to this much darker
      panelLength: 3, // metres between posts
      height: 3, // metres of chain-link
      thickness: 0.15, // metres (collider half-thickness)
      postRadius: 0.05,
      chainLink: 0x2a2d30, // dark: paler wire glared under the torch (Aaron, Session 14)
      chainLinkTexture: 128, // pixels
      post: 0x222426,
      coilHeight: 0.6, // metres: the razor-wire coil along the top
      coilColor: 0x45484a, // dark: lighter wire glared under the torch
      cleared: 6, // metres kept free of trees each side
      track: 2.2, // metres of bare dirt along the foot of the fence
      // The torn gaps (x metres from home's centre): peeled in from the far
      // side, too low and too tangled for a man with a pack.
      gaps: [-370, -210, -90, 140, 330],
      gapPeel: 1.0, // radians the torn panel is peeled in (north)
      checkpointHalf: 5.5, // metres either side of the road left for the checkpoint's gate
      // Signs on the fence, facing the cluster.
      signSpacing: 60, // metres
      signSize: [1.1, 0.75], // metres
      signTitle: 'RESTRICTED AREA',
      signLines: ['U.S. ARMY QUARANTINE ZONE', 'USE OF DEADLY FORCE AUTHORIZED'],
      signColor: 0x4a463c, // dark board, dull lettering (pale ones glared)
      signText: 0x9c8a6c,
      // Floodlight posts along the fence: dark and broken (decoration, no lights).
      lampSpacing: 120, // metres
      lampHeight: 6,
      lampColor: 0x2a2b2c,
      lampGlass: 0x1c2224,
      // Concrete barriers lining the fence near the checkpoint (south side).
      barrierReach: 45, // metres either side of the checkpoint
      barrierLength: 3,
      barrierColor: 0x3c3b37,
      // The checkpoint's gate (opens in story order; see the gates).
      gateColor: 0x26292b,
      armColor: 0x6e6a60, // the barrier arm (striped in the texture); dull, the torch glares on pale paint
      boothColor: 0x343a2e,
    },
    // The opening cluster's road (M9.1; DESIGN.md "Fixed opening cluster"):
    // the old county road past the gas station to the checkpoint. Its line
    // is in data/openingCluster.json.
    // Session 21 (M10.2; world/roadNorth.js, render/RoadNorthProps.js,
    // world/RoadNorth.js): the end of the road north. An old road tunnel
    // into the cliff, fallen in; the army's ROAD CLOSED barrier in front of
    // it; a spur of rock out from the cliff east of the road with Bigfoot's
    // cave in its south face, hidden behind brush the dozer clears.
    roadNorth: {
      tunnelName: 'LAUREL GAP TUNNEL',
      tunnelYear: 'W.P.A.  1936',
      portal: {
        front: 3.6, // metres south of the cliff line: the headwall's face (Tom stops 4.5 m out: cliff.walkMargin)
        into: 1.2, // metres it's set back into the rock
        width: 18,
        height: 11,
        opening: { width: 7.6, spring: 3.4 }, // the arch: its span, and the height its curve starts at
        wing: { length: 7, angle: 0.62 }, // wing walls angled back into the rock (radians)
        cliffFlat: 3, // metres either side beyond its width where the cliff's face is smoothed flat behind it
      },
      barrier: { fromCliff: 9.5, half: 7, jerseyBack: 1.6 }, // metres: the barricades' line from the cliff; half its span; the jersey barriers behind
      outcrop: {
        west: 8.5, // metres east of the road's centre: the spur's west side
        east: 25,
        reach: 24, // metres south of the cliff line: its south face, the cave's mouth in it
        mouthEast: 15, // the mouth's centre, metres east of the road
        mouth: { width: 3.8, height: 3.3, depth: 5.5 },
        colliderRadius: 1.8,
      },
      brush: { width: 9, depth: 5, gap: 0.3 }, // what's in front of the mouth (metres): Dec 27: the rock and trees the army's dozer shoved there (src/data/laurelRubble.json), knocked away a piece at a time (bladeReach)
      // Dec 27 (docs/PART_ONE_MACHINES_PLAN.md): the army's dozer, by it: metres east of the mouth's middle, metres back from
      // the pile's edge, its heading (0: north), the ground kept clear round it, and its driver's things ([dx, dz, yaw]).
      dozer: { east: -0.5, back: 7.2, yaw: 0.1, clear: 6, driver: [-3.4, 6.2, 0.7] },
      // Earl's signs on the way up. along: metres from the fork (negative: from the
      // road's end); side: metres off the centre line, as road.js's frames count
      // it (+ is the left of the heading on the map: west on the road north,
      // so each stands on its readers' right); for: the traffic that reads it.
      signs: [
        { id: 'bigfootXing', along: 70, side: -5.4, for: 'northbound', title: 'BIGFOOT XING', lines: ['NEXT 2 MILES'], art: 'bigfoot' },
        { id: 'homeOfBigfoot', along: -82, side: 5.4, for: 'southbound', title: 'HOME OF BIGFOOT', lines: ["EARL'S GAS  BAIT  GIFTS", 'JUST AHEAD', 'WE BELIEVE!'] },
      ],
      prints: [[-1.0, 1.2, 0.12], [0.5, 2.6, -0.05], [-0.7, 4.1, 0.1]], // the big prints going into the brush: metres from the mouth's line, south of the brush; turn (radians)
      // Dec 22 (Aaron: "scatter those a little wider and put some ammunition in them. I ran out of bullets around
      // there"): the army's ammo crates, left as they pulled out. [metres east of the barrier's middle, metres south
      // of it, yaw, what's in it, metres off the ground: on another]. The last three are the ones at their post.
      // rounds: how many a crate holds (a kind he's no gun for: rifle rounds instead).
      crates: {
        at: [
          [-6.5, 12, 0.4, 'rifleAmmo'], [6, 18, 2.1, 'shotgunAmmo'], [-8.5, 27, 1.2, 'rifleAmmo'], [8, 31, -0.5, 'shotgunAmmo'],
          [15, 36, 0.8, 'rifleAmmo'], [-5.5, 38, 2.7, 'shotgunAmmo'], [7.5, 45, 0.2, 'rifleAmmo'],
          [-15.6, 17.4, 1.5, 'shotgunAmmo'], [-10.5, 19.2, 0.7, 'rifleAmmo'], [-14.5, 15.15, 0.2, 'shotgunAmmo', 0.48],
        ],
        rounds: { rifleAmmo: 8, shotgunAmmo: 5 },
        reach: 2, // metres
        hold: 0.6, // seconds
      },
      bumpDistance: 1.4, // metres: walking into the barrier or the brush says what it is
      bumpCooldown: 8, // seconds
      mouthRange: 3.5, // metres from the mouth: the cave's prompt (once the brush is cleared)
      bladeReach: 0.5, // metres beyond a piece of brush the dozer's blade knocks it away from
      bladeHalf: 1.7, // metres either side of the blade's centre it reaches
      brushClearAt: 0.6, // once this share of the brush's pieces is down, the rest comes down with it
      look: {
        rockTextureMeters: 8,
        lampPeriod: 1.1, // seconds per blink (the two barricades out of step)
        popSeconds: 0.95, // a piece knocked away rolls off to one side over this long
        weather: { rust: [0x2e2a24, 0x3a3a38] },
        concrete: 0x56544d,
        concreteDark: 0x403e39,
        concreteLight: 0x625f57,
        soot: 0x1e1d1b,
        rubble: 0x3c3a35,
        moss: 0x34362c,
        metal: 0x2e2a24,
        jersey: 0x5a5852,
        jerseyDark: 0x3e3c38,
        leg: 0x3a3a38,
        stripeOrange: 0x6a3418,
        stripeWhite: 0x66635a,
        sandbag: 0x3a3424,
        wire: 0x3a3a38,
        lampLens: 0x3a2a10,
        lampLit: 0xffa424,
        boardWhite: 0x8a867c,
        boardInk: 0x141210,
        boardYellow: 0x8a7a2e,
        plywood: 0x6a5a40,
        stencil: 0x1e1a14,
        plaque: 0x4a463c,
        plaqueInk: 0x1e1c18,
        // Session 25 (Aaron: the torch glared off Earl's signs): dulled, every paint under luma 0.45
        // (lumaOf), and the board's material darkened too (earlTint).
        earlBoard: 0x3e2e1e,
        earlInk: 0x7a6e54,
        earlYellow: 0x6e6226, // the crossing sign's board
        earlYellowInk: 0x241c12, // its figure and lettering
        earlTint: 0xa0a0a0,
        signBack: 0x2e261c,
        rock: 0x4a463f, // (what stands in for the pieces till their file's in)
        twig: 0x2e2418,
        deadwood: 0x3a3226,
        earth: 0x2e2418,
      },
    },
    road: {
      width: 6.5, // metres of asphalt
      sample: 2, // metres between points along its centre line
      shoulder: 1.6, // metres of gravel each side (drawn as dirt in the ground mask)
      clearance: 3, // metres beyond the shoulder kept free of trees
      across: 6, // columns of the road mesh across its width (it follows the ground)
      lift: 0.05, // metres above the ground
      textureMeters: 16, // the asphalt texture repeats every this many metres along the road
      textureSize: [256, 1024], // pixels (across, along)
      color: 0x55534f, // asphalt, faded
      patchColor: 0x3d3b38, // old tar patches
      crackColor: 0x24221f,
      lineColor: 0xb9a35a, // the worn centre line (dashed yellow)
      edgeLineColor: 0xa9a598, // faded white edge lines
      lineWear: 0.45, // share of the paint worn away
      // Session 19 (style pass 2): potholes per texture tile, their colours;
      // the vertex colouring's wear: broad mottling (cells per metre, how
      // much darker), the edges dirtier, leaf litter drifted onto them.
      potholes: 2,
      potholeColor: 0x1a1816,
      potholeRim: 0x6a6660,
      wear: { scale: 0.08, mottle: 0.22, edge: 0.3, leaf: 0x5a4a32 },
      northWear: { mottle: 0.3, edge: 0.4, across: 0.35 }, // across: leaf litter over the whole width, not just the edges // Session 21: the road north, unused since the army closed it
      // Telephone poles along the north side, with sagging wires between.
      poles: {
        spacing: 38, // metres along the road
        side: 1, // right of the road's heading (it runs west to east, so north of it)
        offset: 6.2, // metres from the centre line
        height: 8.5,
        radius: 0.14,
        crossbar: 1.8, // metres wide
        color: 0x4a3a2a,
        wireColor: 0x1a1a1a,
        wireSag: 0.9, // metres the wire droops mid-span
        wireSegments: 8, // straight pieces per span
        startAlong: 20, // metres from the west end to the first pole
      },
      // Session 21: the road north's poles, up its west side (side +1, as road.js's frames count it).
      northPoles: { startAlong: 24, endBefore: 14, side: 1 },
      // The sign before the outpost.
      sign: {
        along: 426, // metres from the west end (the outpost's centre is at about 520); Session 17: by the outpost's road gate, moved back to 432 for a longer approach
        side: -5.2, // metres right (+) or left (-) of the centre line
        title: 'ROAD CLOSED',
        lines: ['MILITARY CHECKPOINT AHEAD', 'NO ENTRY BEYOND THIS POINT'],
        boardColor: 0x4a4438, // dark, like the signposts: pale boards glare under the torch (Aaron, Session 14)
        boardGrain: 0x3c372d,
        textColor: 0x9c8a6c,
      },
    },
  },

  // Placeholder signposts naming what each clearing will hold
  landmarks: {
    built: ['campsite', 'gasStation', 'stormShelter', 'pruittFarm', 'outpost', 'crashedPlane', 'timeCapsule', 'stairs', 'milosBarn', 'railwayCutting', 'sawmill', 'moonshinersHoller', 'mineshaft', 'cordonDozer', 'crashedUfo', 'carArmory', 'familyCemetery'], // Session 15b (and 16, 17; 24: the crashed plane; 26: the old church, the stairs): sets that are built have no placeholder signpost (it stood inside the store)
    postHeight: 2.6, // metres
    postWidth: 0.14,
    postColor: 0x3a2a1c,
    boardWidth: 2.4,
    boardHeight: 1.2,
    boardDepth: 0.08,
    boardDrop: 0.1, // metres from the top of the board to the sign's full height (postHeight)
    postOverlap: 0.15, // metres the post reaches up behind the board's bottom edge
    boardColor: 0x5c4630, // dark wood: lighter boards glared under the torch (Aaron, M3)
    boardGrain: 0x3a2a1a,
    textColor: 0xb8a67e, // dull cream paint, readable on the dark board
    textureWidth: 512, // pixels
    textureHeight: 256,
    offset: 3, // metres from the clearing's centre
    cullCell: 128,
    cullRefreshDistance: 8,
  },

  // Fog of war (DESIGN.md "The map screen and fog of war")
  fogOfWar: {
    cellSize: 8, // metres per reveal cell
    revealRadius: 45, // metres revealed round the player
    revealStep: 2, // metres the player moves before the reveal is checked again
  },

  // Round minimap, top right (placeholder look; the final HUD is Session 19)
  minimap: {
    sizeVmin: 24, // diameter as a share of the screen's short side
    metresAcross: 260, // ground shown across the minimap
    refreshPerSecond: 0, // 0 = redraw every frame: at 20 a second, turning looked jagged and made Aaron queasy (M3 test)
    pixelsPerMetre: 0.5, // resolution of the map image (one pixel per 2 m)
    enemyDotPixels: 3,
  },

  // Session 33 (Aaron's play-through, part 2): where there's no map to be had. Inside these interiors the
  // minimap is a black disc and the full map is refused with these words (ui/MapUi.js noMapIn).
  maps: {
    noneIn: { placeBeyond: 'No map of this place', mineshaft: "The map's no use down here", bigfootCave: 'No map of the cave', mothership: 'No map of this' },
  },

  // Full-screen map (D-pad up / M)
  mapScreen: {
    marginVmin: 5, // TV-safe margin
    refreshPerSecond: 10,
    nearMargin: 60, // Dec 22: till Tom crosses the cordon, only the opening's places show, with this many metres round them
    enemyDotPixels: 3,
  },
  // Debug only: sigils drawn on the minimap and map screen.
  sigilMarker: { color: '#b4ff8c', minimapPixels: 5, screenPixels: 7 },
  witchMarker: { color: '#d070ff', minimapPixels: 5, screenPixels: 8 }, // M7 debug

  // Ground: rolling hills, flattened in clearings and smoothed along pathways
  terrain: {
    heightCell: 4, // metres between height samples (and ground mesh vertices)
    // Rolling ground: layers of smooth noise. smoothOnPaths: pathways and
    // clearings lose this layer's small bumps.
    octaves: [
      { wavelength: 180, amplitude: 4.5, smoothOnPaths: false },
      { wavelength: 60, amplitude: 1.4, smoothOnPaths: false },
      { wavelength: 20, amplitude: 0.35, smoothOnPaths: true },
    ],
    clearingFlatten: 0.85, // how level a clearing is (1 = perfectly level)
    clearingFlattenBlend: 18, // metres beyond the radius over which the levelling fades out
    chunkSize: 128, // metres per ground mesh (for distance culling)
    cullRefreshDistance: 8, // metres the camera moves before nearby chunks are re-checked
    tileMeters: 6, // ground textures repeat every this many metres
    // Session 10: the ground's look (render/groundTextures.js, the shader in
    // world/Terrain.js). Leaf litter under the trees, moss and grass in
    // patches and toward open ground, packed dirt on pathways and in
    // clearings, dark wet mud here and there. Each texture is read at two
    // sizes, mixed by noise, so its repeats don't show. Kept dark: the
    // torch lights the ground head-on and light colours glare.
    floor: {
      textureSize: 512, // pixels per texture
      anisotropy: 4, // sharper ground at a glancing angle (capped by the device)
      secondScale: 2.37, // the second read's tile is this many times bigger (and turned)
      noiseMeters: 160, // the shared noise texture covers this many metres before it repeats
      noiseSize: 256, // pixels
      mossOnOpen: 0.3, // open ground (edges of pathways and clearings) is this much mossier
      mossThreshold: [0.42, 0.62], // noise range over which litter turns to moss
      mud: { share: 0.16, darken: 0.45 }, // share of the ground that's mud, and how much darker
      litter: {
        base: 0x2c2218,
        mottle: [0x1e1810, 0x3a2c1c, 0x342818],
        leaves: [0x4e3a24, 0x5a4428, 0x46281e, 0x52442c, 0x3a2e20, 0x56341e],
        needles: [0x4a3826, 0x3a2c1e, 0x5a4630],
        twig: 0x1e160e,
        leafCount: 1800,
        leafSize: [6, 14], // pixels
        needleCount: 900,
        twigCount: 70,
      },
      moss: {
        base: 0x26301c,
        mottle: [0x1c2414, 0x34401e, 0x2c3a1a, 0x3a3a20],
        blades: [0x3a4a24, 0x44522a, 0x2e3c1e],
        straw: 0x5a5030,
        strawShare: 0.15,
        bladeCount: 2600,
        leafCount: 160,
      },
      path: {
        base: 0x46382a,
        mottle: [0x3a2e22, 0x54442e, 0x3e3426],
        grit: [0x2a2018, 0x5e4e3a, 0x4a4036],
        pebbles: [0x4a463e, 0x5a544a, 0x3e3a34, 0x54483a],
        pebbleCount: 260,
        pebbleSize: [1.5, 4.5], // pixels
        leafCount: 120,
        needleCount: 200,
      },
    },
    rocks: {
      from: { pruittFarm: 0.93 }, // Round 2: clearings whose rocks start further out than 0.55 of the radius (a house stands in the middle)
      sizeMin: 0.35,
      sizeMax: 1.1,
      squash: 0.6, // rocks are flattened vertically by this factor
      detail: 3, // smoothness: subdivision level of the base sphere
      lumpiness: 0.32, // how far the surface bulges in and out, as a fraction of size
      lumps: 6, // number of overlapping bulge waves shaping each rock
      lumpFrequency: 4, // waviness of each bulge
      stretch: 0.3, // each rock is stretched up to this much along its width and depth
      color: 0x45443d, // dark, mossy grey: lighter rocks glare under the torch
      colliderScale: 0.8, // collider radius as a fraction of rock size
      sink: 0.25, // fraction of a rock's height buried, so it sits in slopes
      perClearingMin: 2, // rocks round the edge of each clearing
      perClearingMax: 5,
      forestCell: 26, // metres; at most one forest rock per cell of this size
      forestChance: 0.55, // chance a forest cell has a rock
      maxOpen: 0.2, // rocks stay off pathways (open ground above this)
      pathClearance: 3, // metres round a clearing's rocks kept clear of where pathways come in
    },
    // Cliff face texture (placeholder)
    cliffTextureSize: 256,
    cliffColor: 0x4a4740,
    cliffDark: 0x24221e,
    cliffLight: 0x6a6658,
    cliffMoss: 0x3a4a30,
  },

  // Forest: instanced billboard trees (decided with Aaron in M1: every
  // tree is a camera-facing sprite; final art replaces the procedural
  // placeholder in the art pass)
  forest: {
    cellSize: 3.4, // jittered-grid spacing: at most one tree per cell
    maxOpen: 0.05, // trees only grow where the ground is less open than this (pathways and clearings are open)
    // Density varies across the map (thick stands and thinner woods)
    densityScale: 70, // metres per patch of thicker or thinner forest
    densityMin: 0.55, // chance a cell grows a tree in the thinnest woods (1 in the thickest)
    cliffGap: 5, // metres in front of the cliff face kept free of trees
    jitter: 0.75, // fraction of a cell a tree can wander from its cell centre
    // Session 10: the kinds of tree (render/treeSprites.js), the Appalachian
    // woods. weight: how common. height: metres. widthRatio: sprite width
    // as a fraction of its height. trunk: base and top widths as a
    // fraction of the sprite's width, up to `to` of its height (the
    // sprite's trunk and the 3D trunk near you are drawn to these). solid:
    // how much of that the 3D trunk covers (under a low, drooping canopy it
    // stops short, so it doesn't stand in front of the branches like a post).
    kinds: [
      { look: 'hemlock', weight: 3, height: [10, 17], widthRatio: [0.46, 0.56], trunk: { base: 0.07, top: 0.05, to: 0.12, solid: 0.8 } },
      { look: 'spruce', weight: 2.5, height: [11, 18], widthRatio: [0.36, 0.44], trunk: { base: 0.07, top: 0.05, to: 0.14, solid: 0.8 } },
      { look: 'spruce', weight: 2, height: [9, 15], widthRatio: [0.38, 0.46], trunk: { base: 0.07, top: 0.05, to: 0.14, solid: 0.8 } },
      { look: 'whitePine', weight: 1.6, height: [14, 20], widthRatio: [0.5, 0.62], trunk: { base: 0.07, top: 0.045, to: 0.38, solid: 1 } },
      // The oak is narrow, its limbs reaching up close to the trunk (Aaron:
      // a wide, sprawling billboard showed it turning as you walked past).
      { look: 'oak', weight: 1, height: [10, 15], widthRatio: [0.4, 0.5], trunk: { base: 0.17, top: 0.085, to: 0.4, solid: 1 } },
      { look: 'snag', weight: 0.7, height: [7, 13], widthRatio: [0.35, 0.45], trunk: { base: 0.1, top: 0.04, to: 0.8, solid: 1 } },
    ],
    trunkRadius: 0.3, // collision radius
    // Session 10: solid 3D trunks for the trees near you (render/NearTrunks.js),
    // so a tree up close isn't a flat card. How near: the Quality preset's treeTrunks.
    nearTrunks: {
      sides: 8,
      maxCount: 700,
      gridCell: 16, // metres: trees filed in a grid this size for the lookup
      refreshDistance: 4, // metres you move before the near trunks are refilled
      cover: 1.1, // a touch wider than the sprite's trunk, which stays hidden inside
      flare: 0.3, // the foot widens this much
      flareHeight: 0.6, // metres up the flare reaches
      sink: 0.2, // metres sunk into the ground (slopes)
      barkRepeat: [2, 3], // bark texture repeats round and up each trunk
    },
    chunkSize: 48, // metres; chunks beyond the draw distance aren't drawn
    cullRefreshDistance: 4, // metres the camera moves before nearby chunks are re-checked
    // Undergrowth (M3, Aaron): low bushes and ferns off the pathways that
    // slow you down. Cutting through the forest is allowed, at a cost.
    undergrowth: {
      cellSize: 2.3, // jittered grid: at most one bush per cell (denser after Aaron's M3 test, to show you're in the brush)
      maxOpen: 0.35, // bushes grow where the ground is less open than this
      densityMin: 0.55, // chance per cell in the sparsest patches (1 in the densest)
      heightMin: 0.6, // metres
      heightMax: 1.3,
      widthRatio: 1.6, // sprite width as a multiple of its height
      variants: 4, // bush sprites in the atlas
      textureWidth: 256, // pixels per bush sprite
      textureHeight: 128,
      // Dark albedos: bushes face the torch head-on, like the zombies.
      leafColors: [0x1e321c, 0x283e20, 0x182c1c, 0x304428, 0x22301c],
      fernColor: 0x2a4220,
      berryColor: 0x401624,
      blobs: 180, // leaf clumps per bush sprite
    },
    textureWidth: 384, // pixels per tree sprite (Session 10: sharper up close)
    textureHeight: 768,
    trunkColor: 0x4a3828,
    // Each kind's colours. lit: the moon side picks one of these, so trees
    // aren't one flat green. Kept dark: the torch lights them head-on.
    hemlock: {
      levels: 16, // layers of drooping sprays, top to bottom
      spraysPerLevel: 3, // each side
      fringePerSpray: 12, // hanging needles under each spray
      lit: [0x3a5a44, 0x34523e, 0x426248],
      mid: 0x24402e,
      dark: 0x16281e,
      dapple: [0x1e3826, 0x2e4c36, 0x3c5c44],
    },
    spruce: {
      tiersMin: 8,
      tiersMax: 12,
      spikesPerTier: 9, // jagged needles along each tier's edge
      fringePerSpike: 3,
      halfWidth: 0.44, // the lowest tier's half-width, as a fraction of the sprite's width
      lit: [0x47694a, 0x3d5e3a, 0x557550, 0x4c6c3c, 0x3a5c44],
      dark: 0x1d3322,
      dapple: [0x2c4a2c, 0x5a7a48, 0x3a5a30, 0x6a8650, 0x22402a],
    },
    whitePine: {
      whorlsMin: 6,
      whorlsMax: 8,
      skipChance: 0.25, // a whorl missing on one side (the gaps a white pine has)
      // Kept thick enough to survive the sprite being shrunk far off (Aaron:
      // thin ones vanished and left the needle clumps floating).
      crownTrunkTop: 0.022, // the trunk's width at the very top, as a fraction of the sprite's width
      branchWidth: [0.016, 0.03], // branch thickness, top whorl to bottom, as a fraction of the sprite's width
      blobsPerClump: 60,
      lit: [0x52705a, 0x5a7862, 0x4a6852],
      mid: 0x2e4636,
      dark: 0x1a2c22,
      dapple: [0x3a5444, 0x5a7462, 0x2a4232],
    },
    oak: {
      depth: 4, // how many times the limbs fork
      limbWidth: 0.05, // the main limbs' thickness, as a fraction of the sprite's width
      spread: 0.8, // radians the main limbs fan across (kept tight, so the sprite stays narrow)
      forkSpread: 0.4, // radians each fork can turn from its limb
      upPull: 0.15, // radians each fork is pulled back toward straight up
      bark: 0x3a3028,
      barkLit: 0x5a4a3a,
      leafChance: 0.45, // a dead leaf still hanging at a twig's end
      leaves: [0x463322, 0x523e28, 0x3c2b20, 0x4a3e2a], // (dull: redder ones lit up orange under the torch)
    },
    deadColor: 0x4a4038,
    // Session 10: each tree (and bush) is tinted a little differently,
    // from where it stands, so the forest isn't one stamp.
    tint: {
      brightness: [0.82, 1.12],
      warm: [1.06, 1.02, 0.88], // multiplied in at one end of the range
      cool: [0.9, 1.0, 1.06], // and the other
    },
    // Dappling: small speckles painted over the needles for depth and leaf variety.
    dappleCount: 12000, // speckles per conifer sprite (Session 10: bigger sprites)
    dappleSizeMin: 1, // pixels
    dappleSizeMax: 2,
    dappleShadowColor: 0x040704,
    dappleShadowShare: 0.5, // fraction of speckles that are shadow (more on the right, the shadow side)
    dappleShadowAlpha: 0.5,
    dappleLeafColors: [0x2c4a2c, 0x5a7a48, 0x3a5a30, 0x6a8650, 0x22402a],
    dappleLeafAlpha: 0.4,
    // Bark: dark and light vertical streaks on trunks and dead trees.
    barkStreaks: 60,
    barkDark: 0x22180f,
    barkLight: 0x6a5240,
    barkStreakAlpha: 0.55,
    // Dead tree trunk close-up detail (seen at face height).
    deadBarkStreaks: 260, // fine grain on the trunk alone
    deadShadeLight: 0.25, // lit left edge
    deadShadeDark: 0.65, // shadowed right edge, so the trunk reads as round
    deadCracks: 10,
    deadCrackAlpha: 0.8,
    deadKnots: 4,
    deadKnotRimAlpha: 0.5,
    deadBranches: 7, // the snag's stubs
    alphaTest: 0.5,
    normalUpBias: 0.5, // tilts sprite normals up so moonlight from above reads
    windStrength: 0.03, // sway at the treetop, as a fraction of sprite width
    windSpeed: 0.9,
    windSpatialScale: 0.15, // how much neighbouring trees sway out of step
    // Dec 22: a gust (ambience.gusts' sound) blows through the trees and the grass with it.
    gust: { seconds: 6.5, rise: 0.3, sway: 2.2, lean: 0.045 }, // rise: the share of it spent building; sway: this many times more sway at its height; lean: how far the tops are pushed over (as windStrength)
    glareRadiusRatio: 0.3, // how near the canopy counts as "close" for torch glare, as a fraction of sprite width
  },

  // Dec 22: the forest floor round Tom: grass, ferns, dead stalks, fallen
  // leaves and twigs (render/GroundCover.js; which piece goes where:
  // world/groundCover.js). How thick and how far: the Quality preset's
  // groundCover (squares across a tile, at most one piece in each; 0 = off)
  // and groundCoverReach.
  groundCover: {
    tile: 4, // metres: worked out a tile at a time as he moves
    tilesPerFrame: 2, // of the strip beyond the reach (`ahead` metres of it), ready before it's needed...
    ahead: 4,
    tilesLate: 8, // ...and of what's already in reach, when he's outrunning them (the ute), nearest first
    maxHeight: 40, // metres above the ground: none drawn for a camera higher than this
    jitter: 0.9, // how far from its square's middle a piece can stand (1 = anywhere in it)
    cliffGap: 3.5, // metres kept clear along the foot of the cliff
    // Each piece goes at its own distance, between nearest x the reach and the reach, shrinking over `over` metres.
    // flat: the leaves and twigs go at this share of that (nobody can see them further). lens: none this close to the
    // camera itself (metres). (Dec 22, Aaron: he could see them growing in: they began at 13 m, over 3.5; now 21, over 7.)
    fade: { nearest: 0.62, over: 7, flat: 0.65, lens: 0.7 },
    // Per unit of the trees' windStrength, metres a metre-high blade's tip moves; gustLean: how far a gust lays it over.
    wind: { sway: 1.6, flutter: 0.7, flutterSpeed: 3.7, gustLean: 0.4 },
    alphaTest: 0.42,
    // Where things grow. dirt / open: the ground's masks (0..1).
    maxDirt: 0.45, // barer than this is bare
    forestOpen: 0.35, // less open than this is under the trees (as undergrowth.maxOpen)
    litterChance: 0.6, // of a square holding something, on leaf litter...
    mossChance: 0.95, // ...and on moss
    vergeChance: 0.92, // the grass round a clearing and along the pathways
    vergeScale: 0.85,
    edgeTaller: 0.35, // taller by this where the trees start
    dirtChance: 0.045, // out on a clearing's bare dirt (none on a pathway's, or in the yard)
    dirtScale: 0.7,
    yardKeep: 0.6, // the yard at home: kept shorter and thinner
    yardScale: 0.55,
    mixes: {
      moss: { grass: 5, tall: 1.2, fern: 1.3, plant: 1, leaves: 1.6, twigs: 0.5 },
      litter: { leaves: 4, twigs: 1.8, fern: 1.4, plant: 1, dry: 1.6, stalks: 0.5, grass: 0.8 },
      edge: { tall: 5, grass: 3, dry: 1.2, stalks: 0.9, fern: 0.5 },
      verge: { grass: 5, dry: 1.3, leaves: 1.2, plant: 0.4 },
      dirt: { dry: 2, leaves: 2.5, grass: 0.4 },
    },
    // height: metres (across, for the flat ones). aspect: width over height.
    pieces: {
      tall: { height: [0.5, 0.85], aspect: 1.1 },
      grass: { height: [0.26, 0.5], aspect: 1.35 },
      dry: { height: [0.24, 0.48], aspect: 1.2 },
      fern: { height: [0.32, 0.58], aspect: 1.55 },
      stalks: { height: [0.6, 1.05], aspect: 0.75 },
      plant: { height: [0.2, 0.36], aspect: 1.4 },
      leaves: { height: [0.7, 1.15], aspect: 1, flat: true },
      twigs: { height: [0.7, 1.1], aspect: 1, flat: true },
    },
    // Where a floor, a roof or a wreck is over the ground (world/coveredGround.js): read off the drawn sets at load.
    // cell: metres; above: metres over the ground a level surface counts between; minArea: m2, smaller pieces don't;
    // level: how flat (1 = level); maxCells: bigger than this isn't a building.
    // floorTop / floorArea: a level piece this low and this big is a floor (the blood lies on it: groundStains).
    covered: { cell: 0.5, above: [-0.3, 5.5], minArea: 0.12, level: 0.5, maxCells: 12000, floorTop: 0.6, floorArea: 0.3 },
    // The painting (render/groundCoverSprites.js). Dark, like the ground textures: the torch lights it from close by.
    look: {
      cell: 256, // pixels per piece
      brightness: [0.8, 1.15], // each piece's own shade
      face: 0.12, // how far the standing ones turn to the light from where you are (0 = lit as the ground)
      foot: 0x10140c,
      grassDark: 0x1a2414,
      grass: [0x2c3a1c, 0x34421f, 0x26341a],
      grassLit: [0x445528, 0x4b5a2b, 0x3e4d24],
      straw: [0x54492e, 0x484026, 0x5c5032],
      fern: [0x34482a, 0x3e5230, 0x2c4026],
      fernBrown: [0x5e4426, 0x503a22],
      stalk: [0x584630, 0x4a3a28, 0x665238],
      stalkDark: 0x2a2018,
      plant: [0x2c4428, 0x36502e, 0x263c26],
      plantDark: 0x182414,
      plantTurned: [0x6a2c1e, 0x74441e],
      leaves: [0x64432a, 0x704a26, 0x5a3022, 0x665230, 0x4c3622, 0x6e3e22],
      leavesOld: [0x3e2c1c, 0x4a3420, 0x342618],
      leafShadow: 0x140f0a,
      needles: [0x5a4026, 0x6a4a2a, 0x4a3420],
      twig: 0x4a3a2c,
      twigDark: 0x1a130d,
    },
  },

  // Dec 22: blood on the ground (render/GroundStains.js): a stain spreading
  // under each of the dead as it falls, spots thrown behind a hit. How many
  // lie at once: the Quality preset's groundStains (the oldest goes first).
  groundStains: {
    kinds: { zombie: 1, mutant: 1.5 }, // who bleeds red, and how much bigger the stain (the witch, beetles, moths and greys don't)
    pool: { size: [1.3, 1.9], delay: 0.45, spread: 2.4, seconds: 60 }, // metres across; seconds after it falls, to spread, and lying there
    spots: { size: [0.7, 1.25], behind: [0.5, 1.7], aside: 0.35, seconds: 35, every: 0.3, range: 35 }, // behind: metres past it, away from Tom; every: seconds between them off one body; range: none further from Tom
    spotShare: 0.55, // of the lot
    fade: 8, // seconds going, at the end
    lift: 0.022, // metres off the ground
    // Dark: it dries brown, and the torch is on it from close by.
    core: 0x240404,
    edge: 0x380907,
    opacity: 0.9,
    cell: 128, // pixels per shape
  },

  // Player: first-person movement (feel signed off in the M0 play-test at 4.5 m/s)
  player: {
    radius: 0.35, // collision radius, metres
    eyeHeight: 1.7,
    crouchEyeHeight: 1.1,
    crouchTransitionSpeed: 8, // how fast the eye height eases between stand and crouch
    walkSpeed: 4.5, // metres per second at full stick
    sprintMultiplier: 1.6, // full sprint = walk x this (zombie speeds are multiples of it)
    // Dec 22 (Aaron: "when I'm sneaking, I move a fair bit faster ... 90% of [the regular running]. I'm just having a
    // hard time getting close to the zombies without them turning around"): it was 0.5. Still silent (detection.hearing).
    crouchMultiplier: 0.9,
    aimMultiplier: 0.6, // aiming or firing slows the player (DESIGN.md "Movement")
    acceleration: 30, // m/s^2 toward the stick's target speed
    deceleration: 40,
    sprintMinMove: 0.5, // stick deflection needed to start or keep sprinting
    jumpSpeed: 4.8, // m/s upward
    gravity: 14, // m/s^2
    // Session 16 (Aaron, a try-out from the debug menu): a jetpack. Hold A
    // (jump) in the air to climb; `seconds` of fuel, refilled on landing.
    jetpack: { seconds: 10, thrust: 22, maxRise: 8 },
    shove: { decay: 5, max: 14 }, // Nov 16: Player.push (the mutant's backhand, the screamer's wind, the grey's arcs): m/s fade per second, the most at once
    pitchLimit: 85, // degrees up/down
    startYaw: 180, // degrees; 180 faces south (the map's start is home, on the northern cliff)
    // Off the pathways the undergrowth slows you (Aaron, M3: a real hassle
    // when escaping zombies, so the pathways matter). Scales walk, sprint and crouch.
    undergrowthMultiplier: 0.55,
    // Dec 22: one dip a step, at the pace of the gun's sway (viewModel.bob; keep the three rates the same):
    // it was tied to the ground covered, 4 a second at a walk and 6.5 at a sprint, against the gun's 1.8.
    headBob: {
      amount: 0.034, // metres the view dips each step at a walk
      walkStepsPerSecond: 1.8,
      sprintStepsPerSecond: 2.3,
      minStepsPerSecond: 1.1,
      sprintAmount: 1.3, // the dip at a full sprint, x the walk's
      sideRatio: 0.35, // side to side, as a fraction of the dip
      returnSpeed: 8, // how fast the bob settles when stopping
      landMin: 2.5, // m/s down before a landing shows
      landPerSpeed: 0.012, // metres of dip per m/s
      landMax: 0.08,
      landRecover: 9,
    },
    autoSprintAfter: 0.9, // Dec 22: with Sprint by itself on (Settings): seconds walking flat out before he breaks into a run
    jumpBuffer: 0.12, // Dec 22: seconds a jump pressed just before he lands still counts
    sprintFov: 1.06, // Dec 22: the view opens this much at a sprint
    stamina: {
      max: 200, // Aaron (M6): doubled (was 100): about 10 s of sprint, for the long runs home
      drainPerSecond: 20,
      regenPerSecond: 15,
      regenDelay: 1, // seconds after sprinting before stamina refills
      minToStartSprint: 15,
    },
  },

  // Health, armour and healing (DESIGN.md "Health, armour and healing")
  health: {
    max: 100,
    start: 100,
    healPerSecond: 10, // one point at a time; a second kit queues behind the first
  },
  armour: {
    types: {
      ballistic: { max: 100 }, // grey-blue: vests, helmets, body armour
      energy: { max: 100 }, // green-cyan: alien shields
      nature: { max: 100 }, // mossy green: Bigfoot's gift
    },
    damageOrder: ['ballistic', 'energy', 'nature'], // then health
  },

  // The flare gun (M9.1; DESIGN.md "Flares"; weapons.flareGun is the gun): RT fires a flare along the
  // crosshair like any gun (a fast, glowing projectile that drops a little).
  // A direct hit conks a zombie (damage and a stagger; Aaron) and the flare
  // falls where it struck. It burns red where it lands. The newest burning
  // flare is the one that matters: it lights the ground (one light, made at
  // load) and every zombie within lureRadius goes to it instead of you for
  // its burn. Older flares just glow out. Never the witch.
  flares: {
    // How many you start with and can carry: config.inventory (startFlares, maxFlares).
    lowerAfter: 0.9, // seconds after the last flare's fired before the gun he held before comes back up
    speed: 55, // metres a second out of the barrel
    gravity: 9.8, // metres a second squared
    drag: 0.35, // air drag (per second): fired straight up it climbs about 60 m, slows, arcs over and comes down in about 7 s (Aaron: no snapping to the ground)
    maxFlight: 20, // seconds: a safety net only (it always comes down before this)
    muzzleOffset: { right: 0.17, down: 0.17, aimed: 0.05, forward: 0.6 }, // metres from the eye (aimed: how far down with the sights up)
    hitDamage: 18, // a conk: 3x on the head (headshotMultiplier), so it can drop a citizen
    stagger: 0.9,
    knockback: 1.2,
    burnSeconds: 20,
    lureRadius: 35, // metres: zombies this close go to the newest flare
    lureMill: 2.5, // metres: they mill about this close to it
    lureBreakDistance: 3, // metres: a zombie this close to you that notices you comes for you anyway
    recoilDegrees: 2,
    noise: 25, // the pop: zombies this close hear it (the lure takes over once it lands)
    // Looks (render/FlareRenderer.js)
    color: 0xff3a24,
    glowSize: 1.6, // metres: the sprite at the flare
    groundGlowRadius: 6, // metres: the lit patch of ground round a burning flare
    trailSize: 0.7, // metres: the glow on a flare in flight
    flicker: 0.25, // share the glow and light waver
    light: { intensity: 14, distance: 22, decay: 1.6 }, // the newest flare's light
    poolSize: 12, // flares drawn at once (oldest burnt-out ones are reused)
    // The Mothman's attention (DESIGN.md "The Mothman"): counted now, used from M10.
    attentionPerFlare: 1,
    attentionDrainPerMinute: 0.5,
  },

  // Light aim assist: controller look slows when the crosshair is on or
  // near a target. No magnetism or snapping. Mouse is never assisted.
  aimAssist: {
    enabled: true,
    maxDistance: 40, // metres; targets further away get no help
    marginDegrees: 1.5, // full slowdown this far outside the target's body
    fadeDegrees: 3, // then fades back to normal over this many degrees
    slowFactor: 0.45, // look speed multiplier at full slowdown
    aimingSlowFactor: 0.35, // stronger while aiming down sights (LT)
  },

  // Weapons: one table (DESIGN.md "Weapons"); the turret's ammo conversion
  // will read from it too. kind 'melee' swings in an arc; 'hitscan' fires
  // `pellets` instant rays inside a spread cone.
  weapons: {
    // M2 started with all three so they could be compared. M9.2: the
    // shotgun is the campsite's prize instead (Skip intro gives it).
    // Session 15b (Aaron): the service rifle waits at the top of the lookout
    // tower (config.station.towerRifle); Tom wakes with the shovel.
    // Session 15b (Aaron): not even the shovel in the comms room with the
    // family: it leans by the cabin's front door (config.station.shovelByDoor).
    // 'hands' is nothing in hand; it goes once Tom has a weapon.
    startingLoadout: ['hands'],
    startingWeapon: 'hands',
    switchSeconds: 0.35, // lower one weapon and raise the next
    // Session 20 (Aaron, Nov 8): ammo types. Tap B to reload; hold B to swap
    // the ammo, once per hold (round 31), and the gun reloads with it on
    // release. Holding does nothing different without another type in the
    // pack. A gun lists the extra types it fires in `altAmmo`; its own rounds come first.
    ammoChoice: { holdSeconds: 0.35 },
    ammoTypes: {
      // From aliens; the first come off the crashed plane's grey (Session 25).
      alienShells: { name: 'alien shells', base: 'shotgun', damageScale: 1.5, flash: 0xb070ff, hudColor: '#b98aff' },
    },
    // Session 20 (Aaron, Nov 8): the loadout (player/loadout.js). Two long
    // guns, a sidearm, one melee weapon.
    // The rest wait on the comms room's gun rack (a gun found with its slot
    // full goes there by itself). Tools never take a slot: the shovel digs
    // from the belt once something better is in the melee slot.
    loadout: {
      slots: { long: 2, sidearm: 1, melee: 1 },
      slotOf: {
        rifle: 'long', shotgun: 'long', sniper: 'long', thermal: 'long', autoShotgun: 'long',
        pistol: 'sidearm', smg: 'sidearm',
        shovel: 'melee', spikeMaul: 'melee', chainsaw: 'melee',
      },
      tools: ['shovel'],
      rackName: "the comms room's gun rack",
    },
    // Session 25 (Aaron, after playing it): RB / LB rotate through the kinds, in this order; each brings
    // out the one last held of it (the weapon cross picks which). Kinds Tom has nothing of are skipped.
    rotation: [
      { id: 'pistol', weapons: ['pistol', 'smg'] },
      { id: 'hatchet', weapons: ['hatchet'] }, // Dec 25 (Aaron): while he has one; next to the rifle, for "what to do with your rifle from there"
      { id: 'rifle', weapons: ['rifle', 'sniper', 'thermal'] },
      { id: 'shotgun', weapons: ['shotgun', 'autoShotgun'] },
      { id: 'melee', weapons: ['shovel', 'spikeMaul', 'chainsaw'] }, // the maul (Session 27), the chainsaw (Session 28)
      { id: 'flare', weapons: ['flareGun'] }, // Dec 23 (Aaron): while he has flares
      { id: 'explosive', weapons: ['dynamite', 'detonator'] }, // while there are sticks (Session 27), while charges are out or in hand
    ],
    // Session 25 (Aaron): Tom carries every gun; the weapon cross (ui/WeaponCross.js, D-pad down
    // with nothing to watch) lays them out, nearest the middle first. flareGun, dynamite and charges
    // are its specials (while he has any of them).
    cross: {
      up: ['shotgun', 'autoShotgun'],
      left: ['pistol', 'smg'],
      right: ['rifle', 'sniper', 'thermal'],
      down: ['flareGun', 'dynamite', 'charges'],
      melee: ['shovel', 'hatchet', 'spikeMaul', 'chainsaw'], // Session 25 (Aaron): the melee bar along the bottom
    },
    headshotMultiplier: 3, // Aaron: x2 at least, open to x3-4
    fireSlowSeconds: 0.35, // movement stays slowed this long after a shot or swing
    buffer: { fire: 0.2, reload: 0.35 }, // Dec 22: a press this many seconds early still counts (Weapons.bufferPresses)
    // Session 15b: empty-handed (no model, no attack).
    hands: { name: '', kind: 'none', magSize: 0, fireInterval: 1, recoilDegrees: 0, noise: 0 },
    shovel: {
      name: 'Shovel',
      kind: 'melee',
      damage: 20,
      reach: 2.2, // metres from the eye
      arcDegrees: 70, // full width of the swing
      fireInterval: 0.7,
      hitDelay: 0.14, // seconds into the swing when it connects
      stagger: 0.55, // seconds a hit zombie is stunned
      knockback: 1.4, // metres a hit pushes the zombie back
      magSize: 0,
      recoilDegrees: 0,
      noise: 4, // metres: zombies this close hear it (silent, near enough)
    },
    // Session 27: the railroad spike maul (the railway cutting; DESIGN.md "Weapons"): a heavy sledge for
    // the melee slot, slower than the shovel and much harder. An overhead smash (config.viewModel.smash):
    // a slow lift, a fast drop; it connects at the bottom of the drop. It cleaves: everything in its arc,
    // up to `cleave`, each further one taking `cleaveKeep` of the last's damage. A miss hits the ground
    // (a thud and a jolt). Swinging it slows Tom for `slowSeconds`. It knocks rusted iron loose too (the
    // powder store's bar, the cowcatcher's bolts: encounters/RailwayCutting.js).
    spikeMaul: {
      name: 'Railroad spike maul',
      kind: 'melee',
      swing: 'smash',
      damage: 65, // a level 1 citizen (60) in one; police and army in two
      reach: 2.5,
      arcDegrees: 60,
      fireInterval: 1.15,
      hitDelay: 0.5, // the bottom of the drop (config.viewModel.smash: strike x seconds)
      stagger: 1.2,
      knockback: 3.4,
      cleave: 3,
      cleaveKeep: 0.65,
      slowSeconds: 0.75, // Tom's slowed this long after a swing (the shovel: fireSlowSeconds)
      shake: 0.35, // the camera's jolt on a hit (the shovel's is 0.15)
      thudShake: 0.12, // on a miss: the head into the ground
      magSize: 0,
      recoilDegrees: 0,
      noise: 9, // metres: a sledge's thump carries further than a shovel's
    },
    // Session 28: the chainsaw (the sawmill; DESIGN.md "Weapons"; config.chainsaw; combat/Chainsaw.js revs
    // it and cuts with it: this slot only puts it in hand).
    chainsaw: { name: 'Chainsaw', kind: 'saw', magSize: 0, fireInterval: 0.1, recoilDegrees: 0, noise: 0 },
    // Session 27: a stick of dynamite in hand (combat/Dynamite.js does the lighting and throwing; the
    // slot's there while there are sticks: config.dynamite).
    // Dec 23 (Aaron): the flare gun, a gun like the rest: one flare in the barrel, broken open for the next.
    // The flares are in the pack (inventory.flares); what one does: config.flares, combat/Flares.js.
    flareGun: { name: 'Flare gun', kind: 'flare', magSize: 0, fireInterval: 1.1, recoilDegrees: 0, noise: 0, aimFovMultiplier: 0.9, flash: 0xff5a30 },
    // Dec 25: a hatchet, thrown (combat/Hatchets.js; config.hatchets). slowSeconds: his step's checked for this long by a throw.
    hatchet: { name: 'Hatchet', kind: 'hatchet', magSize: 0, fireInterval: 0.75, recoilDegrees: 0, noise: 0, aimFovMultiplier: 0.8, slowSeconds: 0.15 },
    dynamite: { name: 'Dynamite', kind: 'thrown', magSize: 0, fireInterval: 0.5, recoilDegrees: 0, noise: 0 },
    // M7: the remote for planted charges (combat/Explosives.js). A slot only
    // while charges are out or in hand; RT sets them all off.
    detonator: {
      name: 'Detonator',
      kind: 'remote',
      magSize: 0,
      fireInterval: 0.5,
      recoilDegrees: 0,
      noise: 0,
    },
    rifle: {
      name: 'Service rifle',
      kind: 'hitscan',
      damage: 25,
      pellets: 1,
      spreadDegrees: 1.2, // from the hip
      aimSpreadDegrees: 0, // aimed down sights
      range: 150,
      pierce: 4, // passes through up to this many zombies (Aaron: carve through mobs)
      pierceKeep: 0.75, // fraction of the damage kept after each zombie
      falloffStart: 150, // no falloff
      falloffEnd: 150,
      falloffMin: 1,
      fireInterval: 0.6, // bolt cycle
      magSize: 5,
      startReserve: 10, // "a handful of rounds"
      reloadSeconds: 2.2,
      reloadStyle: 'magazine',
      stagger: 0.3,
      knockback: 0.3,
      recoilDegrees: 2.6,
      aimFovMultiplier: 0.6, // zoom when aiming
      shake: 0.15,
      noise: 70, // metres: every zombie this close hears the shot and comes (DESIGN.md "noise")
    },
    shotgun: {
      name: 'Shotgun',
      kind: 'hitscan',
      altAmmo: ['alienShells'], // Session 20: hold B to choose
      damage: 6,
      pellets: 8,
      spreadDegrees: 6,
      aimSpreadDegrees: 4,
      range: 45,
      pierce: 2, // each pellet can go through the front zombie into the one behind
      pierceKeep: 0.5,
      falloffStart: 8, // full damage up to here
      falloffEnd: 25, // falloffMin of the damage from here on
      falloffMin: 0.3,
      fireInterval: 0.9, // pump
      magSize: 4,
      startReserve: 12,
      reloadSeconds: 0.55, // per shell
      reloadStyle: 'single',
      stagger: 0.45,
      knockback: 0.8, // per pellet, capped by the zombie's maxKnockback
      recoilDegrees: 5.5,
      aimFovMultiplier: 0.85,
      shake: 0.4,
      noise: 55,
    },
    // Session 10b (Aaron): a scoped bolt-action hunting rifle, from an
    // encounter (the debug menu gives it until then), with its own rare
    // rounds. It kills with a headshot: 50 to the body never drops even a
    // level 1 citizen (60), 150 to the head drops the toughest (an army
    // zombie at level 5, 144). Its power is how far it punches through a
    // line of them (10 zombies, keeping 95% each time; the service rifle 4 at 75%).
    sniper: {
      name: 'Hunting rifle',
      kind: 'hitscan',
      damage: 50,
      pellets: 1,
      spreadDegrees: 3.5, // from the hip: unscoped it's clumsy
      aimSpreadDegrees: 0, // through the scope
      range: 250,
      pierce: 10,
      pierceKeep: 0.95,
      falloffStart: 250,
      falloffEnd: 250,
      falloffMin: 1,
      fireInterval: 1.5, // a slow bolt
      magSize: 5,
      startReserve: 0,
      reloadSeconds: 3,
      reloadStyle: 'magazine',
      stagger: 0.5,
      knockback: 0.6,
      recoilDegrees: 4.5,
      aimFovMultiplier: 0.25, // a 4x scope
      scope: true, // aiming shows the scope view instead of the gun
      scopeLookScale: 0.3, // turning slows this much at full zoom, so 4x isn't twitchy
      helmetPierce: true, // Session 17 (Aaron, Oct 16): punches straight through an army helmet (the headshot lands)
      shake: 0.3,
      noise: 100, // loud: every zombie this close hears it
      debugRounds: 10, // the debug menu's "give the hunting rifle" comes with these
    },
    // Session 10b: guns Aaron tried and kept. They come from encounters
    // (not chosen yet, OPEN_QUESTIONS #143); the debug menu gives them until
    // then. `ammo`: the rounds they share with another gun's pool; `auto`:
    // keeps firing while the trigger is held.
    pistol: {
      name: 'Pistol',
      kind: 'hitscan',
      damage: 10, // DESIGN.md: 10 per round
      pellets: 1,
      spreadDegrees: 2.5,
      aimSpreadDegrees: 0.8,
      range: 60,
      pierce: 1,
      falloffStart: 25,
      falloffEnd: 60,
      falloffMin: 0.7,
      fireInterval: 0.18, // as fast as you pull
      magSize: 12,
      startReserve: 0,
      reloadSeconds: 1.4,
      reloadStyle: 'magazine',
      stagger: 0.2,
      knockback: 0.15,
      recoilDegrees: 1.6,
      aimFovMultiplier: 0.8,
      shake: 0.08,
      noise: 40,
      debugRounds: 36,
    },
    smg: {
      name: 'SMG',
      kind: 'hitscan',
      ammo: 'pistol', // shares the pistol's rounds
      auto: true,
      damage: 10,
      pellets: 1,
      spreadDegrees: 3,
      aimSpreadDegrees: 1.2,
      range: 70,
      pierce: 1,
      falloffStart: 30,
      falloffEnd: 70,
      falloffMin: 0.6,
      fireInterval: 0.08, // 750 rounds a minute
      magSize: 30,
      startReserve: 0,
      reloadSeconds: 2.2,
      reloadStyle: 'magazine',
      stagger: 0.12,
      knockback: 0.08,
      recoilDegrees: 0.7,
      aimFovMultiplier: 0.75,
      shake: 0.05,
      noise: 50,
      debugRounds: 90,
    },
    thermal: {
      name: 'Semi-auto rifle (heat scope)',
      kind: 'hitscan',
      ammo: 'sniper', // the hunting rifle's rare rounds
      damage: 50, // like the hunting rifle: it kills with a headshot
      pellets: 1,
      spreadDegrees: 3.5,
      aimSpreadDegrees: 0.3,
      range: 220,
      pierce: 6,
      pierceKeep: 0.9,
      falloffStart: 220,
      falloffEnd: 220,
      falloffMin: 1,
      fireInterval: 0.3, // semi-automatic
      magSize: 10,
      startReserve: 0,
      reloadSeconds: 2.6,
      reloadStyle: 'magazine',
      stagger: 0.4,
      knockback: 0.5,
      recoilDegrees: 3,
      aimFovMultiplier: 0.33, // a 3x scope
      scope: true,
      thermal: true, // the scope sees heat: the living glow white, the world goes dark
      scopeLookScale: 0.4,
      shake: 0.25,
      noise: 100,
      debugRounds: 20,
    },
    autoShotgun: {
      name: 'Auto shotgun',
      kind: 'hitscan',
      ammo: 'shotgun', // shares the pump shotgun's shells
      altAmmo: ['alienShells'], // Session 20
      auto: true,
      damage: 6,
      pellets: 8,
      spreadDegrees: 7,
      aimSpreadDegrees: 5,
      range: 40,
      pierce: 2,
      pierceKeep: 0.5,
      falloffStart: 8,
      falloffEnd: 25,
      falloffMin: 0.3,
      fireInterval: 0.2, // 300 rounds a minute
      magSize: 20, // a drum
      startReserve: 0,
      reloadSeconds: 3.2,
      reloadStyle: 'magazine',
      stagger: 0.4,
      knockback: 0.6,
      recoilDegrees: 3.5,
      aimFovMultiplier: 0.85,
      shake: 0.3,
      noise: 60,
      debugRounds: 40,
    },
  },

  // Aiming down sights (LT)
  aiming: {
    zoomSpeed: 12, // how fast the view eases in and out of the zoom
    lookFloor: 0.35, // Dec 22: a gun with no scopeLookScale of its own turns at this + (1 - this) x its aimFovMultiplier
  },

  // Weapons in hand (placeholder shapes; real models in the art pass).
  // Offsets are metres in camera space: x right, y up, z forward is negative.
  viewModel: {
    // Dec 27: the shovel's colours, worn (0..1: how much enamel's gone) and muddy (render/shovelModel.js). Out in the world
    // the same ones (the scene lights them); Earl's is older: config.stormShelter's spade.
    shovel: { look: { seed: 3, worn: 0.45, muddy: 0.5, paint: 0x262c2c, steel: 0x787c7e, edge: 0xb6baba, rust: 0x643e24, earth: 0x4e3e2c, wood: 0x7c6144, hand: 0x35231a } },
    // Dec 25: the hatchet in his hand (radians, metres). rest: held up, edge forward; back: drawn back to throw (LT);
    // thrown: where the arm goes. fling, away, up: seconds of the throw, the hand gone for the next, and bringing it up.
    hatchet: {
      rest: { pitch: -0.12, yaw: 0.42, roll: 0.1 },
      back: { pitch: 0.75, yaw: 0.2, roll: -0.1 },
      thrown: { pitch: -1.35, reach: 0.3, up: 0.1, across: 0.09 },
      fling: 0.16,
      away: 0.2,
      up: 0.3,
      belt: 0.34,
      look: { wood: 0x8a6238, paint: 0x7e231a, steel: 0x7b8388, edge: 0xb9c0c4, tape: 0xd8571e },
    },
    // The weapons aren't lit by the scene's lights (the torch sits right
    // beside the gun and would blow it out). Instead their colours follow
    // the sky: ambient + sun/moon (as the scene's lights are set each
    // moment), plus a warm fill while the torch is on and a flash on firing.
    lighting: {
      scale: 0.6, // overall brightness of the sky's contribution
      sunFactor: 0.5, // share of the sun/moon light that reaches the gun
      torchFill: 0.15, // added while the torch is on
      torchColor: 0xfff1d6,
      flashBoost: 0.6, // added for a moment when firing
      response: 8, // how quickly the gun follows a change in light
    },
    hip: { x: 0.2, y: -0.245, z: -0.46 }, // Session 10b (Aaron): a little lower at the hip (was -0.21)
    aim: { x: 0, y: -0.082, z: -0.36 }, // centred under the crosshair (Session 10b: the new models' sights sit lower)
    shovelHip: { x: 0.22, y: -0.3, z: -0.46 },
    // Session 15b (Aaron): digging up a sigil: the shovel blade-down in front
    // (pitch: radians, negative tips the blade down), a stroke every `stroke`
    // seconds: driven `thrust` m down and `reach` m out, then levered back.
    dig: { x: 0.1, y: -0.19, z: -0.26, pitch: -0.3, yaw: -0.05, roll: -0.08, stroke: 1.0, thrust: 0.14, reach: 0.12, lever: 0.4 },
    // Weapon sway while moving, paced like footsteps (Aaron's M2 play-test:
    // tying it to the head bob made it vibrate at a sprint). One vertical dip
    // per step; side to side once every two steps.
    bob: {
      amount: 0.012, // metres of vertical dip at walking pace
      sideRatio: 0.8, // side-to-side sway as a fraction of the dip
      walkStepsPerSecond: 1.8,
      sprintStepsPerSecond: 2.3,
      minStepsPerSecond: 1.1, // slow creeping (crouch) never drops below this
      sprintAmount: 1.5, // dip at a full sprint, as a multiple of `amount`
      response: 6, // how quickly the sway grows and settles when you start and stop
      aimDamping: 0.85, // fraction of the sway removed while aiming
    },
    kickBack: 0.07, // metres the gun jumps back on a shot
    kickRotate: 0.12, // radians the muzzle climbs
    kickRecover: 14,
    // Dec 22 (audit G2): reloading, the gun comes up and in and rolls its underside toward him, so the hand
    // loading it is seen (it tipped down, butt to the camera, before). Added to its hip pose: metres and radians.
    reloadPose: {
      seconds: 0.2, // to get there, and back
      long: { x: -0.1, y: 0.035, z: 0.05, pitch: 0.28, yaw: 0.34, roll: -0.62 },
      short: { x: -0.06, y: 0.05, z: 0.0, pitch: 0.32, yaw: 0.28, roll: -0.45 }, // the pistol and the SMG
      push: 0.035, // radians the gun gives as a round or a magazine goes home
    },
    switchDrop: 0.35, // metres it drops out of view while switching
    // Session 10b (Aaron: "a Fruit Ninja style slice"): the shovel's swing.
    // Fractions of `seconds`: wind up to `start`, slash to `end` by
    // `strike`, then back to rest. Swings alternate direction (yaw, roll
    // and x mirror). The hit still lands at weapons.shovel.hitDelay (0.14 s,
    // at the end of the slash).
    slash: {
      seconds: 0.34,
      // Aaron: at rest it looked held out in front. Now it's carried upright,
      // the handle near vertical and the blade up by your shoulder; swings
      // start and end here.
      rest: { yaw: -0.15, pitch: 0.95, roll: -0.25, x: 0.02, y: -0.27 }, // Aaron: blade at or just below the centre of the view
      windup: 0.14,
      strike: 0.42,
      start: { yaw: -0.75, pitch: 0.55, roll: -0.6, x: 0.06, y: 0.06 }, // raised, blade out to the right
      end: { yaw: 0.95, pitch: -0.5, roll: 0.7, x: -0.22, y: -0.08 }, // swept across, low left
      // The trail: a curve in the view plane (x right, y up, metres at `depth`).
      from: [0.5, 0.32],
      bend: [0.1, -0.28], // a deep curve, dipping below the centre
      to: [-0.55, -0.12],
      depth: -0.7,
      width: 0.05,
      tail: 0.55, // trail length, as a share of the curve
      fadeAfter: 0.3, // share of the swing it takes to fade after the slash
      color: 0xe6f0ff,
      intensity: 1.3, // above 1, so the bloom catches it
    },
    // Session 27: the spike maul's overhead smash (the shovel's slash's poses, the same keys; nothing
    // mirrors). A slow lift over the right shoulder (windup), a fast drop to the middle (strike: the
    // hit, weapons.spikeMaul.hitDelay), held on the ground a beat (settle), then hauled back to rest.
    smash: {
      seconds: 1.1,
      rest: { yaw: -0.35, pitch: 0.78, roll: -0.5, x: 0.06, y: -0.3 },
      windup: 0.34,
      strike: 0.46,
      settle: 0.62,
      raised: { yaw: -0.12, pitch: 2.05, roll: -0.18, x: 0.02, y: 0.12 },
      down: { yaw: 0.04, pitch: -0.2, roll: 0.03, x: -0.17, y: 0.03 }, // the head on the ground just below the middle of the view
      jolt: 0.05, // metres the view model jumps on the impact
    },
    // Session 28: the chainsaw in hand (player/ViewModel.js updateSaw). At rest it hangs low, the bar
    // angled across the view; revving it comes up and forward and levels out; it shakes with the
    // revs (shake, metres) and harder in a cut (cutShake), and digs forward into what it's cutting
    // (cutPush). Overheated, it drops (stallDrop) and smoke comes off it.
    saw: {
      rest: { yaw: 0.5, pitch: -0.2, roll: 0.25 },
      revved: { yaw: 0.3, pitch: 0.03, roll: 0.1, x: -0.06, y: 0.04, z: -0.08 },
      idleShake: 0.0012,
      shake: 0.004,
      cutShake: 0.011,
      cutPush: 0.06,
      stallDrop: 0.07,
      fell: { roll: 1.3, yaw: 0.25, x: 0.05, y: -0.05 }, // Round 2: felling a tree: the bar over on its side, across the trunk
      chainSpeed: 9, // the chain's teeth: lengths of the bar a second at full revs
    },
    muzzleFlashSeconds: 0.05,
    muzzleFlashColor: 0xffd890,
    scopeHideAt: 0.8, // Session 10b: the scope view replaces the gun once the zoom is this far in
    // Session 10b: the heat scope (the semi-auto rifle). Through it the world
    // is cold and dark grey, day or night, and the living glow white.
    thermal: {
      world: { sky: 0x3a3e3e, fog: 0x343838, ambient: 2.2, light: 1 }, // flat, even light: no torch, no moon
      // Aaron: too bright to see clearly from the tower to the fence (20-40 m),
      // even after a first fade. Now bloom is off through the heat scope, the
      // glow is lower, and it fades from full at farMetres to nearGlow of
      // that at nearMetres.
      glow: 1.0, // emissive white on zombies and mutants at range (was 1.6)
      nearGlow: 0.65,
      witchNearGlow: 0.8, // she's plain white with no light on her, so she needs more to read as hot
      nearMetres: 4,
      farMetres: 60, // was 30
      bloom: false, // the bloom pass is off while looking through it
      tint: 0xe8f4ea, // a faint cold green-white over the whole view
    },
    // Session 10b: where guns other than the long guns sit (the pistol is held
    // closer and lower; the SMG a touch closer).
    offsets: {
      pistol: { hip: { x: 0.17, y: -0.2, z: -0.38 }, aim: { x: 0, y: -0.075, z: -0.32 } },
      smg: { hip: { x: 0.19, y: -0.225, z: -0.42 }, aim: { x: 0, y: -0.098, z: -0.34 } },
      flareGun: { hip: { x: 0.17, y: -0.2, z: -0.38 }, aim: { x: 0, y: -0.078, z: -0.34 } },
      hatchet: { hip: { x: 0.2, y: -0.2, z: -0.42 }, aim: { x: 0.235, y: -0.19, z: -0.44 } }, // Dec 25: aimed, it's drawn back by his ear
      chainsaw: { hip: { x: 0.2, y: -0.27, z: -0.4 }, aim: { x: 0.2, y: -0.27, z: -0.4 } }, // Session 28: held low across the body, both hands
    },
    // Dec 22 (audit M4): running, the gun's lowered and turned across his body (added to its hip pose:
    // metres and radians), and snaps back up when he fires, aims, reloads or stops.
    sprintPose: {
      lowerSeconds: 0.15,
      raiseSeconds: 0.08,
      minSpeed: 1.15, // times walking pace: below it, it stays up
      afterShot: 0.5, // seconds after a shot (or a swing) before it goes back down
      afterSwing: 0.7,
      long: { x: -0.08, y: 0.0, z: 0.0, pitch: -0.3, yaw: 0.72, roll: 0.25 },
      short: { x: -0.05, y: 0.005, z: -0.03, pitch: -0.32, yaw: 0.55, roll: 0.12 }, // the pistol, the SMG, the detonator, dynamite
      melee: { x: -0.05, y: -0.05, z: 0, pitch: -0.12, yaw: 0.25, roll: 0.2 },
      shortIds: ['pistol', 'smg', 'flareGun', 'detonator', 'dynamite', 'hatchet'],
    },
    // Dec 22 (audit W10): the gun trails the view as he turns and springs back.
    lag: {
      drag: 0.22, // radians of trail per radian turned
      maxYaw: 0.12, // most it can trail (radians)
      maxPitch: 0.075,
      spring: 110,
      damping: 15, // a little under critical: it settles with the hint of a swing
      roll: 0.55, // tilt into the turn, per radian of trail
      shift: 0.14, // metres it slides across per radian of trail
      aim: 0.12, // share of all of it left when aiming
      jump: 0.7, // radians in one frame that no hand could turn: ignored
    },
    // Dec 22 (audit W11): working the bolt, as shares of the time between shots, and the pump, in seconds.
    bolt: {
      reach: 0.12, lift: 0.27, pull: 0.36, open: 0.5, push: 0.56, shut: 0.7, down: 0.79, home: 0.97,
      turn: 1.05, // radians the handle comes up
      travel: 0.075, // metres it slides
      aim: { y: -0.075, z: -0.07 }, // aiming, the gun comes down off his eye while he works it, so his hand never hides what he's shooting at
    },
    // Dec 23: the flare gun broken open for the next flare: seconds after the shot, and how far (radians).
    flareBreak: { from: 0.2, open: 0.2, hold: 0.35, shut: 0.12, angle: 0.75 },
    pump: { start: 0.09, back: 0.22, push: 0.27, home: 0.43, travel: 0.085 },
    // Dec 22 (audit W11): spent cases (player/SpentCases.js). ports: where they leave the gun, and what sets
    // them off: 'bolt', 'pump', or the shot.
    cases: {
      pool: 12,
      seconds: 2.1,
      gravity: 9.8,
      bounce: 0.38,
      maxBounce: 1.4, // metres a second, upward
      out: 1.5, // metres a second, to the right
      up: 1.5,
      back: 0.35,
      spin: 17, // radians a second
      scale: 1.25, // a touch over life size, to be seen
      brass: 0xb08a3c,
      shell: 0x7e2219,
      ports: {
        rifle: { at: [0.02, 0.022, -0.06], kind: 'brass', on: 'bolt' },
        sniper: { at: [0.022, 0.022, -0.07], kind: 'brass', on: 'bolt' },
        shotgun: { at: [0.03, 0.006, -0.09], kind: 'shell', on: 'pump' },
        pistol: { at: [0.016, 0.026, -0.09], kind: 'brass', on: 'shot' },
        smg: { at: [0.02, 0.012, -0.12], kind: 'brass', on: 'shot' },
        thermal: { at: [0.022, 0.01, -0.06], kind: 'brass', on: 'shot' },
        autoShotgun: { at: [0.034, 0.012, -0.08], kind: 'shell', on: 'shot' },
      },
    },
    // Dec 22 (audit G2; Aaron's concept art: a hand under the fore-end, the forearm running off the bottom of
    // the screen): Tom's hands and sleeves on everything he holds (player/hands.js, player/Arms.js).
    hands: {
      scale: 1.07, // of an adult's hand
      skin: 0xa3785b, // weathered
      flush: 0x8a4e3a, // redder over the knuckles and in the creases
      nail: 0x9f7863,
      crease: 0.28, // how dark the creases and the gun's contact go
      cords: 0.24, // and between the cords on the back of the hand
      light: { base: 0.7, top: 0.34, side: -0.13, back: 0.06 }, // baked, like the guns': from above, a little from the left and behind
      sleeve: { color: 0x4b513b, cuff: 0x434936, inside: 0x1a1c16, button: 0x77705a, bare: 0.0246, cuffAt: 0.027, wrist: 0.0325, belly: 0.062, elbow: 0.058, length: 0.36, fold: 0.0062 }, // metres: the bare wrist, where the cuff starts, the sleeve's radius at the cuff, the thick of the forearm and the elbow, its folds' depth. Dec 27 (Aaron: "the arms are a bit thin, could we beef them up a bit?"): wrist 0.0285, elbow 0.048 before
      // Where his elbows are (camera space, metres), at the hip and aiming: off the bottom of the screen.
      elbow: { right: [0.42, -0.47, 0.1], left: [-0.3, -0.56, -0.2] },
      elbowAim: { right: [0.2, -0.45, 0.1], left: [-0.24, -0.46, -0.16] },
      elbowsAim: { pistol: { right: [0.14, -0.46, 0.12], left: [-0.16, -0.48, 0.12] }, flareGun: { right: [0.14, -0.46, 0.12], left: [-0.16, -0.48, 0.12] }, chainsaw: { right: [0.46, -0.32, 0.25], left: [-0.26, -0.54, -0.04] } }, // the saw isn't aimed: the same as at the hip
      elbows: { pistol: { right: [0.26, -0.48, 0.14], left: [-0.05, -0.48, 0.1] }, flareGun: { right: [0.26, -0.48, 0.14], left: [-0.05, -0.48, 0.1] }, chainsaw: { right: [0.46, -0.32, 0.25], left: [-0.26, -0.54, -0.04] } }, // a weapon's own, where the usual ones look wrong
      shaftTurn: 1.5, // radians a fist may turn round a shaft to follow his arm (holds with shaft: true)
      follow: 18, // how quickly the left hand moves about in a reload
      loading: { magazine: { size: [0.022, 0.075, 0.034], color: 0x2a2d30 }, shell: { color: 0x7e2219, brass: 0x9a7a38 } }, // what it brings up (metres)
      belt: [-0.1, -0.42, 0.12], // how far down it goes for the rounds (camera space)
      load: [0, -0.01, 0.12], // from the fore-end to the loading place (weapon space)
      loads: { // a weapon's own loading place
        rifle: [0, -0.015, 0.17], sniper: [0, -0.015, 0.16], thermal: [0, -0.06, 0.17], shotgun: [0, -0.012, 0.2],
        pistol: [0.028, -0.075, 0.03], flareGun: [0.03, 0.1, -0.03], smg: [0, -0.1, 0.16], autoShotgun: [0, -0.135, 0.13],
      },
      // The holds, in each weapon's own axes (x right, y up, -z forward, metres). at: the middle of his palm;
      // palm: the way it faces; fingers: the way they'd point, open (they curl round `held` by themselves:
      // box: centre and half sizes; rod: from, to, radius); thumb: its three bones' directions; nail: the way
      // the thumbnail faces; curl: a finger's own angles, [knuckle, middle, tip], where it isn't gripping.
      // A weapon's name instead of a hold: the same as that one's.
      holds: {
        rifle: {
          right: {
            at: [0.0215, -0.059, 0.062], palm: [-1, 0.1, 0], fingers: [0, 0, -1],
            thumb: [[-0.16, 0.72, -0.66], [-0.8, 0.14, -0.58], [-0.9, -0.35, -0.3]], nail: [-0.3, 1, 0],
            curl: { 0: [0.12, 0.45, 0.3] },
            held: [{ box: [0, -0.045, 0.05, 0.02, 0.03, 0.09] }, { box: [0, -0.085, 0.043, 0.02, 0.028, 0.016] }],
          },
          bolt: {
            // The right hand on the bolt's knob: palm down over it, the fingers closed round it.
            at: [0.08, -0.006, 0.014], palm: [-0.85, -0.3, -0.3], fingers: [-0.35, 0, -1],
            thumb: [[-0.6, 0, -0.75], [-0.8, -0.2, -0.55], [-0.5, -0.35, -0.8]], nail: [-0.4, 0.8, 0.2],
            curl: { 0: [0.7, 1.15, 0.6], 1: [0.9, 1.3, 0.65], 2: [1.1, 1.45, 0.7], 3: [1.2, 1.45, 0.7] },
            held: [{ rod: [0.055, -0.008, -0.02, 0.03, 0.004, -0.02, 0.0075] }],
          },
          left: {
            at: [0.002, -0.058, -0.25], palm: [0.12, 1, 0], fingers: [0.8, 0, -0.6],
            thumb: [[0.05, 0.5, -0.8], [0.34, 0.42, -0.85], [0.1, 0.12, -1]], nail: [-0.8, 0.6, 0],
            held: [{ box: [0, -0.036, -0.25, 0.02, 0.02, 0.2] }, { rod: [0, 0.006, 0, 0, 0.006, -0.6, 0.01] }],
          },
        },
        sniper: { right: ['rifle', [0.001, -0.003, 0.008]], left: ['rifle', [0.001, -0.004, 0]], bolt: ['rifle', [0.005, -0.003, 0.01]] },
        thermal: { right: ['rifle', [0.001, -0.002, 0]], left: ['rifle', [0.001, -0.004, 0]] },
        shotgun: {
          right: ['rifle', [0.003, 0, 0.02]],
          left: {
            at: [0.002, -0.035, -0.3], palm: [0.12, 1, 0], fingers: [0.8, 0, -0.6],
            thumb: [[0.05, 0.5, -0.8], [0.3, 0.45, -0.85], [0.12, 0.2, -1]], nail: [-0.8, 0.6, 0],
            held: [{ rod: [0, -0.012, -0.2, 0, -0.012, -0.5, 0.0215] }, { rod: [0, 0.022, -0.1, 0, 0.022, -0.6, 0.0155] }],
          },
        },
        pistol: {
          right: {
            at: [0.0165, -0.062, -0.002], palm: [-0.93, 0, -0.3], fingers: [0.3, 0.02, -0.93],
            thumb: [[-0.6, 0.3, -0.72], [-0.08, 0.16, -1], [0.05, -0.05, -1]], nail: [-0.7, 0.7, 0],
            curl: { 0: [0.25, 0.55, 0.4] },
            held: [{ box: [0, -0.065, -0.024, 0.017, 0.055, 0.027] }],
          },
          left: {
            at: [-0.03, -0.085, -0.012], palm: [0.82, 0.5, -0.1], fingers: [0.15, 0.0, -1],
            thumb: [[0.05, 0.42, -0.9], [0.12, 0.16, -1], [0.2, -0.05, -1]], thumbLimit: 0, nail: [-0.7, 0.7, 0], // laid along the gun, under the right one
            held: [{ box: [0.002, -0.07, -0.032, 0.029, 0.045, 0.045] }],
          },
        },
        flareGun: { right: ['pistol', [0, 0, 0]], left: ['pistol', [0, 0, 0]] },
        smg: {
          right: ['pistol', [0, -0.004, -0.018]],
          left: {
            at: [0.002, -0.05, -0.325], palm: [0.12, 1, 0], fingers: [0.8, 0, -0.6],
            thumb: [[0.02, 0.5, -0.8], [0.3, 0.45, -0.85], [0.1, 0.15, -1]], nail: [-0.8, 0.6, 0],
            held: [{ box: [0, -0.02, -0.325, 0.021, 0.028, 0.065] }],
          },
        },
        autoShotgun: {
          right: ['pistol', [0.001, -0.034, 0.055]],
          left: {
            at: [0.002, -0.047, -0.3], palm: [0.12, 1, 0], fingers: [0.8, 0, -0.6],
            thumb: [[-0.1, 0.5, -0.8], [0.2, 0.5, -0.85], [0.1, 0.2, -1]], nail: [-0.8, 0.6, 0],
            held: [{ box: [0, -0.005, -0.3, 0.03, 0.04, 0.07] }],
          },
        },
        shovel: {
          right: {
            shaft: true,
            at: [0.0145, -0.0055, -0.26], palm: [-0.9, 0.35, 0], fingers: [-0.35, -0.9, -0.5],
            thumb: [[-0.35, -0.45, -0.8], [-0.85, -0.45, -0.25], [-0.3, -0.95, 0.1]], nail: [-0.3, 1, 0],
            held: [{ rod: [0, 0, 0.2, 0, 0, -0.7, 0.016] }],
          },
          left: {
            shaft: true,
            at: [-0.0145, -0.0055, 0.0], palm: [0.9, 0.35, 0], fingers: [0.35, -0.9, -0.3],
            thumb: [[0.35, -0.45, -0.8], [0.85, -0.45, -0.25], [0.3, -0.95, 0.1]], nail: [0.3, 1, 0],
            held: [{ rod: [0, 0, 0.3, 0, 0, -0.5, 0.016] }],
          },
        },
        hatchet: { right: ['dynamite', [0, -0.055, 0.002]] }, // Dec 25: low on the handle, which stands up (y) as the stick does
        spikeMaul: { right: ['shovel', [0.002, 0, -0.06]], left: ['shovel', [-0.002, 0, 0.04]] },
        dynamite: {
          right: { // measured on the stick, which stands up (y)
            at: [0.019, -0.04, -0.0073], palm: [-0.9, 0, 0.35], fingers: [-0.35, 0, -0.9],
            thumb: [[-0.3, 0.93, -0.1], [-0.85, 0.45, -0.25], [-0.6, 0.25, -0.75]], nail: [-0.3, 0, 1],
            held: [{ rod: [0, -0.1, 0, 0, 0.1, 0, 0.021] }],
          },
        },
        detonator: {
          right: {
            at: [0.022, -0.041, -0.1], palm: [0, 1, 0], fingers: [-0.5, 0, -0.85],
            thumb: [[0.1, 0.8, -0.5], [-0.55, 0.6, -0.3], [-0.95, -0.05, -0.1]], nail: [0, 1, 0],
            held: [{ box: [0.02, -0.02, -0.12, 0.035, 0.02, 0.065] }],
          },
        },
        chainsaw: {
          right: {
            at: [0.0165, 0.012, 0.2], palm: [-0.95, 0.1, 0], fingers: [-0.1, -0.42, -0.9],
            thumb: [[-0.2, 0.3, -0.9], [-0.8, -0.1, -0.6], [-0.6, -0.7, -0.4]], nail: [-0.3, 1, 0],
            held: [{ rod: [0, 0.02, 0.4, 0, 0.02, -0.1, 0.016] }],
          },
          left: {
            at: [-0.026, 0.135, -0.036], palm: [0.05, -0.55, -0.85], fingers: [0.5, 0.7, -0.5],
            thumb: [[0.6, 0.3, -0.6], [0.6, -0.4, -0.65], [0.3, -0.85, -0.4]], nail: [0.3, 0.6, 0.8],
            held: [{ rod: [-0.08, 0.14, -0.05, 0.08, 0.14, -0.05, 0.009] }],
          },
        },
      },
    },
  },

  // Healing (DESIGN.md "Health, armour and healing"): used with D-pad
  // right (H), no animation.
  inventory: {
    // Session 20 (Aaron, Nov 8): the healing pool. Every kit is points in one
    // pool (the HUD shows the total); the kit used is chosen automatically
    // (player/healingPool.js). Kits that don't fit under the cap go to the
    // comms room's first aid box (config.station.aidBox).
    healing: {
      poolCap: 270, // Aaron: was 9 kits
      kits: {
        firstAid: { heal: 30, name: 'first aid kit' },
        alienMed: { heal: 60, name: 'alien med kit' },
      },
      startKits: {}, // Session 16 (Aaron): none; the comms room's first aid box has 2
    },
    // M4: loot that has no other home yet. Pistol ammo waits for the
    // pistol; scrap waits for building and repairs (M5).
    // M5: "a little bit of scrap" to patch the torn east fence (Aaron). M9.2:
    // most of it is found at the campsite now (line 11: "the scrap you found").
    startScrap: 8,
    startAmmo: { pistol: 0 },
    startBatteries: 0, // carried batteries (no carry limit and no slowdown: Aaron, M5)
    startFlares: 0, // Session 16 (Aaron): none at the start (they're found)
    maxFlares: 3, // carry limit
  },

  // Zombies (DESIGN.md "Zombies"). M4: levels, variants, hordes, mutants,
  // detection and targeting. M6: simulation tiers, and no small ceiling
  // on how many zombies the map holds (Aaron: drop the 64 cap).
  zombies: {
    // The pool grows in chunks as the night needs it, up to max. max is a
    // safety net, not a design number: the sigils' caps decide the night.
    population: { initial: 64, chunk: 32, max: 480 },
    // Simulation tiers (DESIGN.md "Performance and simulation LOD";
    // ai/simTiers.js). Distances are from the player.
    lod: {
      activeRadius: 60, // full simulation every frame within this...
      nearbyRadius: 150, // ...the same every few frames out to this; beyond, abstract
      hysteresis: 8, // metres past a boundary before a zombie changes tier
      activeCap: 25, // at most this many active (the nearest); the rest are nearby
      nearbyEveryFrames: 3, // a nearby zombie takes a step every this many frames
      abstractSeconds: 1, // an abstract zombie takes its coarse steps about this often
      abstractSubStep: 0.5, // seconds per coarse step (so it doesn't overshoot a bend)
      abstractMarchScale: 2.5, // marchers out of sight move this much faster, so far sigils reach home in a night (Aaron: fine)
      stationKeepsSimulated: true, // zombies within the station's reach never go abstract while you're near home (away, NightWatch resolves attacks instead)
      renderCap: 160, // most zombie sprites drawn at once (active first, then nearby)
      drawMargin: 5, // metres past the draw distance that nearby sprites are still drawn
      timingSmoothing: 0.05, // the overlay's sim time is smoothed by this much per frame
      tierColors: { active: '#ff3030', nearby: '#ffa020', abstract: '#b060ff' }, // debug tint (map dots and sprites)
    },
    health: 60, // a level 1 citizen; variants and levels multiply it
    radius: 0.35, // body collision radius, metres
    hitRadius: 0.3, // body hit cylinder
    height: 1.8,
    headBottom: 1.42, // the head hit box runs from here to height
    headRadius: 0.16,
    spriteHeightRatio: 1.08, // sprite height = height x this; width follows the frame's aspect
    // Speeds are multiples of the player's full sprint (DESIGN.md "Zombies"),
    // rolled per zombie and skewed toward the slow end. Each zombie keeps its
    // roll, so when the level changes (a sigil planted or dug up) every
    // living zombie speeds up or slows down at once.
    sprintSpeed: 7.2, // player walk 4.5 x sprint 1.6
    speedSkew: 2, // 1 = even spread; higher = more slow zombies
    // Zombie level = active sigils (1-5). health, damage and notice multiply
    // the base numbers; defenceDamage is for the station's defences (M5).
    levels: {
      1: { speedMin: 0.35, speedMax: 0.45, hordeChance: 0, mutantChance: 0, health: 1, damage: 1, notice: 1, defenceDamage: 1 },
      2: { speedMin: 0.35, speedMax: 0.55, hordeChance: 0.1, mutantChance: 0, health: 1.1, damage: 1.1, notice: 1.1, defenceDamage: 1.2 },
      3: { speedMin: 0.4, speedMax: 0.7, hordeChance: 0.1, mutantChance: 0.05, health: 1.2, damage: 1.2, notice: 1.2, defenceDamage: 1.4 },
      4: { speedMin: 0.45, speedMax: 0.95, hordeChance: 0.2, mutantChance: 0.1, health: 1.35, damage: 1.35, notice: 1.3, defenceDamage: 1.7 },
      5: { speedMin: 0.5, speedMax: 1.3, hordeChance: 0.3, mutantChance: 0.15, health: 1.5, damage: 1.5, notice: 1.4, defenceDamage: 2 },
    },
    // Variants (DESIGN.md table). The mix comes from the clearing type of
    // the sigil's clearing (data/clearingTypes.json). Drops: data/loot.json.
    variants: {
      citizen: { health: 1 },
      police: { health: 1.5 }, // uniform and bulletproof vest: tougher
      army: { health: 1.6, helmet: 25 }, // fatigues and helmet: tougher. Session 17 (M9.4): the helmet stops the headshot bonus until it's taken 25 damage (Session 17, Aaron: a long fight: one service rifle round to the head knocks it off), or the hunting rifle punches straight through it
      screamer: { health: 13.4 }, // Round 2 (Aaron: "really strong"): about 800 at level 1 (ai/Screamers.js; config.screamer)
      earl: { health: 1 }, // Session 13: Earl Pruitt, the gas station's owner (one, authored: the storm shelter's hatch)
      logger: { health: 1.25 }, // Session 28: the sawmill's crew: big men (render: the citizens' shapes in flannel)
      miner: { health: 1.3, helmet: 18 }, // Session 30: the Black Laurel's last shift (render: the army's shapes, hard hats for helmets, in pit black)
      moonshiner: { health: 1.15 }, // Session 29: the Rigsbys, turned round their still (render: the citizens' shapes in overalls)
      riot: { health: 1.6, helmet: 25 }, // Dec 22: soldiers behind riot shields (ai/SiegeDead.js; config.siegeDead.riot): the army's health, once you're round the shield
      thrower: { health: 0.75 }, // Dec 22: hurls the witch's fire from the treeline (config.siegeDead.thrower): two rifle rounds
      mib: { health: 1.6 }, // Session 13: a dead agent in its body armour (as tough as the army: the hunting rifle still kills it with a headshot)
    },
    // One spawn of 7-15 slow zombies in a tight cluster that wanders as a pack.
    horde: { countMin: 7, countMax: 15, speedMin: 0.35, speedMax: 0.5, radius: 4 },
    riseSeconds: 1.6, // climbing out of the ground beside a sigil
    burrowSeconds: 2.5, // sinking back in at dawn
    // Random walk along the pathway graph (DESIGN.md "Enemy targeting").
    wander: {
      pace: 0.55, // fraction of its speed while wandering (it speeds up when it notices you)
      waypointReach: 2.5, // metres: close enough to a pathway point to head for the next
      hordeFollow: 1.5, // metres behind the leader's spot that a pack member aims for
      marchPackPace: 0.9, // M6: a marching group walks at this x its slowest member's speed, so it stays together
    },
    // Dawn: most zombies sink back into the ground; a few stay as stragglers.
    dawn: {
      stragglers: 0.15, // fraction that stays and wanders by day
      minPlayerDistance: 25, // never sinks in front of you or while chasing you
      retrySeconds: 3,
    },
    turnRate: 6, // how fast a zombie turns to face where it's going
    // M6: a zombie walking toward a goal (not chasing) that barely moves for
    // `seconds` (a parked car square in its way) detours round it.
    unstick: {
      minProgress: 0.3, // moving less than this fraction of its stride counts as stuck
      seconds: 0.8,
      lookRadius: 3, // metres to look for what's in the way
      detourDistance: 4, // metres to the side
      detourAhead: 1, // and this far on toward the goal
      detourSeconds: 1.6, // how long it walks the detour before trying the goal again
      maxTries: 3, // stuck again soon after: the same side, further out each time; then the other side
      forgetSeconds: 4, // moving freely this long and it starts afresh
    },
    undergrowthMultiplier: 0.75, // zombies push through brush better than you do, so cutting through while chased costs
    separation: 0.8, // zombies push apart inside this distance
    attackReach: 1.25, // metres between centres
    attackWindup: 0.5, // seconds from starting the swipe to the hit (time to back off)
    attackRecover: 0.75, // seconds after the hit before the next swipe
    attackStep: 1.5, // Dec 22: m/s it closes in while it winds up
    attackDamage: 10,
    maxKnockback: 1.6,
    knockbackSpeed: 8, // how fast the knockback is applied
    deathSeconds: 0.8, // the fall
    corpseSeconds: 20, // bodies stay this long
    corpseSinkSeconds: 2, // then sink out of sight
    hitFlashSeconds: 0.15,
    spawnCount: 5, // debug "spawn" adds this many
    spawnDistanceMin: 16,
    spawnDistanceMax: 26,
    walkFrameRate: 1.6, // walk cycles per metre
    groanIntervalMin: 3,
    groanIntervalMax: 9,
    glareRange: 6, // zombies this close are fed into the torch glare check
    // The sprite atlas, painted texel by texel at load (render/zombieSprite.js).
    // Session 13 (#144, Aaron: keep the sprites, vary the citizens): a
    // palette swap. Shirts, trousers, hair and skin are painted grey and
    // each zombie is coloured in as it's drawn (render/zombieLook.js), so
    // every one can look different in the same single draw call.
    texture: {
      frameWidth: 96,
      frameHeight: 128,
      atlasMaxSize: 4096, // pixels: the atlas is laid out in a grid no bigger than this (any tablet loads it)
      // Fixed colours (dark albedos: the torch blows out anything light).
      blood: 0x2e0404, // the mouth, and the blood on the body
      eyes: 0xc8c090, // the pale eyes are meant to catch the torch
      flesh: 0x3a0d0a, // Dec 22 (the redraw): torn right through
      boots: 0x1c1712, soles: 0x33302a, // ...its boots, and the line of the sole
      // The blood on the body (Aaron: different on each zombie): spots
      // drawn by the shader in a grid of cells over each frame, in atlas
      // pixels. amount: how bloody a zombie is (skew > 1: most lightly);
      // each layer's chance of a spot per cell is x that. parts: how much
      // each part takes it. far: the even stain it fades to far off.
      bodyBlood: {
        amount: [0.08, 1],
        skew: 1.6,
        seeds: 997, // different patterns
        drops: { cell: 5, chance: 0.5, radius: [0.7, 1.6] },
        splashes: { cell: 13, chance: 0.6, radius: [2, 4.5], drip: 0.6 }, // drip: the share that run down
        parts: { shirt: 1, trousers: 0.5, hair: 0.25, skin: 0.7 },
        far: 0.18,
      },
      // One block of 8 facing rows per variant and hairstyle, in this
      // order (the shader picks the block). A hairstyle changes the
      // outline, so each gets its own block; colours are free.
      variantOrder: ['citizen', 'police', 'army', 'mib', 'earl', 'screamer', 'riot', 'thrower'],
      // Nov 25 (Aaron's concept art, 'Zombie 1'): 'bandaged': its head wrapped, a cloth over its mouth, red eyes in the
      // slit, its forearms and hands bound (bandage, bandageMask, bandageEyes below).
      hairStyles: { citizen: ['short', 'long', 'balding', 'ponytail', 'trucker', 'bandaged'], police: ['short'], army: ['short'], mib: ['short'], earl: ['trucker'], screamer: ['hood'], riot: ['short'], thrower: ['cowl'] },
      // The trucker cap (a hairstyle, Session 13): the crown and peak in
      // the hair's colour (so the caps vary), the foam front panel fixed.
      truckerFront: 0x4a4840,
      hoodInner: 0x2a2c20, scales: 0x3e4a36, snakeEyes: 0xb01a12, tongue: 0x8a1a22, // Nov 25: the Screamer's hood, eyes and tongue
      bandage: 0x6e6a5a, bandageMask: 0x3e3c34, bandageEyes: 0xb01a12, // (the bandage a dirty pale grey: still under the glare line)
      // The palettes (Appalachia, 2003), shared unless a variant has its own.
      palettes: {
        shirt: [
          0x4a1a16, // flannel red
          0x1e2a3c, // denim
          0x26321e, // faded green
          0x3e2c18, // work-jacket brown
          0x2e2e30, // grey hoodie
          0x34141c, // maroon
          0x4a3a14, // mustard
          0x46443c, // off-white tee (kept dark: the torch blows it out)
          0x141416, // black tee
          0x161c2c, // navy
          0x363a24, // olive field jacket (Nov 25, Aaron's concept art of the crowd: muted; was teal)
          0x4a4232, // tan work shirt (was blaze orange)
        ],
        trousers: [
          0x1c2638, // jeans
          0x12161e, // dark jeans
          0x2c3648, // faded jeans
          0x4a4230, // khaki
          0x121214, // black
          0x2e2418, // work brown
          0x262c1c, // olive
        ],
        hair: [
          0x0e0c0a, // black
          0x1e140c, // dark brown
          0x2e1e12, // brown
          0x4a3c22, // dirty blond
          0x4a4a46, // grey
          0x4a1e0c, // ginger
          0x6a6a64, // white
        ],
        // Living complexions gone grey and sick. Aaron: one dark
        // complexion in eight (the rest pale), nearer the region's people.
        skin: [
          0x4e5844, // grey-green
          0x6a6e5c, // pale
          0x646a58, // pale grey-green
          0x6a665a, // ashen
          0x5c5a44, // sallow
          0x58606a, // bluish
          0x6a5e56, // greyish pink
          0x3a3024, // brown
        ],
      },
      // Each variant: its own palettes (replacing the shared ones), the
      // share with long sleeves, the share in plaid flannel; and its kit
      // (a police vest and cap, an army helmet), in fixed colours.
      looks: {
        citizen: { longSleeves: 0.55, plaid: 0.4 }, // Nov 25 (the crowd concept art): a little more flannel, more long sleeves
        // Nov 25 (Aaron's concept art, zombies 2 and 3): a sheriff's deputy: a khaki-grey uniform shirt with its two
        // pockets and a gold star, a dark belt, navy or olive trousers; no vest or cap now (was navy, a vest, a cap).
        police: { shirt: [0x4c4a3a, 0x545240], trousers: [0x161a26, 0x262c1e], longSleeves: 1, plaid: 0, pockets: true, belt: 0x161210, badge: 0xa88a2a },
        // Session 13: camouflage, webbing, and a bare-headed block for when its helmet's gone.
        army: { shirt: [0x34402a, 0x3a4430], trousers: [0x2e3824, 0x343c28], longSleeves: 1, plaid: 0, camo: 1, webbing: 0x22241a, bare: true, hat: 'helmet', hatColor: 0x2a3222 },
        // Session 28: a dead logger (the sawmill's crew): the citizens' shapes (short hair, balding or a
        // cap), always long sleeves, nearly always plaid flannel, work trousers.
        logger: { as: 'citizen', hairs: ['short', 'balding', 'trucker'], shirt: [0x4a1a16, 0x26321e, 0x4a3a14, 0x3e2c18, 0x34141c], trousers: [0x1c2638, 0x2e2418, 0x12161e, 0x4a4230], longSleeves: 1, plaid: 0.85 },
        // Session 29: a dead moonshiner (the Rigsbys of the holler): the citizens' shapes, faded work
        // shirts under denim overalls (the vest block, in the trousers' denim, is the bib).
        moonshiner: { as: 'citizen', hairs: ['long', 'balding', 'trucker', 'short'], shirt: [0x4a4234, 0x3a3e40, 0x5a4a34, 0x3a2a22], trousers: [0x24303e], vest: 0x24303e, longSleeves: 0.6, plaid: 0.25 },
        // Session 30: a dead miner (the mineshaft's last shift): the army's shapes (the helmet's his hard
        // hat; bare-headed once it's knocked off), work clothes black with coal, no camouflage.
        miner: { as: 'army', shirt: [0x2a2622, 0x34302a, 0x2e2a30, 0x3a3226], trousers: [0x1e1c1a, 0x26221e, 0x22262c], longSleeves: 1, plaid: 0, camo: 0 },
        // Session 13: a dead Man in Black. The shirt is its white shirt (so
        // the blood shows), under a torn black suit (jacket: open down the
        // front, a rip across the back), a black tie, the body armour's
        // plate in the jacket's gap, sunglasses. Neat dark or grey hair.
        mib: {
          shirt: [0x66665e, 0x605c54],
          trousers: [0x0e0e12, 0x121216],
          hair: [0x0e0c0a, 0x1e140c, 0x2e1e12, 0x4a4a46],
          longSleeves: 1,
          plaid: 0,
          jacket: 0x111115,
          tie: 0x060608,
          plate: 0x24262a,
          shades: 0x040405,
        },
        // Session 13: Earl Pruitt, the gas station's owner, dead at his
        // storm shelter's hatch with the safe's combination on him. Sixties:
        // a faded red trucker cap (his 'hair'), grey stubble and sideburns,
        // a tan work shirt with chest pockets, a belt, jeans. One look,
        // whatever the seed (one colour per part).
        // Round 2: the Screamer: its own figure (zombieSprite.js: kit.screamer): tall and wasted (its own
        // build), bone-grey skin, white hair to its waist, the rags of a long black gown, arms to its knees
        // ending in claws, pits for eyes (pit) and a jaw that drops to its chest when it screams.
        // Nov 25 (Aaron's concept art): the snake-woman: green-grey scales (her skin, her bare forearms), a cobra's hood
        // (the 'hood' hairstyle: hair is its colour), a dark fitted top, olive cargo trousers (was grey, black, long hair).
        screamer: { screamer: true, pit: 0x060405, shirt: [0x1a1c1a, 0x20221e], trousers: [0x2a2c22, 0x26281e], hair: [0x3a4434, 0x34402e], skin: [0x4e5a46, 0x56604c], longSleeves: 0, plaid: 0, build: { width: [0.82, 0.88], height: [1.24, 1.3] } },
        // Dec 22: the riot dead: black-blue fatigues and hard black pads, a helmet with its visor down (the shield
        // is its own thing: render/SiegeDeadRenderer.js).
        riot: { shirt: [0x1e242c, 0x222830], trousers: [0x181c24, 0x1c2028], longSleeves: 1, plaid: 0, webbing: 0x14161a, bare: true, hat: 'helmet', hatColor: 0x20262e, visor: 0x0c1014, eyes: 0x5c5e4a, pads: 0x15181c, build: { width: [1.04, 1.12], height: [1, 1.04] } },
        // Dec 22: the thrower: a thin thing in a hooded robe (robe: its cord), green eyes under the hood.
        thrower: { robe: 0x4a3a20, eyes: 0x7ad838, shirt: [0x2a2620, 0x262a22], trousers: [0x14120e], skin: [0x4e5844, 0x58606a], longSleeves: 0, plaid: 0, build: { width: [0.9, 0.94], height: [1.12, 1.16] } },
        earl: {
          shirt: [0x3e3220],
          trousers: [0x1c2638],
          hair: [0x7a2216], // his trucker cap (Dec 1: a clearer red, was 0x4a1a14: it went black in the shade, and Ellen knows him by it)
          skin: [0x6a665a],
          longSleeves: 1,
          plaid: 0,
          stubble: 0x3e3e3a, // grey, but darker than his skin so it reads
          pockets: true,
          belt: 0x24180e,
        },
      },
      plaid: { every: 6, line: 2, dark: 0.55 }, // atlas pixels between the lines, their width, how dark they are
      camo: { cell: 7, dark: 0.5, light: 1.5 }, // atlas pixels per blotch; the dark (brown) and light (khaki) tones
      // Each zombie's build: a little wider or narrower, taller or shorter
      // (the sprite only: its hit box stays the same).
      build: { width: [0.9, 1.12], height: [0.96, 1.04] },
    },
    alphaTest: 0.5,
    normalUpBias: 0.4,
    albedoScale: 0.5, // (Dec 22: 0.45 before the redraw: they're shaded now, not flat white) sprites face the torch head-on, so they need darker colours than the art suggests
    hitFlashColor: 0x8a1010,
    // M5: a zombie standing in a station floodlight's pool is lit up
    // (the floodlights are fake lights, so the sprite brightens itself).
    floodlit: { color: 0xfff0c8, strength: 2.2 },
    witchLit: { color: 0x8cff4a, strength: 5 }, // Dec 22: lit by the green fire in its own hands (the thrower)
  },

  // Mutant zombie (DESIGN.md "Mutants"): a placeholder 3D giant (boxes;
  // the real model is the art pass). Level 3+, rolled per single spawn.
  mutant: {
    poolSize: 4, // at most this many at once (also its render pool)
    health: 480, // Nov 16 rebalance: -20% (600 before). Nov 16 (Aaron: "double the health of mutants"; it was 300): about 10x a citizen, before the level's multiplier
    radius: 0.6,
    hitRadius: 0.55,
    height: 2.5,
    headBottom: 2.02,
    headRadius: 0.26,
    // Dec 23: it stoops, so its head's out in front of its shoulders, and lower (combat/hitscan.js): metres ahead of its
    // middle, from its chin to its crown; and where the hump of its back tops out.
    headAt: { ahead: 0.6, bottom: 1.7, top: 2.32, hump: 2.14 },
    speedMin: 0.36, // fixed range (multiples of the player's sprint), whatever the level
    speedMax: 0.48,
    attackReach: 1.9,
    attackWindup: 0.4, // Aaron (Nov 14): "say it takes him 2 seconds to bring his fist down, make it 0.4" (it was 0.9)
    attackRecover: 0.8, // Nov 16 (Aaron: it attacks more often): 1.3 before
    attackDamage: 24, // Nov 16 rebalance: -20% (30 before); its moves scale by this over moves.baseDamage
    turnRate: 4.5, // Nov 16 (more aggressive targeting): 3 before
    staggerScale: 0.25, // shrugs off most of a hit's stun
    knockbackScale: 0.2,
    // Aaron (M4 test): vary its pace. When it becomes aware of you it charges
    // three sprinting steps at you, then two more every 3 s while chasing.
    charge: {
      speed: 7, // m/s while charging (your sprint is 7.2)
      stepLength: 1.3, // metres per sprinting step
      firstSteps: 3,
      steps: 2,
      interval: 2, // seconds between bursts while it chases you (Nov 16: 3 before)
      lean: 0.3, // radians: head down while charging
    },
    // Nov 16 (Aaron: "give the mutant a more varied attack pool ... attacks more often and will chain attacks
    // ... an increased leap distance ... the player should not be able to easily sidestep ... if you stand
    // still for a few seconds, you'll likely suffer a penalty"): its moves (ai/mutantMoves.js). Within
    // closeReach it picks a close blow by weight; at leap range it may leap (chance every `think` seconds),
    // and always does if Tom's barely moved (under stillSpeed m/s) for stillSeconds. It aims where he'll be
    // (his velocity x lead), turning at turnRate until lockBefore seconds before the blow. After a blow, a
    // `chain` chance of another after chainGap, up to chainMax in a row. damage: at level 1 (it scales as the
    // swipe's does); push: m/s Tom's thrown at (Player.push); hop: m/s up; lunge: m/s it steps in through a
    // close blow's wind-up when he's out of its reach.
    moves: {
      baseDamage: 30,
      closeReach: 2.7,
      lead: 0.75,
      lockBefore: 0.12,
      turnRate: 7,
      chain: 0.45,
      chainMax: 3,
      chainGap: 0.22,
      recover: 0.8,
      think: 0.6,
      stillSeconds: 2,
      stillSpeed: 0.8,
      slam: { weight: 4, windup: 0.5, lunge: 4.5, reach: 2.7, arc: 70, damage: 28, push: 4, hop: 2, shake: 2.4, follow: 0.18, recover: 0.8, shock: { radius: 2.2, damage: 12, push: 4 } },
      backhand: { weight: 3.5, windup: 0.45, lunge: 5, reach: 2.6, arc: 150, damage: 18, push: 10, hop: 3.2, shake: 2.2, follow: 0.2, recover: 0.7 },
      spin: { weight: 3, windup: 0.6, seconds: 1.3, turns: 2, travel: 4.5, reach: 2.5, hits: 2, damage: 14, push: 6, hop: 2, shake: 2, dizzy: 1.3, recover: 0.5 },
      stuckSeconds: 0.8, // walking at him and getting no closer (in the way of something) this long: it leaps
      // Dec 23: its prickles, thrown (ai/prickles.js). From min to max metres; a chance every `think` seconds, once they've
      // grown (regrow seconds). lead 0: at where he is. count in the fan, apart (degrees) each from the next; never fewer
      // than `fewest`, one less for every lostPer shot off it. speed m/s, slow enough to see and step out of.
      throw: { min: 5.5, max: 17, chance: 0.55, windup: 0.95, lead: 0, follow: 0.3, recover: 1.0, regrow: 11, count: 7, fewest: 3, lostPer: 6, apartDegrees: 4.6, speed: 16, gravity: 4, radius: 0.36, damage: 11, baseDamage: 24, airSeconds: 3 },
      leap: { min: 4.5, max: 14, short: 1.6, chance: 0.35, cooldown: 3.5, windup: 0.55, airSeconds: 0.7, height: 2.6, radius: 3.2, damage: 26, push: 8, hop: 4, shake: 3, recover: 1.0 },
    },
    // Dec 23 (Aaron's son calls it "the prickle zombie"; "lean into the prickle side of things"; docs/PRICKLE_PLAN.md):
    // its prickles (ai/prickles.js, combat/FlyingPrickles.js, render/prickles.js).
    prickles: {
      // Where it's shot they snap off: one for every damagePer, up to most. (moves.throw.lostPer of those is one fewer thrown.)
      snap: { damagePer: 22, most: 40 },
      // Hit it by hand from the front and they prick him: no oftener than every gap seconds.
      touch: { damage: 4, gap: 0.4, shake: 0.5 },
      pool: 90, // most off it at once: flying, stuck in things, lying about
      stuckSeconds: 16,
      chipSeconds: 7,
      look: {
        colour: 0xb9a57c, root: 0x4a2418, // ivory, raw at the root (x albedo)
        albedo: 0.8,
        lie: 0.5, // how far they lie back along it when it's calm (0: stood out)
        long: 1.35, thick: 1.25, // how much bigger than the picture's (they've to be seen across a clearing)
        stand: 1.8, // how much longer they look stood right up
        rattle: 0.16, // radians they shake by, rattling
        calm: 0.1, chasing: 0.45, fighting: 0.7, // how far they stand (0..1): idle, after him, mid-blow (throwing: 1)
        stub: 0.2, // what's left of one that's snapped off
      },
    },
    // Aaron (M4 test, "a bit of a bullet sponge"): health stays, but aim pays.
    headshotMultiplier: 4, // its own (other zombies use weapons.headshotMultiplier)
    // A glowing red spot on its back. A sphere that stands out from the body,
    // so only shots from behind reach it; a shovel swing from behind lands on it too.
    weakSpot: {
      multiplier: 8,
      back: 0.42, // metres behind its centre
      height: 1.98, // above its feet (Dec 23: 1.85 before it stooped)
      radius: 0.24, // hit sphere (a little bigger than the drawn spot)
      meleeBehindDegrees: 50, // a swing from within this much of straight behind
      color: 0xff2412,
      pulseSpeed: 1.4, // throbs, cycles per second
      pulseMin: 0.55, // brightness at the bottom of a throb
    },
    // Session 13: the real model (render/mutantModel.js; MutantRenderer
    // poses it). Dark albedos, as the zombies' (the torch blows out light ones).
    look: {
      modelHeight: 2.46, // the model as built (stretched to height)
      albedo: 0.34, // the old model's colours x this (as config.zombies.albedoScale: the torch blows out anything light)
      sculpted: [0.46, 0.5, 0.47], // Dec 23: the sculpted one's (its torchlight's held down: render/torchSoft.js)
      stoop: 0.24, // radians it leans over, standing and walking (the old one stands straight)
      eyesLit: 0xb8b4a0, // its eyes: blank, pale, lit from inside
      skin: 0x4c5442, // Nov 26 (the art again): grey-green, a shade darker so the torch doesn't blow it out white (Nov 25: 0x646a58; before: 0x4a5040)
      skinDark: 0x30362a,
      raw: 0x561a16, // raw patches and tumours (redder, wetter: the concept art)
      sac: 0x5a1410, // the weak spot's sac (it glows weakSpot.color)
      mouth: 0x140606,
      eyes: 0x9a9470,
      eyesGlow: 0x2a2818, // a faint glow, so they catch the eye in the dark
      bone: 0x7a7260, // spurs and claws
      jeans: 0x1e2534, // its torn jeans (Nov 26: a little less blue, faded)
      shirt: 0x2c2a24, // the strip of shirt left on it (Nov 26: darker, or it reads as bare skin by torch)
      belt: 0x1a1410, // Round 2: his belt and his boot's sole
      buckle: 0x6a644e,
      boot: 0x241a12, // the one work boot left on it
      growth: 0x463e32, // Nov 26 (the art): the club side's tumorous growth, grey-brown
      eyeball: 0x6e6a56, // the blind eye in it
      hitFlash: [2.2, 0.6, 0.6], // its colour while flashing
      poseRate: 14, // how fast it blends into a new pose (per second)
      slamSeconds: 0.12, // the club coming down once the swipe lands
      lyingDepth: 1.2, // metres a corpse sinks
      wakeSeconds: 2.2, // the authored mutant unfolding to its full height (state 'wake')
      twitchesPerSecond: 1.3, // dormant: how often it might twitch
    },
  },

  // Sigils (DESIGN.md "Sigils"): each raises zombies round itself at night,
  // up to its own cap. At most five at once; the zombie level is the count.
  // Dec 26 (Aaron: when the witch plants a sigil, "instead of zombies that come up, it's worms in people's clothing"; a prototype,
  // docs/WORM_PEOPLE_PLAN.md): render/WormRenderer.js, wormBody.js, ai/ZombieDirector.js wormify.
  wormPeople: {
    share: 1, // of the ordinary dead her sigils raise (never Night 1's own, nor a mutant): 0.5 would be half and half
    drawn: 14, // most of them (and clothes left lying) drawn at once, the nearest; any more look like the ordinary dead till they're nearer
    piles: 8, // heaps of worms on the go at once
    pileLift: 0.05, // metres they lie above the ground (the road's surface is this far over it: under that they couldn't be seen)
    height: 1.76, // metres, stood up, without the hat
    farMetres: 15, // further off than this their worms are made more roughly
    dropSeconds: 1.7, // the whole of it coming down once it's killed: it stops holding, sags, and pours (Dec 27, Aaron: "it doesn't explode. It just collapses")
    cloth: [0xd2d2d2, 0xc8c8c8, 0xe6e6e6], // how much of its painted colour each lot of clothes keeps (the coat, the suit, the shirt)
    pale: 0xb48c7c, // a worm, from the palest
    deep: 0x74463c, // to the darkest
    bits: { color: 0x9c6f62, hit: 7, head: 13, fall: 5, speed: 2.4 }, // what flies off one instead of blood
  },
  sigils: {
    cap: 5,
    perSigilCap: 6, // living zombies one sigil has raised before it waits (M6: wanderers only; marchers have left)
    // M6: night marches. A raising is either a single wanderer or a whole
    // marching group that climbs out together and sets off for the station
    // along the pathways (a horde always marches). The odds are set so
    // about marchShare of the zombies raised march (Aaron: two thirds).
    marchShare: 0.67,
    marchGroupSize: [4, 5, 6, 8, 10], // by level (1-5)
    nightQuota: [12, 14, 16, 18, 20], // most zombies one sigil raises a night, by level (1-5)
    spawnInterval: [18, 36], // seconds between raisings at night
    groundSpawnMultiplier: 0.6, // sigil grounds raise faster: interval x this
    firstSpawnDelay: [2, 12], // seconds after nightfall (or planting at night)
    spawnRadius: [3, 9], // metres from the sigil
    spawnPhases: ['night'],
    look: {
      earthRadius: 1.9, // the patch of disturbed earth
      glyphRadius: 1.35,
      earthColor: 0x2a1e14,
      glowColor: 0x8cff6a, // sickly green
      emissiveNight: 1.1, // the glyph's glow by night...
      emissiveDay: 0.18, // ...and by day (still faint; easier to spot at night)
      pulseSpeed: 1.6,
      pulseAmount: 0.3,
      haloSize: 3.2, // soft glow above it, metres
      haloNight: 0.45,
      haloDay: 0.04,
      haloFadeNear: 2, // metres: the halo is gone this close...
      haloFadeFar: 9, // ...and full from here out
      lift: 0.04, // metres above the ground
      textureSize: 256,
    },
  },

  // M6: tonight's danger to the station (base/danger.js), in the same
  // units as security, so margin = security - danger.
  danger: {
    perZombie: 2, // danger per marching zombie that reaches the station
    // How much the level's defenceDamage also weighs on danger (0: not at
    // all). Aaron (M6): a fully built station (about 130-150) held a
    // five-sigil night with a couple of panels down, but the forecast said
    // -139; the level already counts through the bigger quotas, faster
    // marches and the attacks' own damage. 0 puts that night at about +9.
    levelWeight: 0,
    typicalSpeedRoll: 1 / 3, // a typical zombie's place in its level's speed range (rolls skew slow)
    raiseSpread: 0.5, // groups rise through about this much of the night (later ones from far sigils miss dawn)
  },

  // M6: nights (base/NightWatch.js): the dusk forecast, nights resolved
  // while you're away, and the alarm.
  nights: {
    awayRadius: 150, // metres from the station: beyond this you're away and attacks are resolved, not fought
    awayHysteresis: 8,
    breachSeconds: 5, // Dec 22: 'EAST FENCE DOWN' stays up this long, with the way to it
    forecastFromNight: 4, // Nov 15 (Aaron): no forecast panel on nights 1-3 (they're scripted)
    forecastSeconds: 14, // the dusk forecast panel stays this long (the ledger's Forecast tab keeps it)
    forecastHold: { combatRange: 30, maxSeconds: 120 }, // Plan #6: the panel waits while a zombie's after Tom this close, or he's underground; shown by this many seconds into the night at the latest
    alarmFraction: 0.5, // DESIGN.md: the alarm when security falls below this x the security at dusk
    // The margin table (base/nightResolver.js, DESIGN.md).
    resolver: {
      cleanMargin: 20, // +20 or more: clean night
      mayFallMargin: -10, // -1 to -10: may fall; below: likely overrun
      overrunSpan: 20, // the overrun band's chance climbs over this many points below -10
      // Fraction of an attack's full damage that lands, by band ('holds'
      // runs from the first number at margin 0 to the second at +19).
      damage: { clean: 0.05, holds: [0.5, 0.15], mayFall: 0.8, overrun: 1 },
      // Chance the whole night ends in the station falling, across each band.
      fall: { mayFall: [0.1, 0.6], overrun: [0.6, 0.95] },
      healthPerZombie: 120, // (the resolver's full damage per zombie; the away siege uses awayDps instead)
      // Aaron (M6): an attack while you're away lasts the night. The group
      // gathers just outside the fence where it arrived and claws at it
      // until dawn: each zombie does awayDps x the band's damage x the
      // level's defenceDamage per second. A horde of 13 at level 1 takes a
      // 500 panel in about 4-5 night hours ("an evening", Aaron), about 1-2
      // at level 5 with a hopeless margin; one or two barely scratch it.
      // If the margin says it breaks through, the group goes on through the
      // gap to the front door and then the comms room.
      awayDps: 0.45,
      spreadBreak: 1, // at most this x a barrier's health per tick before the rest spills along the fence
      zapsPerZombieSecond: 0.1, // the charged fence zaps each attacker this often (charge used; 0.3 drained a 145 charge, and so the turret, in one horde)
      turretKillRounds: 10, // away, the turret fires at its mode's rate and kills an attacker every this many rounds (Aaron: a built station with the turret on fast survives five sigils with a couple of panels down)
      mutantWeight: 4, // a mutant in an attack counts as this many zombies
      standOff: 5, // metres outside the fence the group gathers
      gatherRadius: 4,
    },
  },

  // M6, Aaron's idea: come back at night to an encounter you've already
  // visited and a few zombies have turned up there (night only, Aaron),
  // so the world doesn't empty out as you clear it (ai/revisits.js).
  revisits: {
    kinds: ['encounter'], // clearing kinds that get them
    triggerDistance: 130, // spawned as you come within this of the clearing (out of sight)...
    rearm: 20, // ...after being at least this much further away
    count: [4, 5],
    spread: 0.7, // spawned within this fraction of the clearing's radius
  },

  // Where the witch plants a sigil (M4's rules, used by her since M7):
  // most go to empty sigil grounds, the rest a little way off a pathway.
  planter: {
    groundChance: 0.6, // DESIGN.md "most plantings (e.g. 60%) go to empty sigil grounds"
    groundOffset: 3, // metres from a sigil ground's centre (clear of the signpost)
    pathOffset: [6, 16], // otherwise: this far off a pathway, into the forest
    homeMinDistance: 160, // never near the station
    minGap: 70, // metres between sigils
    playerMinDistance: 50, // not planted in front of you
    keepOut: 6, // metres outside encounter clearings, home and the hut
    tries: 60,
  },

  // The witch (M7, DESIGN.md "The witch"). Every number is a first pass
  // for Aaron's play-tests.
  witch: {
    clusterPlantMargin: 12, // M9.1: before the crossing she plants at least this far north of the cordon (inside the cluster)
    // Planting (Aaron, M7): she hides in her hut by day and sets out at
    // dusk. Night 1 is safe; from night 2 she plants one sigil a night,
    // and from night 3 sometimes a second if the night allows.
    firstNight: 2,
    secondFromNight: 3,
    secondChance: 0.4,
    plantSeconds: 45, // Aaron (M7 step 1): 2 minutes was too long; DESIGN.md said 2-3
    lateCutoff: 0.8, // she doesn't start out for another sigil past this share of the night
    // Movement: a loping run on the pathways (the player sprints at 7.2 m/s).
    roamSpeed: 6.05, // metres per second while travelling, near the player (Aaron: 10% faster than 5.5, he could keep pace)
    abstractScale: 3, // out of sight (beyond the zombies' nearby radius) she travels this much faster
    turnRate: 8, // radians per second
    radius: 0.3, // body collision
    reach: 1.2, // metres from a waypoint before she heads for the next
    unstickSeconds: 0.6, // barely moving this long: she sidesteps
    unstickDistance: 3, // metres to the side
    soundEvery: 3.5, // seconds between her ritual songs
    songRange: 70, // metres her singing carries

    // Fighting her (step 2). Aaron: "make her good and strong": about 3-4
    // good ambushes to kill her, if she isn't given time to heal.
    health: 1000, // Aaron (Session 9): doubled from 500. A rifle body shot is 25 (2.5%), a headshot 50
    headshotMultiplier: 2, // her own (zombies take x3)
    // Her hit shape: standing, and crouched in the ritual.
    hitShape: { radius: 0.3, height: 2.15, headBottom: 1.85, headRadius: 0.14 },
    crouchedShape: { radius: 0.5, height: 1.05, headBottom: 0.75, headRadius: 0.16 },
    // Noticing you: the shared detection model with her own eyes.
    notice: 1.3, // x the zombies' sight and hearing distances
    ritualNotice: 0.35, // in the ritual's trance she only notices you this close (x her sight)
    ritualHearing: 30, // metres: a gunshot this close breaks the trance (any shot she hears out of it)
    // Fight or flee (DESIGN.md): health share plus a bonus near her hut.
    fleeBelow: 0.6, // below this score she flees, at or above it she attacks
    hutBonus: 0.5, // added at the hut, fading to nothing hutRadius away
    hutRadius: 250,
    rethinkSeconds: 1, // how often she reconsiders mid-fight
    loseSeconds: 6, // out of sight this long: she gives up the fight or the chase
    // Session 14 (Aaron: she was relentless; in the early game you must be
    // able to run from her): she gives up a fight once you're `leash`
    // metres from where it started (leashEarly until Tom crosses the
    // cordon, leashLate after; never in the final battle), then leaves you
    // be for calmSeconds unless you hit her.
    pursuit: { leashEarly: 50, leashLate: 140, calmSeconds: 40 },
    // Aaron (Session 9): her fight has three modes.
    //  - Retreat: she backs off, weaving, until she's standoff metres away
    //    (or maxSeconds have passed: a tree can stop her). In the final
    //    battle she keeps arenaMargin metres inside the witchfire ring.
    //  - Hex: she holds about standoff away, weaving, and throws a fast hex
    //    every few seconds. Come within tooClose and she retreats again.
    //  - Rush: any hit but the shotgun's (rifle or pistol, body or head)
    //    sends her in to swipe, again and again; she keeps on you, so the
    //    swipes all but can't be dodged. Any shotgun hit drives her back at
    //    once (retreat), or backOffDamage from anything else.
    // She summons the dead whenever it's ready, and drops traps as she retreats.
    attack: {
      retreat: { speed: 8, standoff: 20, tooClose: 10, maxSeconds: 5, weave: 2.2, weavePeriod: 1.6, arenaMargin: 4 }, // Aaron: 30 m was too far (and caught her in the trees round the arena)
      hold: { speed: 4, band: 3 }, // hex mode: m/s, and how far off standoff she lets you push before correcting
      hex: { every: 6, castTime: 0.45, damage: 20, speed: 25, radius: 0.45, life: 4, minRange: 4, maxRange: 45, height: 1.5 }, // Aaron: 2.5x faster (was 10 m/s), every 6 s (was 2.6)
      rush: { speed: 11, backOffDamage: 100, maxSeconds: 12 }, // you sprint at 7.2; 100 is 2 rifle headshots or 4 body shots
      swipe: { reach: 2.3, damage: 30, windup: 0.4, recover: 0.9, track: 1 }, // track: metres past her reach a swipe still lands (she follows you through it)
      summon: { count: [3, 4], cooldown: 60, ring: [3, 6], castTime: 1.2 },
    },
    flee: { speed: 8, weave: 2.2, weavePeriod: 1.6 }, // m/s (you sprint at 7.2), weaving side to side
    wounds: {
      recoverPerDay: 0.35, // share of her health back each day in the hut (about 2.5 days to heal)
      oneSigilBelow: 0.6, // wounded: at most one sigil a night
      stayHomeBelow: 0.3, // badly wounded: she stays in to heal
      homeAfterFleeBelow: 0.4, // after fleeing, she goes home rather than back to planting
    },
    // Traps (step 3; DESIGN.md "Traps").
    traps: {
      // Around the hut approach, laid at the start of the run.
      hut: { count: 16, radius: 320, falloff: 2.2, sampleEvery: 8, minGap: 14, sideJitter: 1.4, mix: { snare: 0.45, totem: 0.25, charm: 0.3 } },
      // Dropped behind her as she flees.
      dropEvery: 3.5, // seconds
      dropMix: { snare: 0.5, totem: 0.2, charm: 0.3 },
      dropSlow: 0.6, // her speed while dropping one...
      dropSlowSeconds: 0.5, // ...for this long
      maxDropped: 20, // the oldest dropped trap goes past this
      targetRange: 60, // metres: totems and charms nearer than this can be shot
      snare: { radius: 0.75, damage: 5, pull: 2, minPush: 0.35, creakEvery: 0.7, decay: 0.15 }, // pull: seconds of pushing the stick to tear free (Dec 22, the text audit: it was mashing A, which had to be said); minPush: how far over it has to be
      totem: { zone: 3.5, damagePerSecond: 8, tick: 4 },
      charm: { trip: 1.6, alert: 80, witchHears: 250 }, // metres: zombies this close come; the witch hears it this far
      shapes: { totem: { radius: 0.3, height: 0.6 }, charm: { radius: 0.25, height: 1.5 } }, // hit shapes
      look: { rope: 0x3a2c1c, wood: 0x2e241a, bone: 0x9a9480, glow: 0xb8ff5a, ringOpacity: 0.22, totemHeight: 0.6 }, // Aaron (Session 9): the totem low to the ground (was 1.4 m)
    },
    flinchSeconds: 0.25,
    bossBarSeconds: 8, // her health bar shows this long after she's hit or while she fights
    deathSeconds: 2.5, // she's drawn this long after the killing blow (writhing, then bursting apart: look.burstAt)
    // Placeholder look (Aaron agreed; she gets more detail in the art pass).
    // Aaron (step 1 test): a thin shadow creature, not a solid object. She
    // is unlit near-black (the torch can't light her or glint off her);
    // only her silhouette and her eyes read.
    look: {
      height: 2.3, // metres
      shadow: 0x030304, // her whole body, unlit
      bone: 0x443e30, // Round 2: what's bone and twig on her (the charms at her waist, the spines down her back): unlit too, just off her black
      eyes: 0xff3424, // unlit and bright, so the bloom picks them out (Nov 25, Aaron's concept art: red; was green)
      // Dec 26 (docs/WITCH_PLAN.md, his pick): still a black shadow, but her outline catches what light there is (render/witchBody.js).
      edge: {
        color: 0x9aa4ae, // the wood, where it's lit
        thin: 3.2, // higher: a thinner line
        lamps: 2.0, // how much of a lamp or a fire it takes
        sky: 7.0, // how much of the sky's
        cap: 0.22, // its brightest, whatever's on her: never a glare
        far: [14, 30], // metres: it starts to fade; past this she's only a shape and two eyes
        eyesOnFace: 0.3, // how much of her eyes' red falls on her own face
      },
      eyeSize: [0.0155, 0.011, 0.009], // half its width, height and depth (metres), in her sockets
      crown: { spread: 0.6 }, // radians its outer branches lean out as it opens: just before a hex or a swipe, and as she calls the dead
      // Her strips and roots (render/witchStrips.js).
      strips: {
        fleeSpeed: 7, // metres a second they're blown at as she flies on the spot (a cutscene, the viewer)
        drift: 0.6, // and as she glides, as a share of her full speed
        wind: 5, // how hard
      },
      thinness: 0.72, // width and depth scale of her body (Aaron: thinner)
      // Nov 25 (Aaron's concept art: dead branches and roots, red eyes, no hood). Nov 26 (the art again: twisted,
      // thorny wood, no cloak): rebuilt in vines (render/WitchRenderer.js). The crown's branches, their length range
      // (metres) and how many times they fork; her fingers' length (x a hand's); thorny twigs off each forearm.
      tree: { crownSticks: 16, crownLength: [0.45, 0.95], crownForks: 2, fingers: 1.6, armTwigs: 4 },
      // Session 13: her rags; Nov 26: her vines and tendrils (render/WitchRenderer.js). Metres and seconds.
      rags: {
        vines: 7, // the vines twisting down from her waist into root-tendrils
        tendrils: 14, // thinner tendrils from them, longer behind
        train: 5, // tendrils trailing on the ground behind her
        streamers: 4, // ragged strands streaming from each forearm
        hangingTwigs: 5, // thorny twigs hanging at the sides of her head
        thorns: 4, // thorns on each of her waist's vines (her other vines have fewer; 0: none anywhere)
        claw: 0.11, // her claws' length (Nov 25: 0.11, was 0.06)
        sway: 0.05, // the rags' flutter as she floats
        trail: 0.35, // how far they stream behind her at full speed
        rate: 2.2, // flutter speed
        agitated: 2.4, // x the flutter while she contorts, fights, rises or dies
      },
      // Aaron (Session 10): upright while she travels. Bent over read as an
      // old woman, not a scary entity. She glides tall, head level, arms
      // hanging straight and limp at her sides.
      // Aaron (Session 13): never bent forward at the waist, anywhere.
      armsBack: 0.08, // radians her arms hang back from straight down (was 0.45 + 0.35 moving)
      standBack: 0.08, // radians she leans back at the waist facing you (was 0.18 forward)
      lunge: 0.4, // radians the whole of her tilts into a swipe (a lunge, not a bow)
      // Fleeing (Aaron, Session 13): she lifts and flies off head first, her
      // back arched backwards, arms and rags streaming behind.
      flee: {
        lift: 0.45, // metres higher off the ground
        pitch: 0.95, // radians the whole of her tilts into the flight (about the waist; Dec 26, his art: stretched out. Was 0.45)
        arch: 0.4, // radians her back arches backwards
        headBack: -0.1, // radians her head tips back further
        armsBack: 0.75, // radians her trailing arm streams back
        armAhead: 1.9, // radians the other reaches ahead of her (Dec 26)
        trail: 0.25, // radians more her legs (the stand-in's cloak) stream behind
      },
      // Aaron (step 1 test): she glides, no steps or arm swing (too human).
      glide: {
        hover: 0.12, // metres her hem floats off the ground
        float: 0.05, // metres of slow rise and fall
        floatSpeed: 1.6, // radians per second
        trail: 0.22, // radians her cloak tilts back behind her at full speed
        fullSpeed: 6, // m/s that counts as full speed for the trailing
      },
      // The ritual (Aaron: contort, so she reads as something horrible;
      // Session 13: no fold at the waist): sunk low in her cloak, upright
      // and arched back, her head craned down over the spot, arms splayed
      // to the ground, head and arms snapping between wrong angles.
      crouch: 0.42, // her cloak's height while crouched, as a share of standing
      plantArch: 0.3, // radians her back arches backwards
      crane: 0.9, // radians her neck cranes her head forward and down
      snapsPerSecond: 1.6, // how often her head and arms jerk to a new angle
      snapTime: 0.12, // share of each snap spent moving (the rest she holds still)
      ritual: { color: 0x9cff4a, radius: 1.6, opacity: 0.55, pulse: 1.4 }, // the glowing ring round her as she plants
      hex: { color: 0xb8ff5a, core: 0.16, halo: 0.42, haloOpacity: 0.35 }, // her thrown hexes: a glowing core in a faint halo
      // Her death (step 6): writhing in her own witchfire, then bursting apart.
      burstAt: 0.9, // seconds after the killing blow
      burstSeconds: 2.4,
      burstEmber: 0xff8a30,
      burstStick: 0x2a1f15,
      burstBone: 0xb8b098,
    },
  },

  // The witch's hut (M7 step 4): a placeholder crooked shack in the middle
  // of the hut clearing (world/Hut.js, render/HutRenderer.js).
  // Session 13 (#146): the real hut, a taken settler's log cabin (Aaron).
  hut: {
    width: 5, // metres
    depth: 4,
    height: 2.5, // walls
    colliderRadius: 2.9, // one circle round the walls
    wreckRadius: 2.2,
    doorStep: 1.6, // metres out from the front wall where she comes and goes
    lean: 0.06, // metres it leans out of true per metre up
    roofSag: 0.28, // metres the roof's ridge sags in the middle
    rockRange: 11, // metres: the porch's rocking chair rocks by itself when you're this near (Aaron)
    totemRing: 5.5, // metres: the ring of stick totems round the yard
    firePit: [3.1, 4.3], // the fire pit, in the hut's frame (x across, z out of its door)
    fireLight: { color: 0xff7a30, intensity: 30, distance: 16, decay: 1.6 }, // the burning wreck's light
    look: {
      log: 0x3a3026,
      logDark: 0x241c16,
      stone: 0x3a3832,
      floor: 0x1e1812,
      roofBoard: 0x1e1a14,
      shingle: 0x2a241c,
      moss: 0x26301e,
      board: 0x2e261c,
      ash: 0x5e5a54, // the hand-prints and scratches: pale ash (Aaron; dim, or the torch makes them white gloves)
      root: 0x14160f,
      twig: 0x3a2e20,
      twine: 0x4a3e2a,
      bone: 0x8a8470,
      glow: 0x7aff48,
      charred: 0x141210,
      ember: 0xff7a28,
    },
  },

  // Explosives (M7 step 4; DESIGN.md "Explosives"). Debug-given until the
  // mineshaft, outpost and Car Armory (M9-M11).
  explosives: {
    carryMax: 2, // in hand and planted together
    plantSeconds: 1.5, // hold X
    hutPlantRange: 2.5, // metres from the hut's walls to plant on it
    radius: 9, // metres
    damage: 220, // to zombies and the witch at the centre (a mutant has about 360)
    playerDamage: 120, // to you at the centre (armour first)
    edge: 0.25, // share of the damage at the edge of the blast
    knockback: 3,
    shake: 1.4,
    alert: 160, // metres: every zombie this close hears it
    look: { charge: 0x4a5040, led: 0xff2010, blinkPerSecond: 1.5, core: 0xfff0c0, fire: 0xff6a18, fireSeconds: 1.1 },
  },

  // Session 27: dynamite (combat/Dynamite.js; DESIGN.md "Weapons"): the first handheld throwable,
  // old and sweating, from the railway cutting's powder store and the bottom of the mineshaft (Session 31). Scarce
  // (Aaron). With it in hand: press RT to strike a match and light the fuse; hold, and the fuse
  // burns (it's lit the moment you press: cook it to land it short); release to throw. Hold too long
  // and it goes off in your hand (Aaron: "Yes blow up in hand"). Thrown, it arcs, bounces and rolls,
  // and goes off when its fuse runs out; a lit stick lying there goes off at once if it's shot
  // (a hard knock). The arc's drawn while it's lit, so the throw reads.
  dynamite: {
    carryMax: 8,
    fuseSeconds: 3.4, // from the match to the bang
    hurryAt: 1.1, // seconds left: the prompt says throw it, the hiss climbs
    throwSpeed: 15, // m/s
    throwLift: 0.17, // radians above the look direction it leaves the hand
    minHold: 0.12, // a tap still lights it and throws it
    cooldown: 0.65, // seconds before the next stick's in hand after a throw
    gravity: 18, // m/s² (a little heavier than the world's, so the arc's short and readable)
    restitution: 0.32, // of the speed into the ground kept as bounce
    friction: 0.5, // of the speed along the ground kept on a bounce
    rollDrag: 6, // per second, rolling
    restSpeed: 0.35, // m/s: below this it lies still
    radius: 0.05, // the stick's, for walls and trunks
    hitBox: 0.28, // metres round a lying stick a shot (or a swing) catches it
    arcDots: 70,
    arcStep: 0.025, // seconds of flight between dots
    // The blast: smaller than a military charge, rougher (config.explosives' shape).
    blast: { radius: 6.5, damage: 180, playerDamage: 110, edge: 0.2, knockback: 4.2, shake: 1.2, alert: 130 },
    inHandDamage: 70, // gone off in his hand: it hurts a great deal (armour first), but needn't end the run
    look: { stick: 0x7a2a22, cap: 0x5a4a34, fuse: 0x8a8070, spark: 0xffc070, arc: 0xc08048, ring: 0xc08048 },
  },

  // The final battle (M7 step 5; DESIGN.md "Final battle"): the blood night.
  finalBattle: {
    introSeconds: 3.2, // the intro (controls locked): the cutscene final.intro in src/data/cutscenes.json (M8)
    riseSeconds: 2.6, // her climbing out of the wreck
    bloodRampSeconds: 3, // the sky bleeding red
    drainSeconds: 4, // ...and draining away after she dies
    sky: { skyTop: 0x1a0204, horizon: 0x5a0906, ambient: 0x4a1410, light: 0xff4020 },
    // The witchfire ring sealing the hut clearing.
    ringScale: 1.15, // x the clearing's radius
    ringMin: 22, // metres at least
    ringMargin: 1.2, // how close to the flames you can get
    flames: 64,
    fireColor: 0x4ab018, // witchfire: her sickly green (additive, so dim: up close it blooms)
    fireOpacity: 0.45,
    fireHeight: 2.8,
    fireWidth: 0.6,
    // Embers rising, ash falling, round the camera.
    embers: 260,
    ash: 160,
    emberColor: 0xff7a28,
    ashColor: 0x8a8070,
    emberSize: 0.12,
    ashSize: 0.09,
    emberRise: 1.4,
    ashFall: 0.6,
    particleBox: 40, // metres: the box round the camera they fill
    // Her attacks: the usual ones (config.witch.attack) with these on top.
    attack: {
      hex: { every: 4.5 }, // a little more often than on the pathways (6 s)
      swipe: { damage: 40, windup: 0.3, recover: 0.7 },
      rush: { speed: 12 },
      summon: { count: [3, 5], cooldown: 25 },
    },
    // Snares and totems spammed round you.
    trapEvery: 6, // seconds
    trapsEach: 2,
    trapRing: [4, 9], // metres from you
    snareShare: 0.55,
  },

  // The end of a run (M7 step 6; ui/RunEndScreen.js). M8: the ending and defeat are cutscenes (data/cutscenes.json).
  ending: {
    victoryDelay: 4, // seconds after she dies before the ending cutscene (she bursts, the red drains, the dead fall)
    summaryInputDelay: 0.6, // seconds before A / Enter on the run summary starts a new run (M8: the ending is a cutscene)
    partOneInputDelay: 4.6, // the same for END OF PART ONE, which comes up a line at a time (style.css .run-end.partOne)
    noReturnDelay: 5, // seconds from the radio call (both charges on the hut; Aaron, #130) to the point-of-no-return pop-up
  },

  // Sigil grounds' placeholder marker: a ring of dark stakes (the real
  // set dressing is for an encounter session).
  sigilGroundMarker: {
    stakes: 9,
    ringRadius: 7,
    width: 0.12,
    heightMin: 0.6,
    heightMax: 1.3,
    color: 0x2a221c,
    tilt: 0.25, // radians, leaning at random
  },

  // Digging a sigil up with the shovel (DESIGN.md "The shovel and digging").
  digging: {
    seconds: 2, // Session 18 (Aaron): 4 felt long with the dead still rising round him
    releaseDrain: 2, // let go and the bar empties this many times faster than it fills (Aaron, M5)
    range: 2.2, // metres from the sigil's centre
    scrapeInterval: 0.55, // seconds between shovel sounds
  },

  // The ranger station (M5, DESIGN.md "The ranger station"). Every number
  // is a placeholder for Aaron's play-test. Angles round the fence are
  // measured from south (0) toward east (+), round the fence's centre.
  // Abandoned vehicles (M5 part 2, DESIGN.md "Vehicles and batteries").
  // Types, looks, loot and where each type turns up are content, in
  // data/vehicles.json; the numbers are here.
  vehicles: {
    placement: {
      pathSpacing: 175, // metres along a pathway between verge cars (about 45 on a map in all, 35-60 by seed; Aaron: yes). Session 21: 85 -> 175, as the 30-clearing map has half as much pathway again and more clearing cars
      pathJitter: 0.35, // each gap varies by up to this fraction
      pathChance: 0.85, // each spot along a pathway gets a car with this chance
      vergeOffset: 2.7, // metres from a pathway's centre line to a verge car's centre
      ditchChance: 0.2, // some are nosed off the road at an angle
      ditchAngle: 0.55, // radians
      clearingGap: 6, // metres beyond a clearing's edge before verge cars start
      clearingInner: 0.3, // clearing cars stand between these fractions of its radius
      clearingOuter: 0.8,
      rowSpacing: 6.5, // metres between cars in a roadblock row
      minGap: 2.2, // metres of clear ground between any two vehicles
      openNeeded: 0.3, // every corner and spot must be at least this open (trees grow below 0.05, rocks below 0.2)
      maxSlope: 0.22, // rise over run along or across the vehicle
      cliffMargin: 6, // metres from the cliff's walkable line
      avoidRadius: 8, // metres beyond the station's fence kept clear
      signClearance: 3, // metres from a clearing's signpost
      roadKeep: 0.3, // Session 25 (Aaron: the witch snagged on a truck on the road): no corner within half the road's width plus this of the road or the road north
      centreClearance: 2.5, // metres (plus half its length) from a clearing's centre (pathways meet there)
      tries: 12, // attempts to fit each clearing car
      maxVehicles: 55,
    },
    batteryChance: 0.6, // Aaron: about 60%; the rest are dead or long gone
    alarmChance: 0.25, // of those with a battery: opening a door or the boot sets the alarm off
    hold: { search: 1.25, bonnet: 0.75, battery: 1.5 }, // seconds (Aaron, Session 14: twice as quick as M5's 2.5 / 1.5 / 3)
    // Session 14 (Aaron): cars blow up. Every round that stops on one (and
    // a flare, and a blast) damages it. Badly hurt it smokes; past fireAt
    // it's on fire and burns down the rest itself; at `health` it explodes
    // (a blast like a charge's, a little smaller), leaving a burnt-out
    // wreck, its loot and battery gone. A blast sets the cars round it off
    // in turn, a beat apart.
    damage: {
      health: 300, // Aaron: about 300 damage and it goes
      smokeAt: 0.4, // share of health: smoking from here
      fireAt: 0.8, // ...on fire from here
      burnPerSecond: 12, // on fire, it burns down the rest by itself (about 5 s)
      blast: { radius: 8, damage: 200, playerDamage: 90, edge: 0.25, knockback: 3, shake: 1.2, alert: 140 },
      vehicleDamage: 260, // to other cars at the blast's centre (falling off like the blast)
      chainFuse: [0.4, 1.2], // seconds before a car a blast pushed past `health` goes up
      mutantFuse: 0.25, // Nov 16: seconds before a car a mutant's blow, charge or landing hit goes up (Vehicles.onMutantImpact)
      wreckBurnSeconds: 30, // the wreck burns on this long
      burnt: 0x1a1714, // the burnt-out paint
      fx: { pool: 160, flame: 0xff7a24, smoke: 0x24211e, flamesPerSecond: 26, smokePerSecond: 9 },
    },
    interactRange: 1.6, // metres from a spot (driver's door, boot, bonnet)
    spotOut: 0.75, // metres outside the body where each spot stands (closer, a lifted bonnet filled the screen)
    batteryNoise: 22, // metres: pulling a battery is noisy (Aaron: just a noise)
    alarm: {
      seconds: 60, // it rings until the battery is pulled or it runs flat
      noise: 65, // metres: zombies hear it and come
      alertEvery: 2, // seconds between alerts
      beepEvery: 0.55, // seconds between wails
      flashEvery: 0.4, // seconds per lamp flash
    },
    ajar: 0.13, // Dec 22 (the text audit): a door or boot nobody's been through stands this far open (0 to 1)
    lidSeconds: 0.45, // a door, boot or bonnet swings open in this long
    // Dec 27: the cars made ahead of time (render/carModels.js).
    made: {
      near: { shut: 30, open: 60, keep: 4, gone: 140 }, // metres (gone: past the fog, not drawn at all): closer than this it's drawn in full (its hood up or its alarm going: from further); it stays so till `keep` past that
      lift: 1.45, // their pictures are this much brighter in the game (it's dark in there)
      leavings: 0.4, // this share of the family cars and pickups has something left behind in it (ten things, each once)
      dashLight: { colour: 0xff2a18, every: 1.4, on: 0.16 }, // a car whose alarm's still armed: a small red light on its dash, this often (seconds), lit this long
    },
    colliderPiece: 1.2, // metres: each body is split into pieces this long along its length (keeps the collision grid's reach small)
    seenDistance: 40, // metres: a vehicle goes on the map once you've been this close
    map: { show: false, minimapPixels: 7, screenPixels: 9, color: '#8fb8dc', doneColor: '#6e7072' }, // steel blue: tan read as part of the dashed pathways. Session 21 (Aaron: they clutter the map once you've explored): show: false, off both maps
    looks: {
      paintBrightness: 0.7, // every paint is scaled by this: light paint blows out under the torch (as the station's metal did)
      dirtiness: 0.25, // each paint varies by up to this much darker
      flatTyreChance: 0.3, // a flat tyre leaves it leaning
      flatTyreTilt: 0.05, // radians
      wheelSegments: 12, // sides on each round wheel (Aaron: square wheels didn't read as a car)
      hubSize: 0.5, // the hub's diameter as a fraction of the wheel's
      pillarThickness: 0.06, // metres: the windscreen and rear window pillars (Aaron)
      // Session 13: the models' wear (render/VehicleRenderer.js), rolled per
      // vehicle: rust up to this much (skew > 1: most only a little; a
      // type's own `rust` in vehicles.json scales it), grime and dust
      // [min, max], the chance of dried blood, of a cracked window, and
      // the share of those smashed through.
      wear: {
        rust: 0.85,
        rustSkew: 1.2,
        dirt: [0.3, 1],
        bloodChance: 0.15,
        crackChance: 0.3,
        smashedShare: 0.4,
        rustColour: 0x3e2010,
        dirtColour: 0x4a3e2c,
        dustColour: 0x4a4436,
        bloodColour: 0x1a0404,
        crackColour: 0x6a7076,
      },
    },
  },

  station: {
    layout: {
      fenceCentreFromCliff: 16, // metres south of the cliff line (at home's x) to the fence's centre
      fenceRadius: 28, // the fence is an arc of this radius from cliff to cliff
      fenceEndInset: 1.5, // each end runs this far past the walkable line into the cliff's foot
      gateWidth: 4.5, // metres, due south of the fence's centre
      segmentsPerSide: 6, // 12 fence segments (Aaron: "12 sounds about right"), 6 each side of the gate
      panelLength: 2.4, // metres between fence posts (and per collider piece)
      fenceHeight: 2.4,
      colliderThickness: 0.12, // half-thickness of fence, wall and door colliders
      cabin: {
        offsetZ: 2, // cabin centre this far south of the fence's centre
        width: 12, // west to east
        depth: 8, // north to south
        wallHeight: 3,
        roofRise: 1.6,
        frontDoorWidth: 1.4, // south wall, centred
        commsDepth: 3.5, // the comms room is the back (north) strip of the cabin
        commsDoorX: 3.5, // the comms door, east of centre in the partition
        commsDoorWidth: 1.2,
        // Session 28 (DESIGN.md "The ranger station"): the workbench, there from the start: in the main room,
        // against the comms room's wall, west of the way from the front door to the comms door (x: metres
        // east of the cabin's centre; w across, d out from the wall, h tall).
        // Round 2 (Aaron): the workbench moved out to the garage (layout.garage); null here.
        workbench: null,
        // Round 2, step 5 (Aaron: "Ellen at a desk with a string board... Junie at the comms table watching
        // the cameras"): Ellen's board, on the comms room's wall where the workbench stood, facing the front
        // door: a cork board (x: its middle, metres east of the cabin's centre; w wide, h tall, its bottom
        // edge `bottom` above the floor), a writing desk under its west end, and where she stands (stand: x,
        // and metres out from the wall). What's pinned to it: data/storyBoard.json (story/FamilyStations.js).
        // Nov 14 (Aaron): the station plan, a live poster of the ledger's fence plan, on the same wall between
        // Ellen's board and the comms door (base/fencePoster.js): x its middle, w x h, bottom above the floor;
        // out: where Tom stands to use it, metres out from the wall.
        poster: { x: 1.5, w: 1.3, h: 1.12, bottom: 1.04, out: 0.9 },
        board: { x: -1.3, w: 2.4, h: 1.25, bottom: 0.98, desk: { x: -1.8, w: 1.3, d: 0.55, h: 0.76 }, stand: { x: -0.25, out: 0.9 } },
        // Junie's place at the comms desk: at its west end, watching the monitors (from the desk's middle).
        junieSpot: { x: -1.12, z: 0.42 },
        // Dec 27 (Aaron): where Junie and Wyatt sit on Day 1 once Tom's home from the campground, till dark: the couch by
        // the east wall, with room by her, and the armchair (metres from the cabin's centre; raise: how far the seat lifts them).
        lounge: {
          junie: { x: 5.36, z: 1.48, facing: -Math.PI / 2, raise: 0.13, pose: 'couch' },
          wyatt: { x: 4.05, z: 3.16, facing: 2.79, raise: 0.02, pose: 'couch' },
        },
        doorApproach: 0.9, // metres either side of a door where zombies stand to attack or step through
        cornerMargin: 1.4, // zombies round the cabin's corners this far out
      },
      tower: { offsetX: 11, offsetZ: 0, height: 9, platformHalf: 1.7, legSpread: 1.6, revealRadius: 260 },
      // Round 2 (Aaron: "the garage should be in the west side of the forest ranger compound within the
      // fence... there from the beginning of the game, and the quad bike should be parked in there"): the
      // rangers' vehicle shed, three open bays under one roof, its back to the cliff, its bays facing south
      // onto the yard. offsetX / offsetZ: its centre from the fence's centre. Bay 0 is the east one (nearest
      // the cabin): the quad's. Bay 1: the workbench along its back wall, the shovel leaning beside it.
      // Bay 2: empty (the ute's, one day; Sheriff's bench).
      // Dec 22 (the text audit): on Day 1 Tom's quad stands out in the yard with its headlight on, in view from the foot of
      // the tower, instead of words for where it is. Dec 24 (Aaron: "turned around so that you can drive out the gate"):
      // it faces the gate, nothing between them.
      quadOut: { offsetX: 7.5, offsetZ: 12.5 },
      garage: { offsetX: -17, offsetZ: -5.2, bays: 3, bayWidth: 4.2, depth: 6.4, frontHeight: 3.3, backHeight: 2.6, bench: { w: 2.4, d: 0.7, h: 0.92 } },
      turretPad: { offsetX: 3, offsetZ: 17 }, // south of the cabin, east of the gate path: it sees every fence panel (at -4, 10 the cabin hid the east end; Aaron, M5)
      fenceBox: { gateOffset: 3.2, inside: 2.2 }, // metres along the fence from the gate's edge, and inside it
      desk: { offsetX: -2.5, fromNorthWall: 0.7 }, // the ledger, radio and monitors in the comms room
      spikeOutside: 2.6, // spike trap slots: one per segment, this far outside its middle
      floodSegments: [1, 4, 7, 10], // floodlight slots, on poles just inside these segments
      floodInside: 1.2,
      barricadeOutside: 1.2, // Session 18 (Aaron): a barricade is an outer layer this far outside its segment (the dead reach it before the fence)
    },
    // Zombies within baseRadius of the fence's centre lay siege (ZombieBrain).
    siege: {
      baseRadius: 70,
      breachSeek: 35, // metres round the fence a zombie will walk to reach a gap instead of clawing
      arcStepDegrees: 14, // walking round the outside of the fence, one waypoint at a time
      walkOutside: 1.4, // metres outside (or inside) the fence while walking round it
      gapThrough: 2.6, // metres past the fence line to step through a gap
      stand: 0.7, // metres from a barrier where a zombie stands to claw it
      reach: 0.55, // within this of its standing spot, it starts clawing
      strikeScale: 0.4, // a swipe on a defence = attackDamage x level defenceDamage x this (Dec 22: 1 before: eight of them had a panel down in under 40 seconds; M6 asked for an evening)
      overrun: true, // a zombie in the comms room ends the run (the family)
      heard: { claw: 60, breach: 90 }, // Dec 22: metres the clawing, and a panel going down, carry
    },
    fence: {
      // Aaron (M6): chain-link should take a horde an evening, not minutes.
      segmentHealth: 500,
      gateHealth: 750,
      barricadeHealth: 375,
      // Start of a run: segment index (0 = far west, 11 = far east; 5 and 6
      // flank the gate) -> health fraction. Aaron (M6): the broken panel is
      // the second east of the gate, so you face it from the yard and spot
      // it; the one beyond it leans.
      startHealth: { 7: 0, 8: 0.45 },
      gateOpenDistance: 3.5, // the gate opens itself for the player within this
      gateSlideSeconds: 0.8,
    },
    doors: {
      health: 300,
      reinforcedHealth: 600,
      openDistance: 1.8, // doors open themselves for the player
      swingSeconds: 0.35,
    },
    // Electric fence and power (DESIGN.md "Electric fence and power").
    power: {
      startCharge: 0, // Aaron: no charge at the start
      maxCharge: 300,
      batteryCharge: 100, // one battery fitted at the fence box
      // Session 20 (Aaron, Nov 8): one power unit for everything (base/powerUnit.js).
      // maxCharge is the starting capacity; it's saved and grows with a cell.
      cells: {
        // The crashed plane's small alien power cell (Session 25; the debug menu until then).
        planeCell: { name: "the plane's alien power cell", capacity: 1000, charge: 500 },
        // Build queue item 5: the mothership's big core (the fence's store trebled, and full).
        shipCore: { name: "the ship's core", capacity: 3000, charge: 3000, refill: { seconds: 600, night: 0 } }, // refill: with it in, the store comes back by itself: empty to full in this many seconds (dawn to dusk); night: x that after dark (none: the wire's using it)
      },
      fullSecurityCharge: 100, // charge that gives the fence its full security value
      nightDrain: 40, // drained steadily over each night
      floodlightNightDrain: 4, // per floodlight, per night
      zapCost: 1.5, // each zombie zapped
      zapDamage: 15,
      zapStagger: 0.9, // seconds the zap stuns it (the slow)
      zapCooldown: 1, // a zombie is zapped at most this often
      turretShotCost: 0.05,
    },
    // Security rating (DESIGN.md table; each scales with remaining health).
    security: {
      fenceSegment: 2, // per segment, as a wall segment
      gate: 2,
      barricade: 2,
      door: 2,
      reinforcedDoor: 5,
      spikeTrap: 3,
      floodlight: 4,
      fenceCharge: 20, // at fullSecurityCharge or more
      blessing: 20, // build queue item 3: Bigfoot's Blessing, buried inside the fence: permanent, never drains
    },
    // Scrap prices (Aaron: "just pick some prices").
    costs: {
      fenceRepair: 12, // a whole segment from nothing; part repairs cost their share
      gateRepair: 16,
      barricade: 15,
      barricadeRepair: 10,
      doorRepair: 15,
      reinforceDoor: 30,
      spikeTrap: 20,
      spikeRepair: 10,
      floodlight: 25,
    },
    // Hold interact this long (seconds).
    hold: { repair: 1.5, build: 2.5, battery: 2, ledger: 0.35, climb: 1, load: 1, install: 2.5, takeRifle: 0.6, releaseDrain: 2 }, // releaseDrain: let go and the bar empties this many times faster than it fills (Aaron)
    // Nov 14 (Aaron): the station plan poster on the cabin wall (base/fencePoster.js): redrawn every `refresh`
    // seconds while Tom's within `near` metres; its canvas size; how much it glows (so it reads at night).
    poster: { refresh: 0.5, near: 14, pixels: [1024, 884], glow: 0.35, frame: 0x3a2c1f },
    interactRange: 2.2,
    // Session 15b (Aaron): the service rifle leans on the lookout tower's
    // north rail until Tom takes it (it's out of the starting kit). It's
    // there whenever Tom hasn't got one: a fresh run, or "try again".
    // On Day 1's daytime it can't be taken (FirstDay locks it): it's
    // Night 1's beat, when Ellen sends Tom up for it.
    // at: metres from the platform's centre (x east, z south; the ladder's
    // on the south side). lean: radians off upright, into the rail.
    // Session 15b (Aaron): the shovel leans on the cabin's front wall beside
    // the door (at: metres east of the door, out from the wall), there until Tom takes it.
    // Session 16 (Aaron): the first aid box on the comms room wall; 2 kits in it.
    // Session 20 (Aaron): it's where kits go that don't fit in the healing pool.
    aidBox: { kits: { firstAid: 2 } },
    // Session 28: the workbench (the cabin's main room; config.station.cabin.workbench places it). The
    // chainsaw's chain is filed sharp here for a little scrap (Aaron, Nov 8): hold X for `seconds`, a
    // file stroke every `stroke`. fullAt: sharper than this, there's nothing to do. standOff: where Tom
    // stands, out from the bench's front.
    workbench: { scrap: 3, fullAt: 0.95, seconds: 3.6, stroke: 0.55, standOff: 0.75 },
    // Session 20 (Aaron): the gun rack on the comms room's east wall (z: metres from the cabin's centre; standOff: where Tom stands, in from the wall).
    gunRack: { z: -2.2, standOff: 0.9,
      // Session 23 (#343): the guns on the rack show, standing on its shelf against the pegs, in the
      // order they went up (render/rackGuns.js). Placeholder looks: length in metres; a pump fore-end, a
      // scope, a box magazine; dark colours (the torch glares off pale ones).
      show: { pegs: 5,
        stock: 0x3a2416, steel: 0x1c1e20,
        guns: {
          rifle: { length: 1.0, mag: true },
          shotgun: { length: 1.05, pump: true, stock: 0x4a2c18 },
          sniper: { length: 1.15, scope: true, stock: 0x3e2a1a },
          thermal: { length: 1.1, scope: true, mag: true, stock: 0x232526 },
          autoShotgun: { length: 1.0, mag: true, stock: 0x2a2a2a },
          smg: { length: 0.55, mag: true, stock: 0x2a2a2a },
          pistol: { length: 0.26, stock: 0x2a2a2a },
        } } },
    // Session 20 (Aaron): Save and quit's safe point: the cabin's main room (metres from its centre), facing the front door.
    safePoint: { at: [1, 1.2], yaw: Math.PI },
    shovelByDoor: { weapon: 'shovel', at: [1.15, 0.55], lean: 0.24 }, // Session 16 (Aaron): its grip went into the wall: further out, more upright
    towerRifle: { weapon: 'rifle', at: [0.55, -1.36], lean: 0.3, stock: 0x3a2416, steel: 0x1c1e20 },
    // Session 15b (Aaron): on Day 1 the gate stays shut and locked until
    // Tom's been up the tower (story/FirstDay.js). Ellen calls him back if
    // he tries it, at most every callEvery seconds, within callDistance of
    // the gate (or of a fence panel that's down).
    gateLock: { callDistance: 3.5, callEvery: 20, chain: 0x3a3a38, padlock: 0x5a4a22 },
    spikes: { radius: 1.2, damage: 12, interval: 0.8, slow: 0.4, durability: 15 },
    // poolOpacity / coneOpacity are tiny: on a black sky the screen's gamma lifts a few % of white to a bright grey.
    // litEdge: zombies are lit out to this many pool radii.
    floodlight: { poleHeight: 5.5, poolRadius: 7, poolOutside: 7, color: 0xfff0c8, poolOpacity: 0.14, coneOpacity: 0.012, litEdge: 1.3 },
    // The automated turret (DESIGN.md "The automated turret"). One per run
    // from the Car Armory (M11); until then the debug menu gives it.
    turret: {
      range: 45, // the fence's far ends are about 42 m from the pad
      turnRate: 200, // degrees per second
      aimTolerance: 4, // degrees: fires once it's this close to its target
      roundDamage: 10, // a "turret round" (DESIGN.md)
      // Aaron: it should carve through crowds even more than the rifle.
      pierce: 7,
      pierceKeep: 0.9,
      spreadDegrees: 0.8,
      stagger: 0.35,
      knockback: 0.7,
      muzzleHeight: 1.55,
      noise: 50, // metres: zombies hear it and come
      startMode: 'medium',
      modes: {
        slow: { seconds: 3, security: 5 },
        medium: { seconds: 1.5, security: 10 },
        fast: { seconds: 0.5, security: 20 },
      },
      ammoDamage: { pistol: 10 }, // per round, for ammo whose gun isn't in the weapons table yet
      loadOrder: ['pistol', 'shotgun', 'alienShells', 'rifle'], // the order ammo is listed in the turret's menu (Session 20: alien shells, 7.2 turret rounds each)
      menuAmounts: [1, 5, 0], // load choices per ammo type in the turret's menu (0 = all of it; Aaron, M5)
      targetEvery: 0.25, // seconds between picking targets
      idleDelay: 2, // seconds with nothing to shoot before it swings back to face the gate (Aaron, M5: it idled facing the cabin)
      idleTurnRate: 60, // degrees per second, swinging back
    },
    look: {
      // Round 2: the garage (render/garageModel.js). Dark, like the rest: the torch blows out anything light.
      garage: {
        slab: 0x2e2d2a, slabStain: 0x1c1b19, post: 0x33261b, beam: 0x2b2017, board: 0x3a2c1f, batten: 0x2c2118, tin: 0x25302a, tinDark: 0x1c2520, tinRust: 0x3a2a1c,
        bench: 0x40301f, benchDark: 0x2a1f15, pegboard: 0x33291f, steel: 0x2c2f31, steelDark: 0x1a1c1d, red: 0x4a1c16, yellow: 0x4a3c10, green: 0x23341f, blue: 0x1e2a38,
        rubber: 0x141414, tarp: 0x2b3a33, rope: 0x4a3f2a, barrel: 0x23303a, firewood: 0x3c2d1f, firewoodEnd: 0x51402c, sign: 0x2f2318, signBand: 0x4a3c10, glass: 0x4a4636, wire: 0x2c3034, can: 0x4a1c16,
      },
      wood: 0x3a2a1e, // the tower's railing glared at 0x4a3626
      // Session 10b (Aaron: the watchtower still glared under the torch):
      // the tower's own, darker, weathered wood.
      tower: 0x2a2018,
      towerDark: 0x221a14,
      towerPlank: 0x2c2219,
      towerLadder: 0x1e1712, // Aaron: the ladder still glared at the tower's colour
      woodDark: 0x2e2118,
      roof: 0x24382a, // Forest Service green
      trim: 0x5e4a36,
      floor: 0x3a2c20,
      metal: 0x262829, // dark: the torch blows out light metal up close (Aaron, M5: turret, gate, fence box glared)
      metalDark: 0x17181a,
      chainLink: 0x2c3034, // Session 16 (Aaron): darker, it shone close up under the torch (was 0x4e5357)
      hazard: 0x4a3808, // the fence box's stripe
      concrete: 0x302f2b, // the turret pad
      ammoCan: 0x20271a,
      sandbag: 0x5a5040,
      plank: 0x463424,
      // Session 19 (style pass 2): the barricades' outer ring. Darker than the station's own (they glared).
      barricade: { bag: 0x463e30, bagDark: 0x3a3428, sheet: 0x3a3026, sheetRib: 0x2e261e, plank: 0x3c2e20, plankDark: 0x30241a, shadeJitter: 0.14 },
      spike: 0x22211e, // the spikes glared pale under the torch at 0x3e3c38
      windowGlow: 0xffb060,
      monitorGlow: 0x7adcb0,
      wireCharged: 0x6ad0ff,
      wireDead: 0x3a3c40,
      emptySlot: 0x2a2a2a,
      chainLinkTexture: 128, // pixels
      cullMargin: 40, // metres beyond the draw distance the compound stays drawn
      // Session 13 (#147): the interior (render/stationInterior.js). Lit
      // (Aaron): a warm point light a room, dimmer while the fence has no charge.
      interiorLight: { color: 0xffb070, intensity: 9, distance: 8, decay: 1.2, unpowered: 0.6 }, // one a room
      garageLight: { color: 0xffb070, intensity: 7, distance: 9, decay: 1.2 }, // Round 2: the work lamp over the garage's bench
      pine: 0x4a3622,
      beam: 0x2e2016,
      floorBoard: 0x3a2a1c,
      trimLight: 0x4e3c2a,
      curtain: 0x5a2a24, // faded red gingham
      desk: 0x343a32, // government grey-green steel
      deskTop: 0x3e443a,
      chrome: 0x5a5a56,
      radio: 0x24282a,
      radioGrille: 0x121314,
      radioMeter: 0xffc070,
      ledger: 0x4a1a12,
      paper: 0x7a7668,
      mug: 0x5a2a22,
      lampShade: 0x2a3a2a,
      bulb: 0xffe0a0,
      crt: 0x4a4840,
      chairSeat: 0x1e2224,
      cabinet: 0x3a4030,
      mapHigh: 0x5a5034,
      mapMid: 0x3e5034,
      mapLow: 0x2e4436,
      pinRed: 0x8a1a14,
      pinWhite: 0x8a8a84,
      signBoard: 0x3a2a1a,
      dangerLow: 0x2a5a2a,
      dangerModerate: 0x2a4a7a,
      dangerHigh: 0x8a7a1a,
      dangerVery: 0x8a4a14,
      dangerExtreme: 0x7a1a14,
      calendar: 0x6a2a20,
      clock: 0x2a2622,
      firstAid: 0x7a7a74,
      firstAidCross: 0x8a1a14,
      rackBoard: 0x4a3420, // Session 20: the gun rack
      rackPeg: 0x2a2a2a,
      extinguisher: 0x7a1a14,
      hearth: 0x2a2826,
      iron: 0x161616,
      fire: 0xff7020,
      cupboard: 0x4a3a28,
      worktop: 0x5a5448,
      propane: 0x6a6a64,
      fridge: 0x6a685e,
      canRed: 0x6a2a1e,
      canGreen: 0x3a4a2a,
      tableTop: 0x4a3626,
      chairPaint: 0x2a4a5a,
      lanternGlass: 0xffc070,
      mattress: 0x4a4636,
      blanketRed: 0x5a1e1a,
      blanketGrey: 0x3e3e3a,
      pillow: 0x6a685c,
      coatRed: 0x5a1a14,
      coatOlive: 0x3a4028,
      coatBlue: 0x22304a,
      boots: 0x2a1e14,
      rugA: 0x4a2a22,
      rugB: 0x2e3a4a,
      rugC: 0x5a4a2e,
    },
    hudRefresh: 0.25, // seconds between redraws of the HUD's station strip
    damagedTilt: 0.25, // radians a fence panel leans at half health
    brokenTilt: 1.35, // a broken panel lies nearly flat
  },

  // One detection model for every enemy (DESIGN.md "Movement, flashlight
  // and stealth"): distance, line of sight, light, the torch, crouching and
  // noise. The level's `notice` multiplies every range.
  detection: {
    cutsceneForgetBeyond: 10, // Session 25: as a cutscene starts, the dead chasing Tom from further than this forget him
    thinkSeconds: 0.5, // each zombie looks and listens this often (staggered)
    sight: { night: 13, day: 38 }, // metres: a standing player, torch off
    torchNight: 2.3, // torch on: seen this many times further away at night...
    torchDay: 1.05, // ...and by day
    crouch: 0.45, // crouched: much harder to see
    sprint: 1.2,
    undergrowth: 0.75, // in the brush
    // Aaron (M6): hiding. Crouched, torch off and in the brush (even just
    // off the path), you can't be seen from further than this, day or
    // night, at any level (a zombie already after you still has pursuit).
    hidden: { sight: 6, minUndergrowth: 0.3 },
    rearSight: 0.55, // behind a zombie (outside its front half)
    pursuit: 1.7, // once it's chasing you, it keeps you in sight this much further
    touch: 2.5, // always noticed this close...
    // Dec 22 (Aaron: stealth): ...unless he's crouched, within `degrees` of straight behind it and not shining a torch
    // about at night: then it neither sees nor feels him till he's all but touching it. (Not one that's after him.)
    behind: { degrees: 75, touch: 1.1, rapt: 0.2 }, // rapt: how far one staring at a radio left on sees, as a share
    // Dec 22: "What was that?" An ordinary zombie that notices him from further than `near` metres stops and turns to look
    // first: `seconds` [near, at `far` metres or more] of seeing him before it comes. Out of its sight for `doubt`
    // seconds, it walks over to where it saw him (at `pace`), looks about for `pause`, and gives up after `look`.
    // Nearer than that, hurt, or hearing a shot, it comes at once. low: with him crouched, how near that is, and how many
    // times longer it takes to be sure: time to back off.
    suspicion: { low: { near: 3.5, slower: 1.8 }, near: 8, far: 30, seconds: [0.6, 2.2], doubt: 1, look: 12, pause: 2.5, pace: 0.6, turn: 0.6 },
    hearing: { walk: 6, sprint: 18, crouch: 0, minSpeed: 0.5 }, // footsteps: no line of sight needed
    eyeHeight: 1.6, // a zombie's eyes
    losStep: 2, // metres per step when checking sight over the hills
    memorySeconds: 6, // keeps chasing this long after losing you
    searchSeconds: 10, // then searches where it last saw you
    gunfireMemory: 8, // a shot it heard brings it to you for this long
  },

  // Dec 25 (Aaron: "add a hatchet to the game that can be thrown, which stealth kills"; combat/Hatchets.js,
  // hatchetFlight.js; where they're found: data/hatchets.json).
  hatchets: {
    carry: 3, // at once
    speed: 23, // metres a second: across a clearing in under a second
    gravity: 9,
    range: 26, // metres it can be thrown at one of them; past that it's falling
    slack: { base: 0.25, perMetre: 0.022 }, // metres off one the crosshair can be and still have it
    follow: 1.6, // metres it can move from where it stood as he threw, and still be hit
    maxFlight: 4,
    hand: { right: 0.16, down: 0.08 }, // where it leaves from, off his eye
    spin: 2.6, // turns a second
    damage: 20, // to one that knows he's there, or a big one, wherever it lands: a hit from the shovel (Aaron, Dec 25; it was 60, the head x3)
    stagger: 0.55, // (the shovel's)
    eyeEvery: 0.1, // seconds between looks at who a throw would go to, for the eye by the crosshair
    knockback: 0.8,
    settle: 0.45, // seconds after the last one's thrown before what he held before comes up
    reach: 1.9, // metres from one to be found
    takeSeconds: 0.35,
    pickup: 1.3, // metres from a thrown one he has it back at
    arm: 2.3, // metres up a trunk he can reach: higher, it falls
    life: 180, // seconds a thrown one lies there before it's lost (Aaron: "if you don't collect it within a certain amount of time, that's just it")
    keepNear: 12, // but not while he's this near it
    most: 9, // thrown ones about at once
    look: {
      world: { wood: 0x6e4e2c, paint: 0x7a1c12, steel: 0x5c6366, edge: 0x9aa2a6, tape: 0xe0561a },
      faint: 0x0c0c0c,
      glint: 0xe0a070,
      lying: 1.25, // times life-size, once thrown
      glintRate: 2,
      // Dec 25 (Aaron: "a little hard to find when they're on the ground ... catch the torchlight a little better"): in
      // his torch's beam the whole of it's this much brighter, from `near` metres to `far` coming on, and the tape on its
      // handle shines back, out to `reach`. inner, outer: degrees off the middle of the beam. size: of the glint, metres a
      // metre off (so it's as easy to see far as near).
      torch: { bright: 2.6, near: 2, far: 6, reach: 38, inner: 13, outer: 25, glint: 0.9, colour: 0xffa050, size: 0.013 },
      range: 70, // metres it's drawn to
    },
  },

  // Dec 22 (Aaron: stealth; combat/stealth.js). A swing from within behindDegrees of straight behind an ordinary zombie
  // that hasn't noticed him kills it outright, quietly; those within `startle` metres of it turn round. tough: never.
  // witchShare: of her health, the same swing at the witch lost in her ritual. eyeHold: seconds the HUD's eye stays open
  // after one's noticed him; eyeRange: metres it counts them in. unaware: how far the crowds at the storm shelter and the
  // outpost see, as a share, each till it first goes for him (the gas station's: gasStation.pack.sight).
  stealth: { unaware: 0.35, behindDegrees: 70, startle: 4, tough: ['screamer', 'earl'], witchShare: 0.25, eyeHold: 2.5, eyeRange: 60 },

  // Pickups dropped by zombies (items and tables: data/loot.json). Walk
  // over one to take it; a full armour bar or kit bag leaves it lying.
  pickups: {
    poolSize: 48, // oldest goes when full
    radius: 1.3,
    lifeSeconds: 900,
    scatter: 0.7, // metres round the body
    size: 0.26,
    bob: 0.06,
    spin: 1.8,
    lift: 0.22,
    emissive: 0x1a1a1a, // a faint glint so they show at night
    // The torch blew the bright boxes out up close (Aaron's M4 test, like
    // the rocks and signs before): colours are darkened by this, and drops
    // near you are in the torch's glare check so the beam dims on them.
    albedoScale: 0.2,
    glareRange: 6, // metres
  },

  // Hit and hurt feedback
  feedback: {
    recoilRecover: 10, // how fast the camera kick settles
    recoilKeep: 0.25, // fraction of each kick that stays (you re-aim)
    shakeDecay: 6,
    hurtShake: 0.35,
    muzzleFlash: {
      color: 0xffc070,
      intensity: 40, // candela; a pooled point light, never casts shadows
      distance: 14,
      seconds: 0.06,
    },
    blood: {
      poolSize: 160, // particles (M5: 96 -> 160 for fence sparks and turret hits)
      perHit: 6,
      perHeadshot: 12,
      speed: 2.2,
      gravity: 9,
      seconds: 0.6,
      size: 0.09,
      color: 0x6a0a0a,
      dustColor: 0x5a4c3a, // missed shots puff off trees and the ground
      dustPerImpact: 4,
      sparkColor: 0x9ad8ff, // M5: the electric fence biting
      sparksPerZap: 12,
    },
    // M5: the turret's tracer streaks (one instanced mesh)
    tracers: {
      poolSize: 16,
      seconds: 0.09,
      width: 0.06,
      color: 0xffc860,
    },
  },

  // Placeholder HUD (the final pixel-font HUD is Session 19).
  hud: {
    healthSegments: 10,
    hitMarkerSeconds: 0.18,
    hurtVignetteSeconds: 0.5,
    lowHealth: 30, // the health bar pulses at or below this
    shield: { up: 0.55, flash: 0.45 }, // Dec 22: how strong the alien shield's lattice is at the edges: up, and as it's hit
    // Dec 22: a hit reddens the edges by its size (least + its share of full health x perShare, up to 1), and an arc
    // points where it came from for arcSeconds.
    hurt: { least: 0.35, perShare: 2.6, arcSeconds: 0.9 },
    ammoLow: 0.25, // the count goes amber at this much of a magazine
    crosshair: { gap: 10, maxGap: 56 }, // px from the middle: with no gun in hand (or a tight one), and at most
    pickupSeconds: 2.5, // each "+4 shotgun shells" line stays at least this long
    pickupRead: { base: 1.6, perWord: 0.42, max: 12 }, // Nov 15: and as long as it takes to read (as config.ui.toastRead)
    pickupLines: 4,
  },

  // Dec 22: the controller's motors (core/Rumble.js). strength scales everything; below floor it's not worth a buzz.
  // shake: from the camera's shakes (a hit 0.35, a blast 1 and up); kick: from a gun's recoil, in degrees.
  rumble: {
    enabled: true,
    strength: 0.8,
    floor: 0.06,
    shake: { strong: 0.8, weak: 0.5, seconds: 0.09, perAmount: 0.14, max: 0.45 },
    kick: { strong: 0.1, weak: 0.16, seconds: 0.08 },
  },

  // Nov 2026 (Aaron): the objective popped up top left when it changes (ui/ObjectiveBanner.js),
  // up long enough to read (a base plus so long a word, capped), then collapsing away.
  partCard: { after: 1.2, seconds: 4.5 }, // Part Two (ui/PartCard.js): seconds after the part begins, and up for
  objectiveBanner: { label: 'NEW OBJECTIVE', read: { base: 3, perWord: 0.3, max: 9 } },

  // Placeholder sounds, synthesised with Web Audio. TO BE UPGRADED in the
  // audio pass (Session 20): Aaron asked for this to be noted.
  sfx: {
    enabled: true,
    volume: 0.6,
    hearingDistance: 35, // metres; positional sounds fade to nothing here
    // Dec 22: Tom's own feet (player/footing.js says what's under them). gain by how he's moving; landFull: m/s down
    // for the loudest landing; breathGap: seconds between being heard out of breath.
    steps: { recipes: { dirt: 'stepDirt', grass: 'stepGrass', wood: 'stepWood', road: 'stepRoad' }, crouch: 0.4, walk: 1, sprint: 1.4, land: [0.4, 1.2], landFull: 7, breathGap: 8 },
    // Dec 22: his heart, at or below hud.lowHealth: seconds between beats there, and at death's door; how loud just
    // after it's dropped or he's been hit, and once `settle` seconds have gone by without either.
    heart: { slow: 1.15, fast: 0.75, loud: 1, quiet: 0.35, settle: 8 },
    windup: { range: 8, gap: 0.8 }, // Dec 22: a zombie's swipe is heard coming within this many metres, one in `gap` seconds
    // Nov 2026: files that loop (played whole, not trimmed, so they join up).
    // Each made seamless: Suno's fade in and out cut off, its end blended into its start over loopFade
    // seconds (an engine's short loops over less).
    loops: ['portalHum', 'ambDay', 'ambNight', 'ambShopInside', 'campFire', 'chopper', { name: 'quadIdle', fade: 0.08, steady: false }, { name: 'quadRev', fade: 0.06, steady: false }],
    loopFade: 1.5,
    // Nov 23 (Aaron, playing: the combat sounds a little over the top): the enemies' files 40% quieter.
    fileGain: { groan: 0.6, charge: 0.6, swipe: 0.6, rise: 0.6, kill: 0.6, mutantGroan: 0.6, mutantRoar: 0.6, mutantSlam: 0.6, bodyThud: 0.6 },
    // Nov 2026: a set (name_set.mp3, several takes in one download) is cut where it goes quiet...
    split: { gapSeconds: 0.3, floorDb: -36, minSeconds: 0.15, padSeconds: 0.04 },
    // ...or at timestamps: { 'sfx/groan_set.mp3': [[0.2, 1.9], [3.0, 4.4]] } (seconds).
    // Nov 22: cut by hand where Suno ran the takes together (read off each file's loudness).
    slices: {
      'sfx/bodyThud_set.mp3': [[0, 2.5], [2.55, 5.2], [6.0, 8.7], [8.75, 9.8]],
      'sfx/kill_set.mp3': [[0, 1.75], [1.8, 3.85], [4.7, 5.85], [5.9, 8.25], [8.3, 10.5]],
      'sfx/mutantGroan_set.mp3': [[0.1, 2.65], [2.7, 4.1], [4.1, 5.45], [5.45, 7.4]],
      'sfx/mutantSlam_set.mp3': [[0.25, 2.9], [2.95, 5.0], [5.1, 6.95], [10.3, 12.6]],
      'sfx/rise_set.mp3': [[0.05, 2.9], [3.0, 7.5], [9.1, 10.9]],
      'sfx/swipe_set.mp3': [[0, 2.85], [5.2, 6.1], [8.85, 9.7], [10.45, 10.95], [11.65, 12.45]],
    },
    // Dec 22 (the Part One audit): the new synthesised sounds' levels, to tune by ear (1: as made; any recipe's
    // name can go in here; a file's level is fileGain's).
    recipeGain: {
      stepDirt: 1, stepGrass: 1, stepWood: 0.5, stepRoad: 0.5, // (Aaron, playing: in the cabin and on the road, half)
      land: 1, winded: 1, heartbeat: 1,
      zombieWonder: 1, zombieSwing: 1, mutantWindup: 1, prickleRattle: 1, prickleThrow: 1, prickleStick: 1, prickleSnap: 1, pileWindup: 1, pileHit: 1, shovelClank: 1,
      uiMove: 1, uiPick: 1, uiBack: 1, denied: 1,
    },
    // Dec 22: sounds a crowd would run together: at least this many seconds between them.
    minGap: { zombieWonder: 1.6, zombieSwing: 0.3, mutantWindup: 0.2, prickleSnap: 0.05, prickleStick: 0.03, pileHit: 0.06, uiMove: 0.05, shieldKnock: 0.05 },
    // Dec 22 (A1): far sounds sound far. How high a sound's top end reaches (Hz): near by, at the end of its range,
    // through a building's walls, and down into an interior; behind: how much less from right behind him (0..1).
    distance: {
      near: 16000,
      far: 1500,
      behind: 0.35,
      walls: 1900,
      indoors: 750,
      sameRoom: 2.5, // metres: this close to him in an interior, it's in there with him
      skipAbove: 12500, // Hz: not worth a filter (close and in front: as it always was)
    },
    // Dec 22 (A2): the mix on its way out (audio/Mixer.js). The limiter only touches what would have clipped. The
    // music and the ambience dip under a line of dialogue: db down over attack, held, back up over release (seconds).
    mix: {
      limiter: { enabled: true, threshold: -2, ratio: 20, attack: 0.001, release: 0.12 },
      duck: { db: -5, attack: 0.35, hold: 0.7, release: 1.6 },
    },
  },

  // Nov 2026 (the Suno test): the world's background sound (audio/Ambience.js). Beds loop
  // under everything (day, night, inside the gas station's shop); calls play now and then
  // from a random direction; gusts likewise. Quiet in the CCTV-style cutscenes (Aaron).
  ambience: {
    enabled: true,
    beds: { day: 'ambDay', night: 'ambNight', shop: 'ambShopInside' },
    bedVolume: 0.45,
    fadeSeconds: 2.5, // a bed's crossfade (day to night, in and out of the shop)
    muffledBed: 0.35, // the outside beds' level heard from inside an interior
    sigilHush: { range: 28, level: 0.25 }, // Dec 22 (the text audit): this near a sigil standing (metres) the beds drop to this share; dug up, they come back
    stop: { seconds: 0.35, back: 5 }, // Dec 24: Night 2, a wave about to come: every bed and the night music out in this long; back in after it
    cabinMuffled: 0.4, // Aaron: inside the station's cabin, outdoors comes through the walls (0.4 x muffledBed: about 14%); no calls or gusts
    // Nov 23 (Aaron, playing: the night's screams far too often): seconds between calls, by day and by night.
    calls: { day: 'dayCall', night: 'nightCall', every: [60, 150], everyNight: [150, 360], distance: [25, 60], volume: [0.35, 0.7] },
    gusts: { name: 'windGust', every: [35, 90], volume: [0.3, 0.55] },
    quietStyles: ['cctv', 'black', 'news'], // cutscenes that are footage from elsewhere (news: Dec 22, Aaron: the night music ran on under the aliens' Western)
    nightMusic: { track: 'night', from: 0.6 }, // music/night.mp3 once it's this dark, outdoors
  },

  // Nov 2026 (the first Suno test): music, files in public/audio/music (audio/Music.js).
  music: {
    enabled: true,
    volume: 0.5,
    fadeIn: 1.5, // seconds
    fadeOut: 0.8, // seconds: Aaron, the title music fades out as soon as a choice is picked
    loopCrossfade: 4, // seconds a track's end overlaps its start when it loops
    title: 'title', // the main menu's track (music/title.mp3)
    tracks: { night: { volume: 0.16, fadeIn: 6, fadeOut: 5 } }, // Nov 2026: a track's own level and fades (Dec 22, Aaron: the night's halved, was 0.32)
    stingVolume: 0.7,
    // Dec 22 (A5): the night's music until there's a music/night.mp3 (audio/nightBed.js): a low drone, made once,
    // at dusk, and looped. level: how loud it's made, under tracks.night's volume.
    nightBed: { seconds: 96, sampleRate: 12000, level: 1.6 },
  },

  // Flashlight: the game's one shadow-casting light
  flashlight: {
    startOn: false, // Session 15b (Aaron): Tom wakes indoors by day with it off; Night 1 prompts it on
    color: 0xfff1d6,
    intensity: 300, // candela
    distance: 45, // metres; light fades to zero here
    decay: 1.6,
    angle: 24, // degrees, half-angle of the cone
    penumbra: 0.45,
    offset: { x: 0.22, y: -0.18, z: 0 }, // from the eye, in camera space (held low and right)
    followRate: 14, // how fast the beam catches up with the view (higher = stiffer)
    aimDistance: 10, // metres to the aim target
    shadowNear: 0.3,
    shadowBias: -0.0004,
    shadowNormalBias: 0.02,
    // Spill: a second, wider and dimmer light round the beam (no shadow,
    // no pattern) so the edges of the view aren't pitch black.
    spill: {
      intensity: 55, // candela
      angle: 48, // degrees, half-angle
      penumbra: 1,
      distance: 22,
      decay: 1.6,
    },
    cookieSize: 256, // pixels, procedural torch pattern
    cookieRings: 2, // faint concentric rings in the beam
    cookieRingStrength: 0.08, // how dark the rings are (0..1)
    cookieHoleSize: 0.1, // dark spot in the middle (the bulb's shadow), fraction of radius
    cookieHoleStrength: 0.3,
    cookieBlotches: 24, // soft uneven patches in the beam
    cookieBlotchStrength: 0.06,
    // Close-range glare: the torch dims when the beam is very near a
    // surface, so a tree or rock in your face doesn't flood the view.
    // The torch dims when it hits a surface harder than it would hit one
    // head-on at fullDistance (strength = facing / distance ^ decay), so
    // close trees and rocks don't flood the view. The ground ahead, hit at
    // a glancing angle, keeps the full beam.
    glare: {
      fullDistance: 8, // metres; a head-on surface this far away sets the brightness cap
      minDistance: 0.3, // metres; closer than this counts as this close
      minFactor: 0.03, // floor on the dimming, right up against something (Session 16: lower, Aaron: still bright close up)
      response: 10, // how quickly the dimming follows (higher = snappier)
      queryMargin: 4, // metres added to the search radius to catch wide canopies
      ringRays: 6, // extra rays round the beam (besides its centre) to find close surfaces
      ringSpread: 0.7, // how far out in the cone the ring rays go (fraction of the cone angle)
      groundStep: 0.5, // metres per step when finding where a ray meets the hills
      // Session 10b: up the tower, its floor and the cab roof's underside
      // (metres above the floor; overhang past the platform's edge) count as
      // close surfaces. The railing and corner posts are glare colliders (Station).
      platform: { roofY: 2.6, roofOverhang: 0.3 },
    },
  },

  // UI
  ui: {
    toastSeconds: 3,
    toastQueue: 3, // Nov 15: toasts waiting behind the one showing, at most
    toastRead: { base: 1.6, perWord: 0.42, max: 16 }, // Round 2 (Aaron: texts faded too fast to read): a toast stays at least base + perWord a word seconds (a 20-word text: 10 s)
    hintSeconds: 7, // Session 15b: a control prompt ("Click LS: sprint") stays this long, not counting cutscenes
  },

  // The story systems (M8; DESIGN.md "Story and lore"). The lines are in
  // src/data/dialogue.json; who says them and how they sound is here.
  story: {
    // Each speaker: the name on the subtitle, its colour, and the pitch of
    // their blips (Hz). The pitch wobbles by blipJitter (fraction) per blip.
    speakers: {
      ellen: { name: 'Ellen', color: '#9cc3e6', blipFreq: 520 },
      wyatt: { name: 'Wyatt', color: '#e6c27a', blipFreq: 380 },
      junie: { name: 'Junie', color: '#e6a0c4', blipFreq: 760 },
      tom: { name: 'Tom', color: '#c8d0b8', blipFreq: 300 },
      radio: { name: 'Radio', color: '#a8b0a0', blipFreq: 440 },
      radioHost: { name: '98.3 FM', color: '#d8c890', blipFreq: 200, silent: true }, // Dec 24: the county station's one announcer (Aaron's takes: spot1.mp3 ...)
// Dec 21 (the opening's upgrade, docs/OPENING_PLAN.md): the technician at Ground Zero, then the same man on the
      // emergency band; and what answers him in his own voice (same name and colour on purpose). Jan 2: Aaron's two
      // takes are in (gzVoice.mp3, tools/cutscenes/opening_voice.py), so no blips.
      tech: { name: 'Site GZ control', color: '#c8d4dc', blipFreq: 260, silent: true },
      gzRadio: { name: 'Site GZ', color: '#e08a6a', blipFreq: 260, silent: true },
      gzOther: { name: 'Site GZ', color: '#e08a6a', blipFreq: 172, silent: true },
      // Dec 21 (the news, news.report1; Aaron's picks): the TV's anchor. His voice is Aaron's Suno take (news1.mp3: all
      // seven lines and the intro music in one), so no blips.
      dale: { name: 'Dale Whitcomb, Tri-State 6', color: '#b8d4ff', blipFreq: 210, silent: true }, // Dec 21: his voice is in (news1.mp3)
      western: { name: 'The narrator', color: '#ffc84a', blipFreq: 180, silent: true }, // Dec 21: the greys' Western (his voice: western.mp3)
      captain: { name: 'Captain Porchlight', unnamed: true, color: '#ffd05a', blipFreq: 240, silent: true }, // Dec 24 (unnamed: his name's on his sign): the show on the comms room's monitors (Aaron's song: porchlight1.mp3)
      programme: { name: 'The programme', unnamed: true, color: '#d8e4d0', blipFreq: 300, silent: true }, // Dec 24: the training film's narrator (Aaron's take: training.mp3)
      feltGirl: { name: 'The felt girl', unnamed: true, color: '#ffc2a0', blipFreq: 420, silent: true }, // Dec 24: Captain Porchlight's girl, who sings one line alone
      unlitHost: { name: 'The man in the chair', unnamed: true, color: '#d8dce0', blipFreq: 180, silent: true }, // Dec 24: the Unlit Room's host (Aaron's take: unlit1.mp3)
      bigfootHost: { name: 'Mystery host', unnamed: true, color: '#ffc890', blipFreq: 340, silent: true }, // Dec 24: the Bigfoot documentary's host (Aaron's take: bigfootHost.mp3)
      earl: { name: 'Earl', unnamed: true, color: '#e8a08c', blipFreq: 210, silent: true }, // Dec 24: Earl Pruitt on his tape (Aaron's take: bigfootEarl.mp3)
      linda: { name: 'Linda Price, Tri-State 6', color: '#ffc8c0', blipFreq: 320, silent: true }, // Dec 21: report 2's anchor (her voice: news2.mp3)
      clown: { name: 'The clown', color: '#d8b8c8', blipFreq: 880 }, // Milo in character: high, musical, bouncing (the story)
      milo: { name: 'Milo', color: '#c8b49a', blipFreq: 250 }, // Milo out of character: his own voice, warm
      amos: { name: "A man's voice", color: '#b8ae94', blipFreq: 210 }, // Session 27: the Caller in Amos Pruitt's voice (1903), at the railway cutting
      sheriff: { name: 'Sheriff', color: '#c8e0b0', blipFreq: 610 }, // build queue item 6: the friendly grey (a dry, careful drawl learned off old films)
      agent: { name: 'A man in a suit', color: '#a0a4a8', blipFreq: 280 }, // build queue item 6: a surviving Man in Black, behind the barricade
      dispatch: { name: "The car's radio", color: '#9aa8a0', blipFreq: 330 }, // Session 28: the recall message looping on the agents' sedan radio (the sawmill)
      hattie: { name: "A girl's voice", color: '#d8b0c0', blipFreq: 820 }, // Session 27: the Caller as Hattie Bell McCoy, aged nine (1903)
      scanner: { name: 'Scanner', color: '#8fb08a', blipFreq: 260 }, // Session 15b: Earl's scanner at the gas station
      note: { name: "Earl's note", color: '#d8ccaa', blipFreq: 0, silent: true }, // read, not heard
    },
    // The family in the comms room, in the order the station places them.
    family: ['ellen', 'wyatt', 'junie'],
    // Lines with a "script" only play from their triggers while that script
    // is live. M9.2 wired Day 1's triggers (story/FirstDay.js), so it is.
    liveScripts: ['day1'],
    // Milestones: the event that sets each flag lines can ask for ("when":
    // { "all": [...] }). Remembered in order (newest first wins) and saved.
    milestones: {
      'witch:planted': 'witchPlanted',
      'sigil:dug': 'sigilDug',
      'witch:attacking': 'witchSighted',
      'witch:hurt': 'witchWounded',
      'witch:trailCam': 'witchOnCamera',
      'hut:armed': 'hutArmed',
      'hut:destroyed': 'hutDestroyed',
    },
    blipJitter: 0.06,
    blipEvery: 2, // a blip every this many letters (spaces don't blip)
    blipSeconds: 0.035,
    blipGain: 0.07,
  },

  // The first day (M9.2; story/FirstDay.js, DESIGN.md "Opening and first
  // run", agreed with Aaron in Session 15).
  // Dec 21 (the TV news, story/NewsReports.js; Aaron's picks): Tri-State 6's reports on the comms room's monitors.
  // studioHeight: metres over the station the studio set stands (nothing of the world in its shots); callAfter:
  // quiet seconds into Dawn 1 before Junie calls Tom in; spot: where Tom stands to watch and screens: the middle
  // monitor, both [x east, z north] from the cabin's middle (the newsRoom anchor's frame).
  // Dec 21: tellAfter: seconds outside the cabin before a report's after-line (report 2: Ellen to Tom alone, the radio).
  // westernHeight: the aliens' Western's sets, above the studio's; porchHeight: Captain Porchlight's stage, above those;
  // filmHeight: the other films' (the training film's hall, the Unlit Room, Earl's kitchen), above that.
  // Dec 22 (Aaron missed both): lateWithin: gone on without a report, he's called again coming back within this many
  // metres of home; farmWaits: seconds the farm call waits on report 2 unwatched (150 till Dec 27: it took the goal away from someone walking home to it), and tellWaits: on Ellen's radio after it.
  news: { studioHeight: 400, westernHeight: 600, porchHeight: 760, filmHeight: 880, callAfter: 4, tellAfter: 2, lateWithin: 130, farmWaits: 420, tellWaits: 25, spot: [-1.7, 1.1], screens: [-2.5, 3.6] },

  firstDay: {
    // Dec 27 (Aaron's pick; story/WyattBarricade.js): Wyatt at the torn panel with his boards: metres inside the fence
    // and to one side; near: Tom this close, he turns to him and speaks; unseen: further than this (or behind Tom) he
    // can come and go; the boards across his arms (his own frame: x right, y up, z ahead).
    barricade: { inside: 1.1, aside: 1.3, near: 6, unseen: 45, turnRate: 3, boards: { color: 0x6a5232, dark: 0x4e3b24, length: 1.35, at: [0, 1.06, 0.3] } },
    // Day 1 can't be failed: Tom's health stops at this share of full.
    cantFail: true,
    healthFloor: 0.2,
    campsiteCanKill: true, // Nov 16 (Aaron): except at the campground, from arriving to the horde's end (a retry from the path in)
    // Day 1's clock stops at this hour until a battery is in the fence box
    // and the torn fence is patched, so dusk never comes before the
    // tutorial's done.
    holdHour: 17,
    // Waking: in the comms room, this far east of the cabin's centre and
    // this far in from its back wall, facing Ellen at the radio.
    // Dec 18 (opening.wake rebuilt): nearer the desk and west of Wyatt's place (he stood in the view), so her face is close when she turns (was 1.7, 2.3).
    wake: { dx: -1.3, fromNorthWall: 2.6 },
    // The view from the tower: the light to the south, this share of the
    // draw distance away and this high; where the look at the campsite's
    // smoke points (metres up); the smoke's wisp drawn at this share of the
    // draw distance along the line to the campsite (it's past the fog);
    // Tom steps this far sideways on the platform, clear of its corner posts.
    tower: { lightDistance: 0.92, lightHeight: 24, smokeLookHeight: 10, smokeDistance: 0.8, sideStep: 0.95 },
    // Session 15b (Aaron): control prompts as they're first needed. sprintAfter:
    // seconds of walking outside the fence on the way to the campsite.
    prompts: { sprintAfter: 6, wreckDistance: 22, wreckLook: 35, wreckQuiet: 3, wreckDue: 10, healBelow: 70 }, // Nov 15: the wreck's line once it's within wreckDistance and within wreckLook degrees of where he faces (on the quad too). // Plan #7: healBelow: health under which 'D-pad right: heal' shows once (with a kit to use). // wreckDistance: metres from a car on the way out: the family see it (the first foreshadowing)
    // Nudges: seconds stuck on a step before a family member says what's next.
    nudges: { tower: 75, campsite: 150, battery: 20, fit: 60, repair: 45 },
    // Session 15b (Aaron): once the fence is patched and the battery's in,
    // and Junie's had her word (13-14, indoors), the day fades straight to night. afterTalk:
    // seconds after her talk; timeout: seconds after the work's done if Tom
    // never goes in to her.
    nightfall: { afterTalk: 2.5, timeout: 240 }, // (60 till Dec 27: night fell on a new player still seeing to the fence)
    night1: {
      // Session 15b (Aaron): Night 1 is the first defence. 9 dead in waves
      // of 3, each from a new side: the campsite path (west), then south
      // past the gate, then the other side (east). Session 16 (Aaron): each
      // comes `gap` seconds after the last one rose, down or not, so they
      // overlap; the waves not down `timeout` seconds after the last rose
      // count as down. They rise `distance` metres out (`sideAngle`
      // degrees off due south for the side waves) and march on the fence.
      waves: { count: 3, size: 3, firstDelay: 12, gap: 15, distance: 60, pathDistance: 70, sideAngle: 70, timeout: 150 },
      fenceCallDistance: 14, // line 16 when wave 1 is this close to the fence
      firstCallAfter: 20, // ...or this many seconds after it rises, or once one of it's down (Session 15b)
      // Dec 22 (Aaron: "You go inside and watch it ... You go back outside. Another 6 zombies arrive"): after the news, a
      // wave (of waves.size) from each of these sides (0 the campsite path, 1 south past the gate, 2 the far side), gap
      // seconds apart: outFor seconds after he's out of the cabin; or sitsFor after he's seen it, or newsWaits after the
      // first lot went down, if he's not come out, or not gone in.
      more: { sides: [1, 0], gap: 7, outFor: 2.5, sitsFor: 25, newsWaits: 110 },
      // All down, in order (Session 15b): the family talk it over, then
      // the night fades to dawn this many seconds after the last line.
      // Aaron (Nov 14: "after night one there's too much dialogue... cut the lines about not going to the Pruitt
      // land and just speak about going to the gas station"): two short lines (it was three, and the dawn's said
      // it all again); Wyatt's 'she buried something on Pruitt land' (day1.night.after1) is cut.
      plan: ['day1.20', 'day1.night.after3'],
      quietAfter: 2.5, // seconds of quiet once the last is down before the family's lines
      dawnAfterTalk: 2.5,
      holdBeforeDawn: 20, // the night holds this many seconds short of dawn until they're all down
      holdRadius: 14, // its dead stay this close to it (they never march on the station)
    },
    // Skip intro: what Tom has at Dawn 1.
    skip: { shotgunShells: 0, rifleRounds: 16, scrap: 12, dawnLineDelay: 2.5, unheard: ['day1.21', 'day1.22', 'day1.23'] },
    dawnWalk: { distance: 95 }, // Round 1 plan #19: metres from the station's middle, on the morning after Night 1, where Junie's line about the singing comes
  },

  // The roadside gas station (M9.3; encounters/GasStation.js,
  // data/gasStation.json). Session 15b pass 1: the set.
  // Dec 22 (Aaron): the places' electric lights (world/PlaceLights.js): count point lights, always in the scene, lent to
  // the lamps nearest the camera within reach metres; fade: seconds up or down.
  placeLights: { count: 4, reach: 95, fade: 0.35 },

  // Dec 25: the television set standing in the road past the tunnel turning on Day 3 (encounters/RoadSet.js). past: metres on
  // from the turning; reach: metres from its glass for the watch button; from / till: its film's files, as pruittFarm.tape; gone:
  // once it's been watched, metres off that it stops being there; sound: how loud beside it, and how far it carries.
  roadSet: { past: 40, reach: 3.1, from: 170, till: 260, gone: 85, draw: 130, sound: { gain: 0.75, hears: 26 }, light: { color: 0xc4d2e0, intensity: 7, distance: 9, decay: 1.3 } },

  gasStation: {
    // Dec 22 (Aaron: "why don't we just go ahead and put the power on?"): Earl's lights, in the station's frame
    // ([x, z, y above the floor (inside) or the ground]). litDead: how strongly the dead under the canopy are lit.
    lamps: [
      { id: 'shopLeft', at: [-3.6, -6.8, 2.5], inside: true, color: 0xe8f0d8, intensity: 24, distance: 13, decay: 1.1 },
      { id: 'shopRight', at: [4.0, -6.8, 2.5], inside: true, color: 0xe8f0d8, intensity: 24, distance: 13, decay: 1.1 },
      { id: 'back', at: [0.6, -12.9, 2.5], inside: true, color: 0xffdca8, intensity: 18, distance: 12, decay: 1.1 },
      { id: 'canopy', at: [1.0, 3.8, 3.7], color: 0xe8f0e0, intensity: 60, distance: 24, decay: 1.25 },
      { id: 'backDoor', at: [5.5, -15.9, 2.75], color: 0xffc880, intensity: 9, distance: 11, decay: 1.3 },
      { id: 'side', at: [8.9, -7.4, 2.6], color: 0xffc880, intensity: 9, distance: 11, decay: 1.3 },
    ],
    litDead: { strength: 0.32, margin: 3 },
    floorLift: 0.18, // the store's floor this far above the highest ground under it
    // Pass 2 (Session 15b): the beats.
    arriveInset: 0, // metres inside the clearing's edge that count as arriving (the sweep)
    sheriffCarWithin: 90, // Aaron (Nov 14): the sheriff's car (its pistol) within this of the store is the scanner's sure battery: the goal points at it
    packDistance: 35, // metres outside the edge: the forecourt pack and the mutant are put there
    interactRange: 1.6, // metres to a search point or a thing to use (inside the store only)
    // Nov 24 (Aaron: "a police zombie standing near the [police] car... we are trying to lure the player
    // to the police car": the road's cruiser with the sheriff's pistol in its door, about 55 m west). Put
    // out with the forecourt pack: one police zombie by the nearest police car within `within` metres of
    // the clearing's centre, `gap` metres out from its station-side flank, lingering there (`linger`),
    // facing the station, its eyes dulled like the pack's (`sight`) so it waits by the car till Tom's close.
    policeZombie: { within: 90, gap: 1.1, linger: 1.2, sight: 0.25 },
    keepOutMargin: 0.6, // Nov 24 (Aaron: none of the dead inside the shop): metres past its walls kept out (GasStation.inShop)
    pack: { count: 5, centreZ: 3.5, lingerRadius: 8, sight: 0.25, callAt: 22 }, // Plan #12: sight: their eyes while unaware (x the usual); callAt: Wyatt's 'they haven't seen you' within this of them. DESIGN: 4-6 citizens among the pumps and cars (scaled by zombie level like any)
    // The first mutant: its own health (DESIGN: beatable close up with the
    // shotgun and a handful of shells; mutants are 300 before the level's
    // multiplier). lookHeight: where the camera looks on it, crouched.
    mutant: { health: 384, lookHeight: 0.4, memory: 30, riseSeconds: 1.0 },
    // Nov 16 (Aaron): gas.mutant: it knocks Tom back down the aisle (jab: `back` metres west, to no less than minX,
    // on the aisle's line z), charges, and throws him out of the front door onto the forecourt (thrown: to x, z
    // in the station's frame, in seconds, lifting him hop metres), then follows out of the door (follow). The two
    // blows' damage lands as it ends, never taking him under leaveAtLeast.
    mutantScript: { jab: { back: 2.4, minX: 0.7, z: -7.4, seconds: 0.35, damage: 8 }, charge: { seconds: 0.5 }, thrown: { x: 1.8, z: 1.6, seconds: 0.75, hop: 0.7, damage: 14 }, follow: { x: 1.6, z: -2.4, seconds: 1.0 }, leaveAtLeast: 30 }, // Aaron: 180 was too easy (+60); Nov 16: doubled (240 before)
    mutantHints: { bodyHits: 3, backRange: 8, backCone: 50 }, // Plan #13: Wyatt names the head after this many body hits; the back when Tom's this close behind it (degrees off its tail)
    // Nov 24 (Aaron: Tom pauses on the dead mutant, then the camera swivels to the witch, who must be
    // visible; slower, so the momentum resets and the music lands): afterKill: seconds from the kill
    // (outside) to the cutscene; bodyLookHeight: where the view rests on the body (m off the ground);
    // her spot (data witch.spots): one in clear sight, minDistance-maxDistance from Tom, margin round
    // what's in the way.
    witch: { lure: { every: 7, range: 60 }, delay: 1.2, afterKill: 1.0, bodyLookHeight: 0.35, minDistance: 10, maxDistance: 34, margin: 0.3, lookHeight: 1.5, quietAfter: 6 }, // seconds after Tom's back on the forecourt; where the camera looks on her. Plan #5: quietAfter: seconds of quiet after she runs before Ellen speaks
    scannerLines: ['gas.scanner.1', 'gas.scanner.1b', 'gas.scanner.1c', 'gas.scanner.2'], // Session 18: more of it, now it takes a battery (then Wyatt's gas.scanner.wyatt on its own)
    scannerGap: 2.5, scannerAfter: 4, scannerHear: 25, scannerReactWithin: 60, // (scannerHear: metres from the scanner the chatter carries) // Nov 15: seconds of static between the scanner's bits of chatter; before Ellen's word after them
    lineGap: 12, // Session 17 (Aaron: one idea at a time over the radio): seconds before a follow-up on another subject
    shelterTalkDistance: 10, // Session 15b: metres past the clearing's edge, leaving: the family's word about the shelter and the shovel
    backDoor: { openDistance: 1.8, swingSeconds: 0.6 }, // Session 15b (Aaron): the stockroom's back door opens for Tom, out onto the quad
    safe: { weapon: 'sniper' }, // the hunting rifle, empty
    // Session 18 (Aaron): shoot the pumps and they go up. Each island takes
    // `health` of shot damage (a few shotgun blasts, two or three rifle
    // rounds), then hisses and smokes for `fuse` seconds and blows: a big
    // blast (cars and the other island in it go up too). Once only.
    pumps: {
      health: 90,
      fuse: 1.1,
      chainFuse: 0.45, // the other island, caught in the blast
      mutantFuse: 0.35, // Nov 16: a mutant's blow into it (GasStation.pumpStruck)
      // Nov 24 (Aaron): its punches (slam, backhand, spin) no longer set a pump off: it threw Tom out
      // of the shop and blew the forecourt up swinging at him; then its charge too. Only its leap's landing.
      mutantSetsOff: ['leap'],
      hitRadius: 1.4, // metres from a pump unit's centre (frame) that a shot counts on
      blast: { radius: 8, damage: 320, playerDamage: 60, edge: 0.25, knockback: 3.5, shake: 1.5, alert: 140 },
    },

    look: {
      // Dec 24: the shop's own inside (its shelves, Earl's carved Bigfoot, the office, the stockroom) is made ahead of time: tools/rooms/store.py.
      glassOpacity: 0.82, // grimed: you can barely see in (or out)
      forecourtLift: 0.04, // metres above the ground
      island: { length: 3.8, depth: 1.1 }, // a pump island's kerb
      sign: { width: 3.6, height: 2.25 }, // the HOME OF BIGFOOT board
      // Session 19 (style pass 2): lap siding (rows every `step` m from
      // `from` up, `out` proud of the wall); the roof's AC unit (frame x, z); the
      // forecourt's grid (cells), oil darkening round the pumps, mottling,
      // expansion joints every `joint` m, cracks, weeds; the canopy's light
      // boxes ([x, z] from its middle); the band peeled at its low corner.
      siding: { from: 0.3, step: 0.34, out: 0.025, height: 0.035 },
      roofUnit: { x: 3.5, z: -11.5 },
      forecourt: { cellsX: 52, cellsZ: 28, oil: 0.55, mottle: 0.3, joint: 4.2, cracks: 9, edgeWeeds: 26 },
      windowLit: 0x5a5236, // Dec 22: the grimed windows, the shop's light behind them
      signGlow: 2.4, // Dec 22: the HOME OF BIGFOOT board and the fascia's letters, lit from inside
      canopyLights: [[-6, -1.2], [-6, 1.2], [-1.2, -1.2], [-1.2, 1.2], [3.6, -1.2], [3.6, 1.2], [7.2, 0]],
      peel: { x: 1.2, yaw: 14, tilt: 0.45 },
      weather: { keepBright: [0xd8e4cc, 0xffd49a, 0x5c7680, 0xff5a48], rust: [0x232426, 0x3a3a2a, 0x2a3a2c, 0x3a3a38, 0x2e2a22, 0x2c2a26, 0x3a3c3a, 0x34342c, 0x2e3430] }, // (keepBright: what's lit: the tubes, the lamps, the coolers, the neon)
      // Dull and dark: pale props glare under the torch (Aaron).
      colors: {
        // Session 19 (style pass 2).
        wallLap: 0x4c463c,
        gutter: 0x2c2a26,
        acUnit: 0x3a3c3a,
        acGrille: 0x1a1a1a,
        tubeLit: 0xd8e4cc, // Dec 22: the power's on: the canopy's light boxes, the bulkhead lamps
        lampLit: 0xffd49a,
        lampCage: 0x24262a,
        joint: 0x262624,
        crack: 0x1c1c1a,
        weed: 0x28301c,
        plinth: 0x34342e,
        debris: 0x1e1c1a,
        canopyUnder: 0x363632,
        lightBox: 0x2e2e2c,
        iceChest: 0x3a4448,
        iceLid: 0x343c40,
        iceLabel: 0x22344a,
        oilCans: [0x3a2a1a, 0x1c2a3a, 0x3a3a1c, 0x2a1c1c],
        propaneCage: 0x34342c,
        propane: 0x4a4a46,
        airPump: 0x2e3430,
        tyre: 0x121212,
        pallet: 0x3a3020,
        slab: 0x3a3936,
        wall: 0x5a5448, // weathered pale siding, dirty
        wallInside: 0x34302a, // Session 15b (Aaron): everything inside glared under the torch: darker
        trim: 0x4a4c4e,
        glass: 0x1c2224,
        roof: 0x2a2826,
        fascia: 0x3a3630,
        door: 0x2a2018,
        metal: 0x232426,
        screen: 0x121614,
        concrete: 0x363633,
        stain: 0x22221f,
        kerb: 0x4a4a46,
        kerbTop: 0x3a3a36,
        pump: 0x4a201c, // faded red (Session 19: darker, it glowed red by moonlight)
        scorch: 0x141210, // Session 18: a blown pump's stumps and the scorch round it
        pumpTop: 0x4a4a46,
        hose: 0x1a1a1a,
        bin: 0x3a3a2a,
        canopy: 0x4a4a46,
        canopyBand: 0x5a2a22,
        post: 0x3a3a38,
        signFrame: 0x2e2a22,
        dumpster: 0x2a3a2c,
        bag: 0x1a1c1a,
      },
    },
  },

  // Session 17 (Aaron: more breadcrumbs from the family): seconds stuck on a
  // step (story/Objectives.js) before its hint line (dialogue.json hint.<id>).
  objectives: { hintAfter: { default: 100, note: 60, scanner: 80, tapes: 60, planeLoot: 25 } }, // Session 33: planeLoot: Wyatt says so soon if the grey's left unsearched

  // Escaping the witch early in the run (Session 17, Aaron; story/WitchEscape.js):
  // until the cordon's crossed, while she's attacking within `range` metres,
  // ESCAPE THE WITCH on screen and the family say to run (or take the quad,
  // within quadRange); she's gone once she's been off him goneAfter seconds.
  // Session 18 (Aaron): the stop at home on the ride back from the storm shelter (story/HomeStop.js).
  homeStop: {
    enabled: false, // Round 2: the stop at home after the shelter is Night 2's prep now (encounters/NightTwo.js)
    callDistance: 110, // metres from the compound's centre: Wyatt's word to stop in
    insideMargin: 1, // metres inside the fence that count as home
    hintPad: 'The ledger (comms room): repair and upgrade the fence · a battery tops up the fence box',
    hintKey: 'The ledger (comms room): repair and upgrade the fence · a battery tops up the fence box',
    hintSeconds: 9,
  },
  witchEscape: { range: 45, goneAfter: 6, cooldown: 90, quadRange: 70, outpostRange: 180 },

  // The overrun military outpost (Session 17, M9.4; encounters/Outpost.js,
  // data/outpost.json, render/OutpostProps.js; DESIGN.md "Overrun military
  // outpost"). The gateway south: the approach waves, the watchtower and its
  // rounds, the barricade's peak, the compound, the checkpoint.
  outpost: {
    // The dead at their posts (Dec 25, docs/OUTPOST_PLAN.md; encounters/OutpostGarrison.js; where they stand:
    // data/outpost.json garrison). All of them from the start, no waves.
    garrison: {
      near: 110, // metres from the middle: they're there, and looked after, within this
      unaware: 0.5, // their eyes, as a share, till one first goes for him
      earshot: 26, // metres: a shot this near brings one at once; from further, they come on in lots...
      lot: { size: 4, every: 6 }, // ...this many, this many seconds apart, the nearest first
      memory: 30, // seconds one sent after him keeps after him
      last: { count: 3, every: 10, timeout: 120 }, // this few left, and there's been a noise: they come looking for him (every seconds); after timeout, any stuck somewhere don't count
      lostAt: 150, // metres from the outpost: one out this far, not chasing, has lost him (a stray)
      din: { radius: 130, mill: 2.2, breakDistance: 2.5 }, // the machine gun going: who hears it, how close in they crowd, and how near Tom has to be to be noticed instead
    },
    // The brood at C-9 (Dec 25; encounters/Brood.js; where they hang: world/broodLayout.js).
    brood: {
      health: 20, // a service rifle round bursts one
      hitRadius: 0.36,
      quiet: 5, // seconds of nothing after they're woken before the first tears
      after: { few: 4, latest: 20 }, // the gun's gone up: they're woken once this few soldiers are left, or this many seconds later
      every: [6, 3], // seconds from one to the next: at first, and once `over` have hatched
      over: 7,
      shake: 2.6, // seconds the next one shakes for
      most: 8, // in the air at once
      wakeWithin: 16, // metres: a shot this near them wakes them...
      blastWakes: 30, // ...or a blast (the machine gun's is 39 m off: `after` is its own)
      holdBeyond: 90, // metres: with him further than this, nothing hatches
      plantRange: 2.4, // metres from a cocoon a charge can be set in the heap
      heapRadius: 5,
      pace: { dartEvery: [2, 3.4], dartCount: [1, 1] }, // they come at him less often than a swarm does: it's the number that grows
      lamps: { share: 0.85, torchShare: 0.4 }, // the floodlights lit: how many of them go to those instead, and with his torch on
      screamAfter: 3, // seconds after the last of them: the Mothman, a long way south
      clearAfter: 5.5, // ...and after that, the all-clear
      look: {
        albedo: 0.62, // the torch is strong up close
        colours: { silk: 0x4a3f30, silkDark: 0x1c1712, inside: 0x0c0806 },
        glow: 0xff7a22, // what's in them
        asleep: 0.34,
        stirring: 2.4,
        ember: 0xff3a08,
        emberGlow: 1.5,
        emberSeconds: 45,
        burnSeconds: 26,
        bits: 0x4a3626,
        seen: 170, // metres: further off, they aren't drawn
      },
    },
    // The watchtower: rounds in the snipers' nest (DESIGN: guaranteed), the climb.
    tower: { rounds: 10 },
    // The gun pit's machine gun (Session 17, Aaron: a taste of the turret without overpowering the early game): dead until
    // Tom fits a battery (hold X with one in his pack). Dec 25: it whines for `whine` seconds, then swings onto the nearest
    // of the dead within `range` and fires `rounds`, one every `every` seconds, and all of them come to it; it jams for
    // `overheat` seconds (up to hold.seconds more, while any within hold.within are still on their way) and blows up, with
    // the ammunition stacked round it.
    turret: {
      rounds: 25, // Session 18 (Aaron: underpowered, over too fast): was 15 every 0.42 s
      every: 0.6,
      damage: 70,
      range: 40,
      turnRate: 3.2, // radians a second
      aimed: 0.1, // radians off: it fires
      whine: 5,
      blind: 1.2, // seconds with nobody to shoot at before it fires anyway
      overheat: 3,
      hold: { seconds: 7, within: 32 },
      fitSeconds: 1.2,
      fitRange: 2.4,
      blast: { radius: 8, damage: 360, playerDamage: 34, edge: 0.38, knockback: 3.5, shake: 1.4, alert: 60 },
    },
    // The beetles' crates (pass 4): the first time Tom comes within autoBreak
    // of one (past the barricade, no fight on) it breaks open by itself.
    // Session 18 (Aaron, after playing it): one breaks open by itself as Tom comes near; the second one he
    // opens sets all the rest off together, `stagger` seconds apart (the nearest first).
    crates: { autoBreak: 8, pryRange: 1.5, hearScratch: 10, stagger: [1, 2] },
    c7Distance: 9, // metres from the Mothman's container's torn-open end: its sweep (Session 18: it's by the road in, 35 m north-east of the tower)
    c7MaxNear: 0, // Plan #3: was 2 (wave 1 by day is 2, so C-7 could play mid-wave). Session 18 (Aaron): the sweep plays with at most this many of the dead about (never from the quad)
    // Session 18 (Aaron: after the fight it all "layers on top of each other"): after each of the
    // compound's beats (the all-clear, the beetles, C-4, C-7, the dogfight) the next one that comes by
    // itself (the beetles' crates, Wyatt's ask to scope, C-7's sweep) waits this many quiet seconds
    // (no cutscene, no one talking). What Tom does himself (hauling C-4, raising the scope) never waits.
    beatGap: 15,
    resinOpenSeconds: 2.2, // Session 17: C-4's doors swinging open (the reveal)
    sweepDistance: 76, // metres from the centre: the arrival sweep (once the call's come)
    eastBeyond: 18, // Round 2: Tom this far east of the middle when the approach starts: he's come in by the tear in the fence (the cemetery track)
    sweepLatest: 62, // Plan #16: the sweep waits for Ellen's line, but not past this close
    gateLineDistance: 88, // Plan #16: 'come home if it goes bad' this close to the centre (the road gate is about 85)
    nightPass: { warnAt: 120, holdWithin: 60, passedWithin: 45 }, // Plan #18: her pass at nightfall: Wyatt's warning within warnAt of the centre; beats wait while she's within holdWithin; she 'passed' once she's come within passedWithin and gone back past holdWithin unnoticing
    justUsLeaving: 26, // Plan #17: metres south of the centre (toward the checkpoint): 'It's just us now' plays here at the latest
    callAfterDawn: 9,
    dogfightAfterGap: 2, // Nov 15: seconds after the dogfight's cutscene before Ellen's line on the plane
    callAfterGlimpse: 15, // (20 till Dec 27: half a minute with nothing to do)
    callFightRange: 30, // Nov 15 (the farm's plan): 20 quiet seconds in a row (no line, no cutscene, nothing hostile within callFightRange m), not 6 // Aaron (Nov 14): seconds after the Mothman's glimpse at the farm before Ellen sends Tom on to the outpost // Round 2: seconds after Night 2's dawn: Ellen's call to adventure (after the dawn lines)
    callRoundsAfter: 30, // (Plan #3: no longer played.) Session 17: seconds after Ellen's call, Wyatt on the soldiers' rounds (on its own)
    // (Session 18: Wyatt's ask to look through the scope now waits for beatGap's quiet, not a fixed time.)
    combatRange: 30, // metres: a living zombie or beetle this close is a fight on (the C-7 sweep waits)
    arriveInset: 6, // metres inside the clearing's edge: outpostEntered
    interactRange: 1.4,
    hold: { climb: 0.8, search: 1.0, rounds: 0.8, read: 0.5, crate: 1.6 },
    look: {
      // Session 19 (style pass 2): the dressing. net: the camo net over
      // the gun pit (size m square, height at its poles, sag, cells, the
      // share of cells torn out, tatters, darker patches). wire: the
      // concertina out in front of the sandbag runs (`out` m past the
      // bags, runs `run` m with `gap` m breaks, its radius and pitch, the
      // share trampled flat). generator: by the comms hut (from its middle).
      // brass: spent casings on the ground.
      // Session 19 (Aaron): working floodlights. pool: real point lights,
      // always in the scene, given to the lit floodlights nearest the camera
      // (within range m, fading over the last fade m); their colour,
      // intensity, reach and decay; each light sits `ahead` m out in front of
      // its lamp heads and `drop` m below them. glass: a lit head's colour;
      // halo: the soft glow round it (night only). night: the hours they
      // show (on from `on`, off at `off`, easing over `ramp` hours).
      // fitRange / fitSeconds: fitting the generator its battery.
      floods: {
        pool: 3,
        color: 0xe4ecff,
        intensity: 150,
        distance: 38,
        decay: 1.3,
        range: 80,
        fade: 15,
        ahead: 6,
        drop: 3,
        glass: 0xf4f6ff,
        halo: { color: 0xdce6ff, size: 2.6, opacity: 0.6 },
        night: { on: 18.75, off: 6.75, ramp: 0.75 },
        fitRange: 1.8,
        fitSeconds: 1.4,
        hintRange: 22, // Session 19 round 3 (Aaron: the family prompt it): Wyatt points it out the first time Tom's this close, the approach on
      },
      dressing: {
        net: { size: 5.2, height: 2.5, sag: 0.38, lumps: 0.16, cells: 12, holes: 0.1, tatters: 18, patches: 10 },
        wire: { out: 1.6, run: 7, gap: 1.2, radius: 0.42, pitch: 0.32, flat: 0.3 },
        generator: { cables: 1 }, // Session 19 (Aaron): out in the open (round 3: at the tower's foot; outpost.json floods.generator); cables to this many of the nearest floodlights
        brass: { barricade: 120, gunPit: 60 },
      },
      weather: { rust: [0x2a2c2a, 0x1c1e1c, 0x34382a, 0x3a2a20, 0x2a3034, 0x2e2e2a, 0x1e1e1c, 0x2e3228, 0x26241e, 0x1e1e1c] },
      colors: {
        sandbag: 0x3a3424,
        sandbagDark: 0x2c271a,
        sandbagTie: 0x22201a,
        steel: 0x2a2c2a,
        steelDark: 0x1c1e1c,
        wire: 0x2a2a28,
        olive: 0x343a26,
        oliveDark: 0x262b1c,
        canvas: 0x30341f,
        canvasDark: 0x24271a,
        timber: 0x382c1e,
        timberDark: 0x261e14,
        concrete: 0x3a3a36,
        lamp: 0x1e1e1c,
        lampGlass: 0x2c2e2a,
        containerA: 0x34382a, // olive drab
        containerB: 0x3a2a20, // rust brown
        containerC: 0x2a3034, // blue-grey
        containerD: 0x2e2e2a,
        rust: 0x3e2414,
        scorch: 0x0c0a08,
        gouge: 0x6a685e, // Session 17: claw gouges scrape the paint back to bare steel (pale: they show)
        flatbed: 0x1e1e1c,
        tyre: 0x121212,
        resin: 0x8a5a14,
        husk: 0x3a3424,
        chain: 0x26241e,
        crate: 0x3a2e1c,
        crateBand: 0x22201c,
        crateStencil: 0x5a5440,
        locker: 0x2e3228,
        desk: 0x2e2a22,
        radio: 0x22261e,
        paper: 0x5a564a,
        helmet: 0x343a26,
        pack: 0x30321f,
        rifle: 0x1a1a18,
        can: 0x2e3a22,
        casing: 0x6a5420,
        blood: 0x1c0806,
        void: 0x050505,
        // Session 19 (style pass 2).
        net: 0x2e3220,
        netDark: 0x22261a,
        razor: 0x34342e,
        cable: 0x121212,
        generator: 0x262a1c, // Session 19: darker than the olive (it glared under the torch)
      },
    },
  },

  // Earl's quad bike (Session 15b pass 3, Aaron: "too much walking and
  // running"; world/Quad.js). Speeds in m/s: Tom walks 3.6, sprints 7.2.
  // The Pruitts' storm shelter (Session 16; encounters/StormShelter.js,
  // data/stormShelter.json). Aaron: small and a bit shabby (Earl dug it).
  stormShelter: {
    // The horde holding the hatch (Aaron: 12 citizens), there through the
    // day: put there as Tom comes within `hordeDistance` of the clearing's
    // edge, lingering round the hatch; Earl stands among them (variant
    // 'earl'). While Night 1's sigil is still in the ground, more climb out
    // of it (one every `riseEvery` seconds while fewer than `count` are
    // up and Tom's within `riseRange` of it), by day too; dug up, that stops.
    // worms: Dec 27 (Aaron): they're all worm people (config.wormPeople), but Earl.
    horde: { count: 12, worms: true, riseEvery: 6, riseRange: 60, memory: 20 },
    hordeDistance: 70,
    hordeEarly: 22, // Round 2: before the family send him there (the shelter's beside the gas station now), only this close
    spade: { x: 4.2, z: -12.5, look: { seed: 8, worn: 0.8, muddy: 0.7, paint: 0x262c2c, steel: 0x6a6864, edge: 0x9a9c9a, rust: 0x5a3620, earth: 0x44382a, wood: 0x6e6250, hand: 0x3a3026 } }, // Round 2: Earl's spade by the track in (the shelter's frame), for a Tom with no shovel
    // Session 16 (Aaron, on the quad): the sweep comes this far up the path
    // from the clearing's edge, so there's time to see the horde, get back
    // on the bike and plough into them.
    sweepDistance: 32,
    interactRange: 2.8, // metres to the hatch (Session 16, Aaron: from further out, it's on a mound) or the keys
    roomRange: 0.9, // metres to a search point below (the room's small)
    // Session 21: the room below is an interior (world/Interiors.js). shaft:
    // metres the shaft over the ladder rises above the ceiling to the hatch;
    // light: its own (an earth room under a thrown-back hatch: dim, warm-grey).
    interior: {
      shaft: 1.6,
      tv: { out: 0.5, color: 0x6f93ff, intensity: 5, distance: 7, decay: 1.3 }, // Dec 27: Earl's TV, left on (world/PlaceLights.js)
      light: { ambientDay: 3.2, ambientNight: 1.8, ambientColor: 0x9a9080, fogColor: 0x080706, fogNear: 5, fogFar: 30 }, // (ambientNight 1.1 till Dec 27) ambientDay / ambientNight: daylight down the hatch by day, less by night (blended by the hour)
    },
    keysRange: 1.8,
    // Plan #14: Earl stays at his hatch until Tom's within wakeAt metres (or hurts him, or digs the hatch);
    // Wyatt knows him when Tom's within seenAt and seenWhenLeft or fewer of the twelve still stand.
    earl: { wakeAt: 4, seenAt: 20, seenWhenLeft: 3 },
    // Plan #9: once the shelter's called, the day holds holdBeforeDusk seconds short of dusk until Tom
    // first goes down the hatch, leaves releaseDistance metres from it with the keys, or holdMax seconds held.
    duskHold: { holdBeforeDusk: 25, holdMax: 240, releaseDistance: 60 },
    hold: { digHatch: 2.6, openHatch: 1.0, climbDown: 0.8, climbUp: 0.8, keys: 0.8 },
    look: {
      // Session 19 (style pass 2): the keys' glint and the colouring book's pale pages stay bright (on purpose); rust on the hatch and the tins.
      weather: { keepBright: [0xffe8a0, 0x8a8070], rust: [0x2a2a2a, 0x34281c, 0x3e2e1e, 0x2e3a2a, 0x4a1c14] },
      // Session 19: up top, the mound's sod patches, grass tufts, roots
      // and stones, and the tarp (from the hatch, m); below, the floor's
      // boards, the walls' plank width, the roots through the ceiling
      // ([x, z, length] room-local), a cobweb's size, the hung lamp, the
      // coat, the calendar, the spilled earth (room-local).
      mound: { sod: 6, tufts: 16, roots: 5, stones: 9, tarp: { x: 1.3, z: 1.1, w: 1.6, d: 1.3 } },
      room: {
        floorBoards: 13,
        plankWidth: 0.2,
        roots: [[-0.9, -0.3, 0.45], [0.6, 0.9, 0.3], [-0.2, 1.05, 0.55], [1.1, -0.6, 0.25]],
        web: 0.35,
        lamp: { x: -0.6, z: -0.2 },
        coat: { x: -1.47, z: -0.85, yaw: 90 },
        hatchetNails: { x: 0.85, y: 1.52 }, // under its head, either side of the handle
        calendar: { x: 0.2, z: 1.27 },
        spill: { x: 1.2, z: 1.0 },
      },
      colors: {
        // Session 19 (style pass 2).
        sod: 0x26281a,
        grass: 0x2e3420,
        root: 0x2a1e12,
        stone: 0x34322e,
        tarp: 0x242a20,
        web: 0x4a4a46,
        coat: 0x2e3a24,
        calendar: 0x4a463c,
        calendarTop: 0x3a1c16,
        earth: 0x2a2014,
        earthDark: 0x1a140c,
        leaves: 0x2c2414,
        timber: 0x3a2e20,
        timberDark: 0x261e14,
        rust: 0x4a2a16,
        metal: 0x2a2a2a,
        brass: 0x6a5420,
        glint: 0xffe8a0,
        hatch: 0x34281c,
        hatchRib: 0x3e2e1e,
        void: 0x020202,
        lantern: 0x2e3a2a,
        glass: 0x5a5a4e,
        duffel: 0x283020,
        strap: 0x161616,
        jerrycan: 0x4a1c14,
        plank: 0x33271a,
        plankDark: 0x251c12,
        ceiling: 0x1e1810,
        mattress: 0x3a3830,
        blanketA: 0x3a1a16,
        blanketB: 0x1c2638,
        pillow: 0x4a4638,
        jug: 0x3a4248,
        tinA: 0x4a3418,
        tinB: 0x2a3a2a,
        tableTop: 0x3a2c1c,
        game: 0x3a2a3a,
        colouring: 0x8a8070, // Session 18: pale open pages (it read as a second diary in the torch)
        crayonA: 0x7a2a1a,
        crayonB: 0x2a4a7a,
        tv: 0x1e1c1a,
        screen: 0x0a0e0c,
        vcr: 0x161616,
        tape: 0x2a2826, // Session 25: one tape, half out of the VCR (it was a box of them)
        tapeLabel: 0x6a6450,
        vcrLight: 0x8a2018,
        screenOn: 0x3a62d8, // Dec 27: the TV, left on
        toy: 0x4a3420,
        cot: 0x2a3020,
        diary: 0x3a1410,
      },
    },
  },

  quad: {
    skipParked: { out: 7, side: 4.5 }, // Session 21 (Aaron): after Skip intro it waits outside the station's gate: metres out past the gate, and to the side of the path
    parked: { x: 7.5, z: -17.6, yaw: 180 }, // in the gas station's frame (gasStation.json): behind the store, by the stockroom's back door, nose to the trail
    maxSpeed: 13, // about 47 km/h on a pathway (nearly twice a sprint)
    reverseSpeed: 3.5,
    acceleration: 5, // m/s each second on the gas
    brake: 12, // stick back while moving
    coast: 2.5, // off the gas
    steerRate: 1.9, // radians a second at full lock, once it's rolling
    steerFullAt: 3, // m/s: below this the steering's weaker (it can't turn on the spot)
    steerFastLoss: 0.45, // share of the steering lost at top speed
    undergrowthMultiplier: 0.35, // off the pathways the brush holds it to about a third
    radius: 0.85, // its body against trunks and walls
    parkedRadius: 1.0, // solid while it's parked
    bumpSpeed: 2, // a bump below this is just a nudge
    bumpKeep: 0.25, // share of the speed kept after hitting something solid
    bumpShake: 1.2,
    eyeHeight: 1.6, // Tom's eye above the ground in the saddle
    seatBack: 0.4, // ...and this far behind the quad's middle (the handlebars show at the bottom of the view)
    mountRange: 2.2,
    mountSeconds: 0.6,
    dismountSeconds: 0.5,
    dismountSpeed: 1.5, // m/s: slow down to get off
    tellControls: 1, // Dec 22: the controls are spelled out the first time he gets on (till he's moving), then not
    // Dec 22: at full speed the view opens to fov x its own and leans `lean` radians into a full turn; a puff of dirt
    // off a back wheel every dustEvery seconds (oftener the faster) from dustFrom m/s.
    feel: { fov: 1.12, lean: 0.045, ease: 4, dustFrom: 4.5, dustEvery: 0.09 },
    stepOff: 1.3, // metres to the side he steps off
    // Dec 22 (Aaron: "jump off moving quad... ghost the quad into the clearing"): A, going faster than dismountSpeed.
    // He goes off to the side he's steering (else whichever's clear), keeping `carry` of its speed and `out` m/s
    // sideways, `hop` m/s up, and lands crouched. It rolls on straight ahead, slowing by `coast` m/s each second (`brush`
    // in the undergrowth), till it's down to `stop` m/s.
    bail: { carry: 0.75, out: 5, hop: 2.4, shake: 0.7, coast: 1.7, brush: 4, stop: 0.4 },
    wheel: { radius: 0.32, width: 0.26 },
    parkedSteer: 0.45, // Dec 27: how far round its front wheels are left when nobody's on it (-1 left .. 1 right)
    // Into the dead at speed (scaled by speed: full at maxSpeed). A citizen
    // has 60 health at level 1: a full-speed hit drops one.
    ram: { minSpeed: 4, reach: 0.9, damage: 70, mutantScale: 0.4, stagger: 0.8, knockback: 4, keep: 0.75, mutantKeep: 0.15, shake: 0.5,
      // Nov 25 (Aaron: "a homemade spiked ram on the front of the quad", for fighting only: permanent, no fuel, no
      // noise, the quad handles the same): a bear trap's jaws off the moonshiners' holler, bolted across the front rack
      // (story flag quadRam). These replace the plain ram's numbers; the rest (speed lost on a hit) stay.
      spiked: { damage: 140, mutantScale: 0.8, reach: 1.05 } },
    ramFitSeconds: 3, // hold X by the quad with the jaws (ramPart) to bolt them on
    // The engine carries: every `every` seconds, the dead within idle..full metres (with speed) come.
    noise: { every: 1.5, idle: 25, full: 60 },
    witchSpeedScale: 1.6, // Aaron: the witch is faster while Tom's on it
    // Session 16 (Aaron): a headlamp of its own, to see further ahead
    // riding. On as Tom gets on in the dark (daylight under `autoBelow`),
    // and when night falls while he rides (unless he's switched it off this
    // ride); off as he gets off. The 'headlamp' button toggles it (D-pad
    // right: the torch is D-pad left; first aid's off in the saddle anyway).
    // No shadow (the torch keeps the game's one). At (0, y, front) on the
    // quad, aimed `aimDistance` ahead and `aimDrop` down.
    headlamp: { autoBelow: 0.35, color: 0xfff4dc, intensity: 900, distance: 80, decay: 1.4, angle: 17, penumbra: 0.5, y: 0.82, front: -1.02, aimDistance: 25, aimDrop: 0.8, lens: 0xfff2c8,
      glare: { fullDistance: 9, minFactor: 0.04, response: 10, spread: 0.18 } }, // Session 16 (Aaron): dims up close on trees, cars, rocks (as the torch)
    // Session 16 (Aaron): one of the witch's snares ridden over wraps round
    // the front wheel: it stops dead, Tom gets off (he's free), and taps X
    // by it `presses` times to free the wheel (the effort drains if he stops).
    snare: { presses: 6, decay: 0.15, shake: 0.9, range: 2.2 },
    // Dark: the torch is right on the handlebars and the tank from the saddle (it glared them white).
    // Round 2 (the polish pass): more of it to colour: the plastics' darker panels, the engine, the pipe, the
    // shocks' springs, the district's stripe, the gauge's face, the tail lamp (and its glow), the plate, and
    // what's strapped on (rope, a jerry can, a tool box, a bedroll). Dark, as everything the torch meets.
    look: { ramSteel: 0x4a4640, ramRust: 0x5a3420, tyre: 0x101010, hub: 0x2a2a28, frame: 0x1a1a1a, body: 0x2a3018, bodyDark: 0x1c2112, seat: 0x161412, rack: 0x141414, metal: 0x26272a, grip: 0x0c0c0c, lamp: 0x3a3a30, engine: 0x2e2e2c, pipe: 0x3a2e24, spring: 0x4a3a12, stripe: 0x5a4a14, gauge: 0x3c3a2c, tail: 0x4a100c, tailGlow: 0x7a0c08, plate: 0x46463c, rope: 0x4a3c24, can: 0x4a1410, box: 0x2a2014, roll: 0x2c3438 },
  },

  // Dec 22 (Aaron): the radio on every vehicle Tom drives, and the decoy it makes when he leaves it on
  // (world/VehicleRadio.js). LB or RB aboard: on, off. Songs: public/audio/music/radio1.mp3, radio2.mp3 ... (none: dead
  // air); between them: spot1.mp3, spot2.mp3 ... (the news, an advertisement: Aaron may make some).
  vehicleRadio: {
    station: '98.3 FM  Alder County Radio', // Dec 22 (Aaron: "a little thing to the top left of the screen showing the radio station you're listening to")
    left: 120, // seconds it plays with nobody aboard before its battery goes (getting back on starts that again)
    // The dead within `radius` metres of it that can't see him come and stand round it, about `ring` metres off.
    // rolling: metres, for the quad rolling on by itself (its engine).
    lure: { radius: 45, rolling: 30, ring: 3.2 },
    hush: { range: 9, carries: 0.5 }, // small noises this near it carry only this share as far (config.stealth.startle)
    // Its sound: how loud aboard, and at its own side when it's left; metres it carries; a small speaker's band (Hz),
    // `far` its top at the edge of hearing; the hiss under a song, and with no song; the dip under talk; the last
    // seconds of its battery, sinking. (Aaron, playing: "simply too loud": the two levels were 1.05 and 1.3. How far
    // the dead hear it is lure.radius, not these. And again: "if the quad radio is on, but you're not on the bike, the
    // volume is about halved once again": left was 0.55.)
    speaker: { aboard: 0.45, left: 0.26, range: 75, bottom: 320, top: 4200, far: 1100, honk: 5, hiss: 0.008, deadAir: 0.07, underTalk: 0.85, sinks: 6 },
    // Dec 24 (Aaron: "put a stereo system in Earl Pruitt's house"): the same station over Earl's two big speakers.
    // level: at its side; range: metres; outside: this share of it out of doors; the rest as speaker's.
    stereo: { level: 0.34, range: 26, outside: 0.45, bottom: 55, top: 11000, far: 5000, honk: 0, hiss: 0.004, deadAir: 0.05, underTalk: 0.5 },
    // Dec 24: what's between the songs (data/radioSpots.json). hear: how loud it has to be where he is for him to make out
    // the words (about 28 m from a vehicle, 12 m from the stereo indoors). Till a take's in: words a second, the pause after each line, and before the
    // first (seconds).
    spots: { hear: 0.1, words: 2.6, pause: 0.7, lead: 0.8 },
  },

  // Dec 22 (Aaron): the greys' shield and flit for Tom (combat/AlienShield.js). Debug menu only for now (Player).
  // One battery for both; only driving the alien quad fills it.
  // Part Two: the alien terminal, towed home behind the alien quad (world/Terminal.js, render/terminalModel.js).
  // hitch: metres behind the quad's middle; length: hitch to its axle. screen: [w, h] m; mast: m, stood up. yardInside:
  // this far inside the fence to stand it up. range: how near he works it; drawWithin: the screen's drawn this near.
  terminal: { hitch: 1.05, length: 1.6, screen: [1.5, 0.56], mast: 0.85, setUpSeconds: 1.9, takeSeconds: 0.9, range: 2.8, drawWithin: 26, yardInside: 1.5, radius: 0.85 },

  alienShield: {
    // Dec 27 (Aaron: "shotgun doing bonus damage against the alien shield is a good idea"; not told before the first of
    // them's fought: the aliens' own film says so afterwards): x its damage to a shield, by weapon. Bare: as ever.
    tornBy: { shotgun: 1.5, autoShotgun: 1.5 }, // (2 at first; Aaron, the same night: "might be a bit overpowered")
    color: 0x5fd8ff, // the grey's own orb, a little greener
    // fillSeconds: of driving (over minSpeed m/s), empty to full.
    // cells: how many the gauge shows it as. (Aaron, Dec 22: "triple the usage": everything below takes a third of what it did.)
    battery: { capacity: 100, cells: 5, fillSeconds: 40, minSpeed: 3 },
    // lastsSeconds: up and untouched, full to empty. perDamage: battery for each point of damage it stops.
    // least: battery it takes to put it up.
    shield: { lastsSeconds: 90, perDamage: 1 / 3, least: 2, flashSeconds: 0.45, burstShake: 1.4, hitShake: 0.35 },
    // (Aaron, Dec 22: "not very flitty ... cover more ground": it was 9 m in 0.32 s at one speed; the grey's own takes
    // 0.16 s.) ease: 1 is one speed all the way; more, harder off the mark and slower into the end. round: he slips
    // round a trunk or a post this thick (its radius, m) or less; anything more stops him.
    // cost: battery (fifteen to a full one). stick: how far forward the stick must be. shieldFor: seconds the shield stays
    // up after. noise: metres. damage: the dead (mutantScale of it to a mutant; other: the witch, a grey, a beetle and
    // the rest). reach: metres round him, past the target's own radius; height: how far up it reaches. reel: seconds the
    // witch is thrown off. stoppedBy: anything big at least this wide (m) stops him, if it lives.
    flit: { cost: 6.6, metres: 18, seconds: 0.2, ease: 1.7, round: 0.7, rest: 0.25, stick: 0.5, shieldFor: 1.5, noise: 45, damage: 150, mutantScale: 0.4, other: 60, reach: 0.75, height: 1.9, stagger: 0.8, knockback: 7, reel: 1.2, stoppedBy: 0.3, shake: 0.35, hitShake: 0.5, bumpShake: 0.9, puff: 18, fov: 1.3,
      tower: { metres: 9, seconds: 0.18 } }, // aboard the mothership: it's all short floors and edges
    // Part Two (docs/PART_TWO_PLAN.md): what each kill's worth to it (battery first, then experience).
    drink: { zombie: 2, riot: 5, thrower: 6, hollow: 15, screamer: 8, mutant: 12, grey: 6, mechanic: 3, elite: 40 },
    // The three upgrades, and what the first, second and third of them cost, whichever they are.
    upgrades: ['hook', 'shield', 'flit'],
    prices: [100, 250, 400],
    // The hook: degrees off the middle of his look; thick: the radius of what it'll catch (m); short: how far off it he's
    // set down; up: where on it (m above his feet); speed: m/s.
    hook: { cost: 5, range: 26, least: 3, degrees: 7, thick: [0.05, 1.6], short: 1.1, up: 2.6, speed: 48, ease: 1.4, noise: 20, shake: 0.3, lookEvery: 0.1 },
    // The better shield as it bursts.
    burst: { radius: 6, damage: 30, knockback: 14, reel: 1.5 },
    // The light that comes to his wrist: bits a kill, seconds on the way, size (m), how far it rises first.
    wisps: { max: 72, bits: 3, seconds: [0.45, 0.8], size: 0.16, rise: 0.9, color: 0x5fd8ff, wrist: { side: -0.3, down: 0.35, ahead: 0.45 }, glint: 0.32, line: 0.02 },
  },

  // ---- Experimental vehicles (debug menu only: "Experimental vehicles") ----
  // Built to try out, not yet in the story (maybe end-of-game unlocks).
  // Brought to Tom from the debug menu; not saved, not on the map.

  // The ute (world/Ute.js, render/uteModel.js): a right-hand-drive farm ute
  // with a heavy machine gun on a post in the tray. Tom drives from the cab
  // (the view from the driver's seat: the gauges, the mirror, his hands on
  // the wheel) and Y climbs him over into the tray to man the gun (the ute
  // handbrakes to a stop); Y again drops him back behind the wheel.
  // Riding it reuses the quad's rules where it can (getting on and off, the
  // headlamp and its glare, the engine's noise, the witch's snare).
  ute: {
    // Driving (m/s, m/s², radians). A heavier, faster thing than the quad:
    // about 85 km/h flat out on a pathway, still held back in the brush.
    maxSpeed: 23.5,
    reverseSpeed: 6,
    acceleration: 7.5, // at low speed; it falls away toward the top
    brake: 16,
    coast: 1.6, // rolling resistance off the gas
    engineBrake: 1.2, // extra drag off the gas in a low gear
    deadDrag: 5.5, // m/s² with the engine dead: it rolls to a stop
    undergrowthMultiplier: 0.42, // four-wheel drive: the brush slows it less than the quad
    brushDrag: 2.5, // m/s² extra in thick brush
    wheelbase: 3.18,
    maxSteer: 0.6, // the front wheels' lock
    steerSpeed: 2.6, // how fast the wheels turn toward the stick (rad/s)
    steerFastLoss: 0.6, // share of the lock taken away at top speed (it's twitchy otherwise)
    grip: 10, // how fast sideways sliding is killed (1/s)
    handbrake: { grip: 1.4, yawBoost: 1.7, drag: 5 }, // A / Space: the rear lets go, it slides round
    radius: 1.0, // each of its three body circles
    circles: [-1.75, 0, 1.75], // ...along it (z)
    standing: { circles: [-1.9, -0.95, 0, 0.95, 1.9], radius: 0.86 }, // ...stood still with him in it: how close the dead get (their reach is 1.25 m, centre to centre)
    bumpSpeed: 2.5,
    bumpKeep: 0.35,
    bumpShake: 1.4,
    // The gears (an old five-speed diesel): each gear's top as a share of
    // maxSpeed; it changes up at shiftUp of its range, down below shiftDown.
    gears: [0.2, 0.38, 0.58, 0.8, 1],
    idleRpm: 0.75, // x1000
    redline: 4.0,
    shiftUp: 0.92,
    shiftDown: 0.42,
    shiftSeconds: 0.3, // the drive cut while it changes
    // Suspension (the body rocking on its springs): pitch and roll per m/s² and its spring.
    suspension: { pitch: 0.006, roll: 0.012, stiffness: 55, damping: 7, maxPitch: 0.06, maxRoll: 0.07 },
    // Getting in and out (the quad's prompts), the cab's view.
    mountRange: 2.6, // from its side, by the driver's door
    mountSeconds: 0.6,
    dismountSeconds: 0.5,
    dismountSpeed: 1.5,
    stepOff: 1.9,
    eye: { x: 0.42, y: 1.57, z: 0.16 }, // in the cab (the ute's frame)
    eyeHeight: 1.57,
    restPitch: -0.2, // the cab's view rests looking a little down (the road, the gauges over the wheel) // above the ground (Tom's position is kept under his eye)
    seatBack: 0,
    view: { yawLimit: 2.0, pitchMin: -0.7, pitchMax: 0.5, recentre: 1.6, recentreRate: 2.5 }, // radians; recentre: seconds of no look before the view eases back ahead
    // The gunner: standing in the tray behind the gun.
    gunner: { back: 0.8, up: 0.52, climbSeconds: 0.45, brakeStop: 30 },
    // The gun (a heavy machine gun, belt-fed; no reloads, but it overheats).
    gun: {
      rate: 8.5, // rounds a second
      damage: 46, // a level-1 citizen falls to two
      pierce: 3, // through this many of the dead in a line
      pierceKeep: 0.7,
      range: 160,
      falloff: [40, 160, 0.6], // full damage to 40 m, 60% at 160 m
      spread: 0.45, // degrees, first rounds
      spreadMax: 1.6, // degrees, after a long burst (short bursts stay tight)
      spreadGrow: 0.07, // degrees per round
      spreadSettle: 3.5, // degrees a second it settles off the trigger
      aimSpread: 0.6, // x the spread with LT held (the view zooms)
      aimFov: 0.72,
      stagger: 0.5,
      knockback: 1.2,
      heatPerShot: 0.024, // about five seconds of fire from cold
      coolRate: 0.38, // a second, off the trigger
      coolDelay: 0.25,
      jamUntil: 0.3, // overheated: it won't fire until it's cooled to this
      kick: 0.35, // degrees of camera kick per round
      shake: 0.12,
      traverse: 9, // rad/s the gun can swing (the mount's weight; the view rides the gun)
      pitchMin: -0.38, // over the cab
      pitchMinSide: -0.8, // Session 25 (Aaron: the dead got too close to shoot): over the sides and the back it dips far enough for one at the tray's side
      pitchMax: 0.62,
      tracerEvery: 2, // every second round's a tracer
      noise: 90, // metres the dead hear it
      brass: { pool: 60, life: 2.2, bounce: 0.35 },
      rangeAssist: 0.08, // controller: radians either side where the gun's slowed over a target
    },
    // Into the dead at speed: they're thrown.
    ram: { minSpeed: 4, reach: 1.3, front: 2.75, damage: 160, mutantScale: 0.45, stagger: 1, knockback: 9, keep: 0.93, mutantKeep: 0.55, shake: 0.6, witchDamage: 60 },
    sideShove: 6, // m/s the dead are pushed away along its flanks
    noise: { every: 1.2, idle: 30, full: 80 },
    horn: { alert: 120, seconds: 0.5 }, // B / R in the cab: the dead within this come
    strikeScale: { cab: 0.5, gunner: 0.85 }, // the dead's swipes through the door, up at the tray
    witchSpeedScale: 1.6,
    // Session 25 (Aaron: "a bit bright, everything reflects more than it should; a little wider, but duller"): 1600 cd at 24 deg was.
    torchLeft: { gun: 0.05, cab: 0.16 }, // Dec 27: how much of his torch's spill is left on the dash or the gun while he's in it (the beam's put away: it whited both out)
    headlamp: { autoBelow: 0.35, color: 0xfff1d8, intensity: 850, distance: 100, decay: 1.4, angle: 30, penumbra: 0.7, y: 1.05, front: -2.6, aimDistance: 32, aimDrop: 1.1, lens: 0xfff2c8,
      glare: { fullDistance: 7, minFactor: 0.3, response: 8, spread: 0.1 } }, // dims up close (as the quad's), but the roadside trees don't kill it
    // The gun's lamp, on the shield: it looks where the gun looks (on with the headlamps, D-pad right / H).
    gunLamp: { color: 0xfff0d8, intensity: 650, distance: 80, decay: 1.4, angle: 16, penumbra: 0.55, aimDistance: 30, aimDrop: 0.4 }, // Session 25: duller too (1100 at 13 deg was)
    snare: { presses: 8, decay: 0.15, shake: 1.1, range: 2.6 },
    // The windscreen: the dead's blood on it; the wipers come on by themselves.
    splats: { pool: 8, minSpeed: 6, size: [0.07, 0.14], wipeDelay: 0.7, sweepSeconds: 1.1, sweeps: 2, fade: 3 },
    // The rear-view mirror shows what's behind (a second, small camera; every `every` frames).
    mirror: { live: true, width: 256, height: 80, every: 3, far: 70, fov: 32 },
    fuel: 0.62, // where the gauge sits (the ute doesn't run out)
    look: {
      paint: 0x47503c, // dull bush green (pale paint glares under the torch)
      dirt: 0x5a4030,
      dirtHeight: 1.1,
      dialInk: '#e6dfcc',
      dialBrightness: 1.1,
      needle: 0xff6a1a,
      dashGlow: 0x0b0806, // the cab's faint night glow off the gauges
      radioInk: '#ffb640',
      warnLamp: 0x3cff6a,
      warnBrake: 0xff2a1a,
      blood: 0x3a0606,
      flash: 0xffc070,
      gunLift: 2, // and its gun and shield, that he looks along
      madeLift: 1.35, // Dec 27: the one made ahead of time (public/rooms/ute.*), as much brighter than it's painted
      glass: 0.14, // how much its windows hide
      headLens: 0x3a3a34,
      spotLens: 0x34342e,
      tailLens: 0x3a0c08,
      brakeLens: 0x400c08,
      reverseLens: 0x3a3a36,
      lit: { head: 0xfff0d0, spot: 0xfff4e0, tail: 0x8a1408, brake: 0xff2010, reverse: 0xd8d8d0 }, // the lenses' glow when lit
      heatGlow: 0xff4a10, // the barrel at its hottest
      odometerStart: 412873.4,
      colours: {
        under: '#141414',
        rubber: '#121212',
        steel: '#3a3b3c',
        bar: '#1c1d1e',
        glass: '#0c1014',
        grille: '#0e0e0e',
        seam: '#101010',
        plate: '#5c5848',
        amber: '#5a3a10',
        alloy: '#4c4e50',
        alloyDark: '#2e3032',
        gun: '#26282a',
        gunDark: '#1a1b1c',
        shield: '#353a2e',
        shieldEdge: '#202218',
        ammoCan: '#3a4228',
        brass: '#7a5e26',
        grip: '#18120c',
        jerry: '#4a1810',
        jerryB: '#3a4228',
        crate: '#3c3a28',
        tyre: '#121212',
        tyreWall: '#1c1c1c',
        rim: '#4a4a46',
        hole: '#0a0a0a',
        hub: '#2a2a2a',
        rope: '#5a4a30',
        lining: '#565048',
        liningDark: '#38352e',
        trim: '#34312e',
        trimDark: '#161514',
        door: '#3e3a35',
        dash: '#2a2826',
        dashTop: '#22201e',
        dashDark: '#0e0e0e',
        dashSeam: '#232220',
        knob: '#121212',
        mat: '#101010',
        seat: '#4a3426',
        seatStripe: '#4a3a2a',
        wheel: '#141414',
        wheelHub: '#1a1a1a',
        glove: '#4a3622',
        sleeve: '#3a3c30',
        cuff: '#22241c',
        leaf: '#2c4a24',
        string: '#8a8070',
      },
    },
  },

  // The alien quad (world/AlienQuad.js, render/alienQuadModel.js): Earl's
  // quad as the greys rebuilt it: neon veins, glowing hubs, twin plasma
  // emitters on the front rack, a boost. RT fires plasma bolts (hold for
  // more), LT holds a charge for a big orb and lets it go; L3 / A boosts
  // for three seconds. Keyboard: left mouse, right mouse (hold), Shift / Space.
  alienQuad: {
    maxSpeed: 15,
    reverseSpeed: 4,
    acceleration: 7,
    brake: 14,
    coast: 2.5,
    steerRate: 2.1,
    steerFullAt: 3,
    steerFastLoss: 0.45,
    undergrowthMultiplier: 0.5, // it skims the brush a little better than Earl's
    radius: 0.85,
    parkedRadius: 1.0,
    bumpSpeed: 2,
    bumpKeep: 0.25,
    bumpShake: 1.2,
    eyeHeight: 1.6,
    seatBack: 0.4,
    mountRange: 2.2,
    mountSeconds: 0.6,
    dismountSeconds: 0.5,
    dismountSpeed: 1.5,
    stepOff: 1.3,
    wheel: { radius: 0.33, width: 0.27 },
    // The boost: three seconds of it, then it charges back up.
    boost: {
      seconds: 3,
      recharge: 7, // seconds from empty to full
      minToStart: 0.35, // share of the meter it needs to fire up
      speed: 30, // top speed while it burns (m/s: about 108 km/h)
      acceleration: 24,
      brush: 0.85, // the brush holds it back far less while it burns
      fov: 1.2, // the view widens
      shake: 0.25,
      ram: 2.2, // x the ram's damage
      steer: 0.75, // the steering's gentler at that speed
    },
    // The plasma: bolts from alternate emitters, a charged orb from both.
    // Session 20 (Aaron, Nov 8): its store, in the station's power units (a
    // battery is 100). Driving is free; the plasma capacitor's refill (perCell
    // units a cell) and the boost (boostPerSecond while it burns) draw on it.
    // A battery fits at its back (rearOffset metres behind its middle, within rearRange).
    power: { capacity: 1000, start: 1000, perCell: 10, boostPerSecond: 20, rearOffset: 1.1, rearRange: 1.1, fitSeconds: 0.8 },
    plasma: {
      cells: 10, // the capacitor
      recharge: 2.6, // cells a second, once it's been idle a moment
      rechargeDelay: 0.5,
      bolt: { cost: 1, every: 0.2, speed: 58, damage: 55, splash: 2.4, splashDamage: 34, radius: 0.16, life: 2.2, gravity: 2.5, knockback: 2.5, stagger: 0.6, scale: 1 },
      orb: { cost: 4, charge: 1.1, speed: 40, damage: 180, splash: 5.5, splashDamage: 130, radius: 0.34, life: 3, gravity: 1.5, knockback: 9, stagger: 1, scale: 2.4, minCharge: 0.25 },
      homing: { cone: 0.2, turn: 2.2, range: 45 }, // radians, rad/s, metres: a gentle pull toward the dead near the crosshair
      aimCone: 1.2, // radians either side of ahead it can fire (the emitters face forward)
      lights: 1, // point lights handed to the nearest balls (in the scene once the quad's been brought)
      lightIntensity: 22,
      lightDistance: 9,
      noise: 40,
      selfSplash: 0.25, // x the splash on Tom (an orb at his feet stings)
    },
    ram: { minSpeed: 4, reach: 0.95, damage: 80, mutantScale: 0.45, stagger: 0.8, knockback: 5, keep: 0.8, mutantKeep: 0.2, shake: 0.5 },
    noise: { every: 1.5, idle: 22, full: 55 },
    witchSpeedScale: 1.6,
    headlamp: { autoBelow: 0.35, color: 0x9ffff0, intensity: 1100, distance: 85, decay: 1.4, angle: 19, penumbra: 0.5, y: 0.86, front: -1.08, aimDistance: 26, aimDrop: 0.8, lens: 0x9ffff0,
      glare: { fullDistance: 7, minFactor: 0.25, response: 8, spread: 0.12 } },
    snare: { presses: 6, decay: 0.15, shake: 0.9, range: 2.2 },
    underglow: { color: 0x30ffb0, intensity: 4, distance: 4.5 },
    look: {
      tyre: 0x101010,
      frame: 0x1a1d20,
      body: 0x262c32,
      seat: 0x101214,
      metal: 0x22262a,
      grip: 0x0c0c0c,
      chitin: 0x232a32, // the greys' plating: a dark, blue-black shell
      vein: 0x24ffc0, // the neon (cyan-green)
      veinB: 0x8a5cff, // and violet accents
      plasma: 0x3cffd0,
      orb: 0x9a7cff,
      glow: 1.9, // how far past white the neon's pushed (the bloom catches it)
    },
  },

  // The dozer (world/Dozer.js, render/dozerModel.js, world/LandClearing.js;
  // experimental, debug menu only): Earl's old forestry crawler dozer. Slow
  // and unstoppable: it pushes over trees (the tall and thick hold a moment),
  // cuts trails that stay (and show on the map), shoves the dead before its
  // blade and crushes them under its tracks, pushes abandoned cars about and
  // drags them (or the dead) on its winch. The loudest thing in the woods.
  // Left stick: drive (tank steering: it pivots on the spot); RT / left mouse:
  // the blade down (it digs: bare earth); LT / right mouse: the blade right up
  // (the dead slip under it, into the tracks); B / R: the winch's hook at what
  // you're looking at (again: let go); hold Y / F: reel it in; A / Space: the
  // horn; D-pad right / H: the work lights; hold X / E (stopped): get off.
  dozer: {
    maxSpeed: 5.2, // m/s: about 19 km/h (a jog: a sprint outruns it)
    reverseSpeed: 3,
    acceleration: 2.2,
    brake: 6,
    turnRate: 0.95, // rad/s at full lock (pivoting on the spot, too)
    turnAccel: 3,
    undergrowthMultiplier: 0.88, // the brush barely slows it
    bladeLoad: 0.75, // x top speed with the blade down, digging
    pushLoad: 0.55, // x top speed pushing a car
    pileLoad: 0.06, // x top speed lost for each of the dead before the blade
    halfTrack: 0.98,
    circles: [-1.15, 0, 1.2], // its body's circles along it (z), radius `radius`
    radius: 1.28,
    bladeHalf: 1.7,
    bladeFront: -2.95, // the blade's face (z), when carried
    bladeSpeed: 1.4, // how fast the blade moves (lift units a second)
    bumpSpeed: 0.8,
    bumpShake: 1.4,
    // Getting on and off (the quad's prompts).
    mountRange: 2.6,
    mountSeconds: 0.8,
    dismountSeconds: 0.6,
    dismountSpeed: 0.6,
    stepOff: 2.1,
    eye: { x: 0, y: 2.6, z: 0.66 }, // on the seat (its frame), high over the hood
    eyeHeight: 2.6,
    seatBack: 0,
    restPitch: -0.3,
    view: { yawLimit: 2.6, pitchMin: -0.85, pitchMax: 0.6, recentre: 2.2, recentreRate: 1.8 },
    // Trees: pushed by the blade (or the body), they go; the big ones hold a while.
    fell: { minSpeed: 0.05, sideFell: true },
    // The dead: before the blade they're pushed (and hurt), pinned they're crushed;
    // under the tracks (the blade up, or from the side) they're crushed.
    crush: { push: 18, pinned: 260, tracks: 340, ram: 40, mutantScale: 0.5, knockback: 3, shove: 5, stagger: 0.9 },
    // They climb onto it while it's slow (the open cab): one that's held on
    // beside the station for `seconds` reaches Tom; going fast or pivoting throws them off.
    climb: { seconds: 1.4, slowBelow: 1.4, throwAbove: 2.4, throwTurn: 0.7, spot: [1.12, 0.55] },
    strikeScale: 0.9,
    // The winch: its hook, its cable, the pull.
    winch: { range: 30, cone: 0.22, hookSpeed: 40, reel: 2.6, minLength: 2.5, drag: 7, carPull: 1, carGap: 0.6, zombieDamage: 14, segments: 10, sag: 0.08 }, // carGap (Session 25): a winched car stops this far short of the dozer
    noise: { every: 1.0, idle: 70, full: 150 },
    horn: { alert: 160 },
    witchSpeedScale: 1.3,
    // The work lights: on the radiator guard, over the blade, lighting the ground before it.
    // Session 25 (Aaron: "huge glare when you shine it on anything"): 1300 cd at 26 deg was; wider and much duller.
    headlamp: { autoBelow: 0.35, color: 0xfff2dc, intensity: 600, distance: 65, decay: 1.4, angle: 32, penumbra: 0.7, y: 1.8, front: -2.2, aimDistance: 24, aimDrop: 1.6, lens: 0xfff2c8,
      glare: { fullDistance: 7, minFactor: 0.08, response: 8, spread: 0.16 } },
    snare: { presses: 6, decay: 0.15, shake: 0.9, range: 2.8 },
    // The ground it works, the trees it fells (world/LandClearing.js).
    clearing: {
      trackOpen: 0.75, // under the tracks: the undergrowth crushed this far (open ground)
      trackDirt: 0.25, // ...and churned up this much
      bladeWidth: 1.75, // the blade's cut (half), when it's down
      soft: 1.2,
      stampSpacing: 1.2,
      flushEvery: 0.35, // seconds between sending the ground and the map
      logs: 120,
      stumps: 300,
      fallingPool: 6,
      // How long a tree holds: past freeHeight metres tall (and freeRadius thick).
      strain: { freeHeight: 14, perMetre: 0.12, freeRadius: 0.55, perRadius: 1.2 },
      // Session 25 (Aaron: "the bulldozer gets stopped by the rocks, and that's not very fun"): loose
      // rocks and boulders break (the cliffs and the rock round Bigfoot's cave don't): a rock holds the
      // blade base seconds, plus perMetre for each metre of size past freeSize, then breaks apart.
      rocks: { base: 0.35, freeSize: 0.4, perMetre: 1.1, chips: 0x5a5852 },
      fall: { gravity: 3.2, push: 0.3, lie: 2.2, sink: 2.2, shake: 0.8 },
      look: { bark: 0x2e261e, cut: 0x6a5a40, dust: 0x5a4a34, needles: 0x2a3a22, stumpHeight: 0.45 },
    },
    look: {
      mudHeight: 1.1,
      dialInk: '#e6dfcc',
      dialBrightness: 1.05,
      hoursStart: 18432.6,
      colours: {
        paint: 0x7a6420, // a faded, dull cat yellow (bright yellow glares under the torch)
        frame: 0x222220,
        dark: 0x161616,
        steel: 0x3a3a38,
        seam: 0x2a2410,
        exhaust: 0x2a2018,
        seat: 0x1c1a16,
        edge: 0x2c2c2a,
        shoe: 0x262624,
        cable: 0x34302a,
        cableDark: 0x1e1c18,
        chrome: 0x6a6a66,
        glove: 0x4a3622,
        sleeve: 0x3a3c30,
      },
      mud: 0x3a2c1c,
    },
  },

  // Session 21 (M10.2; world/Interiors.js; DESIGN.md "Interiors (shared
  // system)"): interiors are loaded into a pocket this far under their
  // entrance, beyond any draw distance, so the forest isn't drawn while Tom's
  // inside; what he hears from outside comes through at `muffle` of its volume.
  interiors: {
    depth: 1200,
    muffle: 0.3,
  },

  // Session 22 (M10.3 spikes; debug only, rough, to measure on the tablet).
  spikes: {
    // The place beyond the stairs (DESIGN.md "Stairs in the woods"), on the
    // interior system: a square pocket of foggy forest, a clearing in the
    // middle and four paths out; the trees are re-dealt for each clearing.
    placeBeyond: {
      needed: 3, // silent paths in a row to find Junie
      half: 34, // metres from the centre to the pocket's edge
      clearingRadius: 11,
      pathHalf: 2.2, // a path's half-width (no trees on it)
      exitReach: 30, // walk this far out along a path and it's taken
      entryInset: 5, // metres in from the edge Tom arrives at
      // Session 32 (Aaron: "a more old growth forest kind of look"): fewer trees, each a giant (render/oldGrowth.js).
      treeSpacing: 6.2, // a grid of trees, each jittered...
      treeJitter: 2.1, // ...by up to this
      treeKeep: 0.8, // ...and kept with this chance
      ferns: 260, // ferns over the floor between them, each clearing's dealt afresh
      // The old growth's colours (roles: render/oldGrowth.js), for the spike and for the story's look.
      oldGrowth: { bark: 0x3a3026, barkDark: 0x2a231c, moss: 0x2c3a24, crown: 0x1d2a22, crownDark: 0x16201a, fern: 0x2e4226, fernDark: 0x22331e },
      trunk: { radiusTop: 0.18, radiusBottom: 0.32, height: 9, color: 0x2a2620 },
      canopy: { radius: 2.0, height: 7, base: 3.5, color: 0x1d2a22 },
      floor: { color: 0x3a3d33 },
      sizeJitter: 0.35, // each tree's size, up or down by this fraction
      callEvery: [3.5, 6], // seconds between Junie's calls (from one calling path, then the other)
      light: { ambientDay: 2.6, ambientNight: 1.5, ambientColor: 0xa0a8b4, fogColor: 0x5d6469, fogNear: 2, fogFar: 26 },
      // Session 26: its look in the story (encounters/PlaceBeyond.js applyLook): the forest slightly off.
      // Bone-grey trunks, blue-black crowns, a dead floor, the fog closer (storyLight), every tree leaning in (radians).
      story: { trunkColor: 0x55534c, canopyColor: 0x1a2226, floorColor: 0x30322c, fogColor: 0x4c5356, lean: 0.05, oldGrowth: { bark: 0x5a5850, barkDark: 0x45433d, moss: 0x3a4438, crown: 0x1a2226, crownDark: 0x12181c, fern: 0x4a5a4e, fernDark: 0x38463e } }, // Session 32: the old growth in bone grey under blue-black
      storyLight: { ambientDay: 2.2, ambientNight: 1.4, ambientColor: 0x98a4b0, fogColor: 0x4c5356, fogNear: 1, fogFar: 19 },
    },
    // A flying enemy (the Mothman's flyovers and dives; DESIGN.md "The
    // Mothman"). Its script: passes over Tom, circling between, then dives
    // that strike if they reach him. It can't die out here: hurt enough, it
    // flies off (the design: it only dies in its cave).
    // Session 25 (Aaron: "I'd really love to shoot some of them"): a swarm of giant moths (ai/Moths.js),
    // debug only. A first guess at every number, to tune once he's played it.
    moths: {
      swarm: 16, // "send a swarm" (Aaron: a swarm is 16 to 32)
      bigSwarm: 32, // "send a big swarm" (the renderer's pool: config.moths.giant.poolSize)
      startDistance: 28, // metres off they come in from
      cloudRadius: [2, 5], // each moth's orbit round the cloud's middle (metres)
      cloudHeight: [3, 5], // ...and its height above Tom's feet
      orbitSpeed: [0.25, 0.6], // radians a second round the cloud
      follow: 0.6, // how fast the cloud's middle drifts after Tom (per second)
      millSpeed: 5.5, // metres a second, milling
      steer: 2.6, // how fast they turn (per second)
      dartEvery: [1, 2], // seconds between darts
      dartCount: [1, 2], // moths in each dart
      dartSpeed: 11,
      dartAt: 1.3, // metres up Tom they aim (his chest)
      dartMax: 2.4, // seconds before a dart that hasn't reached him gives up
      nipRange: 0.9,
      nipDamage: 4, // a nip
      peelSeconds: 1.3, // back up to the cloud after a dart
      health: 16, // a service rifle round (25) drops one; three shotgun pellets (6 each) drop one
      hitRadius: 0.35, // the hit shape: a small ball round its body
      flinchSeconds: 0.3,
      fallGravity: 9,
      corpseSeconds: 6,
      hatchSeconds: 1.2, // Dec 25: climbing out of a cocoon, its wings opening
      leaveSpeed: 9,
      leaveDistance: 70,
      flutterEvery: 0.32, // one quiet flutter for the whole swarm this often
    },
    flyer: {
      script: ['flyover', 'flyover', 'dive', 'dive', 'dive', 'dive'], // then it leaves
      circleSeconds: [2.5, 4.5], // circling between moves
      circleRadius: 22,
      circleHeight: 14, // metres above Tom
      circleSpeed: 15, // m/s
      flyoverHeight: 9,
      flyoverPast: 45, // metres past Tom a pass carries on
      flyoverSpeed: 24,
      diveSpeed: 21,
      diveAt: 1.3, // aims this high above Tom's feet (his chest)
      strikeRange: 2.0, // a dive this close hits him...
      strikeDamage: 22, // ...for this much
      climbDistance: 28, // after a dive it pulls up and away this far
      climbSpeed: 17,
      steer: 3.2, // how fast its velocity turns toward where it's going (per second)
      leaveSpeed: 26,
      leaveDistance: 140, // gone once this far off
      health: 260,
      fleeAt: 0.35, // hurt below this fraction of its health, it leaves early
      startDistance: 90, // it comes in from this far off
      // Its hit shape (combat/hitscan.js), round its body's foot (y).
      hitRadius: 0.75,
      height: 2.4,
      headBottom: 1.9,
      headRadius: 0.32,
      headshotMultiplier: 2,
      // Its look is the Mothman's (config.mothman; Session 24).
      strikeShowSeconds: 0.45, // the rake's pose holds this long after a dive lands
      bank: 0.35, // radians of bank per radian a second it's turning...
      bankMax: 0.7, // ...up to this
      flapHz: [1.4, 3.2], // slow gliding to fast flapping (diving)
      hitFlashSeconds: 0.12,
    },
    // Parts bolted onto the dozer (the killdozer's, DESIGN.md "The endgame:
    // the killdozer"): each a look on the blade or the body, and what it
    // changes. crush: multipliers on config.dozer.crush; strainScale: on how
    // long a big tree holds the blade; noClimbers: the dead can't climb on.
    dozerParts: {
      ram: {
        name: 'Spiked ram (the mineshaft)',
        mount: 'blade',
        crush: { push: 3, pinned: 1.5, ram: 2 },
        color: 0x4a4740,
        spikeColor: 0x8a8578,
      },
      plating: {
        name: 'Armour plating (the railway cutting)',
        mount: 'body',
        noClimbers: true,
        sideTop: 2.1, // metres up the body: waist high on the seat (the eye is at 2.6)
        frontBottom: 1.5,
        frontTop: 1.95, // under the eye's line down to the blade
        color: 0x3b3e38,
      },
      saw: {
        name: 'Head saw (the sawmill)',
        mount: 'blade',
        crush: { push: 6 },
        strainScale: 0.15, // the big trees go in a moment
        spin: 14, // radians a second
        color: 0x9a9a92,
        boomColor: 0x2c2a26,
      },
    },
  },

  // The abandoned campsite (M9.2; encounters/Campsite.js, data/campsite.json).
  // Style pass 2 (Session 19): the weathering every place's props are baked
  // with (render/propKit.js), each place overriding what it likes in its
  // look.weather. grime: the colour's multiplier right at the ground (or
  // floor), easing to none at grimeHeight metres up, tinted toward
  // grimeTint by grimeTintAmount. mottle: a soft noise over everything
  // (noiseScale cells per metre); pieceJitter: each piece lighter or
  // darker by up to this. underside: faces looking down. rust: streaks
  // on the colours a place lists as metal (rustTint, rustAmount how much
  // of the metal, rustScale per metre). maxLuma: the glare rule's ceiling
  // (sRGB luma, 0..1); keepBright lists the colours let past it.
  props: {
    weather: {
      grime: 0.55,
      grimeHeight: 0.8,
      grimeTint: 0x2a2216,
      grimeTintAmount: 0.45,
      mottle: 0.16,
      noiseScale: 1.4,
      pieceJitter: 0.1,
      underside: 0.65,
      rustTint: 0x4a2a16,
      rustAmount: 0.35,
      rustScale: 2.2,
      maxLuma: 0.45,
      rust: [],
      keepBright: [],
    },
  },

  campsite: {
    arriveInset: 0, // metres inside the edge that count as arriving (the sweep plays). Session 15b (Aaron): at the edge (was 4 m in)
    interactRange: 1.9, // metres to a search point
    clipDelay: 2.6, // seconds from Ellen's "play it" to the camcorder's clip
    emergencyRounds: 8, // rounds left by the fire if Tom runs dry with no shovel. Nov 16: the wave comes off pulling the campers' car's battery (encounters/Campsite.js), not off the tape
    // Plan #19, then Aaron (Nov 14: "one of the new types of zombies standing at the campground at the campfire and
    // ... another little cutscene just to show it off"): Day 2's ride out: a Screamer at the campers' cold fire (placed
    // once Tom's within spawnAt metres of the clearing's centre, outside it). Within showAt its cutscene
    // (day2.screamer): it screams, `rise` of the dead come up within `ring` metres of it and come for Tom, and it
    // goes back into the ground (not a fight: it's Night 2's). screamSeconds: its pose held. at: where it stands, in the
    // campsite's frame (the open ground on the path's side of the fire's log reflector).
    // Nov 16 (Aaron: "Let's put one of our mutants in the campground waiting for the player on the morning of day 2.
    // The screamer will be used in the evening, and the mutant is in the gas station. Therefore, we will place our
    // third zombie mutant by the campfire surrounded by 5 zombies"): a mutant crouched at the fire (at, its back to
    // the path), with the dead standing round it (escortSpots, in the campsite's frame). Its cutscene day2.mutant;
    // then a fight. Kept, off: set dawnFigure to it to bring it back.
    mutantFigure: { enabled: true, variant: 'mutant', at: [0, -0.9], health: 384, spawnAt: 70, showAt: 30, escortSpots: [[-2.4, -0.4], [2.5, -0.2], [-1.9, 2.6], [1.9, 2.7], [0.3, 3.3]] },
    // Nov 23 (Aaron, play-test: "there shouldn't be a mutant in the campground on day two morning. It's too
    // intense"; his pick of the options): back to the Screamer's sighting: it screams, three
    // of the dead claw up and come, and it sinks back into the ground. Night 2 is still its fight.
    // Dec 22 (Aaron: "The screamer at the campground has too much health ... more aggressive ... a little bit more in the
    // open ground ... blocking the exit of the campground heading towards Earl's shop ... scream a bunch more ... halve
    // the health, but ... let's make it run away screaming into the forest"): it stands across the trail to the gas
    // station, `inset` metres inside the clearing's edge; its cutscene once Tom's within showAt of the clearing's
    // middle. Then it holds its ground: a scream every rescream.every s, each shoving him back (config.screamer.wind),
    // rescream.rise more of the dead with the first of them. At leaveAfterDamage (it was 500; it has about 880 and
    // can't be killed) it runs: flee: speed (m/s), turn (degrees off the trail, into the trees), its screams (seconds
    // in), and it's gone after `seconds`, or lostAt metres from him.
    dawnFigure: {
      enabled: true, variant: 'screamer', inset: 5, spawnAt: 70, showAt: 23, rise: 3, ring: [2.6, 4.6], screamSeconds: 2.4, leaveAfterDamage: 250, leaveAt: 90,
      rescream: { every: 4.2, rise: [0, 2, 0, 2] },
      flee: { speed: 8, turn: 48, calls: [0, 1.6, 3.4], seconds: 6, lostAt: 60 },
    },
    // Nov 16: and Wyatt's box from the tower at Day 2's dawn (the morning is rifle and shovel only).
    dawnBox: { rounds: 20 },
    look: {
      tent: { halfWidth: 1.05, height: 1.3, length: 2.3 },
      dome: { radius: 1.25, height: 1.15 },
      leanto: { width: 2.6, height: 1.45, depth: 2.0 }, // Session 25: the survival camp's tarp lean-tos
      madeLift: 1.3, // Dec 27: the made camp's paint, a little brighter (tools/rooms/camp.py)
      coal: 0xff6a20, // Nov 25: the fire's coals, glowing (unlit, not a prop colour: the glare rule's for the baked props)
      // The plain shapes that stand in till the made camp's here. Dull and dark: pale props glare under the torch (Aaron).
      colors: {
        slit: 0x0c0b0a,
        stone: 0x3c3a36,
        ash: 0x1c1b1a,
        char: 0x151210,
        stick: 0x3a2c1e,
        bark: 0x2e241a,
        cut: 0x6a5c44,
        guy: 0x2a2822,
        peg: 0x3a3a38,
        woodEnd: 0x4a3c2a,
        stump: 0x2e241a,
        // Session 25: the survival camp.
        lashPole: 0x3a2e20,
        cord: 0x4a4232,
        bough: 0x24321e,
        boughDark: 0x1a2616,
      },
      // The guy lines' pegs: how far out from a tent's ends and sides (m).
      guyOut: 0.9,
      weather: { grimeHeight: 0.5, rust: [0x3a3c3e, 0x2a2826, 0x3a3c3a, 0x1e1c1a, 0x2a2c2e] },
    },
  },

  // Subtitles (M8): every line is subtitled, never voiced. A dark strip at
  // the bottom centre, the speaker's name above. The text types on with
  // blips, then holds for a readable time, or advances on a button
  // (interact, while talking face to face).
  subtitles: {
    lettersPerSecond: 45,
    holdBase: 1.4, // seconds after the line has typed on...
    holdPerWord: 0.28, // ...plus this per word
    holdMax: 7,
    gapSeconds: 0.25, // between queued lines
    maxQueue: 6, // older queued lines are dropped past this (never the one showing)
    overhearAfter: 0.8, // seconds nobody's spoken before what's on the radio is shown again
  },

  // The radio (M8): calls play as subtitles with a crackle; you keep full
  // control. Rate limited: calls of one kind at least kindGap apart, and
  // any two calls at least minGap apart. An urgent call cuts the queue.
  radio: {
    minGap: 4, // seconds between any two calls
    kindGap: 10, // seconds between calls of the same kind (was nights.resolver.radioGap)
    queueSeconds: 20, // a one-off call that has to wait gives up after this
  },

  // Cutscenes (M8; DESIGN.md "Cutscenes"): src/data/cutscenes.json. The
  // camera looks are config.postFX.looks.
  cutscenes: {
    fov: 60, // a cutscene camera's field of view unless a key sets one
    skipAfter: 0.5, // seconds before A / Enter can skip (so a held button doesn't)
    leaderAfter: 0.4, // Dec 25: seconds a film's files may keep it on black before the countdown comes up (ui/FilmLeader.js)
    longSound: 380000, // bytes: a sound this long (the news, the Captain's song; Jan 2: the opening's voices, the shortest) is waited for too
    skipShows: 3, // seconds the words for it stay up (and again when a button's touched)
    lineGrace: 6, // seconds a cutscene waits past its end for its lines to finish
    dateText: 'OCT 2003', // the date on the camera feeds (#151: 2003)
    // Session 19 (style pass 2): the sweeps' grade eases in and out over this many seconds; a reveal's jolt
    // fades over `seconds`, its camera shaken this hard for `shakeSeconds` (cutscenes.json "jolt": true).
    treatments: { sweepEase: 1.4, jolt: { seconds: 0.9, shake: 0.8, shakeSeconds: 0.35 } },
    // Session 19: the on-screen display per look: a trail cam's strip (the moon's glyph, degrees F by day,
    // and how much colder at night); a camcorder's stamp (its date, the tape's speed, the counter's start).
    osd: {
      trailcam: { moon: '◐', tempDay: 49, tempNight: -8 },
      camcorder: { date: 'OCT.13.2003', speed: 'SP', counterStart: 2417 },
    },
    // The camera's own light (a trail cam's infrared lamp, a camcorder's
    // lamp), on the actors only: they glow this fraction of their own
    // colour, by look, so a clip at night shows them. A cutscene's "light"
    // overrides it. (A real light would recompile every shader as it came
    // and went: a stutter on the tablet.)
    actorLight: { trailcam: 0.03, camcorder: 0.35, cctv: 0.3, military: 0.3, government: 0.3, scope: 0.2, broadcast: 0.04, default: 0.1 }, // Dec 21: broadcast (the news studio's lights: low, or the anchor's navy suit goes grey)
    actorLightGrey: 0.18, // and this x the same in grey
    // Session 13: the real models in cutscenes.
    zombieCap: 16, // most zombies one cutscene shows
    zombieWalkSpeed: 1.1, // metres per second their walk cycle plays at
    zombieLampScale: 1, // the camera's lamp on a zombie sprite, x actorLight
    witchGlideSpeed: 3, // m/s her rags stream at while she moves
    // Nov 24 (the camcorder's tape, Aaron: "The witch should be moving incredibly fast, killing the campers with
    // swipes"): her swipe's arms-up and slash (s), her summoning's rise (s), and the afterimages behind her
    // (story/cutsceneSmear.js): how many, how often, how long each lasts, how dark, the speed they start at.
    witchSwipe: { up: 0.16, down: 0.14 },
    witchSummonSeconds: 1.2,
    smear: { count: 7, every: 0.025, life: 0.3, opacity: 0.6, minSpeed: 6, color: 0x050605 },
    // Dec 22: a trail cam's own infrared lamp, while a cutscene wears its look: Tom's torch's wide lamp, lent
    // (player/Flashlight.js lend): candela, metres it reaches, degrees (half its cone), how it falls off, and metres
    // it sits behind and above the lens; her, herTorch: how hard it, and a torch out there, light the witch (she's
    // unlit); people: this much of their own brightness (skin and cotton come up white in it).
    infrared: { intensity: 75, distance: 38, angle: 62, decay: 1.15, back: 3, up: 1.0, her: 1.7, herTorch: 1.9, people: 0.5 },
    witchToneColor: 0x8a8a80, // a witch actor's `tone` lifts her black toward this
    // Box stand-ins: a figure with no real model yet (Session 13: only the
    // camper) is drawn as one of these. Metres, colours.
    figures: {
      witch: { height: 2.15, width: 0.5, legs: 0x1a1612, body: 0x2a221a, head: 0xb8b0a0, antlers: true, eyes: 0xd8ffd0 },
      mib: { height: 1.85, width: 0.55, legs: 0x101014, body: 0x15151a, head: 0xc8a890 },
      camper: { height: 1.75, width: 0.52, legs: 0x3a4a6a, body: 0xa04a2a, head: 0xc8a890 },
      zombie: { height: 1.7, width: 0.52, legs: 0x3a3a30, body: 0x5a6a48, head: 0x8a9a78 },
      ellen: { height: 1.7, width: 0.5, legs: 0x22252a, body: 0x5a6a7a, head: 0x8a6a58 },
      wyatt: { height: 1.62, width: 0.48, legs: 0x22252a, body: 0x6a5a48, head: 0x8a6a58 },
      junie: { height: 1.2, width: 0.4, legs: 0x22252a, body: 0x7a5a6a, head: 0x8a6a58 },
    },
  },

  // The family's figures (Session 13, #148; render/FamilyRenderer.js,
  // render/familyLooks.js): Appalachia, 2003. Natural colours, darkened by
  // albedo (the torch blows out anything light).
  family: {
    albedo: 0.62,
      // Dec 23 (docs/HANGED_PLAN.md): the Hanged: her green in their eyes while they're on a rope (glow, x bright), their
      // paint against everyone's (light), and what's lent them in the shade (fill), so they show against the tree; the
      // torch on their pale skin (render/torchSoft.js).
      hung: { glow: 0x58ff60, bright: 0.9, light: 1.35, fill: 0.09, torch: { knee: 0.16, top: 0.5, spread: 1.4 } },
    soft: { knee: 0.18, top: 0.52, spread: 1.4 }, // Dec 27: what falls on them close to is held down (render/torchSoft.js): the desk lamp burnt Ellen's face out to white
    lamp: { grey: 0.14, own: 2.6, edge: 0.3 }, // Dec 22: a scene's camera lamp on them: this much grey on everything, this x their own colours, and this much of it where they turn from it
    poseRate: 8, // how fast they blend into a new pose (per second)
    blink: { every: 4.4, vary: 1.7, seconds: 0.17 }, // Dec 22: about this often (seconds), give or take, and this long shut to open
    // Dec 23 (was a bounce up and down): how they talk (FamilyRenderer.speak): eased in and out (per second); the head's nods,
    // tilts and turns, a breath in the chest, a lean in (radians), how much their hands do, and how far the jaw drops (m).
    talk: { ease: 5, nod: 0.05, tilt: 0.045, turn: 0.07, breath: 0.03, lean: 0.035, hands: 0.2, drop: 0.0055 },
    walkRate: 7, // radians of stride per second (cutscenes)
    thermalGlow: 1, // x the heat scope's glow
    // Their heads turn to you when you're this near (metres), up to these angles (radians).
    look: { range: 5, maxYaw: 1.1, maxPitch: 0.4, rate: 4 },
    people: {
      ellen: {
        height: 1.68,
        head: 1.0, // Nov 26 (Aaron): natural, as in his concept art (the others' are a touch big, stylised)
        idle: 'folded',
        // Nov 25 (Aaron's concept art): the olive coat, a navy skirt, bare legs (trousers: her skin below the skirt), boots.
        // Nov 26 (the art close up): the coat a deeper forest green; her face's own colours (white, lid, lips); hair browner.
        colours: { skin: 0xc89a7c, top: 0x30482a, sleeve: 0x30482a, forearm: 0x30482a, zip: 0x24281a, under: 0x7a7a76, skirt: 0x22304e, trousers: 0xb8907a, shoes: 0x2a1e16, hair: 0x46261a, tie: 0x2e1a12, eyes: 0x241a14, brows: 0x2e1a10, frames: 0x2a2a2a, white: 0x9c948a, lid: 0x3a2218, lips: 0x9a5c50, button: 0x1e2a18 },
      },
      wyatt: {
        height: 1.62,
        width: 0.94, // lanky
        head: 1.08,
        idle: 'sides', // Nov 25 (Aaron's concept art): arms at his sides (was hands in pockets)
        colours: { skin: 0xc8a084, top: 0x7e1c1e, sleeve: 0x7e1c1e, forearm: 0x7e1c1e, tee: 0x1c1c20, print: 0x8a8a7a, trousers: 0x3e5072, fade: 0x5e7294, shoes: 0x2e241c, hair: 0x2c1c12, eyes: 0x241a14, brows: 0x221610, white: 0x9c948a, lid: 0x3a2418, lips: 0x9a6456 }, // Nov 26 (the art close up): his face's own colours; jeans a faded mid-blue; hair darker
      },
      junie: {
        height: 1.25,
        width: 0.95,
        head: 1.32, // a child's head, big for her height
        idle: 'hug',
        colours: { skin: 0xd0a88c, top: 0x4c3c5e, sleeve: 0x4c3c5e, forearm: 0x4c3c5e, trousers: 0x2c2c32, shoes: 0x56524c, sole: 0x3a3632, hair: 0x30201a, tie: 0x2a1e18, rabbit: 0x9a9080, nose: 0x8a5a5a, eyes: 0x1e1612, brows: 0x3a2618, white: 0x9c948a, lid: 0x3a2418, lips: 0xa06a5c }, // Nov 26 (the art close up): the jumper muted, grey sneakers, darker hair; her face's own colours
      },
    },
  },

  // Aliens (Session 13: the model; their AI is M10 and M11).
  aliens: {
    // The grey (render/alienModel.js, render/AlienRenderer.js): the crashed
    // plane's survivor; every Martian's body.
    grey: {
      height: 1.4,
      poolSize: 8, // most drawn at once
      albedo: 0.3, // its colours x this: a compromise (the torch blows it white up close; much lower and it's black by day)
      poseRate: 10, // how fast it blends into a new pose (per second)
      walkRate: 8, // radians of stride per metre walked
      ambushSeconds: 1.2, // coiled, springing up, landing
      recoilDecay: 9, // how fast the shotgun's kick settles (per second)
      deathSeconds: 1.4,
      hitFlashSeconds: 0.15,
      hitFlash: [1.8, 0.7, 1.6], // its colour while flashing (a purplish tinge: not blood red)
      thermalGlow: 0.25, // x the heat scope's glow: faint and cold, not from here (proposed)
      colours: {
        skin: 0x968f84, // Nov 25 (Aaron's concept art): a warmer pale grey-beige (was a cold blue-grey 0x8a9496)
        back: 0x625c54,
        eyes: 0x05070c,
        shine: 0x9ab8d8, // the wet glint on its eyes, with a blue sheen (the concept art)
        slit: 0x2a3032,
        gunMetal: 0x2a2c30,
        gunWood: 0x4a3020,
        // The cowboy kit.
        hat: 0x5a4028,
        hatBand: 0x2a1a10,
        bandana: 0x8a1c18,
        leather: 0x4a2c18,
        buckle: 0x9a9890,
        trousers: 0x3e3a34, // Session 25: dusty, worn (the belt stage on)
        vest: 0x3a2418,
        boots: 0x3a2214,
        spur: 0x8a8a84,
        // Nov 26 (the mothership's crew and mechanics, the concept art).
        suit: 0x3a2a62,
        suitTrim: 0x3ee8f0,
        harness: 0x24262e,
      },
    },
  },

  // Bigfoot (Session 24: the model; render/bigfootModel.js on
  // render/PosedFigure.js). Friendly; he can't be harmed. His cave's story is M12.
  bigfoot: {
    height: 2.6,
    width: 1.12, // broad for his height
    albedo: 0.36, // the torch is strong up close
    poseRate: 6, // he moves slowly
    eyeGlint: 0.25, // a little warmth in his eyes, so they read in the dark of the cave
    thermalGlow: 1, // warm: he's of this world
    colours: {
      hair: 0x30221a, // dark red-brown
      hairDark: 0x1e1610,
      skin: 0x2a211c, // his face, palms and soles
      mouth: 0x1c1412,
      eyes: 0x6a4420,
      bone: 0x6e6652, // his beads: bone, river stone, red seed
      stone: 0x2e5650,
      seed: 0x6a2a1c,
      weave: 0x5a4a2a,
    },
    // The silk cocoon the Mothman keeps him in.
    cocoon: {
      height: 3.0,
      radius: 0.95,
      albedo: 0.28,
      colours: { silk: 0x56534b, silkDark: 0x2a2824, rope: 0x4e4b44 }, // grey silk (dull: the glare rule)
    },
  },

  // Milo (Session 24: the model; render/miloModel.js on
  // render/PosedFigure.js). He never attacks Tom and can't be hurt. His barn
  // is Session 28's.
  milo: {
    height: 1.45, // Aaron (after Session 26): about a foot shorter ("it's funnier if he's short"); 1.75 was (Session 25), 1.9 before that
    manHeight: 1.75, // the man the morning after (Aaron: he stays 1.75 m, a head taller than the clown: "it'll be funnier, trust me")
    widths: { clown: 1.04, man: 1.02 }, // the story: broad-shouldered as the man (Nov 26: the clown as broad, as in the art; 0.94 was)
    clown: { shoe: 0.2, blood: 0.55 }, // Session 26: the shoes about twice as long. Nov 26: blood: how much old blood is on the suit (lower is more; render/miloModel.js bloodAt)
    eyeGlow: 1.3, // Session 26: how strongly his eyes glow in their own colour (seen in the dark; no light added)
    albedo: 0.3, // the torch is strong up close (Session 26: the baggier white suit catches more of it: 0.34 was)
    poseRate: 14, // quick
    throwSeconds: 0.9, // the wind-up, the throw and its follow-through (for the viewer's loop)
    looks: {
      // The clown, Nov 26: as Aaron's concept art has him. All dull enough for the torch (the glare rule).
      clown: {
        skin: 0x6a4e40,
        face: 0x706c64, // white greasepaint
        scalp: 0x76665e, // his bald crown, a shade pinker than the paint
        grin: 0x7a1c14, // the red smirk, and the lines from it up to his nose
        nose: 0x8a1810, // the red ball nose
        eyes: 0x6a5a22, // Session 26: a dull yellow that glows faintly of its own (eyeGlow): a little supernatural
        socket: 0x2c2828, // the grey shadow round his sleepy eyes
        brow: 0x1c1214, // the painted arches over them, and the heavy lids
        wig: 0x2e5220, // the frizzy green puffs of hair...
        wig2: 0x1a3010, // ...their darker depths...
        wig3: 0x3e6a28, // ...and the frizz's lighter wisps
        suit: 0x4a403c, // the jumpsuit, an off-white gone grey with dirt...
        stripe: 0x3c0e0c, // ...its narrow rust stripes
        grime: 0x3a3028,
        stain: 0x260807, // old blood
        collar: 0x3a120e, // the scalloped collar, rust
        cuff: 0x5a1c14, // the rust cuffs at his wrists and ankles
        button: 0x5a100c, // three big red buttons
        hand: 0x524440, // bare, pale, bony
        shoes: 0x46200f, // red-brown leather
        sole: 0x1c1410,
        lace: 0x2a1a12,
        leather: 0x2e2218,
        steel: 0x5e6062,
      },
      man: { skin: 0x6a4e40, face: 0x6a4e40, eyes: 0x14100e, hair: 0x16130f, shirt: 0x5e1e18, check: 0x1a1816, trousers: 0x2a3446, shoes: 0x3a2a1c, leather: 0x1c140e, tin: 0x5a5c5c, coffee: 0x1a120c }, // Session 26: the belt darker than the boots, so it reads against the jeans
    },
  },

  // Milo's barn (Session 28's optional encounter, built after Session 26 on
  // Aaron's ask; DESIGN.md "Milo's barn"; the story: The Lone Clown).
  // The set: render/miloBarnModel.js, world/MiloBarnSite.js; the beat:
  // encounters/MiloBarn.js. Layout in the barn's frame (metres: x to your
  // right as you walk in up the lane, z ahead; the clearing's middle at 0, 0).
  milosBarn: {
    barn: { z: 7, halfW: 5.2, depth: 12, wallH: 3.6, ridge: 3.4 }, // centre z, half width, depth (z), the walls' height, the gambrel roof's rise
    gate: { z: -10.5, carLength: 4.5, gap: 0.12, openAngle: 1.42, seconds: 1.4 }, // the two cars nose to nose across the lane, the fence's gate; each swings about its back end
    fence: { x: 0, z: 2, rx: 11, rz: 12.5, posts: 34 }, // a split-rail fence round the yard (an oval), the cars its gate: fits the smallest clearing (16 m)
    board: { z: 12.4, width: 2.6, height: 2.5 }, // the knife board against the back wall (its face's z)
    mark: { z: 11.6 }, // where Tom stands for the act (on the platform)
    throwFrom: { z: 2.6 }, // twelve paces back (9 m): where Milo throws from, just inside the doors
    van: { x: 7.6, z: -2.5, yaw: 165 },
    sign: { x: -4.6, z: -12.5, yaw: 25 },
    signText: { title: 'SHOW TONIGHT', lines: ['ALL WELCOME', 'NO FLINCHING'] },
    rows: { x: -7.6, z: -6.5, count: 4, perRow: 5 }, // the dead he's laid out, in neat rows (the yard's left)
    animals: { donkey: [-3.7, 4.6, 90], pony: [-3.7, 8.6, 90], turkey: [2.8, 9.8, -120], python: [3.9, 5.4, -90] }, // [x, z, yaw degrees] in the frame; the donkey's and pony's stalls on the left
    tank: { x: 3.9, z: 5.4 }, // the python's glass tank on its table, the heat lamp's amber glow over it
    encounter: {
      siegeDistance: 48, // metres from the barn: the dead round it, and Milo at them with his knives (once a visit)
      siege: { count: 9, ring: [9, 17] }, // how many, and how far round the barn they stand
      throwEvery: [1.3, 2.0], // seconds between his knives at the dead
      throwReach: 24, // metres: the dead he'll throw at
      knifeSpeed: 26, // metres a second
      gatesDistance: 8, // metres from the cars: the gates scene (once the dead are down)
      throwSeconds: 0.62, // his wind-up, to the knife leaving his hand
      act: { first: 2.2, between: 2.6, flinchMove: 0.3, landAt: [[-0.42, 1.38], [0.42, 1.38], [0, 1.98]] }, // seconds to the first knife and between; metres Tom may drift; where they land (x, height): right shoulder, left shoulder, over the head
      deflectSeconds: 4.5, // "I was in character!", then out
      chatterEvery: [14, 26], // seconds between his chatter while Tom's near
      donkeyFrom: 40, // metres: after the act, by day, the donkey stares from the station's treeline until Tom comes this near
    },
    look: {
      weather: { rust: [0x3a2a20], grimeHeight: 0.5, keepBright: [] },
      colors: {
        plank: 0x5a3426, // barn red, faded
        plankDark: 0x44271e,
        trim: 0x5e5a50, // the white trim, gone grey
        roof: 0x3a3a38, // tin, dull
        roofRust: 0x4a3426,
        beam: 0x3e3024,
        straw: 0x6a5e3a, // clean straw
        hay: 0x5e5634,
        floor: 0x3a3226,
        board: 0x5e4e38, // the knife board (lighter than the walls, so its holes and the knives show)
        hole: 0x0e0c0a, // its knife holes
        boardLit: 0x4e3c28, // the board and the stage as the lanterns light them (drawn unlit: these are their final colours)
        boardLit2: 0x44341f,
        stageLit: 0x3a3022,
        stall: 0x4a3a28,
        trough: 0x3e3832,
        water: 0x1e2a2c,
        table: 0x3a2c1e,
        glass: 0x283234,
        branch: 0x3a2e22,
        blanket: 0x4a2228,
        chest: 0x3e2c1c,
        van: 0x62605c, // his white van, dull
        vanDark: 0x2a2a2a,
        crucifix: 0x4a3a26,
        carA: 0x3a4a5a, // the two cars across the lane
        carB: 0x5a4a32,
        carDark: 0x1a1a1a,
        rust: 0x4a3020,
        tyre: 0x161616,
        glassCar: 0x1c2428,
        corpse: 0x4a4436, // the dead, tidied
        corpseDark: 0x2e2a22,
        cloth: 0x3a3a40,
        broom: 0x5a4a30,
        sign: 0x6a5e44,
        signInk: 0x3a1410,
        lampGlow: 0x8a5a1c, // the heat lamp's amber (unlit: a glow, no light added)
      },
    },
  },

  // The animals in Milo's barn (Session 24: the models; render/barnAnimals.js).
  // Harmless. The donkey stares.
  barnAnimals: {
    albedo: 0.32,
    poseRate: 6,
    donkey: { colours: { coat: 0x414245, belly: 0x56565a, muzzle: 0x66666a, leg: 0x2e2e31, hoof: 0x161412, mane: 0x1e1a16, eyes: 0x0c0a08, eyeRing: 0x66666a, earIn: 0x26262a } },
    pony: { colours: { coat: 0x5e3414, belly: 0x4e2c14, muzzle: 0x2a1e18, leg: 0x2e2018, hoof: 0x161412, mane: 0x564c38, eyes: 0x0c0a08, eyeRing: 0x2a1e18, earIn: 0x1e1612 } },
    turkey: { colours: { feather: 0x241c16, breast: 0x1c1612, wing: 0x33291e, dark: 0x100e0c, sheen: 0x5a3e1e, fan: 0x33241a, fanTip: 0x4e4638, bald: 0x3a4a5a, wattle: 0x6e1e18, beak: 0x66583a, shank: 0x5a4a3e, eyes: 0x0c0a08 } },
    python: { colours: { scales: 0x4a4028, saddle: 0x241c12, belly: 0x66603e, eyes: 0x0c0a08, tongue: 0x3a1210 } },
  },

  // Giant moths (Session 24: the model; render/mothModel.js,
  // render/MothRenderer.js): dog sized, in swarms (Aaron). One draw call for
  // the lot. Their behaviour is still to design (the mineshaft, the cave).
  moths: {
    giant: {
      poolSize: 32, // most drawn at once (Aaron: a swarm is 16 to 32)
      scale: 1, // the model's about 0.8 m long, 1.7 m across the wings
      albedo: 0.3, // the torch is strong up close
      eyeGlow: 2.2,
      flapHz: 3.4, // the wingbeat when nothing drives it
      foldRate: 5, // how fast the wings fold and open (per second)
      deathSeconds: 1.4,
      hitFlashSeconds: 0.12,
      hitFlash: [1.6, 0.7, 0.5],
      thermalGlow: 0.25,
      // The Mothman's colours, a little paler (the glare rule holds).
      // Nov 25 (Aaron: "use mothman to inform the moth design too"): his mottled brown wings and orange eyes.
      colours: { fur: 0x201d1b, furDark: 0x131211, ruff: 0x2c2723, belly: 0x26211e, wing: 0x30261b, dust: 0x52443a, spot: 0x3c170f, claw: 0x0b0b0c, eyes: 0xff5a10 },
    },
  },

  // The crashed plane's set (Session 24; render/crashedPlaneModel.js,
  // world/CrashSite.js). Only the set: its encounter is Session 25's.
  crashedPlane: {
    yaw: null, // radians the plane was heading (null: away from the checkpoint, so Tom walks up its gouge)
    radius: 28, // metres from its middle the set reaches (for drawing it)
    // Session 25: its story beats (encounters/CrashedPlane.js; DESIGN.md "Crashed plane", "The Mothman at
    // the crash site"). Straight from the design: every number a first guess, to tune after Aaron plays it.
    encounter: {
      needs: 'outpostCleared', // the outpost's barricade down (the dogfight brought the plane down)
      triggerDistance: 16, // metres from the grey as Tom comes up the gouge: the standoff (close enough for a quick draw)
      sweepDistance: 46, // Session 32: metres from the wreck: the arrival sweep (once), the grey glimpsed at its bench
      sweepLines: [0.8, 5.2], // seconds after the sweep: Wyatt's line about what's by the wing, then Ellen's (his line's reading length on)
      drawDistance: 120, // the grey's drawn within this
      // Session 32 (Aaron: "too rushed"): seconds into the standoff. It looks up from its work (turnAt), vaults
      // the wing into the open (hopAt, for hopSeconds, to `out`: a spot of the wreck's own frame, x and z), stands
      // looking at him, lifts the pistol (aimAt), and fires twice, wide (shots). Then control comes back (end:
      // the cutscene's length) and the quick draw's window opens.
      standoff: { turnAt: 1.2, hopAt: 2.0, hopSeconds: 0.85, hopHeight: 1.5, out: [2.4, 2.6], aimAt: 5.3, shots: [6.2, 7.0], end: 7.6, zoom: 0.42 }, // zoom: Tom's view narrows on it while the scene holds (x his field of view), so it's seen properly from 16 m
      quickDraw: 0.55, // seconds after control comes back: one good hit drops it
      greyHealth: 70, // after the quick draw: a service rifle round is 25 (x3 on the head). (Nov 16: the boss's health is boss.health)
      // Nov 16 (Aaron: "this needs to play like a boss fight"): encounters/greyBoss.js. A bar of its own (name);
      // an orb shield (shield points, shieldRadius m) that refills over shieldRefill s once it's gone shieldDelay
      // s untouched; its flits (blink-dashes of `dash` m every `every` s, everyBare once the shield's down, hitBare
      // after a hit bare, staying within `ring` m of the cover spot; `seconds` each); its pistol shots (shots);
      // the mind scramble ray (first, then every s; charge s of rings gathering, aim locked `lock` s before it
      // fires; cone range m and halfAngle degrees; caught at hitAt s, scrambled `seconds` s); the arcs (within
      // range m while the shield's up, every s: damage, push m/s). cache: rounds in the wreck's cargo by the kit.
      boss: {
        name: 'THE GREY', caption: 'The Grey', captionSub: 'The crashed plane',
        health: 450, shield: 100, shieldRadius: 1.15, shieldDelay: 6, shieldRefill: 4, // Dec 3 (Aaron: too hard; his pick: slower back): 6 s before it refills (was 4), over 4 s (was 2.5)
        shieldColor: 0x7fd8ff, afterImage: 0x9a7cff,
        // Dec 27: its cracks (render/shieldCracks.js): how many by the time it goes, each `arms` jagged arms running
        // `reach` radians round the ball, `width` (x its radius) at the middle; spread: how far from where he shot;
        // under failsUnder of the shield it flickers; pulse: how much brighter it beats as it refills.
        cracks: { count: 5, arms: [3, 5], reach: 0.95, width: 0.034, color: 0xe4f6ff, opacity: 0.62, spread: 1.7, failsUnder: 0.34, pulse: 0.35 },
        flit: { every: [1.5, 3.0], everyBare: [0.9, 1.8], hitBare: [0.25, 0.6], dash: [4, 8], ring: [4, 15], seconds: 0.16 },
        shots: { every: [1.8, 3.0], aim: 0.5 },
        ray: { first: 7, every: 12, charge: 1.2, lock: 0.25, range: 28, halfAngle: 20, seconds: 5, hitAt: 0.15, sweep: 0.5, travel: 0.6, rings: 7, color: 0xb070ff },
        arc: { range: 7, every: 0.9, damage: 12, push: 6, segments: 10, jitter: 0.9, show: 0.16 },
        cache: { items: [['sniperAmmo', 10], ['shotgunAmmo', 8], ['pistolAmmo', 12]], spread: 0.9 },
      },
      hit: { hitRadius: 0.3, height: 1.4, headBottom: 1.06, headRadius: 0.22, headshotMultiplier: 3 }, // a little generous: it's small
      scrambleSeconds: 0.9, // its hop over the wing into cover
      scrambleHeight: 1.5,
      shootout: { hideSeconds: [1.4, 2.6], stepSeconds: 0.45, aimSeconds: 0.6, afterShot: 0.35, peekOut: 3.8, hitChance: 0.4, damage: 9, range: 45 },
      interactRange: 1.8,
      drops: { pistolRounds: 12, alienShells: 6 },
      flareAfter: 10, // seconds after its drops are taken, Wyatt suggests the signal flare
      // Session 33 (Aaron: "make it very clear that something's been dropped"): the power cell, seen on the ground
      // by the body until it's searched. Unlit, no light: a crystal `size` metres across and a faint shell
      // haloScale times wider (haloOpacity). It leaves the grey's hand (hand metres up), arcs `out` metres toward
      // Tom (hop metres high) in fallSeconds, rests restY above the ground, and flashes every glintEvery seconds.
      // wisp: the thin cone of light standing up off it once it's landed (wispHeight metres tall, wispWidth x size wide at its foot).
      // Nov 17 (Aaron: the plane's first alien cutscenes were too dark; "a dull glowing watch ... gives our alien
      // power shard ... a reason to appear"): on the grey's left forearm (render/AlienRenderer.js), the drop's colour.
      // It lights the grey soft and close (light: candela, metres, decay); it dims as it dies (dark by deathFade s
      // in) and the shard falls from it. at: elbow to wrist. Sizes in metres at 1.7 m (scaled to the grey).
      watch: {
        color: 0x4fd6b0, at: 0.86, bandRadius: 0.026, bandWidth: 0.024, bandColor: 0x2a2c30, faceSize: [0.03, 0.026], faceDepth: 0.01,
        faceDim: 0.6, faceDark: 0.08, haloRadius: 0.07, haloOpacity: 0.14, throb: 0.12, throbRate: 0.35, deathFade: 0.9,
        bodyTint: 0.05, // its skin's teal cast from the watch (emissive, x the colour)
        light: { intensity: 2.6, distance: 4, decay: 2, lift: 0.3, forward: 0.25 }, // lift, forward: metres at 1.7 m, off the watch
      },
      drop: { color: 0x4fd6b0, size: 0.1, haloScale: 5, haloOpacity: 0.11, out: 0.85, hand: 0.8, hop: 0.45, restY: 0.13, fallSeconds: 0.7, glintEvery: 2.2, wispHeight: 2.2, wispWidth: 1.6, wispOpacity: 0.2 },
      floor: 0.1, // the Mothman's fight: Tom can't drop below 10% health; reaching it, he blacks out
      // Session 32 (Aaron): he can't be driven off here (Flyer `unbeatable`): the fight always ends at the floor
      // and the blackout, and the script's last move repeats until it does.
      // Aaron (Nov 14: "he kind of flies around, then he swoops... that story beat drags. The fight's allowed to
      // feel unfair... make him super aggressive and overwhelming"): one pass low over Tom's head, then dive
      // after dive with hardly a breath between, each taking half his health (mothmanTune replaces the flyer's
      // own numbers for this fight: Flyer.send tune). Each rake that lands makes the next worse (strikeRamp), so
      // healing can't keep up: he's down in three dives, about twelve seconds, five or six if he heals through
      // them. mothmanMax: seconds after which he goes down whatever's happened.
      mothmanScript: ['flyover', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive', 'dive'],
      mothmanTune: { arriveSeconds: 0.6, startDistance: 55, circleSeconds: [1.0, 1.8], circleRadius: 13, circleHeight: 8, circleSpeed: 24, flyoverHeight: 3.2, flyoverPast: 22, flyoverSpeed: 34, diveSpeed: 33, strikeRange: 2.8, strikeDamage: 30, strikeRamp: 9, climbDistance: 13, climbSpeed: 27, steer: 6 },
      mothmanMax: 35,
    },
    look: {
      weather: { rust: [0x24262a], grimeHeight: 0.5, keepBright: [] },
      colors: {
        body: 0x4a5052, // the plane's grey paint
        bodyDark: 0x33383a,
        frame: 0x34383a, // bare frames and spars
        hollow: 0x0c0c0d, // inside the hull, the cockpit's tub
        scorch: 0x151413,
        prop: 0x1c1c1c,
        gunmetal: 0x24262a,
        steel: 0x4a4c4e,
        brass: 0x8a6c28,
        canvas: 0x5e5846, // the cloth the gun's laid out on
        glass: 0x1c2a30,
        marking: 0x6a6c68, // the star, faded
        markingDark: 0x1c2638,
        seat: 0x26241f,
        flightSuit: 0x3a4030,
        helmet: 0x4a4c44,
        strap: 0x5a5444,
        rubber: 0x141414,
        kit: 0x7a3410, // the survival kit's orange, dulled
        flare: 0x7a1c14,
        paper: 0x6a6658,
        earth: 0x54432f, // turned earth (the grime darkens it at the ground)
        earthDark: 0x3e3022,
        bark: 0x3e3024,
        heartwood: 0x6a5434, // fresh-split wood
        needles: 0x1a2a1a,
      },
    },
  },

  // Session 26: Junie is taken (story spine, beat 3; DESIGN.md "Junie is taken";
  // encounters/JunieTaken.js). The night Tom lost at the crashed plane, the
  // Caller spoke on the family's radio in Tom's voice; they went out after him
  // and Junie didn't come back. Every number a first guess, to tune after play.
  junieTaken: {
    needs: 'planeDone', // the Mothman at the crash site is over (either ending)
    accountDelay: 2, // seconds of play after the wake before Ellen gets through (Session 32: was 5)
    clipAfter: 0.6, // Session 32 (Aaron: no trip home; the clip inside the wake-up scene): seconds after the account's last line, the south path camera's clip plays by itself
    homeRange: 75, // metres from home's centre: with the radio smashed, the family's account waits until Tom's this near (they see him from the tower)
    clipFrom: 7, // metres past the fence, toward the crashed plane: where the south path camera stands (at the clearing's edge, looking out to the trees)
    rabbit: { y: 0.49, offsetX: -0.3, color: 0x9a9080, eyes: 0x141010 }, // Junie's rabbit, left on the bottom bunk (metres above the floor; along the bunk from its middle); her rabbit's colours
    holdRange: 1.6, // metres: hold X at the rabbit
  },

  // Session 26: the radio's reach (story/Comms.js; DESIGN.md "The radio",
  // "Comms in the south"). The family reach Tom unless his radio's smashed
  // (the drive-off at the plane, until he's home), or he's south of the
  // comms line (Session 26 batch 2: there every voice is the Caller's).
  comms: {
    family: ['ellen', 'wyatt', 'junie'], // the speakers who can't get through when the radio can't reach
    // The comms line: a world z (metres south of home's centre) about halfway from the crashed plane to the old
    // church. Hysteresis: cut south of z + band, back north of z - band, so a step either way can't flicker it.
    line: { dz: 480, band: 14 },
    warnBefore: 45, // metres north of the line: Ellen's warning, once
    until: 'blessingBuried', // a later session's flag: once it's set, the family reach Tom anywhere
    hud: { deadText: 'RADIO DEAD', southText: 'NO SIGNAL' },
  },

  // Session 26: the Caller (DESIGN.md "The Caller", "Comms in the south";
  // story/Caller.js). Never seen: a voice, and fog that moves wrong. South
  // of the comms line, with the family cut off, it speaks in their voices:
  // over the radio (begging, lying) and from the trees (calling Tom by name,
  // positional, with which way under the line). Every number a first guess.
  caller: {
    needs: 'junieTaken', // it has her voice now
    firstAfter: [9, 16], // seconds south of the line before the first call
    every: { day: [50, 85], dusk: [36, 60], night: [26, 46], dawn: [40, 70] }, // seconds between calls, by phase (more at night)
    positionalShare: { day: 0.35, dusk: 0.5, night: 0.6, dawn: 0.45 }, // of its calls, those from the trees (the rest over the radio)
    distance: [26, 44], // metres from Tom a voice in the trees comes from
    behindBias: 0.6, // chance a voice comes from behind him (else anywhere round)
    voiceRange: 120, // metres the voice carries (the sound)
    voices: { junie: 1.6, ellen: 1.22, wyatt: 1.04, tom: 0.84 }, // the callerVoice sound's pitch for whose voice it wears
    avoidRepeat: 9, // the last this many lines aren't picked again
    backCooldown: 150, // seconds: the family's "we've got you again" isn't said more often than this
    quiet: { following: true, stairsRadius: 70 }, // Session 33 (Aaron): silent the whole walk home while Junie's following; and once she's been found, never again within this many metres of the stairs
    // The fog that moves wrong round a call from the trees (render/GroundMist.js pull):
    // first the mist near Tom streams toward the voice, against the wind (inhale); then
    // a bank rolls from it toward him (exhale). Seconds for each, and how strongly.
    // gather: the share of the mist's puffs that move (faded) to within `spread` metres of the voice as it starts;
    // bank: how much thicker they are round it while it calls; reverse: how hard the low mist's flow runs backward.
    fog: { inhale: 1.6, hold: 3.6, exhale: 4.5, fade: 2.2, radius: 34, speed: 2.6, amount: 0.95, reverse: 2.4, gather: 0.5, spread: 9, bank: 1.4 },
  },

  // Build queue item 7: the ute chase and the garage (encounters/UteChase.js; story spine, beat 10, second
  // half). Scaffolding: every number a first guess.
  uteChase: {
    // The base pours after the ute while it's within `reach` metres of the Car Armory: every `every` seconds up
    // to perWave Men in Black (dead) appear ringMin..ringMax metres round it, never more than `cap` at once.
    // Sheriff's gun takes the nearest within gunRange every gunEvery seconds. `clear` metres past `reach`, it's over.
    chase: { reach: 320, clear: 30, firstWave: 2.5, every: 3.5, perWave: 8, cap: 40, ringMin: 22, ringMax: 46, gunRange: 38, gunEvery: 0.28, gunDamage: 70 },
    homeMargin: 20, // metres outside the fence's ring that still counts as the ute home
    turretRounds: 120, // loaded in the sentry gun when it's set up
    interactRange: 2.4, // Sheriff at his bench
    // The garage: three bays under one roof outside the gate (`out` metres past the wire, `side` metres along it).
    garage: { bays: 3, bayWidth: 4.6, depth: 7, height: 3.4, out: 9, side: 15, colors: { slab: 0x4a4a46, wall: 0x45413a, roof: 0x3a3c3a, bench: 0x4a4238, tool: 0x4a2a22, glowOff: 0x2e4a40 } },
    // What Sheriff sells first, each once, in this order (a placeholder list: the real one is Aaron's).
    upgrades: [
      { id: 'coil', name: 'A hotter coil for the fence box', cost: 40, effect: 'capacity', amount: 500, done: 'the fence box holds 500 more' },
      { id: 'plates', name: 'Plates cut from the truck for your vest', cost: 35, effect: 'armour', amount: 50, done: 'body armour +50' },
      { id: 'shells', name: 'Shells loaded his way', cost: 30, effect: 'shells', amount: 18, done: '18 alien shells' },
    ],
  },

  // Build queue item 6: the Car Armory (world/CarArmorySite.js, render/carArmoryModel.js) and Sheriff
  // (encounters/CarArmory.js; story spine, beat 10, first half). Scaffolding: every number a first guess.
  carArmory: {
    radius: 30, // metres from its middle the set reaches (for drawing it)
    encounter: {
      needs: 'blessingBuried', // Ellen's pointed him at the channel (Part Two: it was shipCoreFitted)
      seenBeyond: 14, // metres outside the set: Ellen's line as he comes up to it
      drawBeyond: 60, // its people are posed within this of the set
      deadBeyond: 40, // the yard's dead are there by the time he's this near
      dead: 10, // Men in Black, dead, in the yard
      linger: 7,
      interactRange: 1.9,
      cageSeconds: 3,
      // The three alive behind the barricade: they fire in turn at anyone standing in the lane (aim, then `after`,
      // then `step` seconds before the next aim); crouched he's seen only within `under` metres of the sandbags.
      survivors: { health: 60, aim: 0.8, after: 0.3, step: 0.9, range: 40, hitChance: 0.45, damage: 11, under: 2.2 },
      loot: { perPool: 40, kits: 4, scrap: 60, armour: 60 }, // rounds for every kind of ammunition he has a gun for; first aid kits; scrap; ballistic armour
    },
    look: {
      glow: { portal: 0x58a0d8, portalDim: 0x1c3048 },
      colors: { post: 0x34373a, mesh: 0x2a2d30, roof: 0x3a3c3a, paint: 0x6a6648, drum: 0x3a4a3a, slab: 0x4a4a46, wall: 0x45484a, rack: 0x3a3632, crate: 0x4a4434, crateDark: 0x3a3628, crateGreen: 0x34402e, locker: 0x3c4046, warn: 0x8a6a22, desk: 0x4a4238, paper: 0x7a7462, truck: 0x26282c, truckDark: 0x1c1e22, tyre: 0x141414, sand: 0x5e563e, sandDark: 0x4a4430, bar: 0x2e3034, cot: 0x3c4038 },
    },
  },

  // Build queue item 5: the crashed UFO (world/CrashedUfoSite.js) and the mothership (encounters/Mothership.js;
  // story spine, beat 9). Scaffolding: every number a first guess. Their look: render/mothershipModel.js.
  crashedUfo: {
    radius: 26, // metres from its middle the set reaches (for drawing it)
    look: { beamOpacity: 0.16, glow: { cyan: 0x3ee8f0, purple: 0x9a5af0 }, colors: { earth: 0x2e261c, char: 0x1a1612, hull: 0x3e4260, hullPale: 0x565c80, hullDark: 0x262a3e } }, // Nov 26 (Aaron): the ship's cyan and purple, to match inside (was green and purple)
  },
  mothership: {
    needs: 'shipAsked', // Part Two: the beam takes him from then on (was megaNightDone)
    beamRange: 2.2, // metres from the beam's middle on the ground: "step into the light"
    // Part Two: ridden into on Earl's quad, the light lifts them both: within (m) starts it; seconds to the top, how
    // high he goes, how high the quad does (m); a quad left within quadWithin of it goes too, if he's on foot.
    rise: { within: 3.2, seconds: 2.3, height: 5, quadHeight: 13, quadWithin: 14 },
    // Part Two: the guard on deck 1 with the wristband (encounters/shipGuard.js). shield: what it takes before it
    // bursts; delay, refill: seconds left alone before it comes back, and to come back. radius: the balcony it keeps
    // to. charge: how full the band is as Tom takes it. flit: first: seconds in; wait: between; every: how many round
    // the deck before one at him; lean: the tell; lock: he can step off the line for this long at the end of it; past: metres on
    // past where he was; hit: how near is hit; skid: seconds after one at him before it aims again.
    guard: { color: 0x5fd8ff, shield: 90, health: 110, delay: 5, refill: 3, orb: 1.0, radius: 12.6, take: 1.3, charge: 0.5, flit: { first: 1.4, wait: [1.6, 2.8], every: 1, round: 0.5, reach: 13, lean: 0.75, lock: 0.3, past: 3, speed: 34, hit: 1.1, damage: 16, push: 7, skid: 1.6 } },
    interactRange: 1.6,
    light: { ambientDay: 2.7, ambientNight: 2.7, ambientColor: 0x90a8b6, fogColor: 0x070d10, fogNear: 22, fogFar: 100 }, // Nov 26: steel-teal, after the new core-hall picture (was violet)
    // Dec 1 (Aaron: the runway's hall didn't fully draw, its far walls were open night sky): in the hangar and the
    // runway's hall (and on the quad) the view reaches across the whole hall (it's ~200 m by ~190 m): the camera's
    // far plane (metres; the world's draw distance outside is left alone) and the fog stretched to match, eased in
    // over about `ease` seconds so stepping into the hangar doesn't pop.
    hallView: { far: 330, fogNear: 45, fogFar: 310, ease: 0.6 },
    // Nov 26 (Aaron: "make this whole dungeon a gravity limited tower climb"; world/mothershipTower.js): low gravity
    // aboard. A jump goes about 3.2 m up and hangs about 2.5 s (on the ground: 0.8 m, 0.7 s). In the air he
    // steers only a little (airAccel) and never faster sideways than airSpeed, so a sprint-jump can't skip the climb.
    physics: { gravity: 4.2, jumpSpeed: 5.2, airSpeed: 4.2, airAccel: 6, step: 0.45, height: 1.8, crouchHeight: 1.2, catchBelow: 6 },
    // The hook for gravity by zone (Aaron: leave room for taking the core to make it flicker; nothing uses it yet):
    // zone id -> { gravity, jumpSpeed } over physics.
    gravityZones: {
      runway: { gravity: 9.8, jumpSpeed: 4.8 }, // Nov 26: the runway's plates hold everything down: normal gravity for Tom on foot there (the quad's is ride.gravity)
    },
    look: {
      glow: { cyan: 0x3ee8f0, cyanDim: 0x1a7a90, purple: 0x9a5af0, violet: 0x5a3aa8, red: 0xff3a4a, redDim: 0x5a1a28, core: 0xc8fff4, reactor: 0x46f0e0, plasma: 0x22c8f0, net: 0x2ad8e8, earth: 0x2a5a8a, earthLand: 0x24402a, atmosphere: 0x6ab8ff, holo: 0x58e8ff, quadNeon: 0x48ff9a },
      // Nov 26 (the new core-hall picture): dark steel and teal under the neon (was a saturated navy and violet).
      colors: { deck: 0x4c5860, deckDark: 0x242c32, hull: 0x2e383f, hullPale: 0x48555d, hullDark: 0x171d22, panel: 0x343f47, pipe: 0x404b53, rail: 0x66757e, glassRim: 0x50616a, console: 0x283036, consoleTop: 0x404c54, sofa: 0x30343c, sofaPale: 0x4c525c, bench: 0x32363c, wood: 0x4a3828, crate: 0x353d44, lift: 0x40464c, liftDark: 0x22282c, shelf: 0x2c2e32, toy: 0x8a6a40, toyRed: 0x8a2a24, toyBlue: 0x2a4a8a, star: 0xb8a060, tyre: 0x141414, stair: 0x36414a },
    },
    // The greys aboard (posts: world/mothershipTower.js). Busy greys (workers at consoles, loungers on the sofas)
    // notice Tom within `notice[role].range` (crouched: `crouched`) inside their view (cone: radians either side of
    // where they face), with a clear line, after `react` seconds; within `touch` they notice whatever way they face.
    // A shot alerts every grey within `hear` and its whole zone; a grey hit alerts its zone. Once alert, each aims
    // (`aim` s), fires (hitChance, damage, within range, with a clear line), waits `after`, sidesteps `strafe` metres
    // for `step` s at `speed`, and aims again. The mechanics are unarmed: they run for the alarm panel.
    greys: {
      health: 70,
      flitDamage: 200, // a flit into one kills it
      see: 22,
      aim: 0.9,
      after: 0.4,
      step: 0.8,
      strafe: 1.6,
      speed: 2.4,
      range: 34,
      hitChance: 0.4,
      damage: 9,
      shells: 3,
      touch: 2.2,
      hear: 16,
      notice: {
        worker: { range: 12, crouched: 5, cone: 1.2, react: 0.8 },
        guard: { range: 20, crouched: 10, cone: 1.7, react: 0.35 },
        lounger: { range: 9, crouched: 4, cone: 1.4, react: 2.4 },
        mechanic: { range: 9, crouched: 4, cone: 1.5, react: 0.4 },
      },
      mechanic: { health: 30, runSpeed: 3.4, panelSeconds: 0.6 },
    },
    // The quad's escape (encounters/shipRide.js): off the workshop's lift, through the hangar, down the runway's
    // track (world/mothershipTower.js buildRunway) to the beam at its far end. It drives on the alien quad's own
    // numbers (config.alienQuad: 15 m/s, the boost 30 m/s for 3 s); here: the runway's gravity (normal: Aaron's
    // pick), how much it steers in the air, a wall's knock, a hard landing's cost; `fallSeconds` of black after a
    // fall before it's back at the last checkpoint.
    ride: { gravity: 9.8, airSteer: 0.3, radius: 0.9, height: 1.4, step: 0.45, bumpSpeed: 2, bumpKeep: 0.45, hardLanding: 9, hardKeep: 0.85, lowerSeconds: 1.1, beamWithin: 3.2, fallSeconds: 0.6 },
    curioRange: 1.4,
    sparkHear: 11, // metres: a junction box's crackle is heard within this (the second pass)
    greyFar: 30, // metres: a grey further off gets its pose every fourth frame
    greyAlbedo: 1.1, // the greys' colours x this aboard (outdoors 0.3: the torch is strong; here the light's dim and blue)
    // The soldier at the top (encounters/shipElite.js; Part Two plan, "The elite"): it drops in between Tom and the
    // quad once he has the core. Metres and seconds; its colour is alienShield.color, the same tech as Tom's band.
    elite: {
      name: 'THE MARSHAL', // its bar
      height: 1.85, // a head and a half over the others (1.4)
      albedo: 0.55, // its colours x this (dark plate, even in Tom's torch)
      health: 620, // with its shield: about 60 to 90 seconds' worth of a decent player's rounds (tests/shipElite.test.js)
      hit: { hitRadius: 0.36, headBottom: 1.5, headRadius: 0.2, headshotMultiplier: 2 },
      // Its shield: hits wear it down first (no head bonus through it); left alone `delay` it refills over `refill`.
      // away: the same while Tom's out of its two rooms (on the crown, out on the runway): back before he can use it.
      shield: { max: 110, delay: 3.2, refill: 1.6, awayDelay: 0.7, awayRefill: 0.7, bloom: 0.45, radius: 0.92, tall: 1.18 },
      // Its arrival: as Tom comes within `within` of the shaft's door, facing it (or `close`, whichever way he looks);
      // it falls from `height` in `seconds`, stays down `down`, stands up over `stand` with the shield blooming.
      drop: { within: 5.6, close: 3.4, height: 5.6, seconds: 0.42, down: 0.55, stand: 0.85, clear: 3.6, shake: 1.6 },
      speed: 5.2, // m/s, from cover to cover
      turn: 9, // how fast it comes round to face him (per second)
      duck: [0.35, 0.8], // down behind something low before it comes up to shoot
      // The burst: `aim` (the muzzle gathering light: the tell), then `shots` bolts `gap` apart, each at where he is then.
      burst: { aim: 0.6, shots: 3, gap: 0.17, after: 0.35, speed: 17, damage: 10, radius: 0.13, life: 2.6 },
      // Running him down: wind (it leans, its shield goes white, the sound climbs), its line fixed `lock` before it goes;
      // through where he stood and `past` it at `speed`. Within `width` of its line: `damage`, thrown (push, hop). Missed:
      // the shield's spent, it skids and stands open for `open`. every: between them (after: at least this long after its shield's back). near, far: how far off he can be.
      run: { first: 4.5, every: [6.5, 9], after: 1.6, wind: 0.7, lock: 0.15, speed: 52, past: 5, max: 20, near: 2.6, far: 17, width: 0.7, damage: 34, push: 11, hop: 2.4, shake: 2.2, open: 1.3, skid: 9, rest: 1 },
      // Its shield burst: by a round, it rocks back; by Tom's own flit, longer. bareFlit: a flit into it with no shield up.
      stagger: { pop: 0.5, flit: 1.4, bareFlit: 0.6 },
      hide: { seen: 0.45, most: 6 }, // bare, it gets out of sight: seen this long it shoots and moves; at most this long in one place
      last: { under: 1 / 3, quick: 0.72, faster: 1.2, runs: 2, turn: 0.3 }, // below this share of its health: its waits x quick, its speed x faster, that many runs in a row, `turn` between them
      death: { stand: 1.9, fall: 1.2, stream: 2.3 }, // it dies on its feet, then goes down; the light leaving it for Tom
      duel: true, // the hangar's guards hold their fire while it fights (one that's shot joins in)
      colours: { plate: 0x56626c, plateDark: 0x2b333a, under: 0x14171b, seam: 0x5fd8ff, visor: 0x5fd8ff, band: 0x5fd8ff, leather: 0x4a2c18, buckle: 0x9a9890, gunMetal: 0x23272c, gunWood: 0x4a3020 },
    },
  },

  // Part Two's end: the mega night (encounters/MegaNight.js; docs/PART_TWO_PLAN.md). First guesses, to be tuned by play.
  megaNight: {
    duskHold: 600, // seconds dusk waits for him to get home from the ship and fit the core
    pickUpAfter: 3, // a run picked up in the night: seconds before it starts again
    her: { off: 0.62, out: 19 }, // where the witch stands as it lights up: radians round from the gate, metres outside the fence
    // The wire's light on the valley: scene and night are how much of it there is (0 to 1; the night's goes down with the
    // fence's charge), fade per second after a flare; tint, ambient, haze: how far it takes the ground's light and the air.
    valley: { color: 0xa6ecff, air: 0x2c6474, tint: 0.9, ambient: 9, haze: 0.62, scene: 0.42, night: 0.42, fade: 0.75, within: 130 },
    first: 3, // seconds into the night: the first wave
    zapCost: 7, // each one the wire burns takes this many times its usual charge: the light goes down with it, and out about when they start to mix
    // dead: ordinary ones, from all round. riotAt, throwersAt, hollowAt, screamerAt: 'gate', 'far' (the side of the
    // station Tom isn't), 'left', 'right' of him, or 'screamer' (the riot dead round it). breath: seconds to himself
    // once it's down. Aaron: "way more difficult than it has been": about 250 in all, before what the Screamers call.
    waves: [
      { dead: 35 },
      { dead: 20, riot: 6, riotAt: 'gate' },
      { dead: 20, throwers: 2 },
      { dead: 20, hollows: 1, hollowAt: 'far', breath: 25 },
      { dead: 25, screamers: 1, screamerAt: 'far', riot: 6, riotAt: 'screamer' },
      { dead: 25, throwers: 2, throwersAt: 'left', hollows: 1, hollowAt: 'right' },
      { dead: 30, hollows: 2, hollowAt: 'left', riot: 6, riotAt: 'gate', throwers: 1 },
      { dead: 30, pile: true, screamers: 1, screamerAt: 'left', throwers: 2 },
    ],
    nextLeft: 4, // the next wave comes with this few left near home...
    least: 8, // ...never before this many seconds...
    most: 80, // ...and after this many whatever's left
    ringMin: 26, // the ordinary dead come from this far outside the fence...
    ringMax: 52, // ...to this far
    riot: { out: 30, gap: 1.5 }, // metres outside the fence; between them, shoulder to shoulder
    thrower: { out: 24, gap: 7, apart: 1.1 }, // apart: radians either side of him, one each side
    hollow: { out: 34 },
    screamer: { out: 32, guard: 3.4, maxCalls: 6 }, // guard: metres out from it the riot dead stand
    pile: { out: 30 },
    nearHome: 110, // the dead within this of home count as still attacking
    endLeft: 3, // the Pile down and this few left: dawn
    last: 240, // seconds into the last wave: any stragglers out there come straight in
    holdBeforeDawn: 30, // the clock waits this far short of dawn
  },

  // Dec 22: the mega night's three new kinds of the dead (ai/SiegeDead.js; drawn by render/SiegeDeadRenderer.js and
  // render/HollowRenderer.js). First guesses, for a Tom who has the alien shield, the alien quad and all his guns.
  // body: its size and fighting numbers over config.zombies' (Zombie.applyBody); health, for the two that are zombies,
  // is in zombies.variants. The level's multipliers go on top as ever.
  siegeDead: {
    homeWithin: 130, // metres from the fence's middle: closer than this, they're there for the station
    // Soldiers behind riot shields.
    riot: {
      speed: 2, // m/s (Tom walks at 4.5)
      body: {
        turnRate: 3, turnMax: 0.7, // rad/s at most: he can get round one at a walk
        attackReach: 1.75, attackWindup: 0.7, attackRecover: 1.1, attackDamage: 12, // the shove
        blow: { push: 9, hop: 1.4, shake: 1.4, arcDegrees: 62 }, // m/s it throws him back, m/s up, the shake, how far off its front it lands
      },
      shield: {
        coversDegrees: 58, // how far round from dead ahead it covers, either side
        ahead: 0.5, bottom: 0.45, top: 1.9, // metres: how far in front it's held; what heights it covers (shins and over the top are open)
        asideFor: 2.6, // seconds a blast knocks it aside
        rockFor: 0.22, // seconds it rocks back when it stops a round
        liesFor: 25, // seconds it lies there once it's been dropped
        // The look: metres wide and tall, how deep it bows; colours; how much you see through it; shine: how
        // brightly its rim catches the light by itself; glint: and the whole of it from far off (so it's seen at night).
        look: { width: 0.72, height: 1.45, bow: 0.13, albedo: 0.4, glass: 0x4c6068, rim: 0xa8b4b6, scratch: 0xb8c4c4, grime: 0x2a1c12, opacity: 0.2, shine: 0.45, glint: 0.42 },
      },
    },
    // It lobs the witch's green fire.
    thrower: {
      speed: 2.3, // m/s
      body: { attackDamage: 7, attackWindup: 0.7, radius: 0.32 }, // up close it's a weak one
      out: [28, 40], // metres out from the fence it stands (it keeps the distance it came in at, between these)
      closeWithin: 7, farAgain: 14, // metres: Tom nearer than this and it comes at him; further than that, it goes back to throwing
      range: [9, 82], // metres: the nearest and furthest it throws
      first: 2, // seconds before the first throw, after a fresh start
      gap: 4, // seconds between any two throws, however many of them are up (from one's release to the next's wind-up)
      cooldown: 8, // seconds between one's own
      windup: 1.7, // seconds the fire gathers in its raised hands
      follow: 0.6, // seconds its arms stay out after it's let go
      ember: 0.22, // how bright its hands are between throws (0..1): how he finds it in the dark
      hands: 2.05, // metres up its raised hands are
      flight: { base: 1.5, perMetre: 0.02, gravity: 13 }, // seconds in the air: base + perMetre x how far; gravity: how high it goes
      lead: { walking: 0.55, most: 5, riding: 0.8, mostRiding: 26 }, // the share of where he'll be that it aims ahead, and at most how far (metres)
      damage: 20, radius: 2.3, // as it lands, and how near (metres)
      patch: { seconds: 5, radius: 1.8, every: 0.5, damage: 4 }, // what's left burning: how long, how wide, and what it does to him each `every` seconds
      duckSeconds: 5, // Wyatt keeps his head down when the tower's hit
      lookEvery: 0.5, tries: 8, stepMetres: 3.5, // seconds between looks for a clear line; places it tries along the trees; metres apart
      walkFor: 14, // seconds it'll try to get to its post
      heard: 90, // metres its fire's heard from
      // core, fire, deep: its colours, hottest to dimmest (greener than a firefly); orb, hand: metres across it in the air, in its hands.
      look: { core: 0xc4ffa0, fire: 0x4cff30, deep: 0x1c8a18, orb: 0.42, hand: 0.36 },
    },
    // Huge and slow: takes a whole fence panel out.
    hollow: {
      most: 3, // up at once
      speed: 1.15, // m/s
      body: {
        health: 1200, height: 3.55, headBottom: 2.95, headRadius: 0.3, hitRadius: 0.62, radius: 0.62, headshotMultiplier: 2,
        turnRate: 2.2, turnMax: 1.1,
        attackReach: 3.3, attackWindup: 1.25, attackRecover: 1.5, attackDamage: 34, // the swing
        blow: { push: 12, hop: 4, shake: 2.6, arcDegrees: 70 },
        staggerScale: 0, knockbackScale: 0, deathSeconds: 2.8, unmoved: true, // nothing but a flit moves it
      },
      standOff: 2.6, // metres outside the wire it stands to tear at it (clear of a barricade)
      tearSeconds: 2, // its wind-up at the wire
      reelSeconds: 1.1, // a flit throws it off this long, and its wind-up's lost
      swingWithin: 3.6, swingEvery: 4, // metres from Tom it swings at him on its way in; seconds between
      notices: 45, // metres: with the panel down it comes for him from this far
      stride: 1.5, // metres between its footfalls
      landsAt: 0.8, // how far through its fall it hits the ground (0..1)
      heard: 100, // metres the tearing and the fall are heard from
      // The look: how tall the model is stood straight (it stoops); lit: how much a floodlight adds; moon: how pale it
      // is by itself, near by and far off (from .. to metres), so it's seen coming across the dark; its colours, all x
      // albedo (dark: the torch blows out anything light).
      look: { height: 3.9, albedo: 0.42, poseRate: 9, lit: 1.5, moon: { near: 0.3, far: 2.4, from: 9, to: 32 }, colours: { skin: 0x5a5a50, skinDark: 0x34332c, raw: 0x4e1612, inside: 0x0c0605, bone: 0x8a8268, rag: 0x1d1b18, nail: 0x16120e } },
    },
  },

  // Build queue item 3: the Bigfoot cave (encounters/BigfootCave.js, world/bigfootCaveShape.js,
  // render/bigfootCaveModel.js; story spine, beat 7, stage 2). Scaffolding: every number a first guess.
  bigfootCave: {
    mouthRange: 3.2, // metres from the mouth: "go into the cave"
    exitBack: 3, // metres out from the mouth Tom's put when he leaves
    interactRange: 1.9,
    // Dec 27 (his pick: "two red eyes open in the dark and look at you"): Part One, once the mouth's clear. He can go as far
    // in as `stop`; at `from` the torch dies and the dark comes in (darkIn seconds, down to `ambient`); the eyes open
    // (lids seconds) `opens` seconds in, at standAt, and look at him for `looks`, coming `comes` metres nearer; the card's
    // `card` seconds after they open; by `over` it's as it was (lightIn). Again once he's been back past `again`. Metres
    // in from the mouth; eyes: x their glow.
    visit: { stop: 34.4, from: 32.6, again: 12, standAt: 42.5, comes: 1.6, darkIn: 0.7, ambient: 0.035, opens: 2.6, lids: 0.35, looks: 6.4, card: 1.6, over: 11.2, lightIn: 1.4, eyes: 3 },
    hatchWithin: 5.5, // metres from a clutch of eggs: its beetles hatch
    hatch: 2, // beetles a clutch
    // The fight in the last chamber (ai/lairMoth.js). He's got up again and he can't fly in there: he goes for Tom on
    // foot, one move at a time, each with its wind-up (his eyes flare; where he's coming down is lit red on the floor,
    // and stops following Tom `lock` seconds before he goes). Metres, metres a second, seconds.
    mothman: {
      health: 960, // a service rifle round is 25, x headshotMultiplier to the head
      wings: 0.2, // of a hit gets through while his wings are shut round him (between moves); all of it once they're open
      broodAt: [0.67, 0.34], // of his health: he can't be hurt past here till he's broken off and shrieked and a clutch in the chamber's hatched. After the last...
      quick: 0.74, // ...he's quicker: every wind-up, rest and recovery times this
      breakAt: 0.13, // of his health lost in one move (a wind-up, a recovery, a stun): he tears himself out of it and leaps away...
      wary: 1.3, // ...and keeps his wings shut round him this much longer before the next (seconds)
      radius: 1.1, // kept this far off the rock
      stalkSpeed: 3.4, // between moves
      stalk: [0.9, 1.6], // ...for this long
      keepOff: 4.5, // he prowls at about this distance
      lock: 0.32, // the red on the floor stops following Tom this long before he goes
      turn: 5, // radians a second
      leap: { windup: 0.95, speed: 19, least: 0.42, height: 2.2, reach: 2.1, damage: 32, shield: 75, recover: 1.0, from: 5 }, // speed over the ground; least: the shortest leap (seconds); height: of its arc; reach: of where he lands; shield: what the shield's charged as (a third of it off the battery); from: not nearer than this
      rake: { windup: 0.62, within: 4.6, lunge: 2.4, seconds: 0.2, reach: 2.3, damage: 24, shield: 54, recover: 0.75 }, // lunge: metres in front of him it lands; reach: round that
      gust: { windup: 0.8, seconds: 0.9, beats: 3, push: 8, within: 13, torch: 2.4, damage: 4, shield: 12, recover: 0.25, every: 15 }, // three beats of his wings: Tom's thrown back and the torch blows out for `torch` seconds; not again for `every`
      drop: { up: 0.55, hang: 1.25, fall: 0.36, y: 5.6, reach: 2.4, damage: 36, shield: 80, recover: 1.25, every: 11 }, // up to the roof, hangs there watching, and down on him
      stun: 2.7, // a move that meets the shield: he's thrown off it and down for this long
      thrown: 3.2, // metres
      push: 12, // a leap or a drop that lands throws Tom this hard (m/s)
      waitAt: { x: 0, z: 45.8, y: 4.9 }, // Tom back out in the passage: he goes up over its mouth and waits
      eyes: 5, // his eyes' glow at the end of a wind-up (1: as ever)
    },
    beetleCharge: 9, // of the shield's battery (100): back in it for each beetle killed in here
    // Her, standing over him as Tom comes in (cutscene cave.lair), and how he gets up.
    raise: { from: 45.2, herBack: 1.9, streamSeconds: 1.7, color: 0x8cff6a,
      // The light in there is hers: the flares' own one light, lent, green. Behind her (dim: x light, till her arms go up);
      // for the fight it's a witchfire in Bigfoot's dead hearth (fire), which his wings blow out and which dies with him.
      light: { color: 0x7dff5c, intensity: 330, distance: 34, decay: 1.5 }, dim: 0.4, fire: 0.9 },
    lairLight: { ambient: 1.7, color: 0x5f7a5c, fogFar: 52 }, // the last chamber, eased to from `light` below as Tom comes in, // from: Tom's z in the cave as it starts; herBack: metres behind him she stands; streamSeconds: her green (color) going into him
    cutSeconds: 3, // the cocoon
    cocoonClear: 1.5, // metres in front of the cocoon Tom's held to; and in front of Bigfoot once he's out:
    bigfootClear: 1.9,
    freed: { slump: 2.6, kneel: 2.8, stand: 2.2, ahead: 1.7 }, // seconds in each pose once he's cut free, then he holds the Blessing out; how far in front of the cocoon he ends up
    natureArmour: 40, // his gift (DESIGN: +40, one-off)
    buryClear: 7, // the Blessing's spot at home is at least this far from the fence box, the cabin's door and the tower (burySpotIn)
    burySeconds: 3,
    light: { ambientDay: 0.9, ambientNight: 0.9, ambientColor: 0x5a6470, fogColor: 0x040506, fogNear: 2, fogFar: 30 },
    look: { colors: { floor: 0x2a2622, roof: 0x1c1a18, rock: 0x34302b, rockDark: 0x24211e, egg: 0x4e5438, eggDark: 0x3a3f2c, ash: 0x2c2a28, mat: 0x4a3e2a, wood: 0x3e3022, woodPale: 0x5e5038 } },
  },

  // Dec 27 (docs/PART_ONE_MACHINES_PLAN.md): the army's dozer, left running at Laurel Gap (encounters/LaurelDozer.js; where
  // it stands: map.roadNorth.dozer). hear: metres its engine carries; loud: how loud, stood by it; smoke: a puff every
  // `every` seconds with him within `within` metres.
  laurelDozer: { hear: 85, loud: 0.85, smoke: { every: 0.5, within: 70 } },

  // Dec 27: the ute at the outpost (encounters/OutpostUte.js; where it stands: data/outpost.json `ute`).
  outpostUte: {
    // Its bad starter: [seconds from getting in, what, how long]. miss: it doesn't catch; catch: it runs; cough: it dies.
    start: [[0.5, 'crank', 1.3], [1.8, 'miss'], [2.7, 'crank', 1.5], [4.2, 'catch'], [5.0, 'cough'], [5.9, 'crank', 1.2], [7.1, 'catch'], [7.8, 'heard'], [9.0, 'gun']],
    heard: { count: 9, near: 26, far: 80, over: 2.6 }, // the dead who heard it: how many groans, from how far (metres), over how long
    alert: 400, // metres: any about already, this near, come too
    // The last wave: when (seconds from being at the gun; sooner, once no more than `left` of the lot before are up), how
    // many, and from where (the outpost's frame): the trees west and east of the compound, and the road.
    rushes: [
      { at: 0, count: 8, left: 0, from: [[38, 22]] }, // in front of the gun as he gets up to it; then on round to the right
      { at: 9, count: 8, left: 2, from: [[16, -42]] },
      { at: 18, count: 10, left: 2, from: [[-52, 14]] },
      { at: 28, count: 14, left: 3, from: [[38, 22], [16, -42], [-52, 14]] },
    ],
    speed: [0.55, 0.8], // x his sprint
    spread: 7, // metres: how strung out a lot is
    mix: ['citizen', 'army', 'citizen', 'police', 'citizen', 'army'],
    leaves: 95, // metres: he's driven off, and that's that
    gaveUp: 90, // seconds after the last lot: any still up are stuck somewhere, and it's his
  },
  // Dec 27: near the crashed plane the ute's and the dozer's engines die (world/DyingEngines.js), metres from the wreck
  // (its first look is at crashedPlane.encounter.sweepDistance, 46: he's on foot by then). runs, misses: seconds it goes
  // and cuts out for, [as it begins, just before it dies].
  dyingEngines: { falters: 104, dies: 74, runs: [1.5, 0.35], misses: [0.12, 0.5] },

  // Build queue item 2: the bug-zapper night at the station (encounters/BugZapper.js; story spine, beat 7,
  // stage 1). Scaffolding: every number a first guess.
  bugZapper: {
    needCharge: 0.5, // of the fence's capacity it has to hold before the family will call it down (DESIGN: "charged to full"; half, until the batteries a run gives are counted)
    promptRange: 2.2, // metres from the spot in the yard: "fire the lure flares"
    spotFromDoor: 5, // metres from the cabin's door toward the fence box: that spot
    script: ['dive', 'dive', 'flyover', 'dive'], // round and round: it's unbeatable until it's hooked
    // Its flight in this fight (Flyer.send tune; anything not here is config.spikes.flyer's). It circles outside the
    // winch's reach (config.dozer.winch.range); every dive starts with a wind-up: it stops in the air, wings wide, its
    // eyes flare, it shrieks, and where it's going to strike is lit red on the ground.
    tune: {
      circleRadius: 31, circleHeight: 13, circleSpeed: 21, circleSeconds: [1.6, 3.2],
      flyoverHeight: 5.5, flyoverPast: 34, flyoverSpeed: 30, // low over the yard
      windup: 1.35, // seconds hanging there before it comes
      lock: 0.35, // the red stops following Tom this long before it comes: then it's the line it takes, whatever he does
      hangRange: 27, hangHeight: 11, // where it hangs: metres off, metres up
      diveSpeed: 33, // straight down the line
      strikeRange: 1.9, // its reach either side of the line
      strikeDamage: 46, // hits him without the shield...
      strikePush: 14, strikeHop: 4.5, // ...and carries him off his feet (m/s along the line; up). On a machine: out of the seat
      shieldStrike: 84, // meets the shield instead: charged as this much (a third of it off the battery)
      thrownBack: 7, thrownUp: 5, fall: 20, // stopped dead on the shield and thrown off it (m/s; how fast it comes down, m/s a second)
      stunSeconds: 4.2, // down on the ground, shaking its head: time to run to the dozer, get up on it and put the hook in it
      climbSpeed: 24, climbDistance: 26, steer: 4.2,
      eyes: 7, // its eyes' glow at the end of a wind-up (1: as ever)
      glint: 0.14, // the halo at its eyes the rest of the time (of a wind-up's): he can be followed across a dark sky
    },
    hookSlack: 0.02, // radians past the winch's own cone the hook still takes it, on the wing
    stunSlack: 0.5, // ...and while it's down
    tether: { radius: 9, height: 7, speed: 13 }, // hooked: round the dozer on the cable (metres, metres up, m/s)
    hookedHealth: 420, // once it's on the cable (a service rifle round is 25), less what Tom did to it before...
    hookedLeast: 170, // ...but never under this
    // Her, at the treeline in the flares' light (cutscene zapper.flares).
    her: { past: 12, level: 5, clear: 0.13 }, // metres outside the fence she stands; the ground there within this many metres of his; radians either side of her that have to be clear too
    comes: { past: 14, up: 21 }, // metres behind where she stood, and up, he comes in from
    // The lure flares: three, hung over the yard while the fight's on. light: the flares' own one light, lent to them
    // (never one more), `up` metres over the yard.
    flares: { up: 34, spread: 9, sink: 0.35, burn: 150, size: 5, color: 0xff3a24, light: { intensity: 1700, distance: 85, decay: 1.5, up: 17, her: 0.8 } }, // metres up; apart; sinking (m/s); seconds they burn; her: x the light, close behind her
    wyattEvery: [2.6, 4.4], // seconds between Wyatt's shots from the tower
    wyattDamage: 14, // each, once it's hooked (so the fight always ends)
  },

  // Build queue item 1: the clearing crew's camp at the end of the cordon strip, and the dozer's beat (story
  // spine, beats 6-7; DESIGN.md "Bigfoot cave and the Mothman fight"). The set: render/dozerCampModel.js,
  // world/DozerCampSite.js; the beat: encounters/CordonDozer.js. Scaffolding: every number a first guess.
  dozerCamp: {
    radius: 22, // metres from its middle the set reaches (for drawing it)
    encounter: {
      needs: 'megaNightDone', // Part Two: the morning after the mega night, the plan is the next thing said at home
      planAfter: 1.5, // seconds indoors with the family before they start
      sweepDistance: 34, // metres from the camp's middle: the arrival sweep (once)
      crewWithin: 60, // metres: the crew's dead are there by the time he's this near
      crew: 6, // engineers in fatigues
      linger: 8, // metres each wanders from where it stood
      interactRange: 1.9,
      boxScrap: 8, // in the job box with the keys
      homeMargin: 16, // metres outside the fence's ring that still counts as the dozer home
      // The alien quad, left at the camp, comes home behind it: nose up on the back of the machine. within: metres from
      // the dozer it's taken along from; hitch: metres behind the dozer's middle it hangs from; reach: from there to its
      // own middle; lift: radians its nose is up; swing: radians either side; gate: home, it's set down once it's this
      // near the gate.
      tow: { within: 45, hitch: 2.05, reach: 1.15, lift: 0.34, swing: 0.9, gate: 20 },
    },
    look: {
      weather: { rust: [0x3a3c3a, 0x2c2e2c, 0x4a4a30, 0x4a2a22], grimeHeight: 0.3, keepBright: [] },
      // Dull, all of them (the glare rule): olive canvas, army plant yellow gone to mustard, sawn wood kept dark.
      colors: { bark: 0x2e261e, cut: 0x6a5a40, sawdust: 0x5c5038, needles: 0x1e2a1c, stake: 0x5e5642, tape: 0x8a4a22, canvas: 0x3c4230, pole: 0x4a4032, rope: 0x5a5440, cot: 0x34382c, blanket: 0x40443a, table: 0x4a4638, paper: 0x7a7462, radio: 0x23261f, steel: 0x3a3c3a, steelDark: 0x2c2e2c, iron: 0x26241f, plant: 0x4a4a30, lampDead: 0x3a3a34, charger: 0x4a2a22, cable: 0x1a1a1a, drum: 0x4a2a22, jerry: 0x343a2a, saw: 0x5a3a22, battery: 0x1c1c1e },
    },
  },

  // Session 26: the old church and the time capsule (story spine, beat 4;
  // DESIGN.md "Time capsule and the old church"). The set: render/oldChurchModel.js,
  // world/OldChurchSite.js; the beat: encounters/OldChurch.js.
  oldChurch: {
    radius: 26, // metres from its middle the set reaches (for drawing it)
    encounter: {
      needs: 'junieClipSeen', // the clip's been watched: Find Junie. Head south
      sweepDistance: 34, // metres from the church's middle: the arrival sweep (once)
      visitDistance: 20, // metres: churchVisited
      insideCall: { distance: 36, after: 3 }, // within this of the church, this many seconds after the sweep: the Caller calls from inside it
      bellAfter: 1.4, // seconds after that call: the cracked bell sounds once, as if brushed
      interactRange: 1.7,
      digSeconds: 4.5, // the capsule's dig (hold X with the shovel)
      doorText: "The church door. Shut, swollen into its frame, a beam spiked across it a long time ago. It doesn't move", // Session 32: nobody goes in (draft)
      stairsReveal: 30, // metres of the map revealed round the stairs once the account is read
    },
    look: {
      weather: { rust: [0x26241f], grimeHeight: 0.6, keepBright: [] },
      colors: {
        clap: 0x5f5c52, // clapboard, its whitewash long gone grey (Dec 22: 0x6a675c was, pale in the torch)
        clapDark: 0x524f46,
        trim: 0x3e3a32,
        boards: 0x4c4234, // the planks nailed over the windows (newer than the walls)
        boardsDark: 0x3a3228,
        shingle: 0x2e2c28,
        shingleDark: 0x242220,
        rafter: 0x3a3026,
        hollow: 0x0d0c0b, // the dark inside
        glass: 0x1e262a,
        floor: 0x2c251c,
        floorDark: 0x241e17,
        pew: 0x3c2e20,
        pewDark: 0x2e2318,
        stone: 0x5a5a54,
        stoneDark: 0x46463f,
        stoneNew: 0x606058, // the eleven, cut the same winter
        granite: 0x55524c,
        moss: 0x34402a,
        bronze: 0x3e4c3c, // the plaque, gone to verdigris
        bronzeDark: 0x283026,
        bell: 0x4c3e26,
        iron: 0x26241f,
        flag: 0x4a4842,
        bark: 0x3a2e24,
        earth: 0x3e3022,
        capsule: 0x4a5a48, // copper, green with a century underground
        capsuleDark: 0x2e3a2e,
      },
    },
  },

  // Session 27: the railway cutting (an optional encounter; DESIGN.md "The railway cutting:
  // the 1903 line"). The set: render/railwayCuttingModel.js, world/RailwayCuttingSite.js; the
  // ground's banks: world/railCutting.js (config.map.railway.cutting). The last train out of
  // Hemlock Gap, October 13, 1903, stopped in the cut and left there: the engine (its cowcatcher
  // and boiler plate: the killdozer's armour), the tender, two coaches and the baggage car off the
  // rails, the belongings of a town still aboard; the powder store up the bank.
  // Session 28: the chainsaw (DESIGN.md "Weapons"; combat/Chainsaw.js, combat/chainsawState.js; found
  // at the sawmill). No fuel. Hold RT: it spins up (spinUp), then cuts whatever's in front of it
  // every `tick` seconds for as long as it's held. Four things balance it (Aaron, Nov 8):
  //  - noise: revving, every zombie within `noise.rev` metres hears it, again and again (idling
  //    in hand it only putters: `noise.idle`);
  //  - it slows Tom while it revs (move), and more in a cut (cutMove);
  //  - heat: it climbs while the trigger's held (faster in a cut) and falls when it isn't. At 1 it
  //    stalls and won't start again until it's cooled to `restartAt`;
  //  - the chain dulls with cutting (wear). Dull, it cuts at `dullDamage` of its damage and
  //    staggers less; it's sharpened at the station's workbench for scrap (config.station.workbench).
  chainsaw: {
    spinUp: 0.45, // seconds from the trigger to the chain biting
    spinDown: 0.7,
    tick: 0.1, // seconds between bites
    damagePerSecond: 170, // at a sharp chain: a level 1 citizen (60) in about a third of a second
    dullDamage: 0.35, // the share of that with the chain worn right down
    reach: 2.0, // metres from the eye
    arcDegrees: 46,
    cleave: 2, // how many it can be in at once
    stagger: 0.3, // each bite holds them (the dull chain: x dullStagger)
    dullStagger: 0.35,
    knockback: 0.04,
    kickback: 0.12, // degrees the bar kicks up on each bite
    shake: 0.05, // the camera, per bite
    move: 0.6, // Tom's speed while it revs
    cutMove: 0.42, // and while it's in something
    heat: { rev: 0.11, cut: 0.19, cool: 0.2, coolInHand: 0.12, restartAt: 0.4, warnAt: 0.75 }, // per second: about 9 s of revving, 5 s of solid cutting
    wear: { cut: 0.02, foundAt: 0.55, warnAt: 0.25 }, // per second in a cut: about 50 s of cutting from sharp to dull; how sharp it's found (it's been in a man)
    noise: { rev: 55, idle: 10, every: 0.6 }, // metres; how often the revving's heard
    smoke: { every: 0.12 }, // seconds between puffs while it's stalled hot
    // Round 2 (Aaron): it fells trees, as the dozer does. reach: metres from the eye to the trunk; facing:
    // how squarely in front (a cosine); seconds: a sapling's cut at a sharp chain, plus the dozer's strain for
    // the tree (x strainScale) for the tall and the thick; dustEvery: bites between puffs of sawdust.
    trees: { reach: 2.1, facing: 0.8, seconds: 1.6, strainScale: 1.6, dustEvery: 2 },
  },
  // Session 28: the sawmill (an optional encounter; DESIGN.md "The sawmill"; the set:
  // render/sawmillModel.js, world/SawmillSite.js; the beat: encounters/Sawmill.js). Harlan Stover's
  // mill (a draft name): the crew the government hired to clear ground for the portal programme,
  // paid off on their last payday by the Men in Black. The layout's measurements are in the model
  // (SAWMILL); the colours are here.
  sawmill: {
    radius: 30, // metres from its middle the set reaches (for drawing it)
    encounter: {
      sweepDistance: 31, // metres from the middle: the arrival sweep (once)
      interactRange: 1.7,
      holds: { search: 1.0, boot: 1.1, agent: 1.3, handset: 0.7, case: 0.9, bunks: 1.1, tarps: 0.8, pit: 0.9, pinned: 1.4, desk: 1.0, bench: 0.8, engine: 0.9, chainsaw: 2.4, headSaw: 3.4 }, // seconds held (X)
      smgRounds: 45, // with the SMG, off the last agent: a magazine and a half
      pinned: { pistol: 12, armour: 40 }, // the agent under the logs: rounds, and his vest (ballistic)
      agentRounds: 9, // the last agent's spare magazine
      // Sounds while Tom's near: the loose tin on the shed's roof in the wind; flies at the tarps and the pit.
      tinEvery: [7, 18],
      tinDistance: 45,
      fliesEvery: 2.6,
      fliesDistance: 7,
      radioDistance: 6, // metres from the last agent's sedan: its radio, once
      // The dead get up (Aaron's default, Session 28): the first time the chainsaw revs at the mill (its noise
      // is what wakes them), or the head saw's knocked off its arbor, or if dark falls with Tom in the yard.
      riseAfter: 1.6, // seconds from that to the first tarp moving
      riseGap: [0.5, 1.1], // seconds between one of a wave getting up and the next
      revWithin: 40, // metres from the mill's middle: a rev this close counts
      // The waves: which of the laid-out dead (their kind, their groups in the set) get up, when the next
      // comes (seconds after the last, or as soon as this few are still up), and any more that walk in
      // out of the trees (the agents who ran, and died out there).
      waves: [
        { kind: 'logger', groups: ['tarps'], after: 0 },
        { kind: 'logger', groups: ['yard', 'mill'], after: 10, left: 1 },
        { kind: 'mib', groups: ['yard', 'mill', 'pit'], after: 11, left: 2, trees: { count: 4, variant: 'mib', ring: [26, 31] } },
      ],
      clangEvery: 0.7, // the head saw's collar nut: a blow this often while X is held
    },
    look: {
      weather: { rust: [0x34302a, 0x2a2622, 0x3a3630, 0x2c2a28], grimeHeight: 0.16, keepBright: [] }, // low: the dead lie on the ground, and grime would black them out
      colors: {
        post: 0x3e3428, // the shed's timbers
        postDark: 0x2e261e,
        plank: 0x4a4234, // sawn boards, weathered
        plankDark: 0x383024,
        plankNew: 0x6a5c40, // fresh-sawn lumber (the stacks, the cut face of the log)
        plankNewDark: 0x564a34,
        tin: 0x3a3630, // the roof's corrugated iron
        tinDark: 0x2c2a28,
        bark: 0x2e2820,
        barkDark: 0x241f19,
        endGrain: 0x5e5038, // a log's cut end
        sawdust: 0x6a5a3c,
        sawdustDark: 0x54462e,
        iron: 0x34302a, // the head rig, the carriage, the rails
        ironDark: 0x2a2622,
        blade: 0x5a5c5c, // the head saw's plate
        bladeDark: 0x3e4040,
        belt: 0x1c1a18,
        engine: 0x2e3a30, // the power unit's faded green
        clap: 0x5c574a, // the bunkhouse's boards
        clapDark: 0x3a362e,
        trim: 0x2e2a24,
        hollow: 0x0d0c0b, // the dark inside a window, the pit
        glass: 0x1e262a,
        floor: 0x2c251c,
        blanket: 0x3a3e34, // army-surplus bunk blankets
        blanketDark: 0x2c3028,
        mattress: 0x56524a,
        stove: 0x1c1b1a,
        tarp: 0x2a3440, // the blue tarps, gone dull
        tarpDark: 0x1e2630,
        lime: 0x6a6a62, // the bags of quicklime
        dirt: 0x30281e,
        dirtDark: 0x221c15,
        blood: 0x2a0e0c, // dried
        bloodDark: 0x1c0a09,
        brass: 0x6a5a2a, // spent cases
        paper: 0x6a665a,
        car: 0x1e1e23, // the agents' sedans
        carDark: 0x121215,
        carGlass: 0x2a323a,
        chrome: 0x4a4c4c,
        tyre: 0x0c0c0c,
        case: 0x1a1612, // the payroll case
        caseFoam: 0x2a2a2c,
        // The dead. Loggers in flannel and work trousers; the agents in their suits.
        skin: 0x5c5a4c,
        skinDark: 0x4a4a40,
        flannelRed: 0x4a1a16,
        flannelGreen: 0x26321e,
        flannelMustard: 0x4a3a14,
        denim: 0x1c2638,
        workBrown: 0x2e2418,
        boot: 0x1a1410,
        hair: 0x1e140c,
        hairGrey: 0x4a4a46,
        hardHat: 0x5a4a14, // dull yellow
        suit: 0x1c1c22,
        shirt: 0x6a665c,
        tie: 0x08080a,
        shoe: 0x0e0e0e,
        saw: 0x6a2c12, // the chainsaw's faded orange body
        sawDark: 0x1c1a18,
        sawBar: 0x4a4c4c,
        axe: 0x3a3a3a,
        handle: 0x4a3a24,
      },
    },
  },
  // Session 29: the moonshiners' holler (an optional encounter; DESIGN.md "Moonshiners' holler"; the
  // hollow's ground: world/hollerGround.js (config.map.holler); the set: render/hollerModel.js,
  // world/HollerSite.js). The Rigsbys' still (a draft name) up a narrow hollow the family trapped
  // against the law when the lights came over the government land. The layout's measurements are in
  // the model (HOLLER); the traps' layout and the colours are here.
  holler: {
    radius: 32, // metres from its middle the set reaches (for drawing it)
    // The traps up the floor (model z from the mouth at -28 to the head at 21; dx: off the floor's
    // middle, + the walker's left). shotgun: a gun on a stump at the floor's side (side: +1 left, -1
    // right), set `back` metres up the hollow, aimed at the line's middle; cans: tin cans on a wire
    // across the floor (span: its half length, else the floor's); bear: under leaves piled too
    // neatly; snare: a sapling (on `side`) bent over a noose. mapped: false (two of them): not on the
    // family's trap map (it's out of date). sprung: already gone off (the first, and the man it got).
    traps: [
      { id: 'mouthGun', kind: 'shotgun', z: -24, side: 1, back: 2.2, sprung: true },
      { id: 'bear1', kind: 'bear', z: -19, dx: 1.2 },
      { id: 'cans1', kind: 'cans', z: -14.5, skew: 0.3 },
      { id: 'snare1', kind: 'snare', z: -10, dx: -1.4, side: -1 },
      { id: 'gun2', kind: 'shotgun', z: -1, side: 1, back: 2.4 },
      { id: 'bear2', kind: 'bear', z: 2.5, dx: -1.6, mapped: false },
      { id: 'cans2', kind: 'cans', z: 6.5, span: 5.5 },
      { id: 'snare2', kind: 'snare', z: 9, dx: 3, side: 1, mapped: false },
      { id: 'bear3', kind: 'bear', z: 10.5, dx: -5 },
    ],
    // How the traps go off and come apart (combat/hollerTraps.js). reach: metres from a trap (a line's
    // nearest point) that X works it; hintDistance: the first time Tom's this near each kind, a line on
    // it; holds: seconds held (X) to disarm each kind, and to work free of a bear trap or a snare.
    trapRules: {
      reach: 1.5,
      hintDistance: 4.5,
      holds: { disarm: { shotgun: 1.4, cans: 1.0, bear: 1.8, snare: 1.0 }, free: { bear: 1.6, snare: 1.1 } },
      // The stump gun's charge: everything within `range` metres and `halfAngle` degrees of its aim takes
      // `damage` (falling off by `falloff` at the far end); Tom takes `tomDamage`. Its bang carries
      // `alert` metres. Cut, its line gives up the `shells` in the gun.
      shotgun: { range: 11, halfAngle: 13, damage: 90, falloff: 0.5, knockback: 2.5, tomDamage: 45, alert: 45, shells: 2 },
      cans: { alert: 70 }, // metres the rattle carries
      // radius: metres from its middle it takes a foot; damage: Tom's; deadDamage / holdSeconds: one of the dead's.
      bear: { radius: 0.5, damage: 30, shake: 1.5, deadDamage: 40, holdSeconds: 14 },
      snare: { radius: 0.55, damage: 8, shake: 1, deadDamage: 10, holdSeconds: 12 },
    },
    encounter: {
      interactRange: 1.7,
      holds: { search: 1.0, cutters: 0.8, map: 0.8, board: 0.6, valve: 1.3, cabinet: 1.4, ammo: 1.0, coil: 2.6, jaws: 1.6 }, // seconds held (X); jaws: Nov 25, a bear trap's, for the quad
      sweepDistance: 7, // metres from the mouth's arrival spot: the arrival sweep (once)
      spawnDistance: 70, // metres from the holler's middle: the family's at the still by now (until they're down)
      wakeDistance: 13, // metres from the still: the family comes for Tom (or the cans, or a shot)
      linger: 5.5, // metres round the still they shuffle about, waiting
      familyTrees: { count: 2, ring: [24, 30], after: 18 }, // two more out of the trees (kin from up the ridge), this long after they wake
      // The still (DESIGN.md: shut it down with the valves in the right order, or it blows and the
      // part goes with it). Its gauge reads `start` (in the red) when Tom first comes; from when the family
      // wakes it climbs to 1 (it blows) over `blowSeconds`. The valves in order: the damper (it stops
      // climbing), the relief cock (it bleeds down to `bled` over `bleedSeconds`), the line (it's shut down).
      // A valve out of turn: the gauge jumps `wrong` (the line before it's bled: `wrongLine`), a gout of
      // steam (`steamDamage` within `steamRange`).
      still: { start: 0.74, blowSeconds: 160, bled: 0.3, bleedSeconds: 4, wrong: 0.08, wrongLine: 0.16, steamDamage: 6, steamRange: 2.6, boilEvery: 2.8, boilDistance: 18, order: ['damper', 'relief', 'line'] },
      blast: { radius: 7, damage: 200, playerDamage: 90, edge: 0.2, knockback: 3, shake: 1.6, alert: 120 },
      autoShotgunShells: 20, // a drum, in the cabinet with it
      ammoShells: 14, // the ammo cans under the bench
    },
    look: {
      weather: { rust: [0x34302a, 0x2a2622, 0x3a2a1e, 0x2c2a28], grimeHeight: 0.14, keepBright: [] },
      colors: {
        rock: 0x4a4840, // the ledges, wet and mossy
        rockDark: 0x363630,
        stone: 0x4e4a42, // the firebox's laid stone
        stoneDark: 0x3a3732,
        wetStone: 0x2e302c,
        water: 0x2c383a, // the branch, a little sky in it
        laurel: 0x2a3a26, // rhododendron, leathery and dark
        laurelDark: 0x223020,
        bark: 0x2e2820,
        barkDark: 0x241f19,
        endGrain: 0x5a4c36,
        sapling: 0x3a3226,
        leaves: 0x4a3a28, // the floor's litter (near the ground's own colour)
        leavesDark: 0x42342a,
        leavesNeat: 0x4e3e28, // the one pile too neat: a shade too even, a shade too fresh
        stake: 0x3a3022,
        cord: 0x4a4434,
        line: 0x6c6c66, // the fishing line: pale enough to catch the torch
        wire: 0x3a3a38,
        can: 0x5a5a54,
        canRust: 0x4a3222,
        trapIron: 0x2a2826,
        gunMetal: 0x232325,
        gunStock: 0x3e2a1a,
        board: 0x4a4234,
        boardDark: 0x363024,
        paint: 0x1a1612,
        chalk: 0x6a6860,
        post: 0x3e3428,
        postDark: 0x2e261e,
        tin: 0x3a3028, // rusted roofing tin
        floor: 0x2c251c,
        stave: 0x4a3622, // the barrels
        staveDark: 0x3a2a1a,
        hoop: 0x2a2826,
        mash: 0x4a4228, // sour mash, a skin on it
        copper: 0x6a3c22, // the still, dulled brown with heat and age
        copperDark: 0x52301c,
        dough: 0x5a5440, // the rye paste sealing the cap
        iron: 0x2a2826,
        ironDark: 0x1e1d1c,
        glow: 0x7a3a14, // the fire through the firebox door's gaps (unlit)
        gauge: 0x3a3a36,
        gaugeFace: 0x6a665a,
        gaugeRed: 0x5a1a14,
        brassValve: 0x5a4a24,
        jar: 0x3e4a48, // mason jars
        jug: 0x5a4a34, // stoneware
        sack: 0x5a5040, // corn and sugar
        thermos: 0x2a3a2e,
        paper: 0x6a665a,
        ink: 0x1a1612,
        tackle: 0x2a3a2a, // a green tackle box
        cutterGrip: 0x5a1e14, // the cutters' red grips, faded
        cabinet: 0x3a2a1c,
        ammoCan: 0x2e3424,
        hollow: 0x0d0c0b,
        // The man in the suit at the mouth (render/sawmillModel.js deadMan).
        skin: 0x5c5a4c,
        skinDark: 0x4a4a40,
        flannelRed: 0x4a1a16,
        denim: 0x1c2638,
        workBrown: 0x2e2418,
        boot: 0x1a1410,
        hair: 0x1e140c,
        hairGrey: 0x4a4a46,
        hardHat: 0x5a4a14,
        suit: 0x1c1c22,
        shirt: 0x6a665c,
        tie: 0x08080a,
        shoe: 0x0e0e0e,
        blood: 0x2a0e0c,
        bloodDark: 0x1c0a09,
      },
    },
  },

  // Session 30: the abandoned mineshaft (an optional encounter; DESIGN.md "Abandoned mineshaft"; the
  // surface set: render/mineshaftModel.js, world/MineshaftSite.js; the beat: encounters/Mineshaft.js;
  // the texts: data/mineshaft.json). The Black Laurel Coal Company's No. 2 shaft (a draft name).
  mineshaft: {
    radius: 26, // metres from its middle the set reaches (for drawing it)
    encounter: {
      interactRange: 1.7,
      holds: { search: 1.0, desk: 1.0, tags: 0.9, lamps: 0.9, locker: 1.2, army: 1.0, cart: 0.8, battery: 2.0, lever: 0.9, points: 1.6, fall: 5.0, winch: 1.2, door: 3.2, look: 0.7, log: 1.0, sticks: 1.0, drill: 3.0, plunger: 1.4 }, // seconds held (X); fall: levering the rock off the rails (it drains if he lets go); door: the bulkhead's bar, the same
      sweepDistance: 6, // metres from the arrival spot: the arrival sweep (once)
      locker: { pistol: 10, kits: 1 }, // the foreman's locker: rounds and a first aid kit
      lamps: { scrap: 3 }, // the lamp rack: dead cap lamps, good for scrap
      army: { rifle: 10 }, // the army's crates by the collar: service rifle rounds
      creakEvery: [6, 15], // the headframe in the wind, while Tom's near (seconds)
      creakDistance: 40,
      tagsGap: 5.5, // seconds after a search's text before Wyatt's line about it (time to read it)
      outGap: 6.8, // seconds between Ellen's line at the collar and Wyatt's (her line's reading length)
    },
    // The mine below (world/mineTrack.js: pure; render/mineModel.js; encounters/MineRide.js). A pocket far
    // under the clearing (world/Interiors.js). Mine space: the cage's middle at the origin on the landing's
    // floor, the track heading +z; `origin` shifts the whole mine so its loop sits under the clearing
    // (Tom's dot on the map stays near it).
    origin: [-56, -50], // Session 31: shifted for the cavern past the bottom
    // The track: legs in order, each `len` metres, turning `turn` degrees (+ toward the frame's +x) and
    // falling at `grade` (rise per metre). half / roof: the tunnel's half width and height. wide: the
    // galleries (the landing, the two stops, the bottom).
    track: {
      step: 1,
      back: 3,
      ease: 5,
      half: 1.9,
      roof: 3.1,
      endRoom: 3,
      legs: [
        { len: 26, grade: 0 }, // 0-26: the landing
        { len: 40, grade: -0.06 }, // 26-66: the first drift
        { len: 28, turn: 90, grade: -0.08 }, // 66-94
        { len: 30, grade: 0 }, // 94-124: the points
        { len: 28, turn: 90, grade: -0.08 }, // 124-152
        { len: 44, grade: -0.07 }, // 152-196: the roosts
        { len: 28, turn: 90, grade: -0.08 }, // 196-224
        { len: 30, grade: 0 }, // 224-254: the fall
        { len: 28, turn: 90, grade: -0.1 }, // 254-282
        { len: 56, grade: -0.13 }, // 282-338: the steep run (right under the landing, far below it)
        { len: 28, turn: 90, grade: -0.1 }, // 338-366
        { len: 40, grade: -0.06 }, // 366-406
        { len: 26, grade: 0 }, // 406-432: the bottom
        { len: 36, grade: 0 }, // 432-468: through the bulkhead, the cavern (Session 31)
      ],
      wide: [
        { s0: -3, s1: 22, half: 3.2 },
        { s0: 98, s1: 122, half: 3.6 },
        { s0: 228, s1: 252, half: 3.6 },
        { s0: 408, s1: 433.5, half: 4.2 },
        { s0: 437, s1: 476, half: 7.5, ramp: 5 }, // the cavern
      ],
      high: [{ s0: 437, s1: 476, roof: 8.4, ramp: 5 }], // where the roof's higher than `roof` (the cavern)
      door: 434.6, // the bulkhead across the drift (a shot and the dead stop there until it's open)
    },
    bulbsLit: [1, 9, 17, 61, 109, 113, 153, 241, 301, 409, 425], // s along the track: the bulbs still burning (the rest are dead)
    // The cage: seconds down (and the hang partway: it stops dead, then drops faster), the depth it reads.
    // speed: how fast the walls run past the bars (m/s, for the eye: the real drop's far quicker).
    lift: { seconds: 26, hangAt: 0.38, hang: 2.6, depth: 2400, speed: 5.5, creakEvery: 1.7, upSeconds: 5 },
    // The turret cart (world/MineCart.js). It runs on its own: `cruise` m/s, faster down `runs`, braking
    // over `brake` metres to a stop. start / end: where it waits at the landing and where it stops at the
    // bottom (s along the track). stops: where it halts until Tom's cleared the way.
    ride: {
      start: 9,
      end: 424,
      cruise: 4.6,
      crawl: 0.7,
      brake: 14,
      accel: 1.8,
      runs: [{ s0: 282, s1: 372, speed: 9.5 }],
      stops: [
        { id: 'points', s: 110 },
        { id: 'fall', s: 240 },
      ],
      clackEvery: 3.2, // metres between rail joints (a clack each)
      eye: { back: 0.8, up: 0.5 }, // his eye behind and above the gun's pivot (standing at it, as on the ute)
      strikeScale: 0.6, // the dead's swipes reach up at him in the tub
      mountSeconds: 0.8,
      // The old gun on its pedestal: it never runs dry (a belt box as long as the ride), it overheats.
      gun: {
        rate: 7.5,
        damage: 40,
        pierce: 2,
        pierceKeep: 0.7,
        range: 90,
        falloff: [30, 90, 0.7],
        spread: 0.5,
        spreadMax: 1.8,
        spreadGrow: 0.07,
        spreadSettle: 3.5,
        aimSpread: 0.6,
        aimFov: 0.75,
        stagger: 0.5,
        knockback: 1.0,
        heatPerShot: 0.021,
        coolRate: 0.42,
        coolDelay: 0.25,
        jamUntil: 0.3,
        kick: 0.3,
        shake: 0.1,
        pitchMin: -0.75,
        pitchMax: 0.95,
        tracerEvery: 2,
      },
    },
    // What comes at Tom on the way down (encounters/MineFight.js). Everything's placed by s along the
    // track and lat across it; each entry fires when the cart's reached `at`. After the cart's been to
    // the bottom once, the mine's quiet (the dead stay dead).
    fight: {
      aware: 30, // metres along the track: a miner this near Tom comes for him
      awareEvery: 0.4, // seconds between looks
      behind: 34, // metres behind the cart: what's left back there is dropped
      ram: { speed: 2.2, reach: 1.5, half: 0.95, damage: 400, knock: 5, beetle: 90 }, // the cart into the dead on the rails: faster than `speed`, within `reach` of its nose (a beetle takes `beetle` and is shouldered aside)
      beetleSpeed: 0.8, // x their charge: a little slower than the cart at a cruise, so it draws away (they catch up at a stop)
      script: [
        { at: 14, miners: [[50, 0.2]] }, // one on the rails, his back to the cart: the gun's first target
        { at: 38, miners: [[74, -1.0], [79, 0.9]] },
        { at: 60, miners: [[95, 0.5], [99, -0.8], [102, 0.2]] },
        { at: 116, beetles: [[142, 1.1], [146, -1.0]] },
        { at: 128, roost: { id: 'a', s: [158, 178], count: 12 } },
        { at: 150, miners: [[186, -0.6], [190, 0.8]] },
        { at: 176, beetles: [[204, 0.9], [209, -1.1]] },
        { at: 200, miners: [[226, 0.4], [229, -1.2], [232, 1.5]] },
        { at: 246, beetles: [[272, 1.0], [276, -0.9]] },
        { at: 256, roost: { id: 'c', s: [288, 322], count: 20 } },
        { at: 272, miners: [[300, 0.1], [308, -0.3], [316, 0.3], [324, 0], [332, -0.2]] }, // on the rails down the steep: shoot them or hit them
        { at: 334, miners: [[368, 0.6], [374, -0.9]], beetles: [[382, 1.0]] },
        { at: 376, miners: [[402, -0.5], [407, 0.8], [411, 0]] },
      ],
      // The two stops: who comes while Tom's down off the cart (seconds after it halts; `ahead` and
      // `behind`: [s, lat] spots), and the roost over the fall that wakes when he starts on the rock.
      stops: {
        points: { waves: [{ after: 5, miners: [[127, 1.5], [130, -0.5]] }, { after: 17, miners: [[96, 0.6], [133, 0]] }] },
        fall: { roost: { id: 'b', s: [243, 251], count: 10, wakeAfter: 9 }, waves: [{ after: 4, miners: [[250.5, 2.4], [252, -2.2]] }, { after: 15, miners: [[229, 0.5], [227, -1.0], [252, 1.2]] }] },
      },
      // The giant moths' real behaviour (ai/Moths.js, with config.spikes.moths for the rest). They hang
      // folded under the roof timbers; the cart's noise and Tom's light wake a roost when it's within
      // `wake` metres (along the track), and they come after it in a stream: each holds a place `along`
      // the track from Tom (mostly behind), `up` under the roof, drifting; one or two dive at him every
      // `dartEvery` seconds. Shot at from further off than `scatterBeyond`, a roost scatters: `scatter` of
      // them flee down the drift instead. speedOver: how much faster than the cart they fly.
      moths: { wake: 20, scatterBeyond: 24, scatter: 0.6, along: [-13, 4], up: [1.7, 2.7], speedOver: 5, dartSpeedOver: 9, dartEvery: [2.0, 3.6], dartCount: [1, 2], nipDamage: 2, leaveSeconds: 3.5 },
    },
    // Session 31: the bottom, past the bulkhead (render/mineCavernModel.js; encounters/MineBottom.js).
    // Everything's placed by [s along the track, lat across it] (the cavern runs from 437 to its end
    // wall at 471, 15 m across, its roof 8.4 m up).
    bottom: {
      seam: { height: 6.2, width: 0.34, pulse: 2.6, glow: [0.45, 1.0], hum: 26 }, // the crack in the end wall: a pulse every `pulse` seconds between these brightnesses; heard within `hum` metres
      cocoon: { at: [460.5, -3.1], top: 5.4, length: 4.1, radius: 1.15 }, // hung from the roof (its top this far up), split down the side facing the way in
      plunger: [462.5, 3.2], // the exploder, and the foreman beside it
      foreman: [461.2, 4.3],
      log: [461.7, 3.9], // his logbook, by his hand
      drill: [449, -4.8], // the rock drill on its column, where they stopped
      sticks: [447.5, 4.8], // the open case of dynamite they hadn't used
      sticksGiven: 5,
      charges: 9, // shot holes round the seam, each tamped and wired
      roost: { count: 22, s: [446, 466] }, // the moths, up under the cavern's roof (they watch; they don't come down unless they're shot at)
      hintOnce: true,
    },
    // Session 31: the way out (encounters/MineBottom.js; DESIGN.md "The ending"). The plunger lights a slow
    // fuse: `fuse` seconds to be aboard the cart (not aboard when it's burnt down, the blast kills him). The
    // haulage rope takes the cart up at `haul` m/s until the charges go; the blast throws it on at `speed`.
    // The fire comes up the drift behind, timed so a cart that's slowed by nothing reaches the landing
    // `fire.endGap` metres ahead of it. Each of the dead the cart hits keeps only `ramKeep` of its speed, so
    // the rails want clearing with the gun. When the fire reaches the cart (`fire.min` metres) it licks over
    // him for `fire.lick`, never below `fire.floor` health (it can't kill him), and gutters `fire.fallBack`
    // metres back before it comes on again.
    escape: {
      fuse: 20,
      hurryAt: 6, // seconds left: the ticks run together
      haul: 4.2,
      speed: 10.5,
      kick: 7.5, // the cart's speed the moment the blast catches it
      accel: 3,
      brake: 18, // metres before `stop` it brakes over
      stop: 12, // where it stops on the landing (s)
      cutAt: 44, // the cart this near the top: the last of it's a cutscene
      ramKeep: 0.55,
      fire: { from: 466, startGap: 46, endGap: 9, min: 2.6, lick: 12, fallBack: 11, floor: 12, balls: 2.3, radius: 1.9, roarEvery: 1.0, glowFrom: 60 }, // from: where it starts (s), or startGap metres behind the cart if that's nearer (the first of it comes fast); balls: metres between the balls of it; glowFrom: metres behind the cart it starts to light the drift
      // The last of the shift, on the rails ahead as the cart comes up: each entry fires when the cart's come
      // up to `at`; miners [s, lat].
      script: [
        { at: 404, miners: [[372, 0.1]] },
        { at: 374, miners: [[340, -0.2], [334, 0.3]] },
        { at: 332, miners: [[298, 0], [291, 0.5]] },
        { at: 288, miners: [[258, 0.2]] },
        { at: 252, miners: [[222, -0.3], [215, 0.2]] },
        { at: 206, miners: [[176, 0], [170, -0.5], [163, 0.3]] },
        { at: 152, miners: [[122, 0.1], [116, -0.4]] },
        { at: 110, miners: [[82, -0.2], [76, 0.3]] },
      ],
      // The moths go too: out ahead of him up the drift (`along`: metres from Tom, negative is up the drift),
      // and none of them stops to bite.
      moths: { wake: 20, scatterBeyond: 24, scatter: 0, along: [-24, -5], up: [1.5, 2.6], speedOver: 2.5, dartSpeedOver: 9, dartEvery: [9999, 9999], dartCount: [0, 0], nipDamage: 0, leaveSeconds: 3.5 },
      light: { ambient: 1.5, color: 0xd88a4a, fogColor: 0x2a1206 }, // the drift's own light with the fire right behind (eased in from the mine's)
      look: { fire: 0xd8601c, core: 0xf0d090 },
      cine: { arrive: 2.6, fill: [3.0, 5.6], lift: 4.5, glow: 3.2 }, // the closing cutscene (cutscenes.json mine.out): the cart's last seconds in, the fire into the landing, the cage away
    },
    // The mine's own light and fog (world/Interiors.js): black beyond the torch.
    light: { ambientDay: 0.55, ambientNight: 0.55, ambientColor: 0x8a8478, fogColor: 0x040404, fogNear: 3, fogFar: 44 },
    look: {
      weather: { rust: [0x34302a, 0x2a2622, 0x3a3630, 0x2c2a28, 0x3a3028], grimeHeight: 0.16, keepBright: [0x3a5a2a, 0x5a1a14] },
      colors: {
        post: 0x3e3428, // the headframe's timbers
        postDark: 0x2e261e,
        plank: 0x4a4234,
        plankDark: 0x383024,
        clap: 0x56524a, // the office's boards, once white
        clapDark: 0x3a362e,
        trim: 0x2e2a24,
        tin: 0x3a3028, // rusted roofing tin
        tinDark: 0x2c2a28,
        iron: 0x34302a, // the cage, the sheave, the rails
        ironDark: 0x2a2622,
        cable: 0x1e1d1c,
        concrete: 0x4a4944, // the collar
        concreteDark: 0x3a3936,
        coal: 0x141312, // the spoil, the dust on everything
        coalDark: 0x0e0d0d,
        dirt: 0x2e281e,
        hollow: 0x0b0a0a, // down the shaft, inside a window
        glass: 0x1e262a,
        floor: 0x2c251c,
        desk: 0x3a2a1c,
        paper: 0x6a665a,
        ink: 0x1a1612,
        brass: 0x5a4a24, // the tag board's tags, the cap lamps
        board: 0x1e1c1a, // the tag board's black paint
        locker: 0x34403a, // institutional green, chipped
        lamp: 0x3a3a36, // a cap lamp's body
        lens: 0x5a5a4c,
        box: 0x3a3a38, // the lift's control box
        boxDark: 0x2a2a28,
        lead: 0x5a1a14, // a jumper lead's red clip
        leadBlack: 0x161514,
        battery: 0x1a1a1c,
        batteryCap: 0x5a5440,
        live: 0x3a5a2a, // the box's lamp, lit (unlit material: it glows a dull green)
        signBoard: 0x4a4638,
        signPaint: 0x1a1612,
        army: 0x2e3424, // olive crates
        armyDark: 0x22281a,
        stencil: 0x5a5440,
        tarp: 0x2a3228,
        tape: 0x5a5020, // hazard tape, faded
        silk: 0x5a584e, // a strand of something pale on the headframe (the first hint)
        bark: 0x2e2820,
        barkDark: 0x241f19,
        endGrain: 0x5e5038,
        helmet: 0x4a4022, // a miner's helmet, once yellow
        // Below ground (render/mineModel.js).
        rock: 0x3a3832,
        rockDark: 0x2a2926,
        seam: 0x121110, // the coal in the wall
        ballast: 0x2a2620,
        bulb: 0x2a2a26, // a dead bulb on the string
        bulbLit: 0x7a5a26, // a live one (unlit material: dull amber)
        cartBody: 0x2e2a26,
        cartTrim: 0x3a2a1e,
        gun: 0x232325,
        gunJacket: 0x2e3230,
        gunBrass: 0x5a4a24,
        grip: 0x3e2a1a,
        flash: 0xffc070,
        door: 0x30281e, // the bulkhead at the bottom
        seamGlow: 0x7a2418, // the seam's light (unlit: a dull red; it pulses: encounters/MineBottom.js)
        doorOpen: 0x282018,
        husk: 0x4e4c44, // the cocoon's silk, greyer than a strand
        huskDark: 0x1c1a17, // inside it
        ichor: 0x2a2c1c, // what dried under it
        fur: 0x1a1816, // shed, in drifts
        crate: 0x4a3a22, // the powder company's cases
        crateDark: 0x382c1a,
        stick: 0x5a3a2a, // a stick of dynamite: waxed paper gone brown
        wire: 0x5a4a24, // firing cable: two strands, brass at the ends
        exploder: 0x2a2420, // the plunger's box
        handle: 0x4a2a1a,
        coat: 0x2a2c2e, // the foreman's
        coatDark: 0x1e2022,
        skin: 0x4a463c, // long dead
        bit: 0x3c3a36, // the drill's steel
        bitBright: 0x56544c,
        hose: 0x181716,
        book: 0x2a1c14, // the logbook's boards
        fuse: 0xd08a3a, // the spark on the slow fuse (unlit)
      },
    },
  },
  railwayCutting: {
    radius: 34, // metres from its middle the set reaches (for drawing it)
    // The train along the line (metres along it from the clearing's middle, toward the engine's
    // front: heading +1 is east). Each car: its kind, length, the gap after the one in front.
    train: {
      heading: 1,
      front: 21, // the cowcatcher's tip
      sink: 0.16, // a century of litter: the wheels sunk this far
      cars: [
        { kind: 'engine', length: 10.2, gap: 0 },
        { kind: 'tender', length: 5.6, gap: 0.5 },
        { kind: 'coach', id: 'coach1', length: 12, gap: 0.9 },
        { kind: 'coach', id: 'coach2', length: 12, gap: 1.0 },
        { kind: 'baggage', id: 'baggage', length: 8.5, gap: 1.6, roll: 0.3, skew: 0.16 }, // off the rails, leaning on the bank
      ],
      coach: { width: 2.8, floor: 1.15, wall: 2.05, platform: 0.95, aisle: 0.58, bench: 1.15 }, // floor: above the rails; wall: the side walls' height above the floor; aisle: its half width; bench: metres between benches
    },
    // The old powder store up on the bank (X across from the line, by the frame's side; the end of
    // the cutting it sits toward comes from the map: world/railCutting.js).
    store: { across: 13.2, width: 3.4, depth: 2.8, height: 2.2, door: 0.95, steps: 4.5 }, // steps: metres along from the store, the navvies' steps up the face
    faceCollider: 6.4, // metres across from the line: the rock faces' colliders
    // The beat (encounters/RailwayCutting.js).
    encounter: {
      sweepDistance: 30, // metres from the middle: the arrival sweep (once)
      interactRange: 1.6,
      boardRange: 1.3, // metres from a coach's step: climb aboard
      boardEnds: { coach1: ['F', 'B'], coach2: ['B'] }, // the ends with a way in (coach2's front door's stuck shut)
      roofY: 2.45, // the coaches' insides: metres from the floor to the clerestory
      callDistance: 10, // metres from coach2's middle: the Caller calls from inside it (Amos, for Levi)
      lureAfter: 2.5, // seconds aboard coach2: the second call, from up the bank
      hattieAfter: 1.6, // seconds after the doll's taken: a girl's voice from the bank
      creakEvery: [9, 22], // seconds between the train's creaks while Tom's near
      creakDistance: 45,
      holds: { maul: 1.5, bar: 1.8, sticks: 1.2, cowcatcher: 2.6, search: 1.0, board: 0.45, lantern: 0.9, cab: 1.2, baggage: 1.4, doll: 0.6 }, // seconds held (X)
      sticks: 6, // the good ones in the powder store (scarce)
      riseAfter: 3.2, // seconds after the store's door is knocked open (or the cowcatcher's bolts): the dead come up
      // The dead coming up out of the cutting, in waves: how many, where (floor: out of the ballast
      // around Tom; mouths: up out of the line at both ends; store: round the foot of the steps), and
      // when the next one comes (seconds after the last, or as soon as this few of the last are left).
      waves: [
        { count: 6, from: 'floor', after: 0 },
        { count: 6, from: 'mouths', after: 10, left: 2 },
        { count: 5, from: 'store', after: 9, left: 2 },
      ],
      floorRing: [7, 14], // metres from Tom, on the floor of the cutting
      crate: { r: 0.6, h: 0.9, blast: { radius: 11, damage: 420, playerDamage: 150, edge: 0.2, knockback: 6, shake: 2.2, alert: 220 } }, // the sweating crates, if they're knocked
    },
    look: {
      weather: { rust: [0x4a2e1e, 0x33221a, 0x2a2622], grimeHeight: 0.5, keepBright: [] },
      colors: {
        rock: 0x4a4842, // blasted shale and sandstone, grey-brown
        rockDark: 0x38362f,
        rockLight: 0x56534a,
        strata: 0x403b33,
        drill: 0x2a2824, // the half-barrel drill holes down the faces
        moss: 0x34402a,
        mossDark: 0x2a3322,
        fern: 0x2e3a24,
        earth: 0x3e3022,
        litter: 0x3a3020,
        root: 0x33281e,
        rust: 0x4a2e1e,
        rustDark: 0x33221a,
        iron: 0x2a2622,
        ironDark: 0x1e1c19,
        boiler: 0x2c2a27, // the engine's black, gone to rust and soot
        brass: 0x544626, // the bell, the dome's trim
        coach: 0x4a2420, // the coaches' Tuscan red, faded
        coachDark: 0x381c19,
        letter: 0x5a4a2a, // the gilt lettering's ghost
        wood: 0x4a3626,
        woodDark: 0x35271c,
        woodGrey: 0x55514a, // planks weathered silver
        roof: 0x2c2a26,
        roofDark: 0x22201d,
        hollow: 0x0d0c0b,
        glass: 0x1e262a,
        plush: 0x2e3a2c, // the seats' green plush
        plushDark: 0x232b21,
        leather: 0x3e2c1c,
        leatherDark: 0x2c2014,
        canvas: 0x5a5444,
        cloth: 0x4a4038,
        clothBlue: 0x343a46,
        clothRose: 0x4e3436,
        tag: 0x6a6252, // the brown card labels
        coal: 0x1a1918,
        bark: 0x3a2e24,
        leaf: 0x34402a,
        leafDark: 0x2a3322,
        stone: 0x4e4a42,
        stoneDark: 0x3c3934,
        plank: 0x3e3428,
        plankDark: 0x2c261e,
        paint: 0x5c5a50, // POWDER, white once
        lamp: 0x2a2622,
        lampGlass: 0x3a3a30,
      },
      flame: 0xb07a3a, // the lantern on the line (unlit material: a glow, no light)
    },
  },

  // Session 26: the stairs in the woods and the place beyond (story spine,
  // beat 5; DESIGN.md "Stairs in the woods"). The set: render/stairsModel.js,
  // world/StairsSite.js; the beat: encounters/Stairs.js (the climb, the
  // find, Junie following Tom home, the homecoming); the place beyond:
  // encounters/PlaceBeyond.js (config.spikes.placeBeyond, its story look below).
  stairs: {
    radius: 14,
    // Session 32 (Aaron: the old-growth look "applied to the forest clearing where the stair in the woods is"):
    // a stand of giants ringing the clearing (render/oldGrowth.js; world/StairsSite.js). count of them between
    // ring[0] and ring[1] metres outside the clearing's edge, none within `gap` radians of the way in, none
    // nearer each other than `apart`; `ferns` under them. Three draw calls.
    oldGrowth: {
      count: 16,
      ring: [1.5, 12],
      gap: 0.34,
      apart: 5.5,
      ferns: 80,
      colors: { bark: 0x34291f, barkDark: 0x261e17, moss: 0x263420, crown: 0x1a2a1e, crownDark: 0x142018, fern: 0x2a3e22, fernDark: 0x1e2e1a },
    },
    look: {
      // Unlit (MeshBasicMaterial): these show as they are, day or night, so they're kept darker than a lit set's.
      colors: { paint: 0x4c4a44, paintDark: 0x3a3936, tread: 0x382a1e, carpet: 0x3c1c20, brass: 0x584826 },
    },
    encounter: {
      needs: 'stairsKnown',
      arriveDistance: 15, // metres from the foot: the first sight of it (a held look, once), inside its clearing so no trunk's in the way
      climbRange: 1.8, // metres from the foot: hold X to climb
      // Session 32 (Aaron: "a little bit anticlimactic... chuck in a swarm of moths"; his number: 8): giant moths
      // come down out of the treetops `after` seconds after Tom's within `within` metres of the foot, while
      // Junie's up there. The stairs can't be climbed until the last of them is down.
      moths: { count: 8, after: 1.5, within: 22 },
      climbSeconds: 1.2,
      // Junie behind Tom on the way home: metres behind, her walk (m/s), faster beyond catchUp metres, put beside him past snap.
      // Session 33: albedo: her material's colour out of doors (the family's is 0.62, tuned for the cabin: by torch
      // at arm's length that blew out pale). seat: where she sits on the quad, in its frame (y up from its wheels'
      // ground to her feet-origin, z back from its middle: on the rear rack, far enough behind Tom's eye that he can look
      // round at her), and where she gets off: `off` to the side Tom stepped to, `back` behind its middle.
      follow: { gap: 1.7, speed: 4.6, catchUp: 9, snap: 28, albedo: 0.3, seat: { y: 0.34, z: 0.96, off: 1.3, back: 1.1 } },
      homeRadius: 0, // metres past the fence's radius: inside it, the homecoming (0: at the fence)
      shipAskAfter: 4, // Part Two: seconds after the plane's cell goes in the fence, Ellen asks what else the ship had
      cellAskAfter: 2.5, // Session 33: seconds after the homecoming, Ellen asks for the plane's power cell for the fence
      lineEvery: [40, 70], // seconds between Junie's lines on the walk home
      findDistance: 6.5, // metres from her Tom comes into the last clearing of the place beyond
    },
  },

  // The Mothman (Session 24: the model; render/mothmanModel.js,
  // render/MothmanRenderer.js). His encounters' AI is Session 25 on; the
  // flyer spike (spikes.flyer) wears him meanwhile.
  mothman: {
    poolSize: 1,
    height: 2.3, // metres, standing (as the model's built)
    middle: 0.6, // x his height: the point he pitches and banks about in flight
    albedo: 0.3, // his colours x this (the torch is strong up close)
    eyeGlow: 3, // the eyes' glow, in their own colour (unfogged: they show far off)
    eyePulse: 0.12, // the glow swells and sinks by this share...
    eyePulseHz: 0.35, // ...this often
    poseRate: 10,
    flapHz: 2.2, // the wingbeat when nothing drives it (the model viewer)
    flightPitch: 1.2, // radians he's tipped forward, flying level
    lookMax: 1.1, // radians his head turns to watch something
    clingLook: 2.55, // radians the head is turned back over his shoulder, clinging
    strikeSeconds: 0.3, // the rake
    deathSeconds: 2.6,
    hitFlashSeconds: 0.12,
    hitFlash: [1.6, 0.7, 0.5], // his colour while flashing
    thermalGlow: 0.5, // x the heat scope's glow
    // All dull (the glare rule), but the eyes.
    colours: {
      fur: 0x1c1a18,
      furDark: 0x121110,
      ruff: 0x26221f,
      belly: 0x262220,
      // Nov 25 (Aaron's concept art): his wings a mottled brown, his eyes a burning orange (were near black, red).
      wing: 0x2e2419,
      dust: 0x5a4a38, // the wings' pale bands and the eye-spots' rings
      spot: 0x4a1c12, // the eye-spots' rust
      claw: 0x0b0b0c,
      eyes: 0xff5a10,
    },
  },

  // Beetles (Session 13: the model; their AI is M9.4, the outpost).
  beetles: {
    // The giant beetle (render/beetleModel.js, render/BeetleRenderer.js): the Mothman's brood.
    giant: {
      poolSize: 8, // most drawn at once
      albedo: 0.55,
      specular: 0x2c2e32, // the shell's glint under the torch (Nov 25: a cooler, smaller glint: the thin legs glared white)
      shininess: 40,
      spotGlow: 0.9, // the weak spot's glow, in its own colour (it can be found in the dark)
      eyeGlow: 1,
      spotPulse: 0.8, // throbs, per second
      poseRate: 12,
      strideRate: 9, // radians of gait per metre walked
      attackWindup: 0.7, // rearing up (for the AI to match)
      strikeSeconds: 0.18, // the lunge and snap
      deathSeconds: 1.2,
      sinkDepth: 0.7, // metres it's under at sink 1 (emerging)
      hitFlashSeconds: 0.15,
      hitFlash: [1.8, 1.6, 0.8], // its colour while flashing
      thermalGlow: 0.35, // x the heat scope's glow: dim (from the other side)
      colours: { shell: 0x1c1e22, shellDark: 0x121316, belly: 0x2a1c16, spot: 0xff5a28, eyes: 0xc01810, joint: 0x4a1a12 }, // Nov 25 (Aaron's concept art): glossy black, the spot a glowing orange-red, the joints dark red (was black-green)
    },
    // Session 17 (M9.4; ai/Beetles.js): their AI, first met crated at the
    // outpost. The shell takes `armour` of a hit (DESIGN: body shots do
    // little); the soft spot on the face takes weakMultiplier x (a service
    // rifle round there 75, the hunting rifle's 150: one). Speeds in m/s
    // (Tom walks 3.6, sprints 7.2).
    ai: {
      health: 150,
      armour: 0.3,
      weakMultiplier: 3,
      speed: 5.2, // charging
      walkSpeed: 2.0, // cooling off after a strike, or with Tom out of reach
      turnRate: 4, // radians a second
      attackRange: 1.8, // metres: it rears up
      reach: 2.3, // metres: the snap lands if he's still this close, in front
      damage: 22,
      recover: 0.35, // seconds after the snap
      cooldown: 0.9, // seconds of walking before the next strike
      emergeSeconds: 1.3,
      threatSeconds: 0.9,
      flinchSeconds: 0.4,
      radius: 0.55, // metres: against the world
      hitRadius: 0.6, // the body's hit cylinder
      height: 0.75,
      spotAhead: 0.62, // the soft spot: metres ahead of its middle, up, across
      spotHeight: 0.42,
      spotRadius: 0.2,
    },
  },

  // Other people built with the figure kit (Session 13): the cutscenes'.
  // Same shape as config.family.people.
  people: {
    // Session 16: the Pruitts, alive, on Earl's tape (clip.pruittTape; render/familyLooks.js).
    earlPruitt: {
      height: 1.78,
      head: 1.04,
      idle: 'pockets',
      colours: { skin: 0xc09078, top: 0x7a6a48, sleeve: 0x7a6a48, forearm: 0x7a6a48, trousers: 0x2c3648, shoes: 0x3a2a1a, hair: 0x8a8680, cap: 0x7a2a22, eyes: 0x1a1410, brows: 0x6a6660 },
    },
    pruittBoy: {
      height: 1.45,
      head: 1.18,
      idle: 'pockets',
      colours: { skin: 0xc8a084, top: 0x2a4a3a, sleeve: 0x2a4a3a, forearm: 0x2a4a3a, trousers: 0x2c3648, shoes: 0x5a5a56, hair: 0x5a3a20, eyes: 0x1a1410, brows: 0x3a2414 },
    },
    pruittGirl: {
      height: 1.2,
      width: 0.95,
      head: 1.3,
      idle: 'hug',
      colours: { skin: 0xd0a88c, top: 0x6a3a4a, sleeve: 0x6a3a4a, forearm: 0x6a3a4a, trousers: 0x2a2a34, shoes: 0x6a5a5a, hair: 0x8a6034, eyes: 0x141010, brows: 0x5a3a24 },
    },
    // Nov 24: the Hanged at the Pruitts' family plot (ai/Hanged.js): grey-green skin, rags gone the colour of the
    // dirt, a rope noose; pale dead eyes. (Dec 23: the four campers, made ahead of time: tools/people/campers.py; these colours
    // are the old figures', which stand in till the files come. hung: family.hung.)
    hangedA: { hung: true, height: 1.84, head: 1.02, colours: { mouth: 0x080606, skin: 0x50564a, top: 0x3a3630, sleeve: 0x3a3630, forearm: 0x50564a, trousers: 0x2a2824, shoes: 0x4e5244, hair: 0x2a2620, rope: 0x4a4230, eyes: 0x050404, brows: 0x2a2620 } },
    hangedB: { hung: true, height: 1.7, head: 1.04, colours: { mouth: 0x080606, skin: 0x565a4c, top: 0x403830, sleeve: 0x403830, forearm: 0x565a4c, trousers: 0x302c26, shoes: 0x505444, hair: 0x4a4434, rope: 0x4a4230, eyes: 0x050404, brows: 0x4a4434 } },
    hangedD: { hung: true, height: 1.78, head: 1.03, colours: { mouth: 0x080606, skin: 0x525848, top: 0x2e3230, sleeve: 0x2e3230, forearm: 0x525848, trousers: 0x2c2a24, shoes: 0x4a4e42, hair: 0x3a3226, rope: 0x4a4230, eyes: 0x050404, brows: 0x3a3226 } }, // Nov 25: the fourth (Kyle, who held the camera)
    hangedC: { hung: true, height: 1.9, head: 1.0, colours: { mouth: 0x080606, skin: 0x4a5044, top: 0x34322e, sleeve: 0x34322e, forearm: 0x4a5044, trousers: 0x26261f, shoes: 0x484c40, hair: 0x1e1c18, rope: 0x4a4230, eyes: 0x050404, brows: 0x1e1c18 } },
    // Nov 24: the campers on their camcorder's tape (clip.camcorder): three at the fire, and the one holding the
    // camera (only his hand is seen). Four: the four dead Tom finds standing round the fire on Day 1.
    camperDan: {
      height: 1.8,
      head: 1.04,
      colours: { skin: 0xc8a084, top: 0x7a2a22, sleeve: 0x7a2a22, forearm: 0x7a2a22, trousers: 0x3a4a6a, shoes: 0x4a3a2a, hair: 0x4a3018, cap: 0x2a3a2a, eyes: 0x1a1410, brows: 0x3a2414 },
    },
    camperJess: {
      height: 1.66,
      head: 1.06,
      colours: { skin: 0xd8b094, top: 0x3a5a7a, sleeve: 0x3a5a7a, forearm: 0x3a5a7a, trousers: 0x2a2a34, shoes: 0x7a7a72, hair: 0xa07a3a, eyes: 0x141010, brows: 0x6a4a24 },
    },
    camperMarcus: {
      height: 1.84,
      head: 1.03,
      idle: 'pockets',
      colours: { skin: 0x7a5038, top: 0x6a6a3a, sleeve: 0x6a6a3a, forearm: 0x6a6a3a, trousers: 0x2c3648, shoes: 0x2a2a2a, hair: 0x141010, eyes: 0x100c0a, brows: 0x141010 },
    },
    camperKyle: {
      height: 1.76,
      head: 1.04,
      colours: { skin: 0xc8a08a, top: 0x8a6a2a, sleeve: 0x8a6a2a, forearm: 0x8a6a2a, trousers: 0x3a3a30, shoes: 0x4a3a2a, hair: 0x6a4a2a, eyes: 0x1a1410, brows: 0x4a3018 },
    },
    // Dec 21 (the news, news.report1): Dale Whitcomb, Tri-State 6's morning anchor: a navy suit, a pale blue shirt, a
    // red tie, his hair neat and greying at the sides (render/familyLooks.js newsAnchor).
    lindaPrice: {
      // Dec 21 (the news, news.report2): Tri-State 6's morning anchor, the morning Dale's gone.
      // Dec 26: both made ahead of time (tools/people/news.py), under the studio's lamps (studio: render/FamilyRenderer.js
      // studioLit; seat: how much higher their chair's wound), talking on the words of Aaron's takes (data/newsWords.json).
      height: 1.68,
      head: 1.06,
      seat: 0.155,
      studio: { low: [0.5, 0.5, 0.54], lamps: [{ at: [-0.55, 0.5, 0.75], tone: [0.62, 0.58, 0.52] }, { at: [0.8, 0.15, 0.4], tone: [0.16, 0.18, 0.24] }] },
      idle: 'clasped',
      colours: { skin: 0xdcb49c, top: 0x9a1e26, sleeve: 0x9a1e26, forearm: 0x9a1e26, blouse: 0xe8dfcc, trousers: 0x2a2028, shoes: 0x1a1214, hair: 0x7a3a22, eyes: 0x2a2018, brows: 0x5a3020 },
    },
    newsAnchor: {
      height: 1.8,
      head: 1.04,
      seat: 0.1,
      studio: { low: [0.58, 0.58, 0.61], lamps: [{ at: [-0.55, 0.5, 0.75], tone: [0.72, 0.68, 0.6] }, { at: [0.8, 0.15, 0.4], tone: [0.2, 0.22, 0.28] }] },
      idle: 'clasped',
      colours: { skin: 0xd0a68c, top: 0x1c2a4a, sleeve: 0x1c2a4a, forearm: 0x1c2a4a, shirt: 0xc4d4ec, tie: 0x9a1a22, trousers: 0x1c2a4a, shoes: 0x0e0e10, hair: 0x5a4c40, hairGrey: 0x9a948c, eyes: 0x2a2018, brows: 0x4a3e34 },
    },
    mib: {
      height: 1.86,
      head: 1.04,
      idle: 'clasped',
      colours: MIB,
    },
    // Dec 22 (Aaron: "As have the men in black. I'd like them to look a little bit more realistic"): three of them, made
    // ahead of time (render/people.js, tools/people/agents.py): square-jawed; long and gaunt; older, heavy, going grey.
    // Without their files they're the one above (a build without them, the tests).
    agent1: { height: 1.86, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    agent2: { height: 1.91, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    agent3: { height: 1.83, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    // Dec 24 (the training film, render/trainingFilm.js; tools/people/staff.py): the programme's own, all smiling.
    staff1: { height: 1.86, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    staff2: { height: 1.72, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    staff3: { height: 1.8, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    // Dec 25 (Aaron's notes on it): the other two reviewers; four who take the calls, and a soldier (small: a crowd of them).
    rev1: { height: 1.68, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    rev2: { height: 1.83, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    caller1: { height: 1.8, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    caller2: { height: 1.7, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    caller3: { height: 1.78, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    caller4: { height: 1.68, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    guard: { height: 1.84, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    // Dec 24 (tools/people/films.py): Earl Pruitt in 1991, and the host who came to laugh at him (render/bigfootFilm.js); the
    // host of the Unlit Room (render/unlitFilm.js).
    earl: { height: 1.8, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    mystery: { height: 1.82, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
    lamplit: { height: 1.84, head: 1.04, idle: 'clasped', like: 'mib', colours: MIB },
  },

  // The Men in Black, armed (Session 13; DESIGN.md "Men in Black";
  // render/MibRenderer.js): config.people's agents (men) with a weapon, for their AI
  // (M11). Most carry a pistol, some an SMG, some a sniper rifle (Aaron):
  // weaponMix, the shares a squad is drawn from.
  mibAgents: {
    men: ['agent1', 'agent2', 'agent3'], // who they are, in turn
    poolSize: 12, // at most this many shown at once
    albedo: 0.62, // as the family's
    poseRate: 10, // how fast he blends into a new pose (per second)
    firePoseRate: 40, // ...while firing (the kick)
    walkRate: 7, // radians of stride per metre walked
    runRate: 4.5, // per metre run
    weaponMix: { pistol: 0.65, smg: 0.25, sniper: 0.1 },
    recoil: { pistol: 0.22, smg: 0.07, sniper: 0.32 }, // radians the muzzle kicks up a shot
    recoilDecay: 9, // how fast the kick settles (per second)
    deathSeconds: 1.3,
    hitFlashSeconds: 0.15,
    hitFlash: [1.8, 0.5, 0.5],
    thermalGlow: 1, // x the heat scope's glow: warm, living
    colours: { gun: 0x1a1a1c, gunGrip: 0x111112, scope: 0x141416, lens: 0x1a2a3a },
  },

  // Talking to the family face to face (M8): hold interact while looking
  // at one of them in the comms room.
  // Round 2, step 6 (story/FogFunnel.js; Aaron: "after Junie's taken, Tom goes straight to the church, then
  // the stairs. Everything else is blocked by an impassable fog, as if the Caller is steering him"): from
  // `from` to `until` (flags), south of the cordon, Tom keeps to the route: the legs' pathways (from / to:
  // clearing keys; needs: a flag that opens the leg), `half` metres either side of them, and their clearings
  // (clearingPad metres past their edges). The fog starts fogStart metres inside the route's edge and is a
  // wall at it (wall: the sky's fog near / far there, and how far its colour goes to the mist's); mist: how
  // much ground mist it raises. At the edge he's put back `push` metres inside (not if he's more than `deep`
  // outside: a debug teleport); the line shows at most every tellEvery seconds; the Caller calls from
  // callAhead metres along the way on at most every callEvery. northMargin: metres south of the cordon
  // before any of it applies. Every number a first guess.
  fogFunnel: {
    enabled: true,
    from: 'junieTaken',
    until: 'junieHome',
    legs: [
      { from: 'outpost', to: 'crashedPlane' },
      { from: 'crashedPlane', to: 'timeCapsule' },
      { from: 'timeCapsule', to: 'stairs', needs: 'stairsKnown' },
      { from: 'stairs', to: 'crashedPlane', needs: 'junieFound' }, // the straight way home with her, once she's found
    ],
    gate: 'outpost', // the clearing the objective's marker makes for when the goal is north of the cordon (FogFunnel.guide)
    half: 20,
    clearingPad: 8,
    placePad: 40, // the story's own places (the plane, the church, the stairs) have this much room round them instead
    fogStart: 12,
    wall: { near: 1, far: 12, colourMix: 0.9 },
    mist: 1.6,
    ease: 2.5,
    push: 0.35,
    deep: 9,
    tellEvery: 22,
    callEvery: 45,
    callAhead: 38,
    northMargin: 6,
    text: "The fog is a wall here. You can't see your own hands in it. There's no way through", // draft
  },

  // Round 2, step 5 (story/FamilyStations.js): the family at their stations. Ellen works at her string
  // board in the main room by day (turning to Tom when he's within turnRange, at turnRate radians a second),
  // and waits in the comms room with the others at night; Junie watches the monitors at the comms desk.
  // The board's pinned things show as the story's flags are set (checked every checkEvery seconds); looking
  // at the board (within lookRange of its foot, holding for lookSeconds) reads the newest of them.
  // Dec 22 (story/HurtLines.js): the family notice when Tom's badly hurt: shares of full health, and how long he's
  // been that low before Junie hears it over the radio.
  hurtLines: { radioBelow: 0.25, homeBelow: 0.4, holdSeconds: 2 },
  familyStations: {
    enabled: true,
    turnRange: 3.6,
    turnRate: 3.2,
    checkEvery: 0.5,
    lookRange: 1.7,
    lookSeconds: 0.45,
    string: 0x8a1a14, // the red string, and its pins
    stringWidth: 0.008,
    pin: 0x9a2018,
    // The things' colours by kind (dim: the torch glare rule).
    kinds: { photo: 0x6a6a64, polaroid: 0x7c786a, note: 0x7a7458, card: 0x6e6858, sketch: 0x76746a, map: 0x4e5a40, print: 0x5c6468, page: 0x74694e },
    ink: 0x24221e,
  },

  familyTalk: {
    range: 2.4, // metres
    lookAngle: 28, // degrees either side of the view
    holdSeconds: 0.35,
    // The new-line marker: a small diamond over a family member with
    // something new to say.
    marker: { color: 0xf0d070, size: 0.06, above: 0.3, bob: 0.04, checkEvery: 1 },
  },

  // Trail cameras (M8; DESIGN.md "The radio"): fixed spots in the north
  // and middle bands. They report the witch only if she passes one, after
  // a delay, and the map marks the camera, not her: a lead, never a tracker.
  trailCams: {
    count: 7, // Plan #10: was 6 (camera seven at the family plot is fixed; the frontier keeps its five)
    bands: ['north', 'middle'],
    minSpacing: 120, // metres between cameras
    fromCentre: 0.6, // fraction of a clearing's radius: the camera's post sits at its edge, facing in
    range: 26, // metres the camera sees
    cooldown: 90, // seconds before the same camera can report her again
    reportDelay: { min: 25, max: 60 }, // seconds from her passing to the family's call
    leadSeconds: 240, // how long the map marks the camera after a report
    firstPlotReport: { delay: 12, lead: 480 }, // Plan #10: the plot's camera, the first time: reported in `delay` s (her ritual's still on), marked `lead` s
    post: { height: 1.6, color: 0x2a241c, box: 0x1c2219, led: 0xff3020 }, // darker (Aaron, Session 14: the boxes glared)
    map: { color: '#8cc4ec', leadColor: '#ff6a4a', screenPixels: 6, minimapPixels: 4 }, // Session 16 (Aaron): blue (green read as the witch's)
  },

  // Round 2 (Aaron's play-test, Nov 13): the Pruitt farm (encounters/PruittFarm.js; render/pruittFarmModel.js;
  // data/pruittFarm.json). The old storm shelter clearing east of home: Earl and Marcy's house, the moths at
  // the porch light, the Mothman's first glimpse, Marcy's journal, Earl's shotgun; Day 3's way into the outpost.
  //  gate: the shut main gate's beat within `near` metres of it; the family's talk at least `talkMin` seconds.
  //  clock: at the gate the day goes on to `dayLeft` seconds short of dusk; it then holds `holdBeforeDusk`
  //  short until Tom reaches the farm (`holdMax` seconds held at most).
  //  moths: `count` on the porch wall, placed with Tom within `mothsAt`; they come for him within `wakeAt`
  //  of the porch; shot from beyond `scatterBeyond` most flee.
  //  glimpse: the Mothman in the oak, with Tom within `within` metres and out of the house (`max` seconds at most),
  //   `after` seconds at least after the last porch moth is down (Aaron, Nov 25: it came before the last one had fallen).
  //  plot: `moths` more to the sigil's glow at the family plot, Tom within `near` of it.
  // Nov 24 (Aaron: "do the plot for the Pruitt family cemetery ... just a few headstones, no fences ... a big dead tree
  // in the center of the family cemetery ... and let's use one of those hanged mutants. To give the player something
  // novel to fight. Maybe even ... 3 at once"; his picks: they drop, and go back up into the tree when badly hurt;
  // 3D bodies; the plot's moths kept). encounters/FamilyPlot.js, render/familyCemeteryModel.js, ai/Hanged.js.
  // Nov 25 (Aaron): Day 3, the Laurel Gap tunnel on the road north (encounters/Tunnel.js). call.after: seconds into
  // the dawn after Night 2 before Ellen sends Tom there; seeAt: metres from the army's barrier that he's seen it.
  // Nov 26 (Aaron: Wyatt's line about the tunnel ran over the Pile's cutscene): talkAt: metres from the barrier that
  // Wyatt and Ellen talk about the caved-in tunnel, far enough out to be done before he's at seeAt (the cutscene,
  // which cuts them off if they're still talking: on the quad, say).
  // Dec 1 (Aaron: the witch waiting at the tunnel): witch: where she stands (outFromFace metres south of the portal's
  // face, dx off the road's line, lift off the ground: on the rubble's spill, about 14.2 m north of the Pile's spot in
  // pile.emerge's frame: keep the two together), and lineAt: metres from her that Wyatt sees her (55: in the morning fog
  // she's a silhouette in the arch from about 50 m).
  // Dec 1: checkpointAt: metres from the barrier that the tunnel saves like a clearing (it isn't one), short of where
  // the witch's cutscene starts (seeAt), so a death at the Pile tries again from there and the cutscene plays again.
  tunnel: { call: { after: 8 }, talkAt: 130, seeAt: 30, checkpointAt: 70, pileOut: 9, witch: { outFromFace: 0.7, dx: 0, lift: 0.3, lineAt: 55 }, // pileOut: metres south of the barrier the Pile comes up
    // Dec 22 (his pick, as in his concept art): as it climbs out, the morning goes dark and the fog closes in on the road,
    // an army lamp burning behind it; it lifts when the Pile dies. seconds: [closing in, lifting]; near, far: the fog
    // (metres); air, sky: their colours; ambient, light: what's left of the day (x); tint: the day's light; lamp: metres
    // from the barrier ([x, height, z]), its glow in the fog (metres across), how bright.
    gloom: { seconds: [5, 9], near: 3, far: 52, air: 0x4e5b65, sky: 0x4a5761, tint: 0x9fb2c0, ambient: 0.68, light: 0.14, mist: 0.6, lamp: { at: [-6.2, 7, -1.2], glow: 23, core: 1.6, bright: 1, color: 0xdfe9f0, blink: 0.08 } } },
  // Nov 25 (Aaron): the Pile, Day 3's fight at the tunnel (ai/Pile.js; render/PileRenderer.js). A first pass, to tune
  // in play. bodies: its size at the start (Aaron: 30); magic: its real health (charges and seams only).
  pile: {
    bodies: 30,
    magic: 100,
    radius: 2.6, minRadius: 0.9, // metres, at full size and at none
    emergeSeconds: 3.2, // heaving up out of the rubble
    leash: 45, // metres from where it came up it'll go
    maxLoose: 12, // its fallen up at once; past that a body knocked off lands dead
    lastGroup: 12, // at the end, at most this many of the bodies still in it stand up
    // By size (bodies): `below` is where a stage starts; speed m/s; attackEvery: seconds between attacks.
    stages: {
      // Nov 26 (Aaron: "it moves a little too slow ... super easy to just shoot it and walk backwards"): faster, the
      // lash in every stage, and the leap (medium and small: his pick) to close on him when he keeps his distance.
      large: { speed: 2.6, attackEvery: 2.2, attacks: ['slam', 'lash'] },
      medium: { below: 20, speed: 3.8, attackEvery: 1.8, attacks: ['lash', 'fling', 'grab', 'leap'] },
      small: { below: 10, speed: 6.4, attackEvery: 1.4, attacks: ['lunge', 'shriek', 'grab', 'lash', 'leap'] },
    },
    // Nov 26 (Aaron's pick: "close gaps in bursts"): every `every` [min, max] seconds, a scuttle at him on its legs for
    // `seconds` at `speed` m/s (Tom walks 4.5, sprints 7.2), or its stage's speed x `scale` if that's faster; not
    // when it's already within `minGap` metres of its edge.
    surge: { every: [2.5, 4.5], seconds: 1.1, speed: 7, scale: 1.3, minGap: 3 },
    // Nov 26 (Aaron: "get those tendrils lashing aggressively"): its idle tendrils snap at him when he's within
    // `reach` metres of its edge, every `every` seconds, for `damage`; and they thrash `thrash` times as fast.
    snap: { reach: 2.5, every: 1.1, damage: 4, thrash: 2.2 }, // (Nov 26, Aaron: too much: was 3.5 m, 6)
    // Nov 26 (Aaron: "move skittery, like an injured spider on the explosion"): while it reels after a blast, darts
    // of `dart` [min, max] seconds at `speed` m/s, mostly sideways to him, with rests of `rest` [min, max] between,
    // never more than `range` metres from where it was blasted.
    skitter: { dart: [0.1, 0.22], rest: [0.12, 0.4], speed: 6.5, range: 3.5 },
    attacks: {
      firstAfter: 4,
      contact: { reach: 0.5, damage: 14, every: 1.0 }, // rolling into him
      slam: { range: 4, reach: 3.2, windup: 1.1, recover: 1.0, damage: 28, shake: 1.4 }, // the whole mass down on the ground
      // a tendril at where he was; Nov 26: in flurries of up to `flurry`, `gap` seconds apart, every other one aimed
      // `lead` seconds ahead of where he's going.
      // Nov 26 (Aaron: "I can't beat the pile now. The tendrils have too much range"): 14 m, 16 damage, flurries of 3, cut.
      lash: { range: 9, windup: 0.4, recover: 0.45, damage: 11, dodge: 1.6, flurry: 2, gap: 0.3, lead: 0.45 },
      // Nov 26 (Aaron: "jump high into the air and slam down on the ground"): it crouches (windup), springs `height`
      // metres up and comes down `strike` seconds later where he stood as it left; a ring marks the spot. Under it
      // (within reach of its edge): damage; within knock: thrown `distance` metres off it over `seconds` (his picks:
      // knocked back, bodies shaken loose: `shed`). Only past minRange; after it, not again for `cool` seconds;
      // past `prefer` metres it's what it does.
      leap: { minRange: 6, range: 26, prefer: 11, windup: 0.75, strike: 1.15, height: 7, recover: 1.0, reach: 1.8, damage: 30, knock: 4.5, distance: 4.5, seconds: 0.3, shed: 2, shake: 1.8, cool: 5 },
      // Dec 9 (the Act One rework): far: past this many metres from its edge (to farRange), in any stage, it throws
      // behind him: behind [min, max] m past him, up to side m off the line, led lead s; farFlight s in the air; at
      // most every `every` s; the middle and small Pile leap instead leapShare of the time.
      fling: { range: 18, windup: 0.6, recover: 0.8, flight: 0.9, reach: 1.6, damage: 14, far: 12, farRange: 30, behind: [4, 6], side: 2, lead: 0.6, farFlight: 1.0, every: 3, leapShare: 0.5 }, // a body thrown at him
      lunge: { range: 10, windup: 0.45, strike: 0.5, recover: 0.9, speed: 13, reach: 0.6, damage: 22 },
      shriek: { range: 40, windup: 0.8, recover: 1.4, alert: 80 }, // calling the dead in
      // Nov 25 (Aaron: "lean into the tendril element"): a tendril thrown at him; caught, he's reeled in (drag m/s)
      // till he shoots it through, or he's in against it (or holdMax seconds): damage, and thrown throwBack metres.
      grab: { range: 10, windup: 0.7, recover: 1.0, speed: 20, catch: 0.9, drag: 2.6, holdMax: 6, damage: 22, throwBack: 4, hitRadius: 0.4 }, // (Nov 26: was 14 m, 30)
    },
    // Dec 3 (Aaron: bullets should hurt it; his pick: light): magicPerDamage: the magic a round into the mass takes per
    // point of damage: about 70 rifle hits alone (25 each) from 100; the charges (20 each) and the eyes stay the main way.
    shots: { perBody: 90, magicPerDamage: 0.057 }, // perBody: damage into the mass to knock one body off
    // The charges: one surfaces (`first` seconds into the fight; then once it's dragged `afterReclaimed` back in, or
    // after `every` seconds) for `window` seconds. Shot: magic off, shedShare of its bodies thrown off, a blast.
    // Dec 9 (the Act One rework, Aaron's picks): close in (within `within` m of its edge), its slam and grab wind-ups
    // show a second charge. Shot: a full blast,
    // hurting Tom playerDamageScale as much (his pick: half); then none for `every` s.
    // Dec 27 (Aaron: it nearly always came up on the left): angle: how far round from the middle of its face, [min, max]
    // radians, on either side (never the same one three times running); high: how far up it, of its radius.
    bonus: { kinds: ['slam', 'grab'], within: 6, angle: [0.5, 0.85], every: 10, playerDamageScale: 0.5 },
    charge: { beep: [0.6, 0.12], first: 7, every: 22, afterReclaimed: 4, window: 7, angle: [0.7, 1.0], high: [0.62, 0.95], hitRadius: 0.42, magic: 20, shedShare: 0.35, blast: { radius: 4.5, damage: 120, playerDamage: 35 } },
    // Dec 22 (his concept art, pile-eyes.jpg): five eyes, no two the same size, and its red heart, bigger, worth
    // heart.magicScale times as much, shut till a charge tears it open. at: [x, y, z, size], metres, where they were
    // sculpted at its full size (tools/people/pileheap.py's EYES: change both).
    seams: { seconds: 5, hitRadius: 0.3, magicPerDamage: 0.06, count: 6, heart: { index: 5, hitRadius: 0.42, magicScale: 2 }, // about 10 magic for a full window of rifle fire
      at: [[0.77, 2.62, 1.9, 0.25], [0.24, 2.28, 2.03, 0.2], [-0.32, 2.14, 2.04, 0.26], [-0.62, 1.7, 1.96, 0.19], [0.02, 1.6, 2.09, 0.28], [0.64, 1.78, 1.97, 0.33]] },
    dynamite: { shed: 4, magic: 6 }, // a stick (or any blast) going off against it
    shed: { distance: [3, 8], spread: 2.2, flight: 0.8, gravity: 18 },
    tendrils: { max: 2, range: 22, reach: 16, drag: 5, points: 4, hitRadius: 0.32 },
    ram: { minSpeed: 5, reach: 0.8, every: 1.2, shed: 2, shedSpiked: 4, keep: 0.1, damage: 18 }, // the quad into it
    lines: { grab: 'pile.grab.wyatt', emerge: 'pile.emerge.wyatt', charge: 'pile.charge.wyatt', missed: 'pile.missed.wyatt', tendril: 'pile.tendril.wyatt', blast: 'pile.blast.ellen', dead: 'pile.dead.ellen' },
    // Pass 2: the particles' colours ({ r, g, b }, 0..1), and the shakes.
    fx: { blood: { r: 0.2, g: 0.02, b: 0.03 }, dust: { r: 0.42, g: 0.38, b: 0.31 }, rubble: { r: 0.22, g: 0.21, b: 0.2 }, magic: { r: 0.35, g: 1, b: 0.42 }, emergeShake: 0.9, deathShake: 1.3, deathSeconds: 0.9 },
    // Dec 22 (his concept art, pile-eyes.jpg; his pick over the four great legs): the people under it carry it, raise
    // metres off the road at full size; turn: how fast its face comes round to him (radians a second). haul: the four
    // tendrils driven into the road round it: angles off its face; reach out past its meat (x radius); height up it they
    // leave it (metres); stride: metres one's left behind before it's driven in again.
    carry: { raise: 0.45 },
    turn: 2.6,
    haul: { angles: [0.72, -0.8, 1.95, -2.05], reach: 0.95, height: 1.5, stride: 2.0, stepSeconds: 0.42, stepHeight: 0.9, thick: 0.15 },
    // Its look (render/pileParts.js). flesh: the meat, dark to light; glow, eyesLight: its eyes' green on itself; hollow:
    // in its wound; pool: on the road; lampLight: the lamp behind it, along its edges (config.tunnel.gloom); fill: the grey light on it from all round; idle:
    // tendrils always waving; eyeOpen, eyeBright: between blasts (0..1).
    look: { spin: 0.6, flesh: [0x1a0406, 0x34080e, 0x4a1016, 0x260a10], glow: 0x5cd02c, eyesLight: 0.9, hollow: 1.6, pool: { color: 0x78c81e, red: 0xff3018, size: 2.6, glow: 0.2 }, lampLight: 0.9, lamp: 0xdfe8ee, fill: 0.9,
      coreLight: 0x86d23c, coreIntensity: 0.8, coreReach: 8, sinew: 0x2a1d10, sinewLight: 0x57442a, bone: 0xcabd9a,
      iris: 0xb8e020, irisCore: 0xf0ff70, irisRim: 0x4c7a08, pupil: 0x050604, lid: 0x2c090a, heartDim: 0x5a0606, heartBright: 0xff2a18, heartCore: 0xffa070,
      idle: 4, eyeTease: 1.5, coreScale: 0.8, eyeOpen: 0.86, eyeBright: 0.72, warn: 0xd8ff60, charge: { canvas: 0x5a5e3a, flap: 0x4a4e30, band: 0xb8902a, strap: 0x8e8256, metal: 0x5e6260, box: 0x2c302c, wire: 0x9a2a1c, wire2: 0x2a4a8a }, chargeLight: 0xff3020 },
  },

  // The mega night's Pile (Dec 22; docs/PART_TWO_PLAN.md; ai/SiegePile.js): only what differs from config.pile, which
  // it's laid over. null: it hasn't got one.
  siegePile: {
    charge: null, bonus: null, skitter: null, // no charges, so nothing to open it up: it's brute force
    lines: null, // (nobody says anything: he can see it)
    leash: 130, // metres from the trees it came out of
    // Aaron: "the damage that is done by shooting it multiplied by how many zombies are left attached to it". What a hit
    // does, x what it says: with every body on it, and with none; a straight line between (about 1 at half).
    armour: { full: 0.1, none: 2 },
    shots: { perBody: 90, magicPerDamage: 0.057 }, // as the tunnel's: about 85 rifle hits, if nothing's dragged back
    dynamite: { shed: 5, magic: 8 }, // (its magic x the armour, like any hit)
    // A flit into it: `shed` bodies, if he had `run` metres at it (less for less: none from a standstill), and `reel`
    // seconds before it's after him again.
    flit: { shed: 4, run: 6, reel: 0.8 },
    // Either quad: bodies off (Earl's, with the jaws on, the alien's on its boost), and a hit of `wound` damage.
    ram: { shed: 2, shedSpiked: 4, shedBoosting: 6, wound: 60 },
    attacks: { grab: { shielded: 12 } }, // what its grab costs him sliding off the shield (damage, to the battery)
    // Getting through the fence and round the yard. girth: how wide it is, x its meat; room: metres more it keeps off a
    // building's corners; stand: metres from the wire it rears up at; past: metres in before it's through; margin: how far
    // in from a panel's ends it hits it, and turn: how far round the wire it goes at a time (radians); homeRadius: the
    // compound's, if the map doesn't say.
    wire: { girth: 0.85, room: 0.8, stand: 0.6, past: 1.2, margin: 0.06, turn: 0.25, homeRadius: 42 },
    // The trees: how far back in them it starts (metres), how near its meat one has to be to go down (`first`: as it
    // comes out), at most `max` of them a night (they stay down), and none once it's smaller than `least` (metres).
    trees: { back: 5, reach: 0.4, first: 3, max: 12, least: 1.6 },
    // A hit on it: dark scraps off the bodies, its green out of the bare meat (how many, by how bare it is; m/s), `out`
    // metres toward him.
    fx: { emergeShake: 0.45, scrap: { r: 0.13, g: 0.1, b: 0.08 }, hit: { scraps: 18, scrapSpeed: 3.2, spray: 30, spraySpeed: 5.5, out: 0.7 } },
    look: {
      light: false, // (no light of its own: a new one recompiles every shader)
      fill: 0.3, // (it's night: less of it to be seen by)
      // Its heart, as it's stripped: how much bigger; the red in the meat round it.
      heart: { grow: 0.35, flesh: 0x8c0c08 },
      heartCore: 0xff6c34,
    },
  },
  familyPlot: {
    sweepAt: 50, // its sweep (sweep.plot) plays once as Tom first comes this near the tree (Nov 25, Aaron: further out; was 30, 12 m inside its edge)
    // Dec 22 (Aaron: "Could we have a big, tall, dead, creepy tree?"): in place of the willow (render/familyCemeteryModel.js).
    // trunk: radii at the foot and where it breaks, height m; twist: turns up it; limbs: the four the Hanged's ropes are
    // tied to (yaw degrees, reach m out, y m up; the first's where the sweep finds it); crown: the bare limbs over them;
    // nooses: old empty ropes left on it ([yaw, reach, y, length]); roots.
    tree: { trunk: [1.05, 0.34], height: 14.5, twist: 0.7, roots: 8, crown: 9,
      limbs: [{ yaw: 20, reach: 4.0, y: 8.3 }, { yaw: 100, reach: 4.6, y: 9.0 }, { yaw: 165, reach: 4.1, y: 7.9 }, { yaw: 262, reach: 4.8, y: 8.8 }],
      nooses: [[62, 2.9, 7.6, 1.6], [214, 3.2, 7.2, 1.1], [315, 3.4, 9.4, 2.0]] },
    // The headstones: [x, z, yaw degrees, kind] round the tree (the clearing's own frame, unturned); the sigil goes
    // in at (2.5, 1.5) (NightTwo.ensurePlot), clear of them.
    stones: [[-4.2, 3.4, 12, 'round'], [-1.6, 5.6, -8, 'round'], [4.8, 4.6, 20, 'cross'], [5.6, -2.2, 96, 'square'], [-5.4, -2.6, -70, 'round'], [0.6, -5.4, 180, 'small']],
    hanged: {
      count: 4, feetUp: 0.95, // Nov 25: four, the campers off the camcorder's tape (was 3) // their feet this far off the ground as they hang
      wakeAt: 12, // metres from the tree that wakes them (or a shot)
      atOnce: 2, apart: 1.3, // Dec 22: this many down at him at a time, this far apart round him (radians)
      dropEvery: 1.1, snapSeconds: 0.55, // one by one: a head snaps up, and it's away up its rope
      turnRate: 7, radius: 0.38,
      reach: 1.35, windup: 0.32, damage: 6, recover: 1.1, // the claw as it dangles by him (Nov 25: 6, was 8)
      // Dec 22 (Aaron's pick; ai/Hanged.js): shoot the rope and it drops; finish it on the ground before it climbs back up.
      // Dec 23 (Aaron: "a little too hard ... about 1/5 of the amount of health"): rope.hp was 30 and ground.hp 110.
      // rope: max length m, perch (reeled up short under its limb), reel m/s; hp: the damage that parts it (any one hit
      // on it, or two rifle rounds to the body on it); bodyShare: how much of a shot to a body on its rope goes into the rope; pieces and
      // hitRadius: what's shot at down it; kick: how hard a shot swings it; pulse: seconds the green takes to run up it.
      // perch: [min, max] s between its swoops. swoop: seconds out to him (on an arc dipping sag m), stopping stopShort m
      // short, hitting within hitRange for damage. dangle: seconds by him, following at follow m/s; snap: past the rope's
      // reach by this many m it's yanked back up. ground: hp (kept from one fall to the next); stun s in the dirt; crawl
      // m/s back to under its limb; lower: seconds the new noose takes; tie: seconds to get it on; rake: how near it
      // claws him as it crawls; carry: how much of its swing it keeps, falling; lying: how tall it is [down, crawling];
      // wide: and how wide; trunk: kept this far from the tree's middle. debris: thrown at him while he's out of reach.
      rope: { max: 12.5, perch: 1.8, reel: 7, hp: 6, bodyShare: 0.15, pieces: 12, hitRadius: 0.22, kick: 2.2, pulse: 0.6 },
      perch: [1.0, 2.2],
      swoop: { seconds: 0.95, sag: 1.6, stopShort: 0.9, hitRange: 1.3, damage: 6 },
      dangle: { seconds: 2.6, follow: 2.5, snap: 1.5 },
      // headAt (Dec 23): its head and shoulders, a metre from where it stands: behind it on its back, ahead as it crawls
      // (combat/hitscan.js); headWide: how wide. A shot at its chest used to miss.
      ground: {
        hp: 22, stun: 2.2, crawl: 2.1, lower: 1.6, tie: 1.1, rake: 1.15, carry: 0.45, lying: [0.5, 0.75], wide: 0.5, trunk: 1.7, headWide: 0.48,
        headAt: { stun: { ahead: -1.05, bottom: 0, top: 0.6, hump: 0.5 }, crawl: { ahead: 1.0, bottom: 0, top: 1.0, hump: 0.75 } },
      },
      debris: { every: [2.4, 3.8], flight: 1.1, reach: 1.4, damage: 8, lead: 0.5 },
      sway: { amount: 0.06, rate: 0.5 },
    },
    look: {
      weather: { maxLuma: 0.38, grime: 0.6 },
      colors: {
        bark: 0x2a2620, barkDark: 0x1a1814, barkPale: 0x302c26, knot: 0x0c0a08, rope: 0x7a6b4a, ropeDark: 0x2e281c,
        ropeGlow: 0x58ff60, hollow: 0x040303, debris: 0x2a2218,
        stone: 0x5a5a56, stoneDark: 0x3e3e3a, moss: 0x2e3a22, lichen: 0x5a5a3e, letters: 0x1e1e1c, mound: 0x2a2218, moundGrass: 0x26301c,
        fresh: 0x3a2a1c, flowersDead: 0x2a2010,
      },
    },
  },

  pruittFarm: {
    // sweepAt (Nov 25, Aaron: the sweep began with him already there): its sweep and arrival this far from the
    // house, ~21 m before the yard (it was at 21 m, inside it).
    sweepAt: 45,
    radius: 24, arriveInset: 3, mothsAt: 75, interactRange: 1.5, shotgunShells: 8,
    // Nov 25 (Aaron: Tom wouldn't sleep; the day goes to the tunnel): no fade now. The generator's heard `dayLeft`
    // seconds before dusk, once the tunnel's been seen (the day waits there for him if it hasn't).
    // Dec 1 (Aaron: the wait after the tunnel; his pick: the call on the ride home): afterPile: seconds after the Pile's
    // down that Wyatt hears the generator (wherever Tom is); raceRate: how many times as fast the day then runs, until
    // dayLeft seconds before dusk (where the call used to come), so he reaches the farm near dusk as before.
    clock: { dayLeft: 70, holdBeforeDusk: 14, holdMax: 300, afterPile: 20, raceRate: 10 },
    kidsAfter: 2.5, // Dec 27: quiet seconds before Ellen's line on the children
    mothRoof: 3, // Dec 27: metres over the farmhouse floor the moths' cloud keeps while Tom is in it (its roof is 4.3 up; they mill 3 to 5 over this)
    moths: { count: 14, wakeAt: 8, scatterBeyond: 17, last: 2, torchSaid: 4 }, // Dec 27: last: this few left in the air and they give up; torchSaid: seconds they're at his torch in the dark before Junie says so
    glimpse: { within: 40, after: 0.5, lureEvery: 6, max: 8, light: 14, lightIn: 0.7, lightColor: 0x9db4e0, lightReach: 22 }, // light: the cold light that comes up on him for it (Aaron, Nov 14: hard to see in the dark)
    plot: { near: 30, moths: 0 }, // Aaron (Nov 14): three fewer (it was 8); Nov 25: none (the Hanged are the plot's fight: "the moths make the hanged scene feel a bit busy")
    // Nov 24 (Aaron: "there's a veggie garden in the backyard. I will award you points for decorating with the creepiest
    // scarecrow possible"): render/scarecrowModel.js. at / yaw: in the farm model's own (mirrored) coordinates, at
    // the garden's far end, facing back across it to the house. Its head turns to face Tom while he isn't looking
    // (within headTurn.within metres; at most maxYaw radians off its body: further than a neck should go; outside
    // the view by margin x the camera's half-angle). colors: its own.
    scarecrow: {
      at: [7.65, 16.9], yaw: Math.PI, scale: 1, albedo: 0.5,
      headTurn: { within: 45, maxYaw: 2.5, margin: 1.15 },
      colors: {
        post: 0x2c2218, postScar: 0x6a604c, sigil: 0x8a8670, burlap: 0x463a26, burlapDark: 0x2a2216, stitch: 0x0a0806,
        stain: 0x1e0806, button: 0x0a0a0c, buttonShine: 0x4a4a50, hole: 0x030202, straw: 0x56482a, strawDark: 0x3a3018,
        rope: 0x342e20, shirt: 0x2e1a16, shirtDark: 0x1e110e, shirtLine: 0x140a08, cap: 0x3e1210, capDark: 0x260a08, grime: 0x16110a,
        trousers: 0x262a2c, trousersDark: 0x1a1c1e, boot: 0x1e1610, twig: 0x2a241c, antler: 0x3a3226, crow: 0x0c0c10,
        crowBeak: 0x26221e, crowEye: 0x4a4a44, string: 0x2a2a24, deadStalk: 0x16140e, deadLeaf: 0x24200e,
      },
    },
    hold: { take: 0.8, look: 0.45, generator: 1.2, stereo: 0.3 },
    // Dec 25: Earl's tape, paused on his set: reach (metres from it, on foot, for the watch button), its film's files fetched
    // within `from` metres of the farm and let go of past `till`, the deck's hum (how loud beside it, and how far it carries), and its light.
    tape: { reach: 1.6, from: 110, till: 190, hum: 0.5, hears: 5, light: { color: 0x93a89c, intensity: 2.6, distance: 5.5, decay: 1.3 } },
    light: { color: 0xffc078, intensity: 7, distance: 11, decay: 1.2 },
    // kidsWindow: what comes in at the children's open window, whether there's power or not.
    lamps: { porchLight: {}, bulb: { intensity: 13, distance: 13, decay: 1.05 }, kidsWindow: { color: 0xb2bfd6, intensity: 7, distance: 11, decay: 1.05, always: true }, yardLamp: { intensity: 9 }, pilot: { color: 0xff2a18, intensity: 2.2, distance: 6, off: true } }, // Dec 22 (Aaron: too dark inside): each its own over light's
    look: {
      weather: { maxLuma: 0.4, grime: 0.5 },
      glow: { bulb: 0xffd9a0, pilot: 0xff2a18 },
      colors: { // (its insides' are the workshop's: tools/rooms/farmhouse.py)
        stone: 0x3c3a36, skirt: 0x2e2a24, floor: 0x4a3a28, floorDark: 0x2e2418, clap: 0x5c5a50, clapDark: 0x3e3c36, plaster: 0x55503f, trim: 0x3a3a34, glass: 0x2e3438,
        curtainKids: 0x3a4a5a, screen: 0x24282a, iron: 0x1c1e20, ceiling: 0x4a4234, tin: 0x2a332e, tinDark: 0x202722, tinRust: 0x3e2c1e,
        brick: 0x4a2a20, brickDark: 0x38201a, porch: 0x473a2a, porchWorn: 0x55462f, jar: 0x4a5048, mothDust: 0x6a6658, seat: 0x3e3226, seatDark: 0x2a2219, quilt: 0x5a2a26,
        bootYellow: 0x5a4a14, stalk: 0x3a3a22, stove: 0x161616,
        breadTin: 0x4a3a1e,
        shade: 0x2a3a2e, rugKids: 0x2a3e4a,
        coatBlue: 0x24304a, coatRed: 0x5a1e1a, coatYellow: 0x5a4a16,
        genBody: 0x4a1e16, genTank: 0x1e1e1e, fuelCan: 0x4a1c16, switchRed: 0x5a1612, cable: 0x121212, pole: 0x2e241a, oak: 0x26211c, oakScar: 0x4a4234, rope: 0x4a3f2a, rubber: 0x121212,
        sheet: 0x5a584e, sheetDark: 0x4a4a44, soil: 0x241c14, coop: 0x3e3426, coopDark: 0x1a1612, feather: 0x5e5a4e, bucket: 0x3a4044, mailbox: 0x33383a, bikeRed: 0x5a1a16,
        firewood: 0x3c2d1f, firewoodEnd: 0x51402c, rail: 0x3a3024,
        pumpkin: 0x6a3410, pumpkinFace: 0x100804, // Round 2 (the polish pass): the children's jack-o'-lanterns on the porch
      },
    },
  },

  // Round 2 (Aaron's play-test, Nov 13): Night 2 at the station, a real defence (encounters/NightTwo.js).
  // Every number a first guess, to tune by play.
  //  holdMax: seconds dusk waits for Tom to get home; prepMax: the longest he has inside the fence before
  //  night (prepLate: if night's already fallen); reserveRounds: rifle rounds handed over at prep.
  //  horde: `count` up the campground trail `first` seconds in, `second` more from the south `secondAfter`
  //  later, all risen `out` metres past the fence.
  //  mutants: one from each of `sides` (degrees round the fence from due south, + east), `gap` seconds
  //  apart, `health` each, `escort` of the dead with each; they come once `whenLeft` or fewer of the
  //  horde stand, or `after` seconds.
  //  screamer: at `side`, `out` metres past the fence, once both mutants are down or `after` seconds.
  //  The night's over when the Screamer's down and `endLeft` or fewer are left within `nearHome` of home
  //  (or `timeout`). cantFall: the station can't be overrun tonight (scaffolding for the first play-tests).
  night2: {
    // Dec 24 (Captain Porchlight's first line comes true): hush: the crickets stop this long before each wave and stay
    // stopped `after` seconds more. Where a wave comes by the clock the hush is inside its time; else it's added.
    hush: { before: 2.6, after: 3 },
    // Dec 24: showWaits: the prep's clock stands still while Captain Porchlight's on and Tom's not seen it, this long at most.
    // Aaron (Nov 14): the night falls when Tom hands Wyatt the lever gun on the tower. askAfter: seconds into
    // the prep before Wyatt calls down for it; prepMax: he comes for it himself and the night begins anyway
    // (prepLate: the same, if it's night already); handSeconds: the hold on the platform.
    lightWarn: 45, // seconds of Day 2's light left (40 to the hour) when Ellen says so on the radio
    holdMax: 240, askAfter: 40, prepMax: 150, showWaits: 120, prepLate: 10, handSeconds: 1.0, reserveRounds: 20, holdBeforeDawn: 25, cantFall: true,
    horde: { first: 6, count: 10, out: 42, secondAfter: 22, second: 6 },
    // Dec 22 (Aaron: "I was running a bit ahead, and it felt like it took a while for the screamer to spawn"): quicker
    // all through (after was 75, gap 22, the Screamer's after 80), and nothing waits its time out once what's before
    // it is down: the second group at whenLeft of the first; the second mutant atOnce seconds after the first falls.
    mutants: { whenLeft: 4, after: 45, sides: [78, -62], gap: 12, atOnce: 2, out: 40, health: 384, escort: 4 }, // Nov 16: health doubled (240 before); rebalance -20% (480 before)
    // Dec 1 (Aaron: it took about 2 minutes to come in; his pick: sooner): maxCalls: its screams before it walks on
    // the fence (the Screamers' default is 8). transform: its death scene's change (night2.screamerDeath; sprite only):
    // seconds, how much taller and thinner it grows, its shudder, how often the green flickers up it.
    // Dec 22: where the witch raises it: `inside` metres in from the edge of home's clearing at bearing `side` (or
    // `elsewhere`, if Tom's within clearOfTom of it: he'd gone to wait where it comes up). first: seconds from the
    // ground breaking to its scream (it takes zombies.riseSeconds to climb out).
    screamer: { after: 40, side: 6, elsewhere: [-26, 34], inside: 5, clearOfTom: 20, first: 1.7, lit: 0.7, out: 44, maxCalls: 3, transform: { seconds: 3, taller: 0.38, thinner: 0.14, shudder: 0.06, flashEvery: 0.35, lit: 0.85, inside: 6, wyattGlow: 0x161c28 } }, // wyattGlow: his faint light on the tower for the scene (emissive) // lit: how lit it's held in the scene (0..1, as a floodlight); inside: metres inside home's clearing it staggers out to
    nearHome: 95, endLeft: 2, timeout: 480, afterDelay: 4, talkMin: 6,
  },

  // Round 2 (Aaron: "Wyatt should jump up onto the tower and snipe zombies"): base/TowerSniper.js. From the
  // night he has Earl's lever-action (flag wyattRifle), at night: a shot every `every` seconds at the dead
  // within `range` of the tower, `hitChance` to hit, `headChance` of the hits to the head (x the headshot
  // multiplier). at: where he stands on the platform, from its middle. Lines when he drops one, now and then.
  // rifle (Nov 14): Earl's lever-action in his hands (TowerSniper.buildLeverRifle): at: the butt, in his figure's
  // own space (m; he faces +z, his right is -x); muzzle: [metres ahead of him, metres up] the tracer starts from.
  wyattTower: { enabled: true, rifle: { at: [-0.1, 1.335, 0.14], tilt: 0, yaw: 0, wood: 0x5a3a22, steel: 0x23262b, muzzle: [0.93, 1.35] }, at: [-0.9, 1.0], every: 3.2, range: 62, damage: 45, hitChance: 0.72, headChance: 0.3, stagger: 0.35, knockback: 0.3, sayChance: 0.5, sayEvery: 28, lines: ['wyatt.tower.1', 'wyatt.tower.2'] },

  // Round 2 (Aaron: "Let's send a screamer. I vote we make it really strong too"): ai/Screamers.js. Its health
  // is zombies.variants.screamer (x zombies.health). first / every: seconds to its first scream and between
  // screams; calls: how many of the dead rise to each, within ring metres of it, not past maxAlive living
  // within countWithin of home; hitDelay: each hit puts the next scream back this long (to maxDelay);
  // wakeAt: Tom this close and it comes for him; maxCalls / comeInAfter: then it walks on the fence itself.
  // Dec 9 (the Act One rework; DESIGN.md "Act One enemy rework"): hitDelayWithin: only hits from within this many
  // metres of it put its scream back (0: never; within wakeAt it comes in anyway). rise: where its dead come up
  // (ai/Screamers.js risePoints): Tom outside the fence, ring metres round him, never within front degrees of the
  // line to it, kept fenceMargin m outside the wire, chasing him (memory s); Tom inside or up the tower, out [min,
  // max] m past the wire within spread degrees of him, marching. step: metres a point may shift (keep-outs).
  // ring (above): no longer used (they rose 3-9 m round it).
  screamer: { first: 5, every: 15, calls: 5, ring: [3, 9], maxAlive: 26, countWithin: 110, hitDelay: 1.6, maxDelay: 22, hitDelayWithin: 0, wakeAt: 9,
    rise: { ring: [5, 9], front: 70, fenceMargin: 2, memory: 30, wire: { out: [3, 7], spread: 25 }, step: 1.5 }, maxCalls: 8, comeInAfter: 150, linger: 2.5, speedRange: [0.3, 0.36], shake: 0.25, shakeWithin: 70,
    // Nov 16 (Aaron): the scream's wind (ai/Screamers.js blow): within range m, Tom is pushed away at up to
    // strength m/s per second (falling off with distance to the power falloff; it builds against his walk:
    // Player.push fades at player.shove.decay), the view shaking; dust every dustEvery s.
    wind: { range: 30, strength: 26, falloff: 0.7, shake: 0.5, dustEvery: 0.06, dust: 6, dustSpeed: 14 },
    // Nov 16 (Aaron): its snake strike: within reach (coming in), it rears for `rear` s, lunges up to travel m
    // in `lunge` s (stopping stopShort of him), hitting within hitRange; hangs there `recover` s. stretch: its
    // sprite's height as it lunges (rearStretch as it rears).
    strike: { reach: 4.5, rear: 0.55, lunge: 0.2, travel: 3.6, stopShort: 0.8, hitRange: 1.6, damage: 25, push: 6, hop: 1.5, recover: 1.2, cooldown: 2.5, stretch: 1.3, rearStretch: 1.12 },
  },

  // Round 2 (Aaron): on foot deep in the trees (nothing open within `radius` metres), from day `fromDay`,
  // `count` giant moths find Tom `first` seconds in and every `every` seconds after, `max` about at most;
  // `loseAfter` seconds back near a path they leave. Not on a vehicle, indoors, or while an encounter has the moths.
  // Nov 15 (Aaron): and a beetle now and then (beetle: seconds deep before the first, between the next; at most
  // `max` alive; metres behind him they come up; cleared once `loseDistance` away, or dead this long).
  deepForest: { enabled: true, fromDay: 2, radius: 14, checkEvery: 0.5, first: 12, every: 30, count: [1, 2], max: 4, loseAfter: 6, beetle: { first: 25, every: 45, max: 2, distance: [9, 15], loseDistance: 70, corpseSeconds: 20 } },

  // The station's ledger (M5): a full-screen book in the comms room.
  // Placeholder look; the pixel-font book is the UI session's (Session 19).
  ledger: {
    pausesClock: false, // DESIGN.md: it doesn't pause the clock (zombies keep coming)
    refreshSeconds: 0.5, // live values redraw this often
    stickThreshold: 0.5,
    repeatDelay: 0.4,
    repeatInterval: 0.12,
  },

  // M6: the run's save slot (core/saveData.js, core/SaveStore.js):
  // autosaved at each dawn, deleted when the run ends.
  save: {
    key: 'witchHunt.save',
    autosaveAtDawn: true,
    // Nov 23 (Aaron, play-test: "When you die it's a bit rough going back to the beginning"; his picks: the start
    // of the night too, unlimited, the station falling as well): checkpoints (core/checkpoints.js). Each autosave
    // (dawn, Skip intro, past the campground) also writes the checkpoint slot, and so does every dusk (the start
    // of the night, Night 1 included). Death, or the station falling, offers to try again from it, as often as you
    // like (B: a new run instead). false: permadeath, as before (Day 1's campground retry stays either way).
    checkpoints: true,
    checkpointKey: 'witchHunt.checkpoint',
    checkpointAtDusk: true,
    retryMinHealth: 50, // a retry starts with at least this much health (a checkpoint made on 8 health isn't a trap)
    retryAmmo: { rifle: 10, shotgun: 6 }, // Dec 22: and at least this many rounds for each of these he's carrying
    // Dec 1 (Aaron: "save when you enter into a clearing, and if you die, it sends you back to the start of the
    // clearing"; core/clearingCheckpoints.js): the run's save and the checkpoint, silently, once a visit (re-armed
    // `rearm` metres outside its edge). names: what the death screen calls each ("try again from the gas station");
    // a clearing not named here uses its own name.
    clearings: {
      on: true,
      rearm: 20,
      names: {
        home: 'home', campsite: 'the campground', gasStation: 'the gas station', stormShelter: 'the storm shelter', pruittFarm: 'the Pruitt farm',
        familyCemetery: 'the family plot', outpost: 'the outpost', bigfootCave: 'the Bigfoot cave', crashedPlane: 'the crashed plane',
        cordonDozer: "the clearing crew's camp", timeCapsule: 'the old church', stairs: 'the stairs in the woods', crashedUfo: 'the crashed UFO',
        carArmory: 'the Car Armory', groundZero: 'Ground Zero', hut: "the witch's hut", moonshinersHoller: "the moonshiners' holler",
        railwayCutting: 'the railway cutting', sawmill: 'the sawmill', mineshaft: 'the mineshaft', milosBarn: "Milo's barn",
      },
    },
  },

  // What this device remembers outside any run (M9.2; meta/MetaStore.js):
  // the opening seen (the menu offers Skip intro). M12 adds achievements
  // and modifiers. pendingKey: the menu's choice carried across the reload.
  meta: {
    key: 'witchHunt.meta',
    pendingKey: 'witchHunt.pendingStart',
    settingsKey: 'settings', // Dec 22: the player's settings (core/settings.js), under this name
  },

  // Nov 17 (Aaron): the game is released a third at a time. part: how much is out. While it's 1, the
  // Mothman's knockdown at the crashed plane is the end (encounters/CrashedPlane.js blackout): the
  // title card below, the save cleared, back to the main menu; and the menu's Part Two is greyed out.
  // At 2 the knockdown carries on into Part Two as it always has, and Part Two on the menu starts there
  // (waking at the wreck at dawn: debug/storyStart.js startFromLater 'planeDone'), a checkpoint of sorts.
  release: {
    part: 1, // Dec 27 (Aaron): the game ends at the end of Part One again (4 for a while, for his Part Two play-tests: the debug menu's story starts still reach it all)
    partOneEnd: { title: 'END OF PART ONE', line: 'Part Two coming soon', prompt: 'A / Enter: back to the main menu' },
  },

  // Session 22 (Aaron): Demo mode, from the main menu: "if it runs in demo
  // mode, it'll run on your device". The ranger station on its own: no
  // story, no witch, no saving (the real save is never touched). Menu / Esc
  // opens the demo panel (demo/DemoPanel.js); demo/DemoMode.js runs it.
  demo: {
    day: 2, // the clock's day (past Day 1's scripted beats)
    // Where each time of day sits: a phase and how far through it (0..1). Set directly, no phase events.
    times: [
      { id: 'day', label: 'Day', phase: 'day', progress: 0.35 },
      { id: 'dusk', label: 'Dusk', phase: 'dusk', progress: 0.6 },
      { id: 'night', label: 'Night', phase: 'night', progress: 0.3 },
    ],
    startTime: 'day',
    // Early-game weapons only (Aaron: no spoilers): what the opening hands out.
    weapons: ['shovel', 'rifle', 'shotgun'],
    infiniteAmmo: true, // the starting setting (the panel toggles it)
    ammoFloor: 200, // with infinite ammo on, every pool is kept at least this full
    zombieCounts: [10, 25, 50, 75, 100, 125, 150], // the panel's "how many" steps
    startCount: 25,
    levels: [1, 2, 3, 4, 5], // zombie level (speed and toughness); basic zombies only, no mutants
    startLevel: 2,
    // They rise on a ring outside the fence (metres past its radius) and come for Tom.
    ring: { min: 14, max: 45 },
    fenceOn: true, // the starting setting: the fence fries them (kept charged while on)
    // The yard, inside the gate: metres in from the gate's middle.
    yardIn: 9,
    // Vehicles brought to just outside the gate (metres out, metres to the side).
    vehicles: { quad: { out: 7, side: 5 }, dozer: { out: 12, side: -8 } },
    respawnSeconds: 2.5, // after a death, back on your feet in the yard
    // The device test: night, a big wave, the frame rate measured once they're near.
    test: {
      count: 100,
      settleSeconds: 6, // after sending, before measuring (they rise and close in)
      measureSeconds: 15,
      // The verdict, on the average frames per second over the measure.
      great: 40, // at least this: "Runs great"
      playable: 24, // at least this: "Playable"; below: "Struggling"
      cappedGreat: 28, // with a 30 fps frame cap (Low), this counts as great
    },
    fpsSmoothing: 0.08, // the on-screen readout's smoothing per frame
    metaQualityKey: 'quality', // the preset the device test (or the panel) chose, kept for real runs
    needsControls: 'Witch Hunt needs a controller (or a keyboard and mouse): connect one to play the demo', // on a touch-only device with no controller
  },

  // Debug tools
  debug: {
    giveAmmoRounds: 20, // "Give ammo" adds this many to every gun
    populateCount: 100, // M6: "Zombies: populate the map" adds about this many
    fastForwardSteps: [1, 4, 10], // M6: world steps per frame for the debug fast-forward
    giveArmour: 40,
    giveFirstAid: 3,
    crashFloor: 0.1, // Session 20: the crashed plane's set piece (health can't drop below 10%)
    giveAlienShells: 8, // Session 20: until the crashed plane (Session 25)
    giveAlienMed: 1, // Session 20: alien med kits come from the crashed plane on (Session 25)
    teleportOffset: 6, // metres from a clearing's centre that a teleport lands
    sigilTeleportOffset: 4, // metres from a sigil
    marchTeleportBehind: 25, // M6: metres behind a marcher that its debug teleport lands
    plantAhead: 3, // "plant sigil here" puts it this far in front of you
    witchTeleportBack: 18, // M7: metres from the witch that "teleport to her" lands
    giveScrap: 50, // M5: station debug
    siegeWave: 10,
    overlayVisibleOnStart: false, // Session 18 (Aaron): off on a new game (View + Menu, or F3, shows it)
    overlayRefreshSeconds: 0.1, // how often the overlay text refreshes
    fpsSampleSeconds: 0.5, // averaging window for fps and frame times
    axisDecimals: 2, // decimals shown for stick values
    msDecimals: 1, // decimals shown for millisecond timings
    menu: {
      stickThreshold: 0.5, // left-stick deflection that moves the selection
      repeatDelay: 0.4, // seconds before a held direction starts repeating
      repeatInterval: 0.12, // seconds between repeats while held
    },
  },

  // The debug model viewer (Session 13; debug/ModelViewer.js): any
  // character model in any pose, in the world in front of you.
  modelViewer: {
    fov: 50,
    placeAhead: 3, // metres in front of you that the model stands
    floorTolerance: 0.3, // feet this far above the ground count as on a floor (it stands at your height)
    // The camera a model starts with: looking down this much (radians),
    // this far out (x the model's height, plus metres), aimed this high up it.
    start: { pitch: 0.12, distanceScale: 1.3, distanceAdd: 1.2, heightScale: 0.55 },
    limits: { pitchMin: -0.4, pitchMax: 1.35, distanceMin: 0.5, distanceMax: 16, heightMin: 0.05, heightMax: 4 },
    cameraAboveGround: 0.15, // metres: the camera never dips below this
    stickTurnSpeed: 1.6, // radians per second the left stick orbits at full tilt
    zoomSpeed: 3, // metres per second at full tilt (faster further out)
    raiseSpeed: 1.2, // metres per second the triggers move the aim point
    turntableSpeed: 0.6, // radians per second
    speeds: [1, 0.25, 0], // A cycles: playing, slow motion, paused
    // The lighting presets X cycles. hour: what the sky and grade show
    // (null: the game's own); torch: held from the viewer's camera
    // ('player': as you had it); thermal: the heat scope.
    lights: [
      { id: 'torch', name: 'Night, torch', hour: 0.5, torch: true },
      { id: 'moon', name: 'Night, moonlight only', hour: 0.5, torch: false },
      { id: 'dusk', name: 'Dusk', hour: 19.5, torch: false },
      { id: 'day', name: 'Day', hour: 13, torch: false },
      { id: 'thermal', name: 'Heat scope', hour: 0.5, torch: false, thermal: true },
      { id: 'game', name: "The game's own hour", hour: null, torch: 'player' },
    ],
    // Looping poses (seconds).
    zombieWalkSpeed: 0.8, // metres per second the walk cycle is played at
    hitLoopSeconds: 1.2, // a hit, then a pause, round again
    staggerSeconds: 0.35,
    holdSeconds: 1.5, // a one-off (rising, dying) holds its end this long before it loops
    milo: { distance: 4.2, walkSpeed: 1.4, bowSeconds: 2.4 }, // the camera's start; the walk's pace; a bow, held, then again
    barnAnimals: { walkSpeed: 0.9 },
    bigfoot: { distance: 6.5, walkSpeed: 1.3, cocoonBack: 0.15, slumpAhead: 1.7 }, // the camera's start; the walk's pace; where the cocoon stands behind him bound, and how far out of it he's fallen
    moths: { swarm: 24, swarmRadius: 2.6, height: 1.5, distance: 4, swarmDistance: 9 }, // the swarm's size and how wide it mills; a moth's height off the ground; the camera's start
    crashedPlane: { distance: 16, height: 1.2 }, // the set's framed from as far out as the viewer goes
    mothman: { distance: 6.5, flyHeight: 1.8, clingHeight: 1.2, diveSeconds: 0.9 }, // metres out he's framed from (his wings), his middle's height flying, his feet's clinging; the dive before each strike
    witchGlideShare: 0.6, // her gliding pose, as a share of full speed (the cloak's trail)
    witch: { plantSeconds: 6, hexSeconds: 1.4, swipeUpSeconds: 1, swipeDownSeconds: 0.6, summonSeconds: 2.4, riseSeconds: 3 },
    familyGap: 0.75, // metres between them side by side
    // The zombie's crowd variant: a size x size grid of mixed looks.
    crowd: { size: 5, spacing: 1.3, turn: 1.2, distance: 9, mix: { citizen: 0.6, police: 0.14, army: 0.14, mib: 0.12 } },
  },

  // Input
  input: {
    defaultDevice: 'keyboardMouse', // until the first input arrives
    gamepad: {
      moveDeadZone: 0.15, // radial inner dead zone, left stick
      lookDeadZone: 0.12, // radial inner dead zone, right stick
      outerDeadZone: 0.05, // stick deflection above (1 - this) counts as full
      triggerThreshold: 0.3, // LT/RT analogue value that counts as pressed
      lookSpeedX: 180, // degrees per second at full right-stick deflection
      lookSpeedY: 120, // degrees per second at full right-stick deflection
      lookCurveExponent: 2, // 1 = linear, higher = finer control near centre
      invertY: false,
      activityThreshold: 0.3, // stick deflection that makes the pad the active device
    },
    // Dec 22: the one-handed options (core/inputAssist.js). carrySeconds: a "Hold X" let go of stops this long after
    // there's nothing left to fill. steer: how fast a full sideways push turns the view, how much slower while
    // aiming, and how much of the sidestep is kept.
    assist: { carrySeconds: 0.25, steer: { degreesPerSecond: 105, aiming: 0.4, sidestep: 0.3 } },
    mouse: {
      sensitivity: 0.0022, // radians per pixel of mouse movement
      invertY: false,
    },
    // Button combos held for holdSeconds fire once (re-arm on release).
    // The first button is the modifier: while it is held, the other
    // buttons' own actions are suppressed (so View + D-pad down doesn't
    // also radio home). The modifier's own action still fires on press.
    combos: {
      debugOverlay: { buttons: ['View', 'Menu'], holdSeconds: 0.6 },
      debugMenu: { buttons: ['View', 'DpadDown'], holdSeconds: 0.6 },
    },
    // Action -> controller buttons (standard/Xbox layout names).
    gamepadBindings: {
      sprint: ['L3'],
      crouch: ['R3'],
      jump: ['A'],
      attack: ['RT'],
      aim: ['LT'],
      interact: ['X'],
      reload: ['B'],
      weaponNext: ['RB'],
      weaponPrev: ['LB'], // Aaron, M5: RB / LB cycle (was Y)
      firstAid: ['DpadRight'], // quick-use a first aid kit (Aaron, Session 3)
      other: ['Y'], // a vehicle's own: the ute's other seat, the dozer's winch (it was the flare gun's)
      map: ['DpadUp'],
      flashlight: ['Y', 'DpadLeft'], // Dec 23 (Aaron: "to turn the flashlight back on, you have to press Y"); D-pad left as it was
      shield: ['LB'], // Dec 22 (Aaron): the alien shield, and forward, the flit (weaponPrev gives way while he has it)
      radio: ['LB', 'RB'], // Dec 22 (Aaron): the radio of whatever he's driving (the guns' buttons: they're slung then)
      headlamp: ['DpadRight'], // Session 16: the quad's headlamp (riding; first aid's off in the saddle)
      watch: ['DpadDown'], // Session 16 (Aaron): play a tape or a feed that's waiting (it was 'radio', unused)
      inventory: ['View'],
      pause: ['Menu'],
      menuUp: ['DpadUp'],
      menuDown: ['DpadDown'],
      menuConfirm: ['A'],
      menuBack: ['B'],
      menuLeft: ['DpadLeft', 'LB'], // M5: ledger tabs
      menuRight: ['DpadRight', 'RB'],
      tabPrev: ['LB'], // Session 15b: the ledger's tabs even on a page with a plan (the D-pad moves round it)
      tabNext: ['RB'],
    },
    // Action -> KeyboardEvent.code values.
    keyBindings: {
      moveForward: ['KeyW'],
      moveBack: ['KeyS'],
      moveLeft: ['KeyA'],
      moveRight: ['KeyD'],
      sprint: ['ShiftLeft', 'ShiftRight'],
      crouch: ['KeyC'],
      jump: ['Space'],
      interact: ['KeyE'],
      reload: ['KeyR'],
      weaponSlot1: ['Digit1'],
      weaponSlot2: ['Digit2'],
      weaponSlot3: ['Digit3'],
      weaponSlot4: ['Digit4'],
      weaponSlot5: ['Digit5'], // Session 10b: more guns
      weaponSlot6: ['Digit6'],
      weaponSlot7: ['Digit7'],
      weaponSlot8: ['Digit8'],
      firstAid: ['KeyH'],
      other: ['KeyF'],
      map: ['KeyM'],
      flashlight: ['KeyF', 'KeyL'],
      shield: ['KeyQ'], // Dec 22: the alien shield, and with W, the flit
      radio: ['KeyT'], // Dec 22: the vehicle's radio (driving)
      headlamp: ['KeyH'], // Session 16: the quad's headlamp (riding; first aid's off in the saddle)
      watch: ['KeyV'], // Session 16: play a tape or a feed that's waiting (Session 25: else the weapon cross)
      weaponCross: ['KeyG'], // Session 25: the weapon cross
      inventory: ['Tab'],
      pause: ['Escape'],
      menuUp: ['ArrowUp'],
      menuDown: ['ArrowDown'],
      menuConfirm: ['Enter'],
      menuBack: ['Escape', 'Backspace'],
      menuLeft: ['ArrowLeft', 'KeyQ'], // M5: ledger tabs
      menuRight: ['ArrowRight'],
      tabPrev: ['KeyQ', 'PageUp'], // Session 15b: the ledger's tabs on a page with a plan
      tabNext: ['KeyR', 'PageDown'],
      debugOverlay: ['F3'],
      debugMenu: ['Backquote'],
    },
    // Action -> MouseEvent.button values (0 left, 1 middle, 2 right).
    mouseBindings: {
      attack: [0],
      aim: [2],
    },
    wheelAction: 'weaponCycle', // mouse wheel fires this action (Session 25: it rotates through the kinds, as RB does)
    wheelUpAction: 'weaponPrev', // Dec 22: and rolled up, the other way (as LB does)
  },
};
