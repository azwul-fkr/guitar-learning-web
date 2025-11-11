// Gitar Learning App — improved mic setup, FFT peak detection, sampler from ./samples
// Pastikan ada folder ./samples dengan: E2.mp3 A2.mp3 D3.mp3 G3.mp3 B3.mp3 E4.mp3

// ---------------- Tone Sampler (samples dari folder lokal) ----------------
const sampler = new Tone.Sampler({
  urls: {
  "E2": "E2.mp3",
  "A2": "A2.mp3",
  "D3": "D3.mp3",
  "G3": "G3.mp3",
  "B3": "B3.mp3",
  "E4": "E4.mp3"
},
baseUrl: "./samples/",

  onload: () => {
    console.log("Sampler loaded successfully");
  },
  onerror: (err) => {
    console.error("Sampler load error:", err);
    alert("Gagal memuat file audio. Pastikan server lokal berjalan dan folder 'samples' sejajar dengan index.html");
  }
}).toDestination();



const reverb = new Tone.JCReverb(0.28).toDestination()
sampler.connect(reverb)

// fallback synth jika sample tidak tersedia
const fallbackPluck = new Tone.PluckSynth().toDestination()

// ---------------- data senar/fret ----------------
const strings = [
  {name: "E4", midi: 64}, // string 1 (tipis)
  {name: "B3", midi: 59},
  {name: "G3", midi: 55},
  {name: "D3", midi: 50},
  {name: "A2", midi: 45},
  {name: "E2", midi: 40}  // string 6 (tebal)
]
const frets = 12

function midiToNote(m){
  const noteNames = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"]
  const name = noteNames[m % 12]
  const octave = Math.floor(m/12) - 1
  return name + octave
}
function midiToFreq(m){
  return 440 * Math.pow(2,(m - 69)/12)
}

// ---------------- build fretboard with nomor senar ----------------
const fretboardEl = document.getElementById("fretboard")
function buildFretboard(){
  fretboardEl.innerHTML = ""
  // show strings 6 down to 1
  for(let i = strings.length-1; i >= 0; i--){
    const row = document.createElement("div")
    row.className = "string-row"
    const label = document.createElement("div")
    label.className = "string-label"
    // label shows string number and name: "6 E2"
    const stringNumber = (i + 1)
    label.textContent = `${stringNumber} · ${strings[i].name}`
    row.appendChild(label)
    for(let f = 0; f <= frets; f++){
      const cell = document.createElement("div")
      cell.className = "fret"
      cell.dataset.string = i
      cell.dataset.fret = f
      cell.title = `Senar ${i+1} fret ${f}`
      if([3,5,7,9,12].includes(f)){
        const dot = document.createElement("div")
        dot.className = "dot"
        dot.textContent = f===12 ? '●' : '•'
        cell.appendChild(dot)
      }
      cell.addEventListener("click", onFretClick)
      row.appendChild(cell)
    }
    fretboardEl.appendChild(row)
  }
}
buildFretboard()

function onFretClick(e){
  const cell = e.currentTarget
  const s = Number(cell.dataset.string)
  const f = Number(cell.dataset.fret)
  const midi = strings[s].midi + f
  playNoteByMidi(midi, s)
  showFingerPop(cell, midiToNote(midi))
}

function showFingerPop(cell, note){
  const pop = document.createElement("div")
  pop.textContent = note
  pop.style.position = "absolute"
  pop.style.top = "-36px"
  pop.style.left = "50%"
  pop.style.transform = "translateX(-50%)"
  pop.style.padding = "4px 8px"
  pop.style.borderRadius = "8px"
  pop.style.background = "rgba(59,213,255,0.12)"
  pop.style.color = "white"
  pop.style.fontWeight = "700"
  pop.style.fontSize = "12px"
  cell.appendChild(pop)
  setTimeout(()=> pop.remove(),700)
}

// ---------------- play note util (sampler then fallback) ----------------
function playNoteByMidi(midi, stringIndex = 0){
  const noteName = midiToNote(midi)
  // ensure Tone context started on user gesture
  if(Tone.context.state !== "running"){
    Tone.start()
  }
  if(sampler.loaded){
    try{
      sampler.triggerAttackRelease(noteName, "2n")
    }catch(e){
      fallbackPluck.triggerAttackRelease(midiToFreq(midi), "2n")
    }
  }else{
    fallbackPluck.triggerAttackRelease(midiToFreq(midi), "2n")
  }
}

// ---------------- chord defs with frets and finger numbers (6->1) ----------------
const chordDefs = {
  C: {frets:[3,3,2,0,1,0].reverse(), fingers:[3,4,2,0,1,0].reverse()},
  G: {frets:[3,2,0,0,0,3].reverse(), fingers:[4,3,0,0,0,2].reverse()},
  D: {frets:[0,0,0,2,3,2].reverse(), fingers:[0,0,0,1,3,2].reverse()},
  Em: {frets:[0,2,2,0,0,0].reverse(), fingers:[0,2,3,0,0,0].reverse()},
  Am: {frets:[0,0,2,2,1,0].reverse(), fingers:[0,0,3,2,1,0].reverse()},
  F: {frets:[1,1,2,3,1,1].reverse(), fingers:[1,1,2,3,1,1].reverse()}
}
const chordList = Object.keys(chordDefs)

