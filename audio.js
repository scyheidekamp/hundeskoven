// The three ambient loops have different lengths and crossfaded boundaries.
// The mono sounds take their positions from the walker, with the creek to the right.
export function makeAudio({mobile = false} = {}) {
  let context, output, steps, previousStep, suspendTimer
  let enabled = false, music = false
  let lastSample = -1, nextMix = 0
  let previousType, time = 0, travel = 0, yaw = 0
  const tracks = {}
  const pending = new Set()

  // Ask for media playback only while the player has opted into sound.
  // Some mobile browsers treat Web Audio as ambient audio by default.
  function playback(active) {
    if (!mobile) return
    try {
      const session = navigator.audioSession
      if (!session) return
      if (active) {
        previousType ??= session.type
        if (session.type !== 'playback') session.type = 'playback'
      } else if (previousType !== undefined) {
        if (session.type === 'playback') session.type = previousType
        previousType = undefined
      }
    } catch { /* Audio Session is optional, including in embeds. */ }
  }

  function resume() {
    if (document.hidden || !(enabled || music)) return
    playback(true)
    if (context.state !== 'running') context.resume().catch(console.warn)
  }

  async function load(name, rate, pan, cutoff) {
    const file = name === 'steps' ? 'steps.wav' : name + '.mp3'
    const response = await fetch(new URL('./assets/audio-' + file, import.meta.url))
    if (!response.ok) throw new Error('Unable to load ' + file)
    const buffer = await context.decodeAudioData(await response.arrayBuffer())
    if (name === 'steps') {
      steps = buffer
      return
    }

    const voice = context.createBufferSource()
    if (name === 'music') {
      const level = context.createGain()
      level.gain.value = 0
      voice.buffer = buffer
      voice.loop = true
      voice.connect(level).connect(context.destination)
      tracks.music = {level}
      voice.start()
      adjustVolume()
      return
    }
    const position = context.createStereoPanner()
    const level = context.createGain()
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    filter.Q.value = -2
    voice.buffer = buffer
    voice.playbackRate.value = rate
    voice.loop = true
    position.pan.value = pan
    level.gain.value = 0
    tracks[name] = { position, level }
    voice.connect(filter).connect(position).connect(level).connect(output)
    voice.start()
    // The controls dialog pauses rendering. Mix each decoded loop immediately.
    mix(context.currentTime)
  }

  function ensureTrack(name, ...params) {
    if (pending.has(name) || tracks[name] || (name === 'steps' && steps)) return
    pending.add(name)
    load(name, ...params).catch(console.warn).finally(() => pending.delete(name))
  }

  function adjustVolume() {
    clearTimeout(suspendTimer)
    const active = enabled && !document.hidden
    const playing = music && !document.hidden
    if (active || playing) resume()
    if (tracks.music) tracks.music.level.gain.setTargetAtTime(playing ? .29 : 0, context.currentTime, playing ? .85 : .13)
    output.gain.setTargetAtTime(active ? 0.75 : 0, context.currentTime, active ? 0.3 : 0.035)
    if (!active && !playing) suspendTimer = setTimeout(() => {
      context.suspend().catch(console.warn)
      playback(false)
    }, 800)
  }

  function toggle(channel) {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return false
      playback(true)
      try { context = new Context() }
      catch (error) { playback(false); console.warn(error); return false }
      output = context.createGain()
      output.gain.value = 0
      output.connect(context.destination)
      document.addEventListener('visibilitychange', adjustVolume)
      if (mobile) {
        window.addEventListener('pageshow', adjustVolume)
        // A browser may require a new tap after a lock or an incoming call.
        document.addEventListener('pointerup', resume, {passive:true})
      }
    }
    if (channel === 'music') {
      music = !music
      adjustVolume()
      if (music) ensureTrack('music')
      return music
    }
    enabled = !enabled
    previousStep = undefined
    adjustVolume()
    if (enabled) {
      ensureTrack('wind', 0.85, 0, 2700)
      ensureTrack('water', 0.93, 0.45, 6000)
      ensureTrack('canopy', 0.98, -0.5, 8000)
      ensureTrack('steps')
      mix(context.currentTime)
    }
    return enabled
  }

  function footfall(side, speed) {
    // Eight 400 ms samples, with subtle changes of pitch and weight.
    const index = (lastSample + 1 + Math.floor(Math.random() * 7)) % 8
    lastSample = index
    const voice = context.createBufferSource()
    const position = context.createStereoPanner()
    const level = context.createGain()
    position.pan.value = side * 0.12
    level.gain.value = Math.min(1, speed) * (0.32 + Math.random() * 0.1)
    voice.buffer = steps
    voice.playbackRate.value = 0.76 + Math.random() * 0.17
    voice.connect(position).connect(level).connect(output)
    voice.start(0, index * 0.4, 0.4)
  }

  function update(elapsed, location, speed, distance, angle) {
    time = elapsed
    travel = location
    yaw = angle
    if (!enabled || document.hidden) return
    const step = Math.floor(distance / 0.72 + 0.12)
    if (steps && previousStep !== undefined && step !== previousStep && speed > 0.1) {
      footfall(step % 2 ? 1 : -1, speed)
    }
    previousStep = step

    const now = context.currentTime
    if (now < nextMix) return
    nextMix = now + 0.1
    mix(now)
  }

  function mix(now) {
    const { water, wind, canopy } = tracks
    const meadow = Math.min(1, Math.max(0, (travel - 49) / 10))
    if (water) {
      const bend = Math.sin(travel * 0.63)
      water.position.pan.setTargetAtTime(0.49 * Math.cos(yaw) + 0.12 * bend, now, 0.3)
      water.level.gain.setTargetAtTime(0.8 - 0.15 * bend - 0.26 * meadow, now, 0.3)
    }
    if (wind) {
      const gust = Math.sin(time * 0.69) * Math.sin(time * 0.37)
      wind.level.gain.setTargetAtTime(0.31 + 0.14 * gust + 0.08 * meadow, now, 0.22)
    }
    if (canopy) {
      const activity = Math.max(0, Math.sin(now * 0.49 + 0.4))
      canopy.position.pan.setTargetAtTime(-0.2 - Math.cos(now * 0.21) * 0.49, now, 0.6)
      canopy.level.gain.setTargetAtTime(0.025 + 0.14 * activity, now, 0.6)
    }
  }

  return { toggle, update }
}