// ---------------- UI refs and game state ----------------
let currentChord = null
let score = 0
let level = 1
let progress = 0
const scoreEl = document.getElementById("score")
const levelEl = document.getElementById("level")
const targetChordEl = document.getElementById("targetChord")
const targetNotesEl = document.getElementById("targetNotes")
const progressFill = document.getElementById("progressFill")
const feedbackEl = document.getElementById("feedback")

function pickRandomChord(){
  return chordList[Math.floor(Math.random()*chordList.length)]
}

function setTargetChord(name){
  currentChord = name
  targetChordEl.textContent = name
  const def = chordDefs[name]
  const tnotes = def.frets.map((f,i)=> midiToNote(strings[i].midi + f))
  targetNotesEl.textContent = tnotes.join(", ")
  highlightChordUI(def)
}

function clearFingerMarks(){
  document.querySelectorAll(".fret").forEach(el => {
    el.classList.remove("target")
    el.removeAttribute("data-finger")
  })
}

function highlightChordUI(def){
  clearFingerMarks()
  def.frets.forEach((f,i) => {
    const selector = `.fret[data-string="${i}"][data-fret="${f}"]`
    const el = document.querySelector(selector)
    if(el){
      el.classList.add("target")
      const finger = def.fingers[i]
      if(finger && finger !== 0){
        el.setAttribute("data-finger", finger)
      }
    }
  })
}

// play chord arpeggio
function playChord(name){
  const def = chordDefs[name]
  def.frets.forEach((f,i)=>{
    const midi = strings[i].midi + f
    setTimeout(()=> playNoteByMidi(midi, i), i * 70)
  })
}

// ------------------- improved FFT peak detection -------------------
let audioContext = null
let analyser = null
let mediaStream = null
let isMicOn = false
let rafVis = null

const vizCanvas = document.getElementById("viz")
const vizCtx = vizCanvas.getContext("2d")

// start audio context and sampler on explicit user gesture
document.getElementById("enableAudio").addEventListener("click", async ()=>{
  await Tone.start()
  if(Tone.context.state !== "running"){
    try{ await Tone.context.resume() }catch(e){}
  }
  feedbackEl.textContent = "Audio aktif. Sekarang klik Mulai Mic untuk izinkan mikrofon"
})

// helper to create analyser on mic
async function startMic(){
  if(isMicOn) return
  try{
    mediaStream = await navigator.mediaDevices.getUserMedia({audio:true})
    audioContext = new (window.AudioContext || window.webkitAudioContext)()
    const source = audioContext.createMediaStreamSource(mediaStream)
    analyser = audioContext.createAnalyser()
    analyser.fftSize = 32768 // besar untuk resolusi frek tinggi
    analyser.smoothingTimeConstant = 0.6
    source.connect(analyser)
    isMicOn = true
    document.getElementById("toggleMic").textContent = "Stop Mic"
    visualize()
    detectionLoop()
    feedbackEl.textContent = "Mic aktif. Mainkan chord pada gitar nyata"
  }catch(err){
    console.error(err)
    alert("Gagal akses mikrofon. Pastikan browser izinkan mic.")
  }
}

function stopMic(){
  if(!isMicOn) return
  mediaStream.getTracks().forEach(t => t.stop())
  audioContext.close && audioContext.close()
  analyser = null
  mediaStream = null
  isMicOn = false
  cancelAnimationFrame(rafVis)
  document.getElementById("toggleMic").textContent = "Mulai Mic"
  vizCtx.clearRect(0,0,vizCanvas.width,vizCanvas.height)
  feedbackEl.textContent = "Mic dihentikan"
}

// visualize waveform + spectrum
function visualize(){
  if(!analyser) return
  const bufferLen = analyser.fftSize
  const timeData = new Uint8Array(bufferLen)
  const freqData = new Float32Array(bufferLen/2)
  analyser.getByteTimeDomainData(timeData)
  analyser.getFloatFrequencyData(freqData)

  // draw waveform
  vizCtx.clearRect(0,0,vizCanvas.width,vizCanvas.height)
  vizCtx.lineWidth = 1.8
  vizCtx.beginPath()
  const slice = vizCanvas.width / timeData.length
  let x = 0
  for(let i=0;i<timeData.length;i++){
    const v = timeData[i] / 128.0
    const y = v * vizCanvas.height / 2
    if(i===0) vizCtx.moveTo(x,y)
    else vizCtx.lineTo(x,y)
    x += slice
  }
  vizCtx.strokeStyle = "rgba(59,213,255,0.95)"
  vizCtx.stroke()

  // small bar of spectrum at bottom
  const barW = vizCanvas.width / (freqData.length)
  for(let i=0;i<200;i++){
    const v = freqData[i]
    const h = Math.max(0, Math.min(40, (v + 140) )) // scaled
    vizCtx.fillStyle = "rgba(59,213,255,0.2)"
    vizCtx.fillRect(i* (vizCanvas.width/200), vizCanvas.height-1-h, (vizCanvas.width/200)-1, h)
  }

  rafVis = requestAnimationFrame(visualize)
}

// find peaks in frequency data and return prominent frequencies
function findPeaks(freqData, sampleRate){
  const peaks = []
  const len = freqData.length
  // simple local max finder with threshold
  for(let i=2;i<len-2;i++){
    const mag = freqData[i]
    if(mag > freqData[i-1] && mag > freqData[i+1] && mag > -70){ // threshold in dBFS
      // refine peak by quadratic interpolation
      const left = freqData[i-1]
      const center = freqData[i]
      const right = freqData[i+1]
      const denom = (left - 2*center + right)
      let shift = 0
      if(denom !== 0) shift = 0.5 * (left - right) / denom
      const peakIndex = i + shift
      const freq = peakIndex * sampleRate / (analyser.fftSize)
      peaks.push({freq, dB: center})
    }
  }
  // sort by magnitude descending and pick top 6
  peaks.sort((a,b)=> b.dB - a.dB)
  return peaks.slice(0,8).map(p=>p.freq)
}

// convert frequency array to rounded midi numbers
function freqsToMidiList(freqs){
  return freqs.map(f => {
    if(!f || f <= 0) return null
    const m = 69 + 12 * Math.log2(f / 440)
    return Math.round(m)
  }).filter(Boolean)
}

// check match between detected mids and chord expected
function matchChordByPeaks(detectedMidis, chordName){
  const def = chordDefs[chordName]
  const expected = def.frets.map((f,i)=> strings[i].midi + f)
  // count matches allowing octave shifts +-12
  let matches = 0
  detectedMidis.forEach(dm=>{
    for(const em of expected){
      if(Math.abs(dm - em) <= 1 || Math.abs(dm - (em+12)) <= 1 || Math.abs(dm - (em-12)) <=1){
        matches++
        break
      }
    }
  })
  // require at least 2 distinct matches to accept chord
  return matches >= 2
}

// detection loop: sample FFT periodically and aggregate short window
let detectBuffer = [] // store arrays of midi detections
let lastCheck = 0
function detectionLoop(){
  if(!analyser) return
  const freqData = new Float32Array(analyser.frequencyBinCount)
  analyser.getFloatFrequencyData(freqData)
  const peaks = findPeaks(freqData, audioContext.sampleRate)
  const midis = freqsToMidiList(peaks)
  if(midis.length) detectBuffer.push({midis, t: Date.now()})
  // keep last 1000 ms
  const now = Date.now()
  detectBuffer = detectBuffer.filter(d => now - d.t <= 1000)

  // periodically evaluate aggregated detections
  if(now - lastCheck > 300){
    lastCheck = now
    // flatten midis and count frequency
    const count = {}
    detectBuffer.forEach(d=>{
      d.midis.forEach(m=>{
        count[m] = (count[m] || 0) + 1
      })
    })
    const prominent = Object.keys(count).sort((a,b)=> count[b] - count[a]).slice(0,6).map(Number)
    if(prominent.length){
      // UI shows detected notes
      feedbackEl.textContent = `Terdeteksi: ${prominent.map(m=>midiToNote(m)).join(", ")}`
      // check chord match
      if(currentChord && matchChordByPeaks(prominent, currentChord)){
        // success
        score += 10 * level
        progress += 1
        feedbackEl.textContent = `Benar: ${currentChord}`
        updateUI()
        flashProgress()
        detectBuffer = [] // clear to avoid double count
        if(progress >= 5 + level*2){
          levelUp()
        }
      }
    }
  }

  requestAnimationFrame(detectionLoop)
}

// ---------------- UI updates & helpers ----------------
function updateUI(){
  scoreEl.textContent = `Score ${score}`
  levelEl.textContent = `Level ${level}`
  const pct = Math.min(100, Math.round((progress / (5 + level*2)) * 100))
  progressFill.style.width = `${pct}%`
}
function flashProgress(){
  progressFill.style.transition = "width 0.25s ease"
  progressFill.style.boxShadow = "0 8px 30px rgba(59,213,255,0.12)"
  setTimeout(()=> progressFill.style.boxShadow = "none", 300)
}
function levelUp(){
  level += 1
  progress = 0
  feedbackEl.textContent = `Level naik! Sekarang level ${level}`
  setTargetChord(pickRandomChord())
  updateUI()
}

// ---------------- Buttons ----------------
document.getElementById("playTarget").addEventListener("click", ()=> {
  if(currentChord) playChord(currentChord)
})
document.getElementById("nextChord").addEventListener("click", ()=> {
  setTargetChord(pickRandomChord())
})
document.getElementById("toggleMic").addEventListener("click", ()=>{
  if(isMicOn) stopMic()
  else startMic()
})

// init
setTargetChord(pickRandomChord())
updateUI()
